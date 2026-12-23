// src/lib/admob.ts
// AdMob initialization + rewarded-ad helper.
//
// __DEV__ uses Google's TestIds so dev/TestFlight-internal testing never
// triggers AdMob policy violations. Production builds use the real units.

import mobileAds, {
  RewardedAd,
  RewardedAdEventType,
  AdEventType,
  MaxAdContentRating,
  TestIds,
} from 'react-native-google-mobile-ads';
import { Platform } from 'react-native';
import { Analytics } from './analytics';

const PROD_REWARDED_ANDROID = 'ca-app-pub-4913659728698968/1794730331';
const PROD_REWARDED_IOS = 'ca-app-pub-4913659728698968/8168566998';

const REWARDED_AD_UNIT_ID = __DEV__
  ? TestIds.REWARDED
  : Platform.OS === 'ios'
    ? PROD_REWARDED_IOS
    : PROD_REWARDED_ANDROID;

// CCPA Path B: non-personalized ads only. Privacy policy commits to this,
// so every ad request must set requestNonPersonalizedAdsOnly: true.
const AD_REQUEST_OPTIONS = {
  requestNonPersonalizedAdsOnly: true,
} as const;

let initialized = false;

export async function initAdMob(): Promise<void> {
  if (initialized) return;
  await mobileAds().setRequestConfiguration({
    maxAdContentRating: MaxAdContentRating.T,
    tagForChildDirectedTreatment: false,
    tagForUnderAgeOfConsent: false,
  });
  await mobileAds().initialize();
  initialized = true;
}

export type AdOutcome =
  | 'earned' // watched to the end
  | 'dismissed' // closed early
  | 'unavailable'; // no ad to show, no connection, or it never loaded

export const AD_OUTCOME_COPY: Record<Exclude<AdOutcome, 'earned'>, string> = {
  dismissed: 'The ad was closed early, so there was no reward. Try again?',
  unavailable: 'No ad is available right now. Please try again in a little while.',
};

// Give up on an ad that never loads, so a button can't spin forever.
const LOAD_TIMEOUT_MS = 20_000;

function reasonOf(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code: unknown }).code);
  }
  return 'unknown';
}

/**
 * Loads and shows a rewarded ad. Never throws. Failures are logged to
 * Analytics as 'ad_failed' with AdMob's reason, so a silent ad outage shows up.
 */
export async function showRewardedAd(placement: string): Promise<AdOutcome> {
  try {
    await initAdMob();
  } catch (err: unknown) {
    void Analytics.adFailed(placement, `init:${reasonOf(err)}`);
    return 'unavailable';
  }

  return new Promise((resolve) => {
    const ad = RewardedAd.createForAdRequest(REWARDED_AD_UNIT_ID, AD_REQUEST_OPTIONS);

    let earned = false;
    let resolved = false;
    const subs: (() => void)[] = [];

    const finish = (outcome: AdOutcome) => {
      if (resolved) return;
      resolved = true;
      clearTimeout(loadTimer);
      for (const unsub of subs) {
        try { unsub(); } catch { /* ignore */ }
      }
      resolve(outcome);
    };
    const fail = (reason: string) => {
      if (resolved) return;
      void Analytics.adFailed(placement, reason);
      finish('unavailable');
    };

    const loadTimer = setTimeout(() => fail('load-timeout'), LOAD_TIMEOUT_MS);

    subs.push(
      ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
        clearTimeout(loadTimer);
        ad.show().catch((err: unknown) => fail(`show:${reasonOf(err)}`));
      }),
      ad.addAdEventListener(AdEventType.ERROR, (err: unknown) => {
        // An error after the reward was earned must not cost the player it.
        if (earned) finish('earned');
        else fail(reasonOf(err));
      }),
      ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        earned = true;
      }),
      ad.addAdEventListener(AdEventType.CLOSED, () => {
        finish(earned ? 'earned' : 'dismissed');
      }),
    );

    ad.load();
  });
}
