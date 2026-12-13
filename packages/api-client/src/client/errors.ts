import type { ApiFieldError } from '@drawly/types';

/** A request the backend rejected (business rule, auth, validation, not found). */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly errors: ApiFieldError[] = [],
    public readonly traceId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Thrown when the request never reached the backend. */
export class ApiNetworkError extends Error {
  constructor(
    message: string,
    public override readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'ApiNetworkError';
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function isApiNetworkError(error: unknown): error is ApiNetworkError {
  return error instanceof ApiNetworkError;
}

/** The single place `isApiError(error) ? error.message : fallback` gets
 * written, instead of repeating the ternary at every mutation call site. */
export function getApiErrorMessage(error: unknown, fallback: string): string {
  return isApiError(error) ? error.message : fallback;
}

/** Shape shared by PostgREST errors returned from supabase-js. */
export interface BackendErrorLike {
  code?: string | undefined;
  message: string;
  details?: string | null | undefined;
  hint?: string | null | undefined;
}

// Postgres / PostgREST codes that are not raised by our own functions.
const STATUS_BY_CODE: Readonly<Record<string, number>> = {
  '42501': 403, // insufficient_privilege (RLS / missing grant)
  '23505': 409, // unique_violation
  '23503': 409, // foreign_key_violation
  '23502': 422, // not_null_violation
  '23514': 422, // check_violation
  '22P02': 422, // invalid_text_representation (e.g. malformed uuid)
  '22001': 422, // string_data_right_truncation
  '22007': 422, // invalid_datetime_format
  '22008': 422, // datetime_field_overflow
  PGRST116: 404, // .single() found no row
  PGRST202: 404, // function not found
  PGRST301: 401, // JWT expired / invalid
};

const GENERIC_MESSAGES: Readonly<Record<number, string>> = {
  401: 'Authentication required.',
  403: 'You do not have permission to perform this action.',
  404: 'Not found.',
  409: 'The request conflicts with the current state.',
  422: 'The submitted data is not valid.',
};

/**
 * Maps a backend error to the same `ApiError(message, status)` the old REST
 * API produced. Business rules raise SQLSTATE `PT<status>` with a
 * user-facing message; anything else gets a generic message so internal
 * database details never reach the UI.
 */
export function toApiError(error: BackendErrorLike): ApiError {
  const code = error.code ?? '';
  const ownStatus = /^PT(\d{3})$/.exec(code);
  if (ownStatus?.[1] !== undefined) {
    return new ApiError(error.message, Number(ownStatus[1]));
  }
  const status = STATUS_BY_CODE[code] ?? 500;
  return new ApiError(GENERIC_MESSAGES[status] ?? 'Unexpected server error.', status);
}
