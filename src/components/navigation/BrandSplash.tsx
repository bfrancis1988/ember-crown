// src/components/navigation/BrandSplash.tsx
// Full-screen Ember Crown title art shown while the app starts.
//
// Why: Android 12+ draws the system splash as one small icon in a circle, so
// the tall title poster we used as the native splash image was shrunk to a
// postage stamp ("the splash screen is tiny"). The native splash now shows
// the crown icon only, and this overlay shows the full poster edge to edge
// until auth and the profile have loaded, then fades out. A slow start adds a
// "Loading…" line in the empty floor of the art, so it doesn't look frozen.

import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { EC } from '../../theme/ember';

const MIN_VISIBLE_MS = 1200;
const FADE_MS = 400;
const LOADING_LINE_AFTER_MS = 1500;

type Props = {
  ready: boolean;
  /** The poster is drawn (or failed to load): safe to hide the native splash. */
  onPosterShown: () => void;
};

export function BrandSplash({ ready, onPosterShown }: Props) {
  const opacity = useRef(new Animated.Value(1)).current;
  const mountedAt = useRef(Date.now());
  const [gone, setGone] = useState(false);
  const [showLoading, setShowLoading] = useState(false);

  // Once the line is up it stays through the fade; it never pops in during it.
  useEffect(() => {
    if (ready) return;
    const wait = Math.max(0, LOADING_LINE_AFTER_MS - (Date.now() - mountedAt.current));
    const timer = setTimeout(() => setShowLoading(true), wait);
    return () => clearTimeout(timer);
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const wait = Math.max(0, MIN_VISIBLE_MS - (Date.now() - mountedAt.current));
    const timer = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: FADE_MS,
        useNativeDriver: true,
      }).start(() => setGone(true));
    }, wait);
    return () => clearTimeout(timer);
  }, [ready, opacity]);

  if (gone) return null;

  return (
    <Animated.View
      pointerEvents={ready ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, styles.root, { opacity }]}
    >
      <ExpoImage
        source={require('../../../assets/splash-icon.png')}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        contentPosition="top"
        onDisplay={onPosterShown}
        onError={onPosterShown}
      />
      {showLoading && (
        <View
          style={styles.loading}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Loading"
        >
          <ActivityIndicator size="small" color={EC.gold} />
          {/* System font: Cinzel may be one of the things still loading. */}
          <Text style={styles.loadingText}>Loading…</Text>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#0a0a0f', zIndex: 1000, elevation: 1000 },
  loading: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: '10%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    color: EC.ink,
    fontSize: 16,
    textShadowColor: '#000',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
});
