/** What every Server Action returns. `message` is written for the person using Orbit. */
export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string; field?: string };

export function ok(): ActionResult;
export function ok<T>(data: T): ActionResult<T>;
export function ok<T>(data?: T) {
  return { ok: true, data } as ActionResult<T>;
}

export function fail(
  code: string,
  message: string,
  field?: string,
): Extract<ActionResult, { ok: false }> {
  return { ok: false, code, message, ...(field ? { field } : {}) };
}

export const SOMETHING_BROKE = "Something went wrong on our side. Try again in a moment.";
