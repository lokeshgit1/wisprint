export type ActionError = {
  code: string;
  message: string;
  fields?: Record<string, string>;
};

export type ActionResult<T = undefined> =
  (T extends undefined ? { ok: true } : { ok: true } & T) | { ok: false; error: ActionError };
