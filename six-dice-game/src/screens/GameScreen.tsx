import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  Modal,
  TouchableOpacity,
  Platform,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import BackButton3D from '../components/BackButton3D';
import DealerTableStage from '../components/DealerTableStage';
import BettingControlPanel from '../components/BettingControlPanel';
import RollButton from '../components/RollButton';
import ParticleField from '../components/ParticleField';
import CoinFlightOverlay from '../components/CoinFlightOverlay';
import AdBanner from '../components/AdBanner';
import { useGameStore } from '../store/gameStore';
import { usePlayerStore } from '../store/playerStore';
import { useCoinAnimationStore } from '../store/coinAnimationStore';
import { Colors } from '../constants/colors';
import { DICE_FACE_BY_NUMBER } from '../constants/diceFaces';

const FACE_NAMES: Record<number, string> = {
  1: 'Bat',
  2: 'Diamond',
  3: 'Heart',
  4: 'Leaf',
  5: 'Tree',
  6: 'Crown',
};

const FACE_IMAGES = DICE_FACE_BY_NUMBER;

import { useRouter } from 'expo-router';

export default function GameScreen() {
  const router = useRouter();
  const {
    tickGameLoop,
    winModalVisible,
    lastRoundUserResult,
    closeWinModal,
    hapticEnabled,
    serverPhase,
    roundNumber,
    results,
    timeLeft,
  } = useGameStore();
  const { walletBalance } = usePlayerStore();
  const triggerWinFlight = useCoinAnimationStore((s) => s.triggerWinFlight);
  const setWalletAnchor = useCoinAnimationStore((s) => s.setWalletAnchor);
  const winFlightRoundRef = useRef<number | null>(null);
  const winAmountBoxRef = useRef<View>(null);
  const walletPillRef = useRef<View>(null);

  const measureWallet = () => {
    walletPillRef.current?.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) {
        setWalletAnchor({ x: x + width / 2, y: y + height / 2 });
      }
    });
  };

  useEffect(() => {
    const interval = setInterval(() => {
      tickGameLoop();
    }, 1000);
    return () => clearInterval(interval);
  }, [tickGameLoop]);

  useEffect(() => {
    if (
      winModalVisible &&
      (serverPhase === 'SHAKING' ||
        serverPhase === 'BETTING_OPEN' ||
        serverPhase === 'ROLLING' ||
        (serverPhase === 'SETTLED' && timeLeft <= 1))
    ) {
      closeWinModal();
    }
  }, [winModalVisible, serverPhase, timeLeft, closeWinModal]);

  const handleCloseResultModal = () => {
    if (hapticEnabled && Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    closeWinModal();
  };

  const hasWon = lastRoundUserResult?.hasWon ?? false;
  const wonAmount = lastRoundUserResult?.totalWon ?? 0;
  const betAmount = lastRoundUserResult?.totalBet ?? 0;

  // Trigger haptics AND launch won coins from the "+₹wonAmount" box up to the top Wallet while modal is visible
  useEffect(() => {
    if (winModalVisible && lastRoundUserResult !== null) {
      if (hapticEnabled && Platform.OS !== 'web') {
        if (hasWon) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
      }

      if (
        hasWon &&
        lastRoundUserResult.totalWon > 0 &&
        winFlightRoundRef.current !== lastRoundUserResult.roundNumber
      ) {
        winFlightRoundRef.current = lastRoundUserResult.roundNumber;
        const roundWon = lastRoundUserResult.totalWon;
        const winningNums = lastRoundUserResult.bets
          .filter((b) => b.status === 'won')
          .map((b) => b.selectedNumber);

        const timer = setTimeout(() => {
          winAmountBoxRef.current?.measureInWindow((x, y, width, height) => {
            const origin =
              width > 0 && height > 0
                ? { x: x + width / 2, y: y + height / 2 }
                : undefined;
            triggerWinFlight(winningNums, roundWon, origin);
          });
        }, 220);

        return () => clearTimeout(timer);
      }
    }
  }, [winModalVisible, lastRoundUserResult, hasWon, hapticEnabled, triggerWinFlight]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.backgroundDeep} />

      {/* Mela Carnival Royal Plum & Fairground Canopy Backdrop */}
      <LinearGradient
        colors={Colors.gradientCanopy}
        style={StyleSheet.absoluteFill}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
      />

      {/* Subtle warm fairground tent canopy stripe accent at top (no flowers) */}
      <View style={styles.canopyGlow} pointerEvents="none" />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.viewportContainer}>
          {/* Top Banner Ad (fixed height slot so the 3D dice table never resizes mid-game) */}
          <View style={styles.topAdSlot}>
            <AdBanner />
          </View>

          {/* 1. Minimal Top HUD: Left Back Button + Right Wallet */}
          <View style={styles.topHud}>
            <BackButton3D onPress={() => router.back()} />

            <View
              ref={walletPillRef}
              onLayout={measureWallet}
              style={styles.walletHud}
            >
              <Text style={styles.walletHudLabel}>🪙 WALLET</Text>
              <Text style={styles.walletHudValue}>
                ₹{walletBalance.toLocaleString('en-IN')}
              </Text>
            </View>
          </View>

          {/* 2. Minimal Status & Timer Bar (no round number, no slider) */}
          <View style={styles.marquee}>
            <Text style={styles.phaseText}>
              {serverPhase === 'SHAKING'
                ? 'SHAKING BOX...'
                : serverPhase === 'BETTING_OPEN'
                ? 'PLACE BETS'
                : serverPhase === 'ROLLING'
                ? 'LIFTING BOX...'
                : 'ROUND REVEALED'}
            </Text>
            <View style={styles.timerBadge}>
              <Text style={styles.timerText}>{timeLeft}s</Text>
            </View>
          </View>

          {/* 3. Dealer & Emerald Felt Gaming Table */}
          <View style={styles.tableWrapper}>
            <DealerTableStage
              phase={serverPhase}
              roundNumber={roundNumber}
              diceResults={serverPhase === 'SETTLED' ? results : []}
            />
          </View>

          {/* 4. 2x3 Symbol Betting Mat & 3D Chips */}
          <BettingControlPanel />

          {/* 5. Raised 3D Action Button */}
          <RollButton />
        </View>
      </SafeAreaView>

      {/* Win / Loss Celebration Modal */}
      <Modal
        visible={winModalVisible && lastRoundUserResult !== null}
        transparent
        animationType="fade"
        onRequestClose={handleCloseResultModal}
      >
        <View style={styles.modalBackdrop}>
          <LinearGradient
            colors={
              hasWon
                ? ['#4C1D95', '#2E1065', '#1B0A2E']
                : ['#3B150E', '#240C07', '#140603']
            }
            style={[
              styles.modalCard,
              hasWon ? styles.modalCardWin : styles.modalCardLose,
            ]}
          >
            <View
              style={[
                styles.iconCircle,
                hasWon ? styles.iconCircleWin : styles.iconCircleLose,
              ]}
            >
              <Image
                source={
                  hasWon
                    ? FACE_IMAGES[
                        Number(
                          lastRoundUserResult?.bets?.find((b) => b.status === 'won')
                            ?.selectedNumber || 6
                        )
                      ] || FACE_IMAGES[6]
                    : FACE_IMAGES[
                        Number(lastRoundUserResult?.bets?.[0]?.selectedNumber || 1)
                      ] || FACE_IMAGES[1]
                }
                style={styles.headerFeedbackImage}
              />
            </View>

            <Text style={styles.modalRoundSubtitle}>
              ROUND #{lastRoundUserResult?.roundNumber} RESULT
            </Text>
            <Text style={[styles.modalMainTitle, hasWon ? styles.textGold : styles.textLight]}>
              {hasWon ? '🎉 FESTIVAL WIN! 🎉' : 'NEXT ROUND IS YOURS!'}
            </Text>

            <View style={styles.diceOutcomeRow}>
              {lastRoundUserResult?.diceResults?.map((d, i) => {
                const faceNum = Number(d);
                return (
                  <View key={i} style={styles.miniDiePill}>
                    {FACE_IMAGES[faceNum] ? (
                      <Image source={FACE_IMAGES[faceNum]} style={styles.miniDieImage} />
                    ) : (
                      <Text style={styles.miniDieFallback}>{faceNum}</Text>
                    )}
                  </View>
                );
              })}
            </View>

            <View
              ref={winAmountBoxRef}
              style={[
                styles.amountSummaryBox,
                hasWon ? styles.amountBoxWin : styles.amountBoxLose,
              ]}
            >
              {hasWon ? (
                <>
                  <Text style={styles.amountLabel}>YOU WON</Text>
                  <Text style={styles.amountValueWin}>+₹{wonAmount}</Text>
                </>
              ) : (
                <>
                  <Text style={styles.amountLabel}>TOTAL STAKE</Text>
                  <Text style={styles.amountValueLose}>-₹{betAmount}</Text>
                </>
              )}
            </View>

            {lastRoundUserResult?.bets?.map((b, idx) => {
              const faceNum = Number(b.selectedNumber);
              return (
                <View key={idx} style={styles.betDetailRow}>
                  <View style={styles.betDetailLeft}>
                    {FACE_IMAGES[faceNum] && (
                      <Image source={FACE_IMAGES[faceNum]} style={styles.betDetailImage} />
                    )}
                    <Text style={styles.betDetailFace}>
                      {FACE_NAMES[faceNum] || `Face #${faceNum}`} (₹{b.amount})
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.betDetailPayout,
                      b.status === 'won' ? styles.textGreen : styles.textRed,
                    ]}
                  >
                    {b.status === 'won'
                      ? `+₹${b.payout} (${b.matchingCount}×)`
                      : `${b.matchingCount} ${b.matchingCount === 1 ? 'Match' : 'Matches'} (Need 2+)`}
                  </Text>
                </View>
              );
            })}

            <View style={styles.balancePill}>
              <Text style={styles.balanceLabel}>Wallet Balance:</Text>
              <Text style={styles.balanceValue}>₹{walletBalance.toLocaleString('en-IN')}</Text>
            </View>

            <TouchableOpacity
              style={styles.modalCtaButton}
              onPress={handleCloseResultModal}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={
                  hasWon
                    ? Colors.gradientButton
                    : ['#6B2817', '#4A1C12']
                }
                style={styles.modalCtaGradient}
              >
                <Text style={[styles.modalCtaText, hasWon && { color: '#3B150E' }]}>
                  {hasWon
                    ? `COLLECT & CONTINUE (${timeLeft}s)`
                    : `PLAY NEXT ROUND (${timeLeft}s)`}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </LinearGradient>

          {hasWon && <ParticleField count={65} />}
          {winModalVisible && <CoinFlightOverlay />}
        </View>
      </Modal>

      {/* Full-Screen Wallet <-> Symbol Tile Coin Flight Overlay */}
      {!winModalVisible && <CoinFlightOverlay />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.backgroundDeep,
  },
  canopyGlow: {
    position: 'absolute',
    top: -60,
    alignSelf: 'center',
    width: 340,
    height: 180,
    borderRadius: 170,
    backgroundColor: 'rgba(236, 72, 153, 0.16)',
  },
  safeArea: {
    flex: 1,
  },
  viewportContainer: {
    flex: 1,
    justifyContent: 'space-between',
    paddingBottom: 4,
  },
  topHud: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  walletHud: {
    backgroundColor: 'rgba(13, 61, 41, 0.88)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.45)',
    alignItems: 'flex-end',
  },
  walletHudLabel: {
    color: '#A7F3D0',
    fontSize: 9,
    fontWeight: '800',
  },
  walletHudValue: {
    color: Colors.goldBright,
    fontSize: 14,
    fontWeight: '900',
  },
  marquee: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 10,
    marginBottom: 4,
    backgroundColor: 'rgba(18, 8, 34, 0.82)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  phaseText: {
    color: Colors.textPrimary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  timerBadge: {
    backgroundColor: 'rgba(236, 72, 153, 0.25)',
    borderWidth: 1,
    borderColor: Colors.accent,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  timerText: {
    color: '#F9A8D4',
    fontSize: 12,
    fontWeight: '900',
  },
  topAdSlot: {
    height: 52,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tableWrapper: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    minHeight: 160,
  },
  woodTableFrame: {
    flex: 1,
    borderRadius: 22,
    padding: 8,
    borderWidth: 2,
    borderColor: 'rgba(250, 204, 21, 0.55)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.55,
    shadowRadius: 12,
    elevation: 10,
  },
  rivet: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.gold,
    borderWidth: 1,
    borderColor: '#78350F',
    zIndex: 10,
  },
  rivetTL: { top: 6, left: 6 },
  rivetTR: { top: 6, right: 6 },
  rivetBL: { bottom: 6, left: 6 },
  rivetBR: { bottom: 6, right: 6 },
  feltTableSurface: {
    flex: 1,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: '#052E16',
    overflow: 'hidden',
  },
  feltInnerBorder: {
    position: 'absolute',
    top: 5,
    left: 5,
    right: 5,
    bottom: 5,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.25)',
    zIndex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 18, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 370,
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    borderWidth: 2,
  },
  modalCardWin: {
    borderColor: Colors.gold,
  },
  modalCardLose: {
    borderColor: 'rgba(251, 146, 60, 0.45)',
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    borderWidth: 2,
  },
  iconCircleWin: {
    backgroundColor: '#FFFDF7',
    borderColor: Colors.goldBright,
  },
  iconCircleLose: {
    backgroundColor: '#FFFDF7',
    borderColor: Colors.saffron,
  },
  headerFeedbackImage: {
    width: 48,
    height: 48,
    resizeMode: 'contain',
  },
  modalRoundSubtitle: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontFamily: 'Outfit_600SemiBold',
    letterSpacing: 1.2,
  },
  modalMainTitle: {
    fontSize: 20,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    marginTop: 4,
    marginBottom: 12,
    textAlign: 'center',
  },
  textGold: {
    color: Colors.goldBright,
  },
  textLight: {
    color: '#FFFBEB',
  },
  diceOutcomeRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 14,
  },
  miniDiePill: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FFFDF7',
    borderWidth: 1.5,
    borderColor: Colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniDieImage: {
    width: 28,
    height: 28,
    resizeMode: 'contain',
  },
  miniDieFallback: {
    fontSize: 14,
    fontWeight: '700',
  },
  amountSummaryBox: {
    width: '100%',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
  },
  amountBoxWin: {
    backgroundColor: 'rgba(34, 197, 94, 0.16)',
    borderColor: 'rgba(74, 222, 128, 0.45)',
  },
  amountBoxLose: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: 'rgba(248, 113, 113, 0.4)',
  },
  amountLabel: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontFamily: 'Outfit_600SemiBold',
    letterSpacing: 1,
  },
  amountValueWin: {
    color: '#4ADE80',
    fontSize: 26,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
  },
  amountValueLose: {
    color: '#FCA5A5',
    fontSize: 22,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
  },
  betDetailRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  betDetailLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  betDetailImage: {
    width: 20,
    height: 20,
    resizeMode: 'contain',
  },
  betDetailFace: {
    color: '#FFFBEB',
    fontSize: 12,
    fontFamily: 'Outfit_500Medium',
  },
  betDetailPayout: {
    fontSize: 12,
    fontFamily: 'Outfit_700Bold',
  },
  textGreen: {
    color: '#4ADE80',
  },
  textRed: {
    color: '#FCA5A5',
  },
  balancePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    marginBottom: 14,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  balanceLabel: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontFamily: 'Outfit_400Regular',
  },
  balanceValue: {
    color: Colors.goldBright,
    fontSize: 13,
    fontFamily: 'Outfit_700Bold',
  },
  modalCtaButton: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
  },
  modalCtaGradient: {
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  modalCtaText: {
    color: '#FFFBEB',
    fontSize: 13,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    letterSpacing: 1,
  },
});
