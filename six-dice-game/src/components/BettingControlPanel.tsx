import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Platform,
  Image,
  Pressable,
  Animated,
  Easing,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, SYMBOL_META } from '../constants/colors';
import { DICE_FACE_ASSETS } from '../constants/diceFaces';
import { useGameStore } from '../store/gameStore';
import { usePlayerStore } from '../store/playerStore';
import {
  decomposeBetToCoins,
  useCoinAnimationStore,
} from '../store/coinAnimationStore';

const FACE_MODULES = DICE_FACE_ASSETS;

const PRESET_CHIPS: Array<{ value: number; colors: readonly [string, string]; border: string }> = [
  { value: 10, colors: ['#14B8A6', '#0F766E'], border: '#99F6E4' },
  { value: 50, colors: ['#3B82F6', '#1D4ED8'], border: '#BFDBFE' },
  { value: 100, colors: ['#EC4899', '#BE185D'], border: '#FBCFE8' },
  { value: 500, colors: ['#A855F7', '#6D28D9'], border: '#E9D5FF' },
];

const CHIP_STYLES: Record<number, { colors: readonly [string, string]; border: string }> = {
  10: { colors: ['#14B8A6', '#0F766E'], border: '#99F6E4' },
  50: { colors: ['#3B82F6', '#1D4ED8'], border: '#BFDBFE' },
  100: { colors: ['#EC4899', '#BE185D'], border: '#FBCFE8' },
  500: { colors: ['#A855F7', '#6D28D9'], border: '#E9D5FF' },
};

const BettingControlPanel: React.FC = () => {
  const {
    hapticEnabled,
    selectedNumber,
    setSelectedNumber,
    betAmount,
    setBetAmount,
    myBets,
    serverPhase,
  } = useGameStore();

  const { walletBalance } = usePlayerStore();
  const { setTileAnchor, triggerBetFlight, lastLandedTile } = useCoinAnimationStore();

  const inputRef = useRef<TextInput>(null);
  const tileRefs = useRef<Record<number, View | null>>({});
  const prevBetsCountRef = useRef<number>(myBets.length);

  const [inputVal, setInputVal] = useState<string>(betAmount.toString());
  const [isFocused, setIsFocused] = useState<boolean>(false);

  // Per-tile bounce, coin-stack pop, and golden landing ripple
  const tileScales = useRef<Record<number, Animated.Value>>({
    1: new Animated.Value(1),
    2: new Animated.Value(1),
    3: new Animated.Value(1),
    4: new Animated.Value(1),
    5: new Animated.Value(1),
    6: new Animated.Value(1),
  }).current;
  const stackScales = useRef<Record<number, Animated.Value>>({
    1: new Animated.Value(1),
    2: new Animated.Value(1),
    3: new Animated.Value(1),
    4: new Animated.Value(1),
    5: new Animated.Value(1),
    6: new Animated.Value(1),
  }).current;
  const rippleAnims = useRef<Record<number, Animated.Value>>({
    1: new Animated.Value(0),
    2: new Animated.Value(0),
    3: new Animated.Value(0),
    4: new Animated.Value(0),
    5: new Animated.Value(0),
    6: new Animated.Value(0),
  }).current;

  const measureTile = (num: number) => {
    tileRefs.current[num]?.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) {
        setTileAnchor(num, { x: x + width / 2, y: y + height * 0.45 });
      }
    });
  };

  const measureAllTiles = () => {
    [1, 2, 3, 4, 5, 6].forEach(measureTile);
  };

  useEffect(() => {
    const timer = setTimeout(measureAllTiles, 250);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isFocused) {
      setInputVal(betAmount > 0 ? betAmount.toString() : '10');
    }
  }, [betAmount, isFocused]);

  // Launch coins from top Wallet -> selected symbol tile when a new bet is placed
  useEffect(() => {
    const prevCount = prevBetsCountRef.current;
    prevBetsCountRef.current = myBets.length;

    if (myBets.length > prevCount && serverPhase === 'BETTING_OPEN') {
      const latestBet = myBets[myBets.length - 1];
      measureTile(latestBet.selectedNumber);
      triggerBetFlight(latestBet.selectedNumber, latestBet.amount);
    }
  }, [myBets, serverPhase, triggerBetFlight]);

  // Animate tile bounce + coin stack pop + golden ripple when a flying coin lands on a tile
  useEffect(() => {
    if (!lastLandedTile) return;
    const { num } = lastLandedTile;
    if (!tileScales[num]) return;

    tileScales[num].setValue(1.07);
    stackScales[num].setValue(1.38);
    rippleAnims[num].setValue(0);

    Animated.parallel([
      Animated.spring(tileScales[num], {
        toValue: 1,
        friction: 4,
        tension: 130,
        useNativeDriver: true,
      }),
      Animated.spring(stackScales[num], {
        toValue: 1,
        friction: 4,
        tension: 140,
        useNativeDriver: true,
      }),
      Animated.timing(rippleAnims[num], {
        toValue: 1,
        duration: 450,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  }, [lastLandedTile, tileScales, stackScales, rippleAnims]);

  const isBettingOpen = serverPhase === 'BETTING_OPEN';

  const triggerHaptic = () => {
    if (hapticEnabled && Platform.OS !== 'web') {
      Haptics.selectionAsync();
    }
  };

  const handleSelectNumber = (num: number) => {
    triggerHaptic();
    setSelectedNumber(num);
  };

  const handleSetPreset = (amount: number) => {
    triggerHaptic();
    setBetAmount(amount);
    setInputVal(amount.toString());
    inputRef.current?.blur();
  };

  const handleMaxBet = () => {
    triggerHaptic();
    const floored = Math.floor(walletBalance / 10) * 10;
    const maxAmount = floored >= 10 ? floored : 10;
    setBetAmount(maxAmount);
    setInputVal(maxAmount.toString());
    inputRef.current?.blur();
  };

  const handleAdjustBet = (delta: number) => {
    triggerHaptic();
    const current = parseInt(inputVal, 10) || betAmount || 10;
    const snapped = Math.round((current + delta) / 10) * 10;
    const newAmt = Math.max(10, snapped);
    setBetAmount(newAmt);
    setInputVal(newAmt.toString());
  };

  const handleInputChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    setInputVal(cleaned);
    if (cleaned === '') return;
    const parsed = parseInt(cleaned, 10);
    if (!isNaN(parsed) && parsed > 0) {
      setBetAmount(parsed);
    }
  };

  const handleInputBlur = () => {
    setIsFocused(false);
    const parsed = parseInt(inputVal, 10);
    if (isNaN(parsed) || parsed < 10) {
      setBetAmount(10);
      setInputVal('10');
    } else {
      const snapped = Math.max(10, Math.round(parsed / 10) * 10);
      setBetAmount(snapped);
      setInputVal(snapped.toString());
    }
  };

  return (
    <View style={styles.container}>
      {/* 2x3 Mela Carnival Symbol Betting Mat */}
      <LinearGradient colors={['#3B150E', '#240C07']} style={styles.matFrame}>
        <View style={styles.matGrid}>
          {[1, 2, 3, 4, 5, 6].map((num) => {
            const meta = SYMBOL_META[num];
            const isSelected = selectedNumber === num;
            const myBetOnNum = myBets
              .filter((b) => b.selectedNumber === num)
              .reduce((sum, b) => sum + b.amount, 0);

            const stackedCoins = myBetOnNum > 0 ? decomposeBetToCoins(myBetOnNum, 6) : [];

            const rippleScale = rippleAnims[num].interpolate({
              inputRange: [0, 1],
              outputRange: [0.4, 2.2],
            });
            const rippleOpacity = rippleAnims[num].interpolate({
              inputRange: [0, 0.2, 1],
              outputRange: [0, 0.75, 0],
            });

            return (
              <Animated.View
                key={num}
                ref={(el) => {
                  tileRefs.current[num] = el as unknown as View | null;
                }}
                onLayout={() => measureTile(num)}
                style={[
                  styles.tileOuter,
                  { transform: [{ scale: tileScales[num] }] },
                  isSelected && {
                    borderColor: Colors.goldBright,
                    shadowColor: Colors.gold,
                    shadowOpacity: 0.75,
                    shadowRadius: 8,
                    elevation: 8,
                  },
                ]}
              >
                <TouchableOpacity
                  onPress={() => handleSelectNumber(num)}
                  activeOpacity={0.82}
                >
                  <LinearGradient
                    colors={meta.gradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[
                      styles.tileInner,
                      { borderColor: isSelected ? Colors.goldBright : `${meta.border}88` },
                    ]}
                  >
                    <View style={styles.tileSheen} />

                    {/* Golden landing ripple burst */}
                    <Animated.View
                      pointerEvents="none"
                      style={[
                        styles.landingRipple,
                        {
                          opacity: rippleOpacity,
                          transform: [{ scale: rippleScale }],
                        },
                      ]}
                    />

                    {/* Stacked 3D Coins ONLY (no right-side amount text badge) */}
                    {stackedCoins.length > 0 && (
                      <Animated.View
                        pointerEvents="none"
                        style={[
                          styles.tileCoinStack,
                          { transform: [{ scale: stackScales[num] }] },
                        ]}
                      >
                        {stackedCoins.map((denom, cIdx) => {
                          const cStyle = CHIP_STYLES[denom] || CHIP_STYLES[10];
                          return (
                            <LinearGradient
                              key={`${denom}_${cIdx}`}
                              colors={cStyle.colors}
                              style={[
                                styles.miniTileCoin,
                                {
                                  borderColor: cStyle.border,
                                  marginLeft: cIdx === 0 ? 0 : -10,
                                  zIndex: cIdx + 1,
                                },
                              ]}
                            >
                              <Text style={styles.miniTileCoinText}>{denom}</Text>
                            </LinearGradient>
                          );
                        })}
                      </Animated.View>
                    )}

                    <View style={styles.symbolFrame}>
                      <Image
                        source={FACE_MODULES[num - 1]}
                        style={styles.symbolImage}
                        resizeMode="contain"
                      />
                    </View>

                    <Text
                      style={[
                        styles.symbolLabel,
                        isSelected && styles.symbolLabelActive,
                      ]}
                      numberOfLines={1}
                    >
                      {meta.name}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              </Animated.View>
            );
          })}
        </View>
      </LinearGradient>

      {/* 3D Chip Selector + Custom Stake Row */}
      <View style={styles.stakeDock}>
        <View style={styles.chipsRow}>
          {PRESET_CHIPS.map((chip) => {
            const isActive = betAmount === chip.value;
            return (
              <TouchableOpacity
                key={chip.value}
                onPress={() => handleSetPreset(chip.value)}
                disabled={!isBettingOpen}
                activeOpacity={0.8}
                style={[
                  styles.chipOuter,
                  isActive && styles.chipOuterActive,
                  !isBettingOpen && styles.disabledOpacity,
                ]}
              >
                <LinearGradient
                  colors={chip.colors}
                  style={[
                    styles.chipFace,
                    { borderColor: isActive ? Colors.goldBright : chip.border },
                  ]}
                >
                  <View style={styles.chipDashedRing}>
                    <Text style={styles.chipText}>{chip.value}</Text>
                  </View>
                </LinearGradient>
              </TouchableOpacity>
            );
          })}

          {/* MAX Chip */}
          <TouchableOpacity
            onPress={handleMaxBet}
            disabled={!isBettingOpen}
            activeOpacity={0.8}
            style={[
              styles.chipOuter,
              betAmount === Math.floor(walletBalance / 10) * 10 &&
                walletBalance >= 10 &&
                styles.chipOuterActive,
              !isBettingOpen && styles.disabledOpacity,
            ]}
          >
            <LinearGradient
              colors={Colors.gradientGold}
              style={[styles.chipFace, { borderColor: '#FEF9C3' }]}
            >
              <View style={[styles.chipDashedRing, { borderColor: '#78350F' }]}>
                <Text style={[styles.chipText, { color: '#3B150E', fontSize: 10 }]}>MAX</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Compact Stake Input Bar */}
        <View style={styles.adjusterBar}>
          <TouchableOpacity
            style={styles.stepBtn}
            onPress={() => handleAdjustBet(-10)}
            disabled={!isBettingOpen}
          >
            <Text style={styles.stepBtnText}>−10</Text>
          </TouchableOpacity>

          <Pressable
            onPress={() => inputRef.current?.focus()}
            style={styles.stakeInputWrap}
          >
            <Text style={styles.rupeeSign}>₹</Text>
            <TextInput
              ref={inputRef}
              style={styles.stakeInput}
              value={inputVal}
              onChangeText={handleInputChange}
              onFocus={() => setIsFocused(true)}
              onBlur={handleInputBlur}
              keyboardType="number-pad"
              editable={isBettingOpen}
              maxLength={7}
              selectTextOnFocus
            />
          </Pressable>

          <TouchableOpacity
            style={styles.stepBtn}
            onPress={() => handleAdjustBet(10)}
            disabled={!isBettingOpen}
          >
            <Text style={styles.stepBtnText}>+10</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    gap: 8,
  },
  matFrame: {
    borderRadius: 18,
    padding: 8,
    borderWidth: 1.5,
    borderColor: 'rgba(250, 204, 21, 0.45)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
  matGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 7,
  },
  tileOuter: {
    width: '32%',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  tileInner: {
    borderRadius: 12,
    borderWidth: 1.2,
    paddingVertical: 7,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  tileSheen: {
    position: 'absolute',
    top: 0,
    left: 6,
    right: 6,
    height: '35%',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  tileCoinStack: {
    position: 'absolute',
    top: 4,
    left: 4,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 5,
  },
  miniTileCoin: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 2,
    elevation: 4,
  },
  miniTileCoinText: {
    color: '#FFFFFF',
    fontSize: 7.5,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
  },
  landingRipple: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2.5,
    borderColor: Colors.goldBright,
    backgroundColor: 'rgba(250, 204, 21, 0.25)',
    zIndex: 2,
  },
  symbolFrame: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  symbolImage: {
    width: 44,
    height: 44,
  },
  symbolLabel: {
    color: '#FFFBEB',
    fontSize: 10,
    fontFamily: 'Outfit_700Bold',
    letterSpacing: 0.6,
  },
  symbolLabelActive: {
    color: Colors.goldBright,
  },
  stakeDock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipOuter: {
    borderRadius: 21,
    paddingBottom: 3,
    backgroundColor: '#1B0A2E',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 3,
    elevation: 4,
  },
  chipOuterActive: {
    transform: [{ translateY: -2 }],
    shadowColor: Colors.gold,
    shadowOpacity: 0.7,
    shadowRadius: 6,
  },
  chipFace: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipDashedRing: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
  },
  disabledOpacity: {
    opacity: 0.5,
  },
  adjusterBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(59, 21, 14, 0.9)',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(250, 204, 21, 0.38)',
    paddingHorizontal: 4,
    paddingVertical: 4,
    justifyContent: 'space-between',
  },
  stepBtn: {
    backgroundColor: 'rgba(250, 204, 21, 0.16)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  stepBtnText: {
    color: Colors.goldBright,
    fontSize: 11,
    fontFamily: 'Outfit_700Bold',
  },
  stakeInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  rupeeSign: {
    color: Colors.gold,
    fontSize: 13,
    fontFamily: 'Outfit_700Bold',
    marginRight: 2,
  },
  stakeInput: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Outfit_700Bold',
    minWidth: 32,
    textAlign: 'center',
    paddingVertical: 0,
  },
});

export default BettingControlPanel;
