# @donotdev/auth

## 0.5.0

### Minor Changes

- `useAuth('listOAuthGrants')` and `useAuth('revokeOAuthGrant')`: the agents a user allowed to act for them, and disconnecting one (providers with `AuthProvider.listOAuthGrants`: Supabase).

## 0.2.0 – 0.4.2

Shipped across 0.2.0 to 0.4.2; not split by release at the time.

### Minor Changes

- **`EmailPasswordForm` `onSignUp`** (S11b): the sign-in view's "create an account" link calls it (the app's own sign-up) instead of switching to the built-in sign-up view.

- **`EmailPasswordForm` `resetConfirmation`** (`'toast'` default, `'inline'`): confirms a password reset request in the form instead of a toast.

## 0.1.43

### Patch Changes

- `PasswordResetCallback` is a light gate: it detects a reset (URL hash, query or `passwordResetPending`) and only then loads the dialog and its form engine (`PasswordResetDialog`, react-hook-form) with `preloadableLazy`. The framework mounts it on every page, so react-hook-form shipped in every first load. Same props and behaviour; detection in `passwordResetDetection.ts`.
- a4c57d7: bugfixes and performance upgrades
- Updated dependencies [6b68659]
- Updated dependencies [98d641c]
- Updated dependencies [a4c57d7]
- Updated dependencies [2b8210a]
  - @donotdev/supabase@0.1.43
  - @donotdev/core@0.1.43
  - @donotdev/components@0.1.44
  - @donotdev/firebase@0.1.43
