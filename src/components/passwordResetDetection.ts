// packages/features/auth/src/components/passwordResetDetection.ts

/**
 * @fileoverview Password reset detection
 * @description Reads a password reset callback from the URL: hash fragments (Supabase:
 * `#error_code=…`, `#type=recovery`) or query params (Firebase: `?oobCode=…&mode=resetPassword`).
 * Light on purpose: `PasswordResetCallback` runs it on every page and loads the dialog
 * (and its form engine) only when a reset is detected.
 *
 * @version 0.1.0
 * @since 0.4.3
 * @author AMBROISE PARK Consulting
 */

/** A reset callback found in the URL (`type: null`: none). */
export interface DetectedReset {
  type: 'supabase_error' | 'supabase_recovery' | 'firebase' | null;
  errorCode?: string;
  errorDescription?: string;
  oobCode?: string;
}

/** Reads (and clears from the hash) a reset callback in the current URL. */
export function detectResetFromUrl(): DetectedReset {
  if (typeof window === 'undefined') return { type: null };

  const hash = window.location.hash.slice(1); // remove #
  if (hash) {
    const params = new URLSearchParams(hash);

    // Supabase error: #error=access_denied&error_code=otp_expired&error_description=...
    const errorCode = params.get('error_code');
    if (errorCode) {
      const result: DetectedReset = {
        type: 'supabase_error',
        errorCode,
        errorDescription:
          params.get('error_description')?.replace(/\+/g, ' ') || undefined,
      };
      // Clean hash
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search
      );
      return result;
    }

    // Supabase valid recovery: #access_token=xxx&type=recovery
    // (Supabase JS client auto-handles this and fires PASSWORD_RECOVERY event,
    //  which sets passwordResetPending in the store. We just detect it here as fallback.)
    if (params.get('type') === 'recovery') {
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search
      );
      return { type: 'supabase_recovery' };
    }
  }

  // Firebase: ?oobCode=xxx&mode=resetPassword
  const query = new URLSearchParams(window.location.search);
  const oobCode = query.get('oobCode');
  if (oobCode && query.get('mode') === 'resetPassword') {
    return { type: 'firebase', oobCode };
  }

  return { type: null };
}
