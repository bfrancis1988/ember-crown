// Release 1.4.0 — Home banner for today's event and this week's event.
// Renders nothing while the event loops are switched off.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useEventProgress } from '../../hooks/useEventProgress';
import type { EventSlot } from '../../types/events';
import { EventProgressBar } from './EventProgressBar';

function SlotLine({ label, slot }: { label: string; slot: EventSlot }) {
  return (
    <View style={styles.slot}>
      <View style={styles.slotHeader}>
        <Text style={styles.slotLabel}>{label}</Text>
        <Text style={[styles.slotCount, slot.done && styles.slotDone]}>
          {slot.done ? '✓ Done' : `${slot.progress}/${slot.target}`}
        </Text>
      </View>
      <Text style={styles.slotName}>{slot.name}</Text>
      <Text style={styles.slotGoal} numberOfLines={1}>{slot.goal_text}</Text>
      <EventProgressBar progress={slot.progress} target={slot.target} done={slot.done} />
    </View>
  );
}

export function EventBanner() {
  const router = useRouter();
  const { progress, eventsOn } = useEventProgress();
  if (!progress || !eventsOn) return null;

  return (
    <Pressable
      onPress={() => router.push('/events')}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel="Open events"
    >
      {progress.special_event && (
        <Text style={styles.special}>✦ {progress.special_event.name}</Text>
      )}
      {progress.daily && <SlotLine label="Today" slot={progress.daily} />}
      {progress.weekly && <SlotLine label="This week" slot={progress.weekly} />}
      <Text style={styles.more}>All events ›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(20, 20, 26, 0.85)',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#3a2f1a',
    borderLeftWidth: 4,
    borderLeftColor: '#d4a04a',
    padding: 12,
    marginBottom: 18,
    gap: 10,
  },
  pressed: { opacity: 0.85 },
  special: {
    color: '#d4a04a',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  slot: { gap: 2 },
  slotHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  slotLabel: {
    color: '#888',
    fontSize: 11,
    letterSpacing: 1,
    textTransform: 'uppercase',
    fontWeight: '700',
  },
  slotCount: { color: '#bbb', fontSize: 12, fontWeight: '700' },
  slotDone: { color: '#5cd35c' },
  slotName: { color: '#fff', fontSize: 16, fontWeight: '700' },
  slotGoal: { color: '#bbb', fontSize: 13 },
  more: { color: '#d4a04a', fontSize: 12, fontWeight: '700', textAlign: 'right' },
});
