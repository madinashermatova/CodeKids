import { ApiError } from '../../../core/api/api-error';

/** Field → message, from a 400 VALIDATION_ERROR or a 409 *_TAKEN response. */
export type FieldErrors = Readonly<Record<string, string>>;

export interface FormProblem {
  readonly fields: FieldErrors;
  /** Shown above the form when the problem is not tied to one field. */
  readonly message: string | null;
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Turns an API failure into per-field messages the form can show next to its inputs. */
export function formProblem(err: unknown): FormProblem {
  if (!(err instanceof ApiError)) return { fields: {}, message: 'Something went wrong. Please try again.' };
  if (err.details.length > 0) {
    const fields: Record<string, string> = {};
    for (const d of err.details) fields[d.field] ??= capitalise(d.issue) + '.';
    return { fields, message: err.code === 'VALIDATION_ERROR' ? null : err.message };
  }
  return { fields: {}, message: err.message };
}

/** Every problem of a failed request as readable sentences (e.g. publish requirements). */
export function problemList(err: unknown): { readonly message: string; readonly items: readonly string[] } {
  if (!(err instanceof ApiError)) return { message: 'Something went wrong. Please try again.', items: [] };
  return { message: err.message, items: err.details.map((d) => capitalise(d.issue) + '.') };
}

/** Every message per field (a field can have several, e.g. a question's options). */
export function fieldIssues(err: unknown): { readonly fields: Readonly<Record<string, readonly string[]>>; readonly message: string | null } {
  if (!(err instanceof ApiError)) return { fields: {}, message: 'Something went wrong. Please try again.' };
  const fields: Record<string, string[]> = {};
  for (const d of err.details) (fields[d.field] ??= []).push(capitalise(d.issue) + '.');
  return { fields, message: err.code === 'VALIDATION_ERROR' && err.details.length ? null : err.message };
}
