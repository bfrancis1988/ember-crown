// src/lib/accountDeletion.ts
// Shared state and rules for in-app account deletion.

export type DeleteConfirmMethod = 'password' | 'google' | 'apple' | 'typed';

/**
 * How a player proves it's them before deleting. Guests have no sign-in to
 * repeat, so they type DELETE instead.
 */
export function deleteConfirmMethod(
  providerIds: readonly string[],
  os: string,
): DeleteConfirmMethod {
  if (providerIds.includes('password')) return 'password';
  if (providerIds.includes('apple.com') && os === 'ios') return 'apple';
  if (providerIds.includes('google.com')) return 'google';
  return 'typed';
}

// While the server deletes the profile, usePlayerProfile's listener sees it
// vanish and would create a fresh one for the account being deleted.
let deletionInProgress = false;

export function setAccountDeletionInProgress(value: boolean): void {
  deletionInProgress = value;
}

export function isAccountDeletionInProgress(): boolean {
  return deletionInProgress;
}
