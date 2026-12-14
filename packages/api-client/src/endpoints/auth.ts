import type { AuthError } from '@supabase/supabase-js';

import { ApiError } from '../client/errors';
import type { Transport } from '../client/transport';
import type { AuthUser, LoginRequest, RecoveryParams, RegisterRequest } from '../dto/auth';

const INVALID_RECOVERY_LINK = 'This recovery link is invalid or has expired.';

/** Maps Supabase Auth errors to the statuses the UI already handles
 * (409 = email taken, 401 = bad credentials), with the old API's messages. */
function toAuthApiError(error: AuthError): ApiError {
  switch (error.code) {
    case 'user_already_exists':
    case 'email_exists':
      return new ApiError('That email is already registered.', 409);
    case 'invalid_credentials':
      return new ApiError('Invalid email or password.', 401);
    case 'weak_password':
      return new ApiError('Password is too weak.', 422);
    case 'same_password':
      return new ApiError('The new password must be different from the current one.', 422);
    case 'session_not_found':
    case 'session_expired':
    case 'refresh_token_not_found':
    case 'bad_jwt':
    case 'otp_expired':
    case 'flow_state_expired':
    case 'flow_state_not_found':
    case 'bad_code_verifier':
      return new ApiError(INVALID_RECOVERY_LINK, 401);
    case 'validation_failed':
    case 'email_address_invalid':
      return new ApiError('The submitted data is not valid.', 422);
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return new ApiError('Too many requests. Please try again later.', 429);
    default:
      return new ApiError('Authentication failed.', error.status ?? 500);
  }
}

/**
 * Email/password auth on Supabase Auth. The session is kept by the injected
 * Supabase client (cookies in the web app); callers only ever see `AuthUser`.
 */
export function createAuthEndpoints(transport: Transport) {
  const me = async (): Promise<AuthUser> => {
    const { data } = await transport.supabase.auth.getSession();
    if (data.session === null) throw new ApiError('Authentication required.', 401);
    return transport.rpc<AuthUser, 'get_me'>('get_me');
  };

  return {
    register: async (payload: RegisterRequest): Promise<AuthUser> => {
      const { data, error } = await transport.supabase.auth.signUp({
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
        options: {
          data: {
            full_name: payload.full_name.trim(),
            ...(payload.terms_version
              ? {
                  terms_version: payload.terms_version,
                  terms_accepted_at: new Date().toISOString(),
                }
              : {}),
          },
        },
      });
      if (error) throw toAuthApiError(error);
      // Supabase answers an already-registered email with an obfuscated user
      // that has no identities (to avoid account enumeration).
      if (data.user?.identities?.length === 0) {
        throw new ApiError('That email is already registered.', 409);
      }
      return me();
    },

    login: async (payload: LoginRequest): Promise<AuthUser> => {
      const { error } = await transport.supabase.auth.signInWithPassword({
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
      });
      if (error) throw toAuthApiError(error);
      return me();
    },

    logout: async (): Promise<void> => {
      const { error } = await transport.supabase.auth.signOut();
      if (error) throw toAuthApiError(error);
    },

    me,

    /**
     * Emails a password-recovery link that returns to `redirectTo`. Resolves
     * the same whether or not the email has an account (no enumeration).
     */
    requestPasswordReset: async (email: string, redirectTo: string): Promise<void> => {
      const { error } = await transport.supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        { redirectTo },
      );
      if (error) throw toAuthApiError(error);
    },

    /** Opens the short-lived session a recovery link grants. */
    startPasswordRecovery: async (params: RecoveryParams): Promise<void> => {
      if ('code' in params) {
        // Browser clients exchange the code on load (detectSessionInUrl);
        // getSession waits for that. Exchange it here only if nobody did.
        const { data } = await transport.supabase.auth.getSession();
        if (data.session !== null) return;
        const { error } = await transport.supabase.auth.exchangeCodeForSession(params.code);
        if (error) throw toAuthApiError(error);
        return;
      }
      const { error } = await transport.supabase.auth.setSession(params);
      if (error) throw new ApiError(INVALID_RECOVERY_LINK, 401);
    },

    /** Sets a new password for the signed-in (or recovering) user. */
    updatePassword: async (password: string): Promise<AuthUser> => {
      const { error } = await transport.supabase.auth.updateUser({ password });
      if (error) throw toAuthApiError(error);
      return me();
    },
  };
}
