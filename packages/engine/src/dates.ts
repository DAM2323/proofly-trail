import { EngineInputError } from "./errors";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses a strict YYYY-MM-DD calendar date into a UTC day number. Throws on anything else. */
export function toDayNumber(value: string, field: string): number {
  const m = typeof value === "string" ? ISO_DATE.exec(value) : null;
  if (!m) throw new EngineInputError(`${field} must be a YYYY-MM-DD date, got ${JSON.stringify(value)}`);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
    throw new EngineInputError(`${field} is not a real calendar date: ${value}`);
  }
  return Math.floor(ms / 86_400_000);
}

/** "YYYY-MM" key of a valid ISO date. */
export function monthKey(value: string): string {
  return value.slice(0, 7);
}

/** Month key shifted by `delta` months. */
export function addMonths(key: string, delta: number): string {
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(5, 7)) - 1 + delta;
  const ny = y + Math.floor(m / 12);
  const nm = ((m % 12) + 12) % 12;
  return `${ny}-${String(nm + 1).padStart(2, "0")}`;
}

/** Inclusive list of month keys from `from` to `to`. */
export function monthRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let k = from; k <= to; k = addMonths(k, 1)) out.push(k);
  return out;
}
