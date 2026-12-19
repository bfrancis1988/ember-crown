// src/components/navigation/BrandSplash.tsx
// Full-screen Ember Crown title art shown while the app starts.
//
// Why: Android 12+ draws the system splash as one small icon in a circle, so
// the tall title poster we used as the native splash image was shrunk to a
// postage stamp ("the splash screen is tiny"). The native splash now shows
// the crown icon only, and this overlay shows the full poster edge to edge
// until auth and the profile have loaded, then fades out.

import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { Image as ExpoImage } from 'expo-image';

const MIN_VISIBLE_MS = 1200;
const FADE_MS = 400;

export function BrandSplash({ ready }: { ready: boolean }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const mountedAt = useRef(Date.now());
  const [gone, setGone] = useState(false);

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
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#0a0a0f', zIndex: 1000, elevation: 1000 },
});
