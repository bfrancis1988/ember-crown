// app/(app)/summon.tsx
// Dec 2026 screen review: the old standalone summon screen is retired. Summons
// live in the Forge tab; this route stays only so old links still land there.

import { Redirect } from 'expo-router';

export default function SummonScreen() {
  return <Redirect href="/forge" />;
}
