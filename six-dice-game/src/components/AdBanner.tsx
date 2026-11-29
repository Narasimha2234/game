import React, { useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { AD_REQUEST_OPTIONS, AD_UNIT_IDS } from '../ads/adConfig';
import { getAdMobSDK } from '../ads/adManager';

interface AdBannerProps {
  style?: ViewStyle;
}

/**
 * Non-intrusive anchored adaptive banner ad.
 * Safely renders nothing in Expo Go or when offline/failed to load.
 */
const AdBanner: React.FC<AdBannerProps> = ({ style }) => {
  const sdk = getAdMobSDK();
  const [failed, setFailed] = useState(false);

  if (!sdk || failed) {
    return null;
  }

  const { BannerAd, BannerAdSize } = sdk;

  return (
    <View style={[styles.container, style]}>
      <BannerAd
        unitId={AD_UNIT_IDS.BANNER}
        size={BannerAdSize.BANNER}
        requestOptions={AD_REQUEST_OPTIONS}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default AdBanner;
