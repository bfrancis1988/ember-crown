// src/contexts/AuthContext.tsx
// Auth state provider. Subscribes to Firebase auth changes and exposes
// sign-in / sign-up / sign-out methods to the rest of the app.

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import {
  onAuthStateChanged,
  onIdTokenChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  EmailAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  linkWithCredential,
  signInWithCredential,
  reauthenticateWithCredential,
  getAdditionalUserInfo,
  AuthCredential,
  signOut as firebaseSignOut,
  User,
} from 'firebase/auth';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { auth } from '../lib/firebase';
import { GoogleSignin } from '../lib/googleSignin';

type AuthContextValue = {
  user: User | null;
  isAnonymous: boolean;
  isLoading: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<void>;
  signInAsGuest: () => Promise<void>;
  signInWithGoogle: () => Promise<{ cancelled: boolean; isNewUser: boolean }>;
  signInWithApple: () => Promise<{ cancelled: boolean; isNewUser: boolean }>;
  upgradeAnonymousWithGoogle: () => Promise<{ cancelled: boolean }>;
  upgradeAnonymousWithApple: () => Promise<{ cancelled: boolean }>;
  upgradeAnonymousAccount: (email: string, password: string) => Promise<void>;
  reauthenticate: (
    method: 'password' | 'google' | 'apple',
    password?: string,
  ) => Promise<{ cancelled: boolean }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Two listeners:
    //  - onAuthStateChanged fires on sign-in / sign-out and clears the initial
    //    isLoading state once Firebase has resolved the persisted session.
    //  - onIdTokenChanged fires whenever the ID token refreshes — critically,
    //    after linkWithCredential, when an anonymous user upgrades to a
    //    permanent account. onAuthStateChanged does not reliably fire on
    //    in-place mutations of the existing User, so without this second
    //    listener isAnonymous can stay `true` until the next cold launch.
    const unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setIsLoading(false);
    });
    const unsubToken = onIdTokenChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
    });
    return () => {
      unsubAuth();
      unsubToken();
    };
  }, []);

  const signInWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const signUpWithEmail = async (email: string, password: string) => {
    await createUserWithEmailAndPassword(auth, email, password);
  };

  const signInAsGuest = async () => {
    await signInAnonymously(auth);
  };

  // Runs the native Google picker and returns a Firebase credential, or null if
  // the user cancelled. Shared by sign-in and the guest-account upgrade.
  const getGoogleCredential = async (): Promise<AuthCredential | null> => {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (response.type !== 'success') return null;
    const idToken = response.data.idToken;
    if (!idToken) {
      throw new Error('Google sign-in did not return an ID token.');
    }
    return GoogleAuthProvider.credential(idToken);
  };

  // Native Google picker → Firebase credential. The signed-in user flows through
  // the same onAuthStateChanged listener below, so a brand-new account gets a
  // profile + onboarding via usePlayerProfile, exactly like an email signup.
  const signInWithGoogle = async (): Promise<{ cancelled: boolean; isNewUser: boolean }> => {
    const credential = await getGoogleCredential();
    if (!credential) return { cancelled: true, isNewUser: false };
    const result = await signInWithCredential(auth, credential);
    const isNewUser = getAdditionalUserInfo(result)?.isNewUser ?? false;
    return { cancelled: false, isNewUser };
  };

  // Runs the native Apple sign-in sheet and returns a Firebase credential, or
  // null if the user dismissed the sheet. Shared by sign-in and the guest
  // upgrade — mirrors getGoogleCredential. iOS-only: callers gate the UI on
  // Platform.OS === 'ios', so this is never reached on Android.
  //
  // Nonce flow (replay protection, required by Firebase for Apple): we generate
  // a random raw nonce, send its SHA-256 hash to Apple (embedded in the returned
  // identity token), and hand the RAW nonce to OAuthProvider.credential so
  // Firebase can re-hash and verify it against the token.
  //
  // Apple returns the user's full name ONLY on the first authorization. We
  // deliberately ignore it: profile creation in usePlayerProfile hardcodes the
  // username ('Guest_Commander'), exactly as the Google path does, so there is
  // no first-time-only name to capture or persist.
  const getAppleCredential = async (): Promise<AuthCredential | null> => {
    const rawNonce = Crypto.randomUUID();
    const hashedNonce = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      rawNonce,
    );
    let appleCredential: AppleAuthentication.AppleAuthenticationCredential;
    try {
      appleCredential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashedNonce,
      });
    } catch (err: unknown) {
      // User dismissed the Apple sheet — treat as a cancel, not an error,
      // matching the Google path's null return.
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code: unknown }).code === 'ERR_REQUEST_CANCELED'
      ) {
        return null;
      }
      throw err;
    }
    const idToken = appleCredential.identityToken;
    if (!idToken) {
      throw new Error('Apple sign-in did not return an identity token.');
    }
    return new OAuthProvider('apple.com').credential({ idToken, rawNonce });
  };

  // Native Apple sheet → Firebase credential. Flows through the same
  // onAuthStateChanged listener as every other sign-in, so a new account gets a
  // profile + onboarding via usePlayerProfile. Mirrors signInWithGoogle.
  const signInWithApple = async (): Promise<{ cancelled: boolean; isNewUser: boolean }> => {
    const credential = await getAppleCredential();
    if (!credential) return { cancelled: true, isNewUser: false };
    const result = await signInWithCredential(auth, credential);
    const isNewUser = getAdditionalUserInfo(result)?.isNewUser ?? false;
    return { cancelled: false, isNewUser };
  };

  // Links a Google credential onto the current anonymous user, preserving the
  // guest's UID and all their progress — mirrors upgradeAnonymousAccount. Throws
  // auth/credential-already-in-use if that Google account is already attached to
  // a different account, for the caller to map to a UI message.
  const upgradeAnonymousWithGoogle = async (): Promise<{ cancelled: boolean }> => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('No signed-in user to upgrade.');
    }
    const credential = await getGoogleCredential();
    if (!credential) return { cancelled: true };
    await linkWithCredential(currentUser, credential);
    return { cancelled: false };
  };

  // Links an Apple credential onto the current anonymous user, preserving the
  // guest's UID and all their progress — mirrors upgradeAnonymousWithGoogle.
  // Throws auth/credential-already-in-use if that Apple account is already
  // attached to a different account, for the caller to map to a UI message.
  const upgradeAnonymousWithApple = async (): Promise<{ cancelled: boolean }> => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('No signed-in user to upgrade.');
    }
    const credential = await getAppleCredential();
    if (!credential) return { cancelled: true };
    await linkWithCredential(currentUser, credential);
    return { cancelled: false };
  };

  // Upgrades the current anonymous user to a permanent email/password account
  // by linking the credential to the existing UID. This preserves all
  // Firestore data keyed on the UID — wallet, inventory, decks, progress.
  // Throws Firebase auth errors (e.g. auth/email-already-in-use,
  // auth/weak-password) for the caller to map to UI messages.
  const upgradeAnonymousAccount = async (email: string, password: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('No signed-in user to upgrade.');
    }
    const credential = EmailAuthProvider.credential(email, password);
    await linkWithCredential(currentUser, credential);
  };

  // Confirms the current player's identity again before a sensitive action
  // (account deletion). Throws auth/user-mismatch if they pick a different
  // Google or Apple account, for the caller to map to a UI message.
  const reauthenticate = async (
    method: 'password' | 'google' | 'apple',
    password?: string,
  ): Promise<{ cancelled: boolean }> => {
    const currentUser: User | null = auth.currentUser;
    if (!currentUser) {
      throw new Error('No signed-in user.');
    }
    let credential: AuthCredential | null;
    if (method === 'password') {
      if (!currentUser.email) throw new Error('This account has no email.');
      credential = EmailAuthProvider.credential(currentUser.email, password ?? '');
    } else {
      credential = method === 'google' ? await getGoogleCredential() : await getAppleCredential();
    }
    if (!credential) return { cancelled: true };
    await reauthenticateWithCredential(currentUser, credential);
    return { cancelled: false };
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  const value: AuthContextValue = {
    user,
    isAnonymous: user?.isAnonymous ?? false,
    isLoading,
    signInWithEmail,
    signUpWithEmail,
    signInAsGuest,
    signInWithGoogle,
    signInWithApple,
    upgradeAnonymousWithGoogle,
    upgradeAnonymousWithApple,
    upgradeAnonymousAccount,
    reauthenticate,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}