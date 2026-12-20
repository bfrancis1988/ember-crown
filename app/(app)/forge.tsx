// app/(app)/forge.tsx
// Phase 9 Session 2: Forge hub. Tabbed screen consolidating Summon and
// Craft into one route. The legacy /summon and /library?mode=craft routes
// stay live (kept simple by re-using the same SummonTab / CraftTab
// components) until Session 3 deprecation.

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useWalletAndCanSummon } from '../../src/hooks/useWalletAndCanSummon';
import { CurrencyBar } from '../../src/components/common/CurrencyBar';
import { EC, FONT } from '../../src/theme/ember';
import { SummonTab } from '../../src/components/forge/SummonTab';
import { CraftTab } from '../../src/components/forge/CraftTab';

type Tab = 'summon' | 'craft';

export default function ForgeScreen() {
  const { wallet, isLoading } = useWalletAndCanSummon();
  const [activeTab, setActiveTab] = useState<Tab>('summon');

  if (isLoading || !wallet) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.fullCenter}>
          <ActivityIndicator color="#d4a04a" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.topBar}>
        <Text style={styles.topBarTitle}>Forge</Text>
      </View>

      <View style={styles.walletStrip}>
        <CurrencyBar wallet={wallet} />
      </View>
      <View style={styles.tabBar}>
        <TabButton
          label="Summon"
          active={activeTab === 'summon'}
          onPress={() => setActiveTab('summon')}
        />
        <TabButton
          label="Craft"
          active={activeTab === 'craft'}
          onPress={() => setActiveTab('craft')}
        />
      </View>

      <View style={styles.tabContent}>
        {activeTab === 'summon' ? <SummonTab /> : <CraftTab mode="craft" />}
      </View>
    </SafeAreaView>
  );
}

// ─── TabButton ──────────────────────────────────────────────────────────

type TabButtonProps = {
  label: string;
  active: boolean;
  onPress: () => void;
};

function TabButton({ label, active, onPress }: TabButtonProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.tabButton,
        active && styles.tabButtonActive,
        pressed && !active && styles.tabButtonPressed,
      ]}
      onPress={onPress}
    >
      <Text style={[styles.tabButtonText, active && styles.tabButtonTextActive]}>
        {label}
      </Text>
      {active && <View style={styles.tabButtonIndicator} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  topBar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  topBarTitle: {
    color: EC.ink,
    fontFamily: FONT.displayHeavy,
    fontSize: 21,
    letterSpacing: 1,
  },
  walletStrip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  // Segmented Summon | Craft control (Dec 2026 redesign).
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 4,
    padding: 3,
    height: 40,
    borderRadius: 10,
    backgroundColor: EC.well,
    borderWidth: 1,
    borderColor: EC.panelLine,
  },
  tabButton: {
    flex: 1,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonActive: {
    backgroundColor: EC.goldBg,
  },
  tabButtonPressed: {
    opacity: 0.7,
  },
  tabButtonText: {
    color: EC.inkFaint,
    fontFamily: FONT.display,
    fontSize: 13,
    letterSpacing: 1,
  },
  tabButtonTextActive: {
    color: EC.goldSoft,
  },
  tabButtonIndicator: {
    display: 'none',
  },
  tabContent: {
    flex: 1,
  },
  fullCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
