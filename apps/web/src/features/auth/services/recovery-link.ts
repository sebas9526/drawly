import type { RecoveryParams } from '@drawly/api-client';

export type RecoveryLink =
  | { kind: 'params'; params: RecoveryParams }
  | { kind: 'error'; description: string }
  | { kind: 'none' };

/**
 * Reads what a Supabase password-recovery link put in the URL:
 * `?code=…` (PKCE), `#access_token=…&refresh_token=…&type=recovery`
 * (implicit), or `#error=…&error_description=…` (expired / already used).
 */
export function parseRecoveryLink(search: string, hash: string): RecoveryLink {
  const query = new URLSearchParams(search.replace(/^\?/, ''));
  const fragment = new URLSearchParams(hash.replace(/^#/, ''));

  const error = fragment.get('error') ?? query.get('error');
  if (error !== null) {
    const description =
      fragment.get('error_description') ?? query.get('error_description') ?? error;
    return { kind: 'error', description };
  }

  const code = query.get('code');
  if (code !== null && code !== '') return { kind: 'params', params: { code } };

  const accessToken = fragment.get('access_token');
  const refreshToken = fragment.get('refresh_token');
  if (accessToken && refreshToken) {
    return {
      kind: 'params',
      params: { access_token: accessToken, refresh_token: refreshToken },
    };
  }

  return { kind: 'none' };
}

/** True when the URL fragment is a recovery link landing somewhere else (e.g. "/"). */
export function isRecoveryFragment(hash: string): boolean {
  const fragment = new URLSearchParams(hash.replace(/^#/, ''));
  return (
    fragment.get('type') === 'recovery' ||
    (fragment.get('error') !== null && fragment.get('error_code') === 'otp_expired')
  );
}
