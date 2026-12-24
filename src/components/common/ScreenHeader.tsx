// src/components/common/ScreenHeader.tsx
// Release 1.4.1: one header for inner screens (Campaign, Events, Quests):
// drawn back arrow, gold Cinzel title, gold rule underneath.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GameIcon } from './GameIcon';
import { EC, FONT } from '../../theme/ember';

type Props = { title: string; onBack: () => void };

export function ScreenHeader({ title, onBack }: Props) {
  return (
    <View style={styles.bar}>
      <Pressable
        onPress={onBack}
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <GameIcon name="back" size={20} color={EC.goldSoft} strokeWidth={2.2} />
      </Pressable>
      <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.spacer} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: EC.goldRim,
    backgroundColor: 'rgba(10,8,12,0.55)',
  },
  back: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: EC.goldRim,
    backgroundColor: EC.well,
  },
  pressed: { opacity: 0.7 },
  title: {
    flex: 1,
    color: EC.goldSoft,
    fontFamily: FONT.displayHeavy,
    fontSize: 18,
    letterSpacing: 1,
    textAlign: 'center',
  },
  spacer: { width: 38 },
});
