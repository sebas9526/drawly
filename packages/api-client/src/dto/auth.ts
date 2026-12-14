/**
 * Auth DTOs mirroring the backend Users module (docs/04-api/AUTHENTICATION.md).
 * The session is carried in an httpOnly cookie set by the API, so no token is
 * ever handled in JS. `me` returns the authenticated user; login/register set
 * the cookie as a side effect.
 */

export interface RegisterRequest {
  full_name: string;
  email: string;
  password: string;
  /** Version of the terms and privacy policy the user accepted; recorded with
   * the acceptance time in the account's metadata as proof of consent. */
  terms_version?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthUser {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  email_verified_at: string | null;
  created_at: string;
}

/**
 * What a password-recovery link carries back to the app: a PKCE `code`
 * (reset requested from the app) or the session tokens of an implicit link
 * (e.g. a recovery email sent from the Supabase dashboard).
 */
export type RecoveryParams = { code: string } | { access_token: string; refresh_token: string };
