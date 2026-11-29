import { Platform } from 'react-native';

/**
 * Set to false ONLY when building a production release after replacing
 * PROD_AD_UNITS below with your real AdMob Ad Unit IDs.
 */
export const USE_TEST_ADS = true;

// Official Google AdMob Test Unit IDs (safe for development & testing)
const TEST_AD_UNITS = {
  APP_OPEN: Platform.select({
    ios: 'ca-app-pub-3940256099942544/5575463023',
    android: 'ca-app-pub-3940256099942544/9257395921',
    default: 'ca-app-pub-3940256099942544/9257395921',
  })!,
  INTERSTITIAL: Platform.select({
    ios: 'ca-app-pub-3940256099942544/4411468910',
    android: 'ca-app-pub-3940256099942544/1033173712',
    default: 'ca-app-pub-3940256099942544/1033173712',
  })!,
  REWARDED: Platform.select({
    ios: 'ca-app-pub-3940256099942544/1712485313',
    android: 'ca-app-pub-3940256099942544/5224354917',
    default: 'ca-app-pub-3940256099942544/5224354917',
  })!,
  BANNER: Platform.select({
    ios: 'ca-app-pub-3940256099942544/2934735716',
    android: 'ca-app-pub-3940256099942544/6300978111',
    default: 'ca-app-pub-3940256099942544/6300978111',
  })!,
};

// Replace these with your real AdMob Unit IDs before Play Store / App Store release
const PROD_AD_UNITS = {
  APP_OPEN: Platform.select({
    ios: 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
    android: 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
    default: 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
  })!,
  INTERSTITIAL: Platform.select({
    ios: 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
    android: 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
    default: 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
  })!,
  REWARDED: Platform.select({
    ios: 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
    android: 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
    default: 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
  })!,
  BANNER: Platform.select({
    ios: 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
    android: 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
    default: 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
  })!,
};

export const AD_UNIT_IDS = USE_TEST_ADS ? TEST_AD_UNITS : PROD_AD_UNITS;

export const AD_REQUEST_OPTIONS = {
  requestNonPersonalizedAdsOnly: true,
};
