import type { ApiErrorBody, BodyweightAnswer, ErrorCode, ExerciseSummary, HistorySet, Status } from '../../shared/api.ts';

/** An error from our API: `code` is one of the codes in server/errors.ts. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly reauth: boolean;

  constructor(message: string, { status, code, reauth }: { status: number; code: ErrorCode; reauth: boolean }) {
    super(message);
    this.status = status;
    this.code = code;
    this.reauth = reauth;
  }
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(path);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = body as Partial<ApiErrorBody>;
    throw new ApiError(err.error || `Request failed (${res.status})`, {
      status: res.status,
      code: err.code ?? 'internal',
      reauth: Boolean(err.reauth),
    });
  }
  return body as T;
}

export const getStatus = () => get<Status>('/api/status');
export const getExercises = () => get<ExerciseSummary[]>('/api/exercises');
export const getHistory = (exerciseId: string) => get<HistorySet[]>(`/api/history/${encodeURIComponent(exerciseId)}`);
export const getBodyweight = () => get<BodyweightAnswer>('/api/bodyweight').then((b) => b.kg);
export const logout = () => fetch('/auth/logout', { method: 'POST' });
