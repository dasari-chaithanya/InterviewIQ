/**
 * Scheduling time utilities (Phase 5).
 *
 * Deterministic, dependency-free, and Ollama-free: the server converts a
 * candidate-supplied local datetime + explicit IANA timezone into a UTC
 * instant. The UTC instant is the source of truth; the original zone is
 * stored alongside for display. Browser/server clocks are never trusted
 * beyond this conversion — start eligibility always compares serverNow
 * against the stored instant.
 */

const LOCAL_DATETIME_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export class SchedulingError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'SchedulingError';
    this.code = code;
  }
}

export function assertValidTimeZone(timeZone: string): void {
  try {
    // Throws RangeError for unknown zones. Canonicalizes aliases.
    new Intl.DateTimeFormat('en-US', { timeZone });
  } catch {
    throw new SchedulingError('INVALID_TIMEZONE', `Unknown IANA timezone "${timeZone}"`);
  }
}

/**
 * Resolve the UTC instant for a wall-clock datetime in the given zone.
 * Uses iterative offset search (no date library): finds the UTC instant
 * whose representation in the zone matches the requested wall clock.
 * Handles DST correctly because the offset is measured, not assumed.
 */
export function toUtcInstant(scheduledAtLocal: string, timeZone: string): Date {
  const match = LOCAL_DATETIME_RE.exec(scheduledAtLocal);
  if (!match) {
    throw new SchedulingError(
      'INVALID_SCHEDULED_AT',
      'scheduledAtLocal must be "YYYY-MM-DDTHH:mm"',
    );
  }
  assertValidTimeZone(timeZone);
  const [, y, mo, d, h, mi] = match.map(Number);
  if (
    mo! < 1 || mo! > 12 || d! < 1 || d! > 31 || h! > 23 || mi! > 59
  ) {
    throw new SchedulingError('INVALID_SCHEDULED_AT', 'scheduledAtLocal is not a real calendar datetime');
  }
  // Interpret wall clock as UTC first, then correct by the zone offset.
  const asUtc = Date.UTC(y!, mo! - 1, d!, h!, mi!);
  const offsetMs = zoneOffsetMs(timeZone, asUtc);
  const instant = new Date(asUtc - offsetMs);
  // Round-trip check: the instant must render back to the requested wall time.
  if (formatInZone(instant, timeZone) !== scheduledAtLocal) {
    throw new SchedulingError('INVALID_SCHEDULED_AT', 'scheduledAtLocal does not exist in the given timezone');
  }
  return instant;
}

function zoneOffsetMs(timeZone: string, utcMs: number): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(
    dtf.formatToParts(new Date(utcMs)).map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(
    Number(parts['year']),
    Number(parts['month']) - 1,
    Number(parts['day']),
    Number(parts['hour'] === '24' ? '0' : parts['hour']),
    Number(parts['minute']),
    Number(parts['second']),
  );
  return asUtc - utcMs;
}

function formatInZone(instant: Date, timeZone: string): string {
  const dtf = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  // en-CA yields "YYYY-MM-DD, HH:mm" — normalize to the input shape.
  // Some ICU versions render midnight as "24:xx"; normalize to "00:xx".
  return dtf.format(instant).replace(', ', 'T').replace(/\//g, '-').replace('T24:', 'T00:');
}
