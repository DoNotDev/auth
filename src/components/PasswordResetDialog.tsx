'use client';
// packages/features/auth/src/components/PasswordResetDialog.tsx

/**
 * @fileoverview Password Reset Dialog
 * @description The dialog `PasswordResetCallback` loads on demand (with its form engine) once
 * a reset is detected. Zero-config overlay that auto-detects password reset callbacks from URL hash
 * fragments (Supabase) or query params (Firebase) and renders a full-screen Dialog.
 *
 * Mount once in your app (layout/provider level). It watches:
 * 1. URL hash: #error_code=otp_expired (Supabase expired token)
 * 2. URL hash: #type=recovery (Supabase valid token → PASSWORD_RECOVERY event)
 * 3. Store: passwordResetPending (set by Supabase provider on PASSWORD_RECOVERY)
 * 4. URL query: ?oobCode=xxx&mode=resetPassword (Firebase)
 *
 * Renders nothing when inactive. Full-screen Dialog when triggered.
 *
 * @version 0.2.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm, Controller, useWatch } from 'react-hook-form';

import {
  Alert,
  ALERT_VARIANT,
  Button,
  BUTTON_VARIANT,
  Dialog,
  FieldMessage,
  fieldMessageAria,
  PasswordInput,
  Spinner,
  Stack,
  Text,
} from '@donotdev/components';
import { useTranslation } from '@donotdev/core';

import { useAuthStore } from '../AuthStore';
import { isBreachedPassword } from '../emailAuth/rules';
import { useAuth } from '../useAuth';
import { PasswordStrengthIndicator } from './PasswordStrengthIndicator';
import type { DetectedReset } from './passwordResetDetection';

type ResetState =
  | 'idle' // No reset in progress - render nothing
  | 'loading' // Verifying code / checking state
  | 'ready' // Show password form
  | 'success' // Password updated
  | 'expired' // Token expired
  | 'invalid'; // Token invalid or already used

interface FormData {
  password: string;
  confirmPassword: string;
}

// =============================================================================
// Component
// =============================================================================

/**
 * PasswordResetDialog - the reset overlay, loaded by `PasswordResetCallback` when a reset
 * is detected (URL callback or store `passwordResetPending`).
 *
 * @component
 * @param detected - The URL callback `PasswordResetCallback` read on mount (`type: null`: none)
 * @version 0.3.0
 */
export default function PasswordResetDialog({
  detected: urlReset,
}: {
  detected: DetectedReset;
}) {
  const { t } = useTranslation('auth');
  const passwordResetPending = useAuth('passwordResetPending');
  const verifyPasswordResetCode = useAuth('verifyPasswordResetCode');
  const confirmPasswordReset = useAuth('confirmPasswordReset');
  const updatePassword = useAuth('updatePassword');
  const signInWithEmail = useAuth('signInWithEmail');

  const [resetState, setResetState] = useState<ResetState>('idle');
  const [resetEmail, setResetEmail] = useState<string | null>(null);
  const [resetCode, setResetCode] = useState<string | null>(null);
  const [isFirebaseFlow, setIsFirebaseFlow] = useState(false);
  const [errorDescription, setErrorDescription] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<FormData>({
    mode: 'onChange',
    defaultValues: { password: '', confirmPassword: '' },
  });

  const passwordValue = useWatch({ control, name: 'password' });
  // The URL callback is read once: after the dialog closes it must not reopen
  const urlResetConsumed = useRef(false);

  // Detect on mount + when passwordResetPending changes
  useEffect(() => {
    // Already active, don't re-detect
    if (resetState !== 'idle') return;

    const detected: DetectedReset = urlResetConsumed.current
      ? { type: null }
      : urlReset;
    urlResetConsumed.current = true;

    if (detected.type === 'supabase_error') {
      if (detected.errorCode === 'otp_expired') {
        setResetState('expired');
      } else {
        setErrorDescription(detected.errorDescription || null);
        setResetState('invalid');
      }
      return;
    }

    if (detected.type === 'firebase' && detected.oobCode) {
      setIsFirebaseFlow(true);
      setResetCode(detected.oobCode);
      setResetState('loading');
      verifyPasswordResetCode(detected.oobCode).then((email) => {
        if (email) {
          setResetEmail(email);
          setResetState('ready');
        } else {
          setResetState('expired');
        }
      });
      return;
    }

    // Supabase: PASSWORD_RECOVERY event already fired → store has passwordResetPending
    if (passwordResetPending) {
      setResetState('ready');
    }
  }, [passwordResetPending, resetState, urlReset, verifyPasswordResetCode]);

  const handlePasswordReset = useCallback(
    async (data: FormData) => {
      try {
        if (isFirebaseFlow && resetCode) {
          await confirmPasswordReset(resetCode, data.password);
          if (resetEmail) {
            try {
              await signInWithEmail(resetEmail, data.password);
            } catch {
              // Sign-in failed - still show success
            }
          }
        } else {
          // Supabase: user authenticated via recovery token, just update password
          await updatePassword(data.password);
          useAuthStore.getState().setPasswordResetPending(false);
        }
        // Password updated. User is already authenticated (Supabase recovery session).
        // Just close the dialog - the existing redirect guard (useRedirectGuard)
        // handles navigation based on app config.
        setResetState('idle');
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.includes('expired') || msg.includes('EXPIRED')) {
          setResetState('expired');
        } else {
          setError('root', {
            message: t('resetPassword.error'),
          });
        }
      }
    },
    [
      isFirebaseFlow,
      resetCode,
      resetEmail,
      confirmPasswordReset,
      updatePassword,
      signInWithEmail,
      setError,
      t,
    ]
  );

  const handleDismiss = useCallback(() => {
    setResetState('idle');
    setResetEmail(null);
    setResetCode(null);
    setErrorDescription(null);
    useAuthStore.getState().setPasswordResetPending(false);
    // Clean URL
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  // Render nothing when idle
  if (resetState === 'idle') return null;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) handleDismiss();
      }}
      style={{ maxWidth: 'min(28rem, 90vw)' }}
      title={
        resetState === 'success'
          ? t('resetPassword.success_title')
          : resetState === 'expired' || resetState === 'invalid'
            ? t('resetPassword.expired_title')
            : resetState === 'loading'
              ? t('resetPassword.verifying')
              : t('resetPassword.title')
      }
      showClose
    >
      {/* Loading */}
      {resetState === 'loading' && (
        <Stack align="center" justify="center">
          <Spinner />
          <Text level="body" variant="muted">
            {t('resetPassword.verifying')}
          </Text>
        </Stack>
      )}

      {/* Expired / Invalid */}
      {(resetState === 'expired' || resetState === 'invalid') && (
        <Stack>
          <Alert
            variant={ALERT_VARIANT.WARNING}
            description={
              resetState === 'expired'
                ? t('resetPassword.expired_description')
                : errorDescription || t('resetPassword.invalid_description')
            }
          />
          <Button
            variant={BUTTON_VARIANT.PRIMARY}
            onClick={handleDismiss}
            fullWidth
          >
            {t('resetPassword.back_to_signin')}
          </Button>
        </Stack>
      )}

      {/* Success */}
      {resetState === 'success' && (
        <Stack>
          <Alert
            variant={ALERT_VARIANT.SUCCESS}
            description={t('resetPassword.success_description')}
          />
          <Button
            variant={BUTTON_VARIANT.PRIMARY}
            onClick={handleDismiss}
            fullWidth
          >
            {t('resetPassword.continue')}
          </Button>
        </Stack>
      )}

      {/* Ready - new password form */}
      {resetState === 'ready' && (
        <form onSubmit={handleSubmit(handlePasswordReset)} noValidate>
          <Stack>
            {resetEmail && (
              <Text level="small" variant="muted">
                {t('resetPassword.for_email', { email: resetEmail })}
              </Text>
            )}

            {errors.root && (
              <Alert
                variant={ALERT_VARIANT.ERROR}
                description={errors.root.message}
              />
            )}

            <Controller
              name="password"
              control={control}
              rules={{
                required: t('passwordRequired'),
                minLength: {
                  value: 8,
                  message: t('passwordMinLength', {
                    count: 8,
                  }),
                },
                validate: {
                  uppercase: (v) =>
                    !v || /[A-Z]/.test(v) || t('passwordRequirement.uppercase'),
                  lowercase: (v) =>
                    !v || /[a-z]/.test(v) || t('passwordRequirement.lowercase'),
                  number: (v) =>
                    !v || /[0-9]/.test(v) || t('passwordRequirement.number'),
                  special: (v) =>
                    !v ||
                    /[^a-zA-Z0-9]/.test(v) ||
                    t('passwordRequirement.special'),
                  breached: async (v) => {
                    if (!v || v.length < 8) return true;
                    const isBreached = await isBreachedPassword(v);
                    return !isBreached || t('errors.breached_password');
                  },
                },
              }}
              render={({ field }) => (
                <Stack gap="tight">
                  <PasswordInput
                    {...field}
                    label={t('resetPassword.new_password')}
                    placeholder={t('passwordPlaceholder')}
                    autoComplete="new-password"
                    disabled={isSubmitting}
                    {...fieldMessageAria({
                      id: 'reset-password-error',
                      error: errors.password?.message,
                    })}
                    className="dndev-w-full"
                    data-variant={errors.password ? 'destructive' : undefined}
                  />
                  <FieldMessage
                    id="reset-password-error"
                    error={errors.password?.message}
                  />
                </Stack>
              )}
            />

            <Controller
              name="confirmPassword"
              control={control}
              rules={{
                required: t('confirmPasswordRequired'),
                validate: (v) =>
                  v === getValues('password') || t('confirmPasswordMismatch'),
              }}
              render={({ field }) => (
                <Stack gap="tight">
                  <PasswordInput
                    {...field}
                    label={t('confirmPassword')}
                    placeholder={t('confirmPasswordPlaceholder')}
                    autoComplete="new-password"
                    disabled={isSubmitting}
                    {...fieldMessageAria({
                      id: 'reset-confirm-error',
                      error: errors.confirmPassword?.message,
                    })}
                    className="dndev-w-full"
                    data-variant={
                      errors.confirmPassword ? 'destructive' : undefined
                    }
                  />
                  <FieldMessage
                    id="reset-confirm-error"
                    error={errors.confirmPassword?.message}
                  />
                </Stack>
              )}
            />

            {passwordValue && (
              <PasswordStrengthIndicator
                password={passwordValue}
                minLength={8}
                showRequirements
              />
            )}

            <Button
              type="submit"
              variant={BUTTON_VARIANT.PRIMARY}
              disabled={isSubmitting}
              fullWidth
            >
              {isSubmitting ? t('loading') : t('resetPassword.submit')}
            </Button>
          </Stack>
        </form>
      )}
    </Dialog>
  );
}
