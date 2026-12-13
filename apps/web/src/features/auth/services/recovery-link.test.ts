import { describe, expect, it } from 'vitest';

import { isRecoveryFragment, parseRecoveryLink } from './recovery-link';

describe('parseRecoveryLink', () => {
  it('reads a PKCE code from the query string', () => {
    expect(parseRecoveryLink('?code=abc', '')).toEqual({
      kind: 'params',
      params: { code: 'abc' },
    });
  });

  it('reads the session tokens of an implicit recovery link', () => {
    expect(
      parseRecoveryLink('', '#access_token=at&expires_in=3600&refresh_token=rt&type=recovery'),
    ).toEqual({ kind: 'params', params: { access_token: 'at', refresh_token: 'rt' } });
  });

  it('reports an expired or used link', () => {
    expect(
      parseRecoveryLink(
        '',
        '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
      ),
    ).toEqual({ kind: 'error', description: 'Email link is invalid or has expired' });
  });

  it('returns none when the URL carries nothing', () => {
    expect(parseRecoveryLink('', '')).toEqual({ kind: 'none' });
  });

  it('ignores an access token without its refresh token', () => {
    expect(parseRecoveryLink('', '#access_token=at')).toEqual({ kind: 'none' });
  });
});

describe('isRecoveryFragment', () => {
  it('detects recovery links and their expiry errors', () => {
    expect(isRecoveryFragment('#access_token=a&refresh_token=b&type=recovery')).toBe(true);
    expect(isRecoveryFragment('#error=access_denied&error_code=otp_expired')).toBe(true);
  });

  it('ignores other fragments', () => {
    expect(isRecoveryFragment('#section')).toBe(false);
    expect(isRecoveryFragment('')).toBe(false);
  });
});
