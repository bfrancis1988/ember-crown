// Release 1.4.0 — Home banner for the daily goals and weekly events: how many
// are done, and the one closest to finishing.
// Renders nothing while the event loops are switched off.
//
// Dec 2026 redesign: made to stand out (Brad: "it needs to stick out"). An
// ember-framed card with a glowing EVENTS header, the holiday event in large
// display type, today's and this week's goals with progress, and an Open
// Events button.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useEventProgress } from '../../hooks/useEventProgress';
import type { EventSlot } from '../../types/events';
import { EventProgressBar } from './EventProgressBar';
import { GameIcon } from '../common/GameIcon';
import { EC, FONT } from '../../theme/ember';

function SlotLine({ label, slots }: { label: string; slots: EventSlot[] }) {
  if (slots.length === 0) return null;
  const done = slots.filter((s) => s.done).length;
  const open = slots.filter((s) => !s.done);
  const slot = open.reduce(
    (best, s) => (s.progress / s.target > best.progress / best.target ? s : best),
    open[0] ?? slots[0],
  );
  return (
    <View style={styles.slot}>
      <View style={styles.slotHeader}>
        <Text style={styles.slotLabel}>{`${label} · ${done} OF ${slots.length} DONE`}</Text>
        <Text style={[styles.slotCount, slot.done && styles.slotDone]}>
          {slot.done ? 'Done' : `${slot.progress}/${slot.target}`}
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

  const special = progress.special_event;

  return (
    <Pressable
      onPress={() => router.push('/events')}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Events${special ? `: ${special.name}` : ''}. Open events.`}
    >
      <View style={styles.header}>
        <GameIcon name="crown" size={16} color={EC.emberSoft} />
        <Text style={styles.headerText}>EVENTS</Text>
        <View style={styles.livePill}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>LIVE</Text>
        </View>
      </View>

      {special && (
        <View style={styles.specialBlock}>
          <Text style={styles.specialName}>{special.name}</Text>
          <Text style={styles.specialBlurb} numberOfLines={2}>{special.blurb}</Text>
        </View>
      )}

      <SlotLine label="DAILY" slots={progress.dailies} />
      <SlotLine label="WEEKLY" slots={progress.weeklies} />

      <View style={styles.cta}>
        <Text style={styles.ctaText}>Open Events</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(42,16,10,0.92)',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: EC.ember,
    padding: 14,
    gap: 10,
    shadowColor: EC.ember,
    shadowOpacity: 0.55,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  pressed: { opacity: 0.88 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerText: {
    color: EC.emberSoft,
    fontFamily: FONT.displayHeavy,
    fontSize: 13,
    letterSpacing: 2,
  },
  livePill: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: 'rgba(224,86,58,0.18)',
    borderWidth: 1,
    borderColor: EC.ember,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#ff8a4c' },
  liveText: { color: '#ffd2c2', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  specialBlock: { gap: 2 },
  specialName: { color: '#fff3ec', fontFamily: FONT.displayHeavy, fontSize: 22 },
  specialBlurb: { color: '#f0cfc4', fontSize: 13, lineHeight: 18 },
  slot: {
    gap: 2,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(10,8,12,0.55)',
    borderWidth: 1,
    borderColor: '#5a2a18',
  },
  slotHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  slotLabel: { color: '#e8a090', fontSize: 10.5, letterSpacing: 1.2, fontWeight: '800' },
  slotCount: { color: EC.inkSoft, fontSize: 12, fontWeight: '700' },
  slotDone: { color: EC.green },
  slotName: { color: EC.ink, fontFamily: FONT.display, fontSize: 15 },
  slotGoal: { color: EC.inkMuted, fontSize: 12.5 },
  cta: {
    height: 42,
    borderRadius: 10,
    backgroundColor: EC.emberDeep,
    borderWidth: 1,
    borderColor: EC.emberRim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: { color: '#fff3ec', fontFamily: FONT.displayHeavy, fontSize: 14, letterSpacing: 1 },
});
