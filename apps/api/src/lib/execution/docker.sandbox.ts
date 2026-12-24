import { spawn } from 'child_process';
import { randomBytes } from 'crypto';
import { logger } from '../../common/logger';
import { AppError } from '../../common/errors/AppError';
import { HarnessEvent, HarnessPayload, JAVASCRIPT_HARNESS, PYTHON_HARNESS } from './harness';

export const RUNNABLE_LANGUAGES = ['JAVASCRIPT', 'PYTHON'] as const;
export type RunnableLanguage = (typeof RUNNABLE_LANGUAGES)[number];

export type SandboxStop = 'finished' | 'time_limit' | 'memory_limit' | 'output_limit' | 'crashed';

export interface SandboxRun {
  events: HarnessEvent[];
  stdout: string;
  stderr: string;
  exitCode: number | null;
  stop: SandboxStop;
}

export const SANDBOX_LIMITS = {
  /** Longest a single test case may take. */
  caseMs: 5_000,
  /** Longest the container may take to start and load the code. */
  startMs: 20_000,
  /** Longest a whole run may take. */
  totalMs: 40_000,
  memoryMb: 256,
  outputBytes: 4 * 1024 * 1024,
};

/** Characters of the program's own output that are kept for the user. */
const KEPT_OUTPUT = 20_000;

const RUNTIMES: Record<RunnableLanguage, { image: string; harness: string; command: string[] }> = {
  JAVASCRIPT: {
    image: 'node:22-alpine',
    harness: JAVASCRIPT_HARNESS,
    command: [
      'node',
      '--max-old-space-size=200',
      '-e',
      "const payload=JSON.parse(require('fs').readFileSync(0,'utf8'));new Function('payload','require',payload.harness)(payload,require)",
    ],
  },
  PYTHON: {
    image: 'python:3.12-alpine',
    harness: PYTHON_HARNESS,
    command: [
      'python3',
      '-I',
      '-c',
      "import sys,json;p=json.load(sys.stdin);exec(compile(p['harness'],'harness.py','exec'),{'payload':p,'__name__':'harness'})",
    ],
  },
};

export function isRunnable(language: string): language is RunnableLanguage {
  return (RUNNABLE_LANGUAGES as readonly string[]).includes(language);
}

export function assertRunnable(language: string): asserts language is RunnableLanguage {
  if (!isRunnable(language)) throw new AppError('Only JavaScript and Python can be run', 400);
}

function runDocker(args: string[]): Promise<{ code: number | null; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', args, { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let stderr = '';
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, stderr }));
  });
}

const UNAVAILABLE = 'The code runner is not available. Start Docker and try again.';
const readyImages = new Map<string, Promise<void>>();

/** Downloads the language image on first use, so the time limits never cover a download. */
function ensureImage(image: string): Promise<void> {
  const known = readyImages.get(image);
  if (known) return known;

  const pending = (async () => {
    const found = await runDocker(['image', 'inspect', image]).catch(() => {
      throw new AppError(UNAVAILABLE, 503);
    });
    if (found.code === 0) return;
    logger.info('Downloading code runner image', { image });
    const pulled = await runDocker(['pull', '--quiet', image]);
    if (pulled.code !== 0) {
      logger.error('Code runner image is not available', { image, error: pulled.stderr });
      throw new AppError(UNAVAILABLE, 503);
    }
  })();
  readyImages.set(image, pending);
  pending.catch(() => readyImages.delete(image));
  return pending;
}

/**
 * Runs untrusted code in a new container that has no network, no writable disk,
 * no privileges, and fixed memory, process and time limits. The container is
 * removed afterwards.
 */
export async function runInSandbox(
  language: RunnableLanguage,
  request: Omit<HarnessPayload, 'marker' | 'harness'>
): Promise<SandboxRun> {
  const runtime = RUNTIMES[language];
  await ensureImage(runtime.image);

  const name = `interviewiq-run-${randomBytes(8).toString('hex')}`;
  const marker = `@@${randomBytes(16).toString('hex')}@@`;
  const memory = `${SANDBOX_LIMITS.memoryMb}m`;
  const child = spawn('docker', [
    'run', '--rm', '--interactive', '--pull', 'never', '--name', name,
    '--network', 'none',
    '--read-only',
    '--user', '65534:65534',
    '--cap-drop', 'ALL',
    '--security-opt', 'no-new-privileges',
    '--memory', memory,
    '--memory-swap', memory,
    '--cpus', '1',
    '--pids-limit', '64',
    '--ulimit', 'core=0',
    runtime.image,
    // Ends the program even if the API stops before it can remove the container.
    'timeout', '-s', 'KILL', String(Math.ceil((SANDBOX_LIMITS.startMs + SANDBOX_LIMITS.totalMs) / 1000)),
    ...runtime.command,
  ], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });

  return new Promise<SandboxRun>((resolve, reject) => {
    const events: HarnessEvent[] = [];
    let stdout = '';
    let stderr = '';
    let partial = '';
    let received = 0;
    let stop: SandboxStop | null = null;
    let progressTimer: NodeJS.Timeout;

    const end = (reason: SandboxStop) => {
      if (stop) return;
      stop = reason;
      runDocker(['rm', '--force', name]).catch((error) => {
        logger.error('Could not remove a code runner container', { name, error: error.message });
      });
    };
    const expectProgressWithin = (ms: number) => {
      clearTimeout(progressTimer);
      progressTimer = setTimeout(() => end('time_limit'), ms);
    };
    const totalTimer = setTimeout(() => end('time_limit'), SANDBOX_LIMITS.totalMs);
    expectProgressWithin(SANDBOX_LIMITS.startMs);

    const readLine = (line: string) => {
      if (line.startsWith(marker)) {
        try {
          events.push(JSON.parse(line.slice(marker.length)));
          expectProgressWithin(SANDBOX_LIMITS.caseMs);
        } catch {
          // A cut-off line is treated as a case with no result.
        }
      } else if (line && stdout.length < KEPT_OUTPUT) {
        stdout += `${line}\n`;
      }
    };
    const count = (chunk: string) => {
      received += chunk.length;
      if (received > SANDBOX_LIMITS.outputBytes) end('output_limit');
    };

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      count(chunk);
      if (stop) return;
      const lines = (partial + chunk).split('\n');
      partial = lines.pop()!;
      lines.forEach(readLine);
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk: string) => {
      count(chunk);
      if (stderr.length < KEPT_OUTPUT) stderr += chunk;
    });

    const clearTimers = () => {
      clearTimeout(progressTimer);
      clearTimeout(totalTimer);
    };
    child.on('error', () => {
      clearTimers();
      reject(new AppError(UNAVAILABLE, 503));
    });
    child.on('close', (exitCode) => {
      clearTimers();
      if (partial) readLine(partial);

      // Docker itself exits with 125 when the container could not be started.
      if (!stop && exitCode === 125) {
        logger.error('Code runner container could not start', { stderr });
        reject(new AppError(UNAVAILABLE, 503));
        return;
      }
      if (!stop && exitCode !== 0) {
        const outOfMemory = exitCode === 137 || /heap out of memory/i.test(stderr);
        stop = outOfMemory ? 'memory_limit' : 'crashed';
        if (outOfMemory) stderr = '';
      }
      resolve({
        events,
        stdout: stdout.slice(0, KEPT_OUTPUT),
        stderr: stderr.slice(0, KEPT_OUTPUT),
        exitCode,
        stop: stop ?? 'finished',
      });
    });

    // The program may exit before it has read everything.
    child.stdin.on('error', () => undefined);
    child.stdin.end(JSON.stringify({ ...request, marker, harness: runtime.harness } satisfies HarnessPayload));
  });
}
