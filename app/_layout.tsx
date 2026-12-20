import { useCallback, useEffect, useRef, useState } from 'react';
import { Stack } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, Cinzel_700Bold, Cinzel_800ExtraBold } from '@expo-google-fonts/cinzel';
import {
  SafeAreaProvider,
  initialWindowMetrics,
} from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../src/contexts/AuthContext';
import { SaveProgressProvider } from '../src/contexts/SaveProgressContext';
import { GlobalBackground } from '../src/components/navigation/GlobalBackground';
import { BrandSplash } from '../src/components/navigation/BrandSplash';
import { usePlayerProfile } from '../src/hooks/usePlayerProfile';
import { initAdMob } from '../src/lib/admob';
import { initObservability, setObservabilityUser } from '../src/lib/observability';
import { configureGoogleSignin } from '../src/lib/googleSignin';

SplashScreen.preventAutoHideAsync();

// Force-hide the native splash before Android's ~5s ANR threshold even if auth
// never resolves (e.g. network-restricted devices). Without this, a stalled
// onAuthStateChanged left the splash up and tripped an ANR in onCreate.
const SPLASH_FAILSAFE_MS = 4000;

function RootLayoutNav() {
  const { user, isLoading: authLoading } = useAuth();
  const { profile, isLoading: profileLoading } = usePlayerProfile();
  const splashHidden = useRef(false);
  const [appReady, setAppReady] = useState(false);
  // Dec 2026 redesign: Cinzel for display text. Bundled with the app; the
  // splash waits for it (the failsafe still fires if it never loads).
  const [fontsLoaded, fontError] = useFonts({ Cinzel_700Bold, Cinzel_800ExtraBold });
  const fontsDone = fontsLoaded || fontError != null;

  const hideSplash = useCallback(() => {
    if (splashHidden.current) return;
    splashHidden.current = true;
    // The full-screen BrandSplash is already drawn underneath, so hiding the
    // native splash shows the title art, which then fades out on appReady.
    SplashScreen.hideAsync().catch(() => {});
    setAppReady(true);
  }, []);

  useEffect(() => {
    initAdMob().catch((err) => console.warn('AdMob init failed:', err));
    initObservability().catch((err) => console.warn('Observability init failed:', err));
    // Native module — guarded so a not-yet-rebuilt client warns instead of crashing.
    try {
      configureGoogleSignin();
    } catch (err) {
      console.warn('Google Sign-In config failed:', err);
    }
  }, []);

  useEffect(() => {
    setObservabilityUser(user?.uid ?? null);
  }, [user]);

  useEffect(() => {
    const timer = setTimeout(hideSplash, SPLASH_FAILSAFE_MS);
    return () => clearTimeout(timer);
  }, [hideSplash]);

  useEffect(() => {
    if (authLoading || !fontsDone) return;
    if (user && (profileLoading || !profile)) return;
    hideSplash();
  }, [authLoading, fontsDone, user, profileLoading, profile, hideSplash]);

  // One BrandSplash instance for the whole start-up, so it doesn't remount
  // (and restart its timer) when auth finishes loading.
  return (
    <>
      {authLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#fff" />
        </View>
      ) : (
        <SaveProgressProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: 'transparent' },
            }}
          />
        </SaveProgressProvider>
      )}
      <BrandSplash ready={appReady} />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <AuthProvider>
        <View style={styles.root}>
          <GlobalBackground />
          <RootLayoutNav />
        </View>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});