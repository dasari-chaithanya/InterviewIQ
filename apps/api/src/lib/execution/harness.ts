/**
 * Programs that run inside the sandbox container.
 *
 * Each one reads a JSON payload from stdin, loads the candidate's code, calls the
 * requested function once per case and reports every step as a line that starts
 * with a random marker. Any other output belongs to the candidate's program.
 *
 * Expected answers are never sent into the container. The API compares results,
 * so code that inspects the harness or forges a line still cannot see an answer.
 */

export interface HarnessPayload {
  marker: string;
  harness: string;
  code: string;
  functionName: string;
  /** How each argument is converted before the call. */
  params: ('json' | 'linkedLists')[];
  returns: 'json' | 'linkedList';
  /** One entry per case, each holding the arguments for one call. */
  cases: unknown[][];
}

export type HarnessEvent =
  | { type: 'ready' }
  | { type: 'compile_error'; message: string }
  | { type: 'load_error'; message: string }
  | { type: 'result'; index: number; ms: number; memoryKb: number; output?: string; error?: string; errorName?: string };

export const JAVASCRIPT_HARNESS = `
const vm = require('vm');
const { performance } = require('perf_hooks');
const write = process.stdout.write.bind(process.stdout);
const exit = process.exit.bind(process);
const stringify = JSON.stringify;
const clone = structuredClone;
const usage = process.resourceUsage.bind(process);
const emit = (event) => write('\\n' + payload.marker + stringify(event) + '\\n');

function ListNode(val, next) {
  this.val = val === undefined ? 0 : val;
  this.next = next === undefined ? null : next;
}
const toList = (values) => {
  let head = null;
  for (let i = values.length - 1; i >= 0; i--) head = new ListNode(values[i], head);
  return head;
};
const fromList = (node) => {
  const values = [];
  while (node !== null && node !== undefined) {
    if (typeof node !== 'object') throw new TypeError('Expected a ListNode or null to be returned');
    if (values.length >= 200000) throw new Error('The returned list never ends');
    values.push(node.val);
    node = node.next;
  }
  return values;
};
const describe = (error) => {
  if (!(error instanceof Error)) return 'Thrown value: ' + String(error);
  const stack = String(error.stack || error);
  const kept = stack.split('\\n').filter((line) => !/^\\s+at /.test(line) || line.includes('solution.js'));
  return kept.slice(0, 12).join('\\n');
};

let solution;
try {
  new vm.Script(payload.code, { filename: 'solution.js' });
} catch (error) {
  emit({ type: 'compile_error', message: String(error.stack).split('\\n    at ')[0] });
  exit(0);
}
try {
  const wrapped = '(function (ListNode) {' + payload.code
    + '\\n;return typeof ' + payload.functionName + " === 'undefined' ? undefined : " + payload.functionName + ';})';
  solution = vm.runInThisContext(wrapped, { filename: 'solution.js' })(ListNode);
  if (typeof solution !== 'function') {
    throw new ReferenceError('Define a function named ' + payload.functionName);
  }
} catch (error) {
  emit({ type: 'load_error', message: describe(error) });
  exit(0);
}

emit({ type: 'ready' });
payload.cases.forEach((values, index) => {
  const args = clone(values).map((value, i) => payload.params[i] === 'linkedLists' ? value.map(toList) : value);
  const start = performance.now();
  const event = { type: 'result', index };
  try {
    const value = solution(...args);
    event.ms = performance.now() - start;
    const output = stringify(payload.returns === 'linkedList' ? fromList(value) : value);
    event.output = output === undefined ? String(value) : output;
  } catch (error) {
    event.ms = performance.now() - start;
    event.error = describe(error);
    event.errorName = error instanceof Error ? error.constructor.name : 'Error';
  }
  event.memoryKb = usage().maxRSS;
  emit(event);
});
exit(0);
`;

export const PYTHON_HARNESS = `
import copy, json, os, resource, sys, time, traceback

sys.setrecursionlimit(20000)
_out = sys.stdout

def emit(event):
    _out.write('\\n' + payload['marker'] + json.dumps(event) + '\\n')
    _out.flush()

class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

def to_list(values):
    head = None
    for value in reversed(values):
        head = ListNode(value, head)
    return head

def from_list(node):
    values = []
    while node is not None:
        if len(values) >= 200000:
            raise ValueError('The returned list never ends')
        values.append(node.val)
        node = node.next
    return values

def describe(error):
    frames = [f for f in traceback.extract_tb(error.__traceback__) if f.filename == 'solution.py']
    lines = ['Traceback (most recent call last):'] if frames else []
    lines += ['  File "solution.py", line %d, in %s' % (f.lineno, f.name) for f in frames[-8:]]
    lines += [line.rstrip() for line in traceback.format_exception_only(type(error), error)]
    return '\\n'.join(lines)

def main():
    try:
        program = compile(payload['code'], 'solution.py', 'exec')
    except (SyntaxError, ValueError) as error:
        emit({'type': 'compile_error', 'message': ''.join(traceback.format_exception_only(type(error), error)).rstrip()})
        return

    scope = {'__name__': 'solution', 'ListNode': ListNode}
    exec('from typing import *\\nimport bisect, collections, functools, heapq, itertools, math\\n'
         'from collections import Counter, defaultdict, deque', scope)
    name = payload['functionName']
    try:
        exec(program, scope)
        if 'Solution' in scope:
            solution = getattr(scope['Solution'](), name, None)
        else:
            solution = scope.get(name)
        if not callable(solution):
            raise NameError('Define a method named %s in class Solution' % name)
    except BaseException as error:
        emit({'type': 'load_error', 'message': describe(error)})
        return

    emit({'type': 'ready'})
    for index, values in enumerate(payload['cases']):
        args = [[to_list(v) for v in value] if kind == 'linkedLists' else value
                for kind, value in zip(payload['params'], copy.deepcopy(values))]
        event = {'type': 'result', 'index': index}
        start = time.perf_counter()
        try:
            value = solution(*args)
            event['ms'] = (time.perf_counter() - start) * 1000
            if payload['returns'] == 'linkedList':
                value = from_list(value)
            event['output'] = json.dumps(value, separators=(',', ':'), ensure_ascii=False)
        except BaseException as error:
            event['ms'] = (time.perf_counter() - start) * 1000
            event['error'] = describe(error)
            event['errorName'] = type(error).__name__
        event['memoryKb'] = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
        emit(event)

main()
sys.stdout.flush()
os._exit(0)
`;
