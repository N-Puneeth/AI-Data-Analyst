import axios from 'axios';

/** Every failed request becomes this error, with a message that can be shown to the user. */
export class ApiError extends Error {
  status?: number; // missing when the server could not be reached
  fields: Record<string, string>;

  constructor(message: string, status?: number, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export const OFFLINE_MESSAGE = 'Could not reach the server. Check your connection and try again.';

/** Turn the body of a FastAPI error into a readable error. */
export function fromResponse(status: number, body: unknown): ApiError {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === 'string') return new ApiError(detail, status);
  if (Array.isArray(detail)) {
    const fields: Record<string, string> = {};
    for (const { loc, msg } of detail as { loc: string[]; msg: string }[]) {
      fields[loc[loc.length - 1]] ??= msg.replace(/^Value error, /, '');
    }
    return new ApiError(Object.values(fields)[0] ?? 'Please check your input.', status, fields);
  }
  return new ApiError('Something went wrong on the server. Please try again.', status);
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (axios.isAxiosError(error)) {
    return error.response ? fromResponse(error.response.status, error.response.data) : new ApiError(OFFLINE_MESSAGE);
  }
  return new ApiError('Something went wrong. Please try again.');
}
