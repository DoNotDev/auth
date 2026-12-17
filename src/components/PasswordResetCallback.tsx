'use client';
// packages/features/auth/src/components/PasswordResetCallback.tsx

/**
 * @fileoverview Password Reset Overlay
 * @description Zero-config overlay for password reset callbacks. Mounted on every page by the
 * framework (NextJsAppProviders, Vite RootLayout), so it stays light: it detects a reset from the
 * URL hash (Supabase), the query (Firebase) or the store (`passwordResetPending`, Supabase
 * PASSWORD_RECOVERY) and only then loads the dialog and its form engine (`PasswordResetDialog`,
 * react-hook-form), which never ship in a page's first load.
 *
 * @version 0.3.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */

import { Suspense, useEffect, useState } from 'react';

import { preloadableLazy } from '@donotdev/components';

import { useAuth } from '../useAuth';
import { detectResetFromUrl } from './passwordResetDetection';
import type { DetectedReset } from './passwordResetDetection';

const PasswordResetDialog = preloadableLazy(() => import('./PasswordResetDialog'));

/**
 * PasswordResetCallback - Zero-config overlay
 *
 * Mount once at layout/provider level. Renders nothing until a password reset callback is
 * detected (URL hash, store state, or query params); then loads and shows the full-screen
 * reset Dialog.
 *
 * @component
 * @version 0.3.0
 */
export function PasswordResetCallback() {
  const passwordResetPending = useAuth('passwordResetPending');
  const [urlReset, setUrlReset] = useState<DetectedReset | null>(null);

  // Read the URL once, after hydration (the server has no URL hash)
  useEffect(() => {
    const detected = detectResetFromUrl();
    if (detected.type) setUrlReset(detected);
  }, []);

  if (!urlReset && !passwordResetPending) return null;
  return (
    <Suspense fallback={null}>
      <PasswordResetDialog detected={urlReset ?? { type: null }} />
    </Suspense>
  );
}
