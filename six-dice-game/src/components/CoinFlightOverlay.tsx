import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useCoinAnimationStore } from '../store/coinAnimationStore';

const CHIP_STYLES: Record<number, { colors: readonly [string, string]; border: string }> = {
  10: { colors: ['#14B8A6', '#0F766E'], border: '#99F6E4' },
  50: { colors: ['#3B82F6', '#1D4ED8'], border: '#BFDBFE' },
  100: { colors: ['#EC4899', '#BE185D'], border: '#FBCFE8' },
  500: { colors: ['#A855F7', '#6D28D9'], border: '#E9D5FF' },
};

interface ActiveCoin {
  id: string;
  denom: number;
  colors: readonly [string, string];
  border: string;
  progress: Animated.Value;
  startX: number;
  startY: number;
  arcPeakX: number;
  arcPeakY: number;
  targetX: number;
  targetY: number;
  isWin: boolean;
}

/**
 * Full-screen non-blocking overlay that animates 3D coins between the top Wallet Pill
 * and the symbol tiles for both bet placements and winning payouts.
 */
const CoinFlightOverlay: React.FC = () => {
  const { flightQueue, consumeFlight, notifyTileLanded, notifyWalletPulse } =
    useCoinAnimationStore();
  const [activeCoins, setActiveCoins] = useState<ActiveCoin[]>([]);
  const processedBatchesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (flightQueue.length === 0) return;

    flightQueue.forEach((batch) => {
      if (processedBatchesRef.current.has(batch.id)) return;
      processedBatchesRef.current.add(batch.id);

      const isWin = batch.direction === 'win';
      const duration = isWin ? 900 : 950;
      const stagger = isWin ? 95 : 130;

      const spawned: ActiveCoin[] = batch.coins.map((denom, idx) => {
        const styleDef = CHIP_STYLES[denom] || CHIP_STYLES[10];
        const fromPt = batch.fromPoints[idx % batch.fromPoints.length];
        const startX = fromPt.x - 20 + (idx % 3 - 1) * 5;
        const startY = fromPt.y - 20;
        const targetX = batch.toPoint.x - 20 + (isWin ? 0 : (idx - (batch.coins.length - 1) / 2) * 5);
        const targetY = batch.toPoint.y - 20;

        // Smooth curved arc outward so user can clearly follow each coin in flight
        const curveOffset = isWin
          ? (idx % 2 === 0 ? -42 : 42)
          : (idx % 2 === 0 ? -36 : 36);
        const arcPeakX = (startX + targetX) / 2 + curveOffset;
        const arcPeakY = isWin
          ? (startY + targetY) / 2 - 40
          : Math.min(startY, targetY) + (targetY - startY) * 0.35 - 24;

        return {
          id: `${batch.id}_${idx}`,
          denom,
          colors: styleDef.colors,
          border: styleDef.border,
          progress: new Animated.Value(0),
          startX,
          startY,
          arcPeakX,
          arcPeakY,
          targetX,
          targetY,
          isWin,
        };
      });

      setActiveCoins((prev) => [...prev, ...spawned]);

      spawned.forEach((coin, idx) => {
        Animated.timing(coin.progress, {
          toValue: 1,
          duration,
          delay: idx * stagger,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }).start(() => {
          if (isWin) {
            notifyWalletPulse();
          } else if (batch.targetTileNumber) {
            notifyTileLanded(batch.targetTileNumber);
          }

          setActiveCoins((prev) => prev.filter((c) => c.id !== coin.id));

          if (idx === spawned.length - 1) {
            consumeFlight(batch.id);
            processedBatchesRef.current.delete(batch.id);
          }
        });
      });
    });
  }, [flightQueue, consumeFlight, notifyTileLanded, notifyWalletPulse]);

  if (activeCoins.length === 0) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {activeCoins.map((coin) => {
        const translateX = coin.progress.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [coin.startX, coin.arcPeakX, coin.targetX],
        });
        const translateY = coin.progress.interpolate({
          inputRange: [0, 0.45, 1],
          outputRange: [coin.startY, coin.arcPeakY, coin.targetY],
        });
        const scale = coin.progress.interpolate({
          inputRange: [0, 0.35, 1],
          outputRange: coin.isWin ? [0.95, 1.32, 0.78] : [0.85, 1.35, 0.8],
        });
        const rotate = coin.progress.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: ['-20deg', '16deg', '0deg'],
        });
        const opacity = coin.progress.interpolate({
          inputRange: [0, 0.08, 0.9, 1],
          outputRange: [0, 1, 1, 0],
        });

        return (
          <Animated.View
            key={coin.id}
            style={[
              styles.coinWrap,
              {
                opacity,
                transform: [{ translateX }, { translateY }, { scale }, { rotate }],
              },
            ]}
          >
            <LinearGradient
              colors={coin.colors}
              style={[styles.coinFace, { borderColor: coin.border }]}
            >
              <View style={styles.coinRing}>
                <Text style={styles.coinText}>{coin.denom}</Text>
              </View>
            </LinearGradient>
          </Animated.View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  coinWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 40,
    height: 40,
    zIndex: 999,
    shadowColor: '#FACC15',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.75,
    shadowRadius: 8,
    elevation: 14,
  },
  coinFace: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinRing: {
    width: 31,
    height: 31,
    borderRadius: 15.5,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
  },
});

export default CoinFlightOverlay;
