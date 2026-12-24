// src/components/common/GameIcon.tsx
// Dec 2026 screen redesign: one drawn icon set in place of emoji. Emoji look
// different on every phone and clash with the dark-fantasy art; these are
// simple stroke drawings that take the text colour.

import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

export type GameIconName =
  | 'coin' | 'shard' | 'key' | 'dust'
  | 'home' | 'battle' | 'forge' | 'record' | 'guild'
  | 'campaign' | 'library' | 'help' | 'settings' | 'quest' | 'crown'
  | 'melee' | 'ranged' | 'siege' | 'spell' | 'scroll'
  | 'lock' | 'check' | 'back' | 'skull' | 'mark';

const STROKE: Partial<Record<GameIconName, string>> = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  battle: 'M20 4L9 15M7 13l4 4M4 20l4-4M20 4v5M20 4h-5',
  melee: 'M20 4L9 15M7 13l4 4M4 20l4-4M20 4v5M20 4h-5',
  ranged: 'M6 3c9 3 13 9 13 18M6 3l13 18M3 15l12-7M15 8h-3.5M15 8l-1.2 3.2',
  siege: 'M6 21V9h12v12M5 9V4h2.5v2H10V4h4v2h2.5V4H19v5M10 21v-5h4v5',
  spell: 'M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z',
  forge: 'M4 15h12l4-4H8zM9 15v3h6v-3M13 11V5h3',
  record: 'M5 20V10M10 20V5M15 20v-8M20 20V8',
  guild: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z',
  campaign: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  library: 'M4 5h6a2 2 0 012 2v13a2 2 0 00-2-2H4zM20 5h-6a2 2 0 00-2 2v13a2 2 0 012-2h6z',
  quest: 'M6 3h10l2 2v16H6zM9 9h6M9 13h6M9 17h4',
  scroll: 'M6 3h10l2 2v16H6zM9 9h6M9 13h6M9 17h4',
  lock: 'M6 11h12v9H6zM8.5 11V7.5a3.5 3.5 0 017 0V11M12 14.5v2.5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  back: 'M15 5l-7 7 7 7',
  skull: 'M12 3a7.5 7.5 0 00-7.5 7.5c0 2.6 1.3 4.6 3.5 5.7V20h8v-3.8c2.2-1.1 3.5-3.1 3.5-5.7A7.5 7.5 0 0012 3zM9 11.2v.1M15 11.2v.1M10.5 20v-2M13.5 20v-2',
  settings:
    'M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
};

type Props = { name: GameIconName; size?: number; color?: string; strokeWidth?: number };

export function GameIcon({ name, size = 20, color = '#f2ede4', strokeWidth = 1.8 }: Props) {
  switch (name) {
    case 'coin':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={9} fill="#f0c46a" />
          <Circle cx={12} cy={12} r={5.5} fill="none" stroke="#8a6420" strokeWidth={1.6} />
        </Svg>
      );
    case 'shard':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M12 2l7 8-7 12-7-12z" fill="#6fb6ff" />
          <Path d="M5 10h14M12 2l-3 8 3 12 3-12z" fill="none" stroke="#2a5a9a" strokeWidth={1} />
        </Svg>
      );
    case 'key':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx={7.5} cy={12} r={4.5} fill="none" stroke="#e8d9a8" strokeWidth={2.2} />
          <Path d="M12 12h10M18 12v4M21 12v3" fill="none" stroke="#e8d9a8" strokeWidth={2.2} strokeLinecap="round" />
        </Svg>
      );
    case 'dust':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M12 2l2 7 7 3-7 3-2 7-2-7-7-3 7-3z" fill="#c4a8ff" />
        </Svg>
      );
    case 'mark': // Season Mark
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M12 2l8.5 5v10L12 22l-8.5-5V7z" fill="#e0563a" stroke="#ffb39e" strokeWidth={1.2} />
          <Path d="M7 15.5h10l-1-6-2.6 2.6L12 8l-1.4 4.1L8 9.5z" fill="#ffe3d6" />
        </Svg>
      );
    case 'crown':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M3 18h18l-1.5-10-5 4.5L12 5l-2.5 7.5-5-4.5z" fill={color} />
        </Svg>
      );
    case 'help':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={9} fill="none" stroke={color} strokeWidth={strokeWidth} />
          <Path d="M9.5 9.5a2.5 2.5 0 014.6 1.3c0 1.7-2.1 2-2.1 3.4M12 17.5v.1" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
        </Svg>
      );
    case 'settings':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={3} fill="none" stroke={color} strokeWidth={strokeWidth} />
          <Path d={STROKE.settings!} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
        </Svg>
      );
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path
            d={STROKE[name] ?? STROKE.spell!}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
  }
}
