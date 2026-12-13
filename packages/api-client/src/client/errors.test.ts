import { describe, expect, it } from 'vitest';

import { ApiError, getApiErrorMessage, toApiError } from './errors';

describe('toApiError', () => {
  it('maps a business-rule error (PT<status>) to that status and its message', () => {
    const error = toApiError({
      code: 'PT409',
      message: 'Ticket is not available for reservation.',
    });

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(409);
    expect(error.message).toBe('Ticket is not available for reservation.');
  });

  it.each([
    ['42501', 403],
    ['23505', 409],
    ['23514', 422],
    ['22P02', 422],
    ['PGRST116', 404],
    ['PGRST301', 401],
  ])('maps database code %s to HTTP %i', (code, status) => {
    expect(toApiError({ code, message: 'internal detail' }).status).toBe(status);
  });

  it('never leaks internal database messages', () => {
    const error = toApiError({
      code: '23514',
      message: 'new row for relation "raffles" violates check constraint "raffles_title_check"',
    });

    expect(error.message).not.toContain('raffles');
  });

  it('treats unknown codes as a 500', () => {
    expect(toApiError({ code: 'XX000', message: 'boom' }).status).toBe(500);
  });
});

describe('getApiErrorMessage', () => {
  it('returns the ApiError message, or the fallback otherwise', () => {
    expect(getApiErrorMessage(new ApiError('Nope', 409), 'x')).toBe('Nope');
    expect(getApiErrorMessage(new Error('raw'), 'fallback')).toBe('fallback');
  });
});
