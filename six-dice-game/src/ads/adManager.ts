import Constants from 'expo-constants';
import { AppState, type AppStateStatus, NativeModules } from 'react-native';
import { AD_REQUEST_OPTIONS, AD_UNIT_IDS } from './adConfig';

type AdMobSDK = typeof import('react-native-google-mobile-ads');

let cachedSDK: AdMobSDK | null | undefined = undefined;

/**
 * Safely loads react-native-google-mobile-ads only in Development / Standalone builds.
 * Returns null in Expo Go or Web so the app never crashes during UI testing.
 */
export function getAdMobSDK(): AdMobSDK | null {
  if (cachedSDK !== undefined) return cachedSDK;

  const isExpoGo = Constants.executionEnvironment === 'storeClient';
  const hasNativeModule = Boolean(NativeModules.RNGoogleMobileAdsModule);

  if (isExpoGo || !hasNativeModule) {
    cachedSDK = null;
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedSDK = require('react-native-google-mobile-ads') as AdMobSDK;
  } catch {
    cachedSDK = null;
  }
  return cachedSDK;
}

const INTERSTITIAL_COOLDOWN_MS = 120_000; // Max 1 Game-Start ad every 2 minutes
const APP_OPEN_COOLDOWN_MS = 60_000; // Show App Open ad if away >= 60s

class AdManager {
  private initialized = false;

  // App Open Ad state
  private appOpenAd: any = null;
  private appOpenLoaded = false;
  private hasShownColdStartAppOpen = false;
  private lastBackgroundAt = 0;
  private lastAppOpenShownAt = 0;

  // Interstitial (Game Start) Ad state
  private interstitialAd: any = null;
  private interstitialLoaded = false;
  private lastInterstitialShownAt = 0;

  // Rewarded (Slot Machine) Ad state
  private rewardedAd: any = null;
  private rewardedLoaded = false;
  private rewardedLoading = false;

  private appStateSub: { remove: () => void } | null = null;

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    const sdk = getAdMobSDK();
    if (!sdk) return;

    try {
      const mobileAds = sdk.default;
      await mobileAds().setRequestConfiguration({
        maxAdContentRating: sdk.MaxAdContentRating.PG,
        tagForUnderAgeOfConsent: false,
      });
      await mobileAds().initialize();

      this.preloadAppOpen();
      this.preloadInterstitial();
      this.preloadRewarded();
      this.listenToAppState();
    } catch {
      // Fail silently if ads cannot initialize offline
    }
  }

  private listenToAppState() {
    if (this.appStateSub) return;
    this.appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'background') {
        this.lastBackgroundAt = Date.now();
      } else if (nextState === 'active') {
        const awayMs = this.lastBackgroundAt > 0 ? Date.now() - this.lastBackgroundAt : 0;
        if (awayMs >= APP_OPEN_COOLDOWN_MS) {
          this.showAppOpenIfReady();
        }
      }
    });
  }

  private preloadAppOpen() {
    const sdk = getAdMobSDK();
    if (!sdk) return;

    const { AppOpenAd, AdEventType } = sdk;
    const ad = AppOpenAd.createForAdRequest(AD_UNIT_IDS.APP_OPEN, AD_REQUEST_OPTIONS);
    this.appOpenAd = ad;
    this.appOpenLoaded = false;

    ad.addAdEventListener(AdEventType.LOADED, () => {
      this.appOpenLoaded = true;
      // Show once on cold start when first loaded
      if (!this.hasShownColdStartAppOpen) {
        this.hasShownColdStartAppOpen = true;
        this.showAppOpenIfReady();
      }
    });

    ad.addAdEventListener(AdEventType.CLOSED, () => {
      this.appOpenLoaded = false;
      this.preloadAppOpen();
    });

    ad.addAdEventListener(AdEventType.ERROR, () => {
      this.appOpenLoaded = false;
    });

    ad.load();
  }

  showAppOpenIfReady(): boolean {
    if (!this.appOpenAd || !this.appOpenLoaded) return false;
    if (Date.now() - this.lastAppOpenShownAt < APP_OPEN_COOLDOWN_MS) return false;

    try {
      this.lastAppOpenShownAt = Date.now();
      this.appOpenLoaded = false;
      this.appOpenAd.show();
      return true;
    } catch {
      return false;
    }
  }

  private preloadInterstitial() {
    const sdk = getAdMobSDK();
    if (!sdk) return;

    const { InterstitialAd, AdEventType } = sdk;
    const ad = InterstitialAd.createForAdRequest(
      AD_UNIT_IDS.INTERSTITIAL,
      AD_REQUEST_OPTIONS
    );
    this.interstitialAd = ad;
    this.interstitialLoaded = false;

    ad.addAdEventListener(AdEventType.LOADED, () => {
      this.interstitialLoaded = true;
    });

    ad.addAdEventListener(AdEventType.ERROR, () => {
      this.interstitialLoaded = false;
    });

    ad.load();
  }

  /**
   * Shows Game-Start Interstitial if loaded and cooldown elapsed; otherwise proceeds immediately.
   */
  showGameStartInterstitial(onDone: () => void): void {
    const sdk = getAdMobSDK();
    const cooldownOk =
      Date.now() - this.lastInterstitialShownAt >= INTERSTITIAL_COOLDOWN_MS;

    if (!sdk || !this.interstitialAd || !this.interstitialLoaded || !cooldownOk) {
      onDone();
      return;
    }

    const { AdEventType } = sdk;
    let finished = false;
    const complete = () => {
      if (finished) return;
      finished = true;
      onDone();
      this.preloadInterstitial();
    };

    const unsubClose = this.interstitialAd.addAdEventListener(AdEventType.CLOSED, () => {
      unsubClose();
      complete();
    });

    const unsubError = this.interstitialAd.addAdEventListener(AdEventType.ERROR, () => {
      unsubError();
      complete();
    });

    try {
      this.lastInterstitialShownAt = Date.now();
      this.interstitialLoaded = false;
      this.interstitialAd.show();
    } catch {
      unsubClose();
      unsubError();
      complete();
    }
  }

  preloadRewarded(): void {
    const sdk = getAdMobSDK();
    if (!sdk) return;
    if (this.rewardedLoaded || this.rewardedLoading) return;

    const { RewardedAd, RewardedAdEventType, AdEventType } = sdk;
    const ad = RewardedAd.createForAdRequest(AD_UNIT_IDS.REWARDED, AD_REQUEST_OPTIONS);
    this.rewardedAd = ad;
    this.rewardedLoaded = false;
    this.rewardedLoading = true;

    ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
      this.rewardedLoaded = true;
      this.rewardedLoading = false;
    });

    ad.addAdEventListener(AdEventType.ERROR, () => {
      this.rewardedLoaded = false;
      this.rewardedLoading = false;
    });

    ad.load();
  }

  isRewardedReady(): boolean {
    if (!getAdMobSDK()) return true; // Expo Go dev fallback allows testing spin
    return this.rewardedLoaded;
  }

  /**
   * Shows Rewarded Ad for Free Coins / Slot Machine.
   * If the ad is still loading, waits up to 8s for it to load before showing.
   * Resolves true only when user earns the reward (or in Expo Go dev fallback).
   */
  async showRewardedSpinAd(): Promise<boolean> {
    const sdk = getAdMobSDK();
    if (!sdk) {
      return true;
    }

    if (!this.rewardedLoaded) {
      this.preloadRewarded();
      const loaded = await new Promise<boolean>((resolve) => {
        if (!this.rewardedAd) {
          resolve(false);
          return;
        }
        const { RewardedAdEventType, AdEventType } = sdk;
        let done = false;
        const finishLoad = (ok: boolean) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          unsubLoad();
          unsubErr();
          resolve(ok);
        };
        const timer = setTimeout(() => finishLoad(this.rewardedLoaded), 8000);
        const unsubLoad = this.rewardedAd.addAdEventListener(
          RewardedAdEventType.LOADED,
          () => finishLoad(true)
        );
        const unsubErr = this.rewardedAd.addAdEventListener(
          AdEventType.ERROR,
          () => finishLoad(false)
        );
      });

      if (!loaded || !this.rewardedAd) {
        return false;
      }
    }

    const { RewardedAdEventType, AdEventType } = sdk;
    const adToShow = this.rewardedAd;

    return new Promise((resolve) => {
      let earned = false;
      let settled = false;

      const finish = () => {
        if (settled) return;
        settled = true;
        resolve(earned);
        this.preloadRewarded();
      };

      const unsubEarn = adToShow.addAdEventListener(
        RewardedAdEventType.EARNED_REWARD,
        () => {
          earned = true;
        }
      );

      const unsubClose = adToShow.addAdEventListener(AdEventType.CLOSED, () => {
        unsubEarn();
        unsubClose();
        unsubError();
        finish();
      });

      const unsubError = adToShow.addAdEventListener(AdEventType.ERROR, () => {
        unsubEarn();
        unsubClose();
        unsubError();
        finish();
      });

      try {
        this.rewardedLoaded = false;
        this.rewardedLoading = false;
        adToShow.show();
      } catch {
        unsubEarn();
        unsubClose();
        unsubError();
        finish();
      }
    });
  }
}

export const adManager = new AdManager();
