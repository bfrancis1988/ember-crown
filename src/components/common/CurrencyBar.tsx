// src/components/common/CurrencyBar.tsx
// Dec 2026 screen redesign: the wallet as four drawn currency pills, shared by
// Home and the Forge (it replaces the "🪙 · 💎 · 🗝️ · ✨" text line). Tapping a
// pill explains what that currency is for and how to earn it.

import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { GameIcon, type GameIconName } from './GameIcon';
import { EC, FONT } from '../../theme/ember';

type Wallet = { coins: number; shards: number; keys: number; dust?: number };
type Key = 'coins' | 'shards' | 'keys' | 'dust';

const INFO: Record<Key, { name: string; icon: GameIconName; use: string; earn: string }> = {
  coins: {
    name: 'Coins',
    icon: 'coin',
    use: 'Spend on the Common Summon.',
    earn: 'Win matches, finish quests and events, and claim level rewards.',
  },
  shards: {
    name: 'Shards',
    icon: 'shard',
    use: 'Spend on the Rare Summon.',
    earn: 'Earned from matches and win streaks, quests, events and level rewards.',
  },
  keys: {
    name: 'Keys',
    icon: 'key',
    use: 'Spend on the Premium Summon, the best odds for Epic and Legendary cards.',
    earn: 'Rarer: quests, events, campaign bosses and level rewards.',
  },
  dust: {
    name: 'Dust',
    icon: 'dust',
    use: 'Craft the exact card you want in the Forge.',
    earn: 'Duplicate summons turn into Dust, and you can break down spare cards.',
  },
};

const ORDER: Key[] = ['coins', 'shards', 'keys', 'dust'];

export function CurrencyBar({ wallet }: { wallet: Wallet }) {
  const [open, setOpen] = useState<Key | null>(null);
  const info = open ? INFO[open] : null;

  return (
    <>
      <View style={styles.row}>
        {ORDER.map((k) => (
          <Pressable
            key={k}
            onPress={() => setOpen(k)}
            style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`${INFO[k].name}: ${wallet[k] ?? 0}. Tap for details.`}
          >
            <GameIcon name={INFO[k].icon} size={15} />
            <Text style={styles.amount}>{(wallet[k] ?? 0).toLocaleString()}</Text>
          </Pressable>
        ))}
      </View>

      <Modal visible={open !== null} transparent animationType="fade" onRequestClose={() => setOpen(null)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(null)}>
          {info && (
            <View style={styles.sheet}>
              <View style={styles.sheetHead}>
                <GameIcon name={info.icon} size={26} />
                <Text style={styles.sheetTitle}>{info.name}</Text>
              </View>
              <Text style={styles.sheetLabel}>WHAT IT'S FOR</Text>
              <Text style={styles.sheetBody}>{info.use}</Text>
              <Text style={styles.sheetLabel}>HOW TO EARN IT</Text>
              <Text style={styles.sheetBody}>{info.earn}</Text>
              <Pressable style={styles.okButton} onPress={() => setOpen(null)} accessibilityRole="button">
                <Text style={styles.okText}>Got it</Text>
              </Pressable>
            </View>
          )}
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  pill: {
    flex: 1,
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: 16,
    backgroundColor: EC.well,
    borderWidth: 1,
    borderColor: EC.panelLine,
  },
  pressed: { opacity: 0.7 },
  amount: { color: EC.ink, fontWeight: '700', fontSize: 13 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 28,
  },
  sheet: {
    backgroundColor: EC.panelSolid,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: EC.goldRim,
    padding: 18,
    gap: 6,
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  sheetTitle: { color: EC.ink, fontFamily: FONT.displayHeavy, fontSize: 20 },
  sheetLabel: { color: EC.goldDeep, fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2, marginTop: 6 },
  sheetBody: { color: EC.inkSoft, fontSize: 14, lineHeight: 20 },
  okButton: {
    marginTop: 14,
    height: 44,
    borderRadius: 10,
    backgroundColor: EC.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  okText: { color: '#1a1206', fontFamily: FONT.display, fontSize: 14 },
});
