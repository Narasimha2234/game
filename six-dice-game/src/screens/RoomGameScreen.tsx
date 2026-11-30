import React, { useEffect, useMemo } from 'react';
import {
  Alert,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Colors, SYMBOL_META } from '../constants/colors';
import { DICE_FACE_BY_NUMBER } from '../constants/diceFaces';
import BackButton3D from '../components/BackButton3D';
import AdBanner from '../components/AdBanner';
import DealerTableStage from '../components/DealerTableStage';
import { useRouter } from 'expo-router';
import { useRoomStore } from '../store/roomStore';

const CHIP_AMOUNTS = [10, 50, 100, 500];

const RoomGameScreen: React.FC = () => {
  const router = useRouter();
  const {
    snapshot,
    selectedNumber,
    betAmount,
    setSelectedNumber,
    setBetAmount,
    placeBet,
    exitRoom,
    endRoom,
    error,
    connectionStatus,
  } = useRoomStore();

  useEffect(() => {
    if (!snapshot || snapshot.status === 'ENDED') {
      router.replace('/room/summary');
    }
  }, [snapshot, router]);

  const selfParticipant = useMemo(
    () =>
      snapshot?.participants.find((p) => p.id === snapshot.myPlayerId) ?? null,
    [snapshot]
  );

  const hostParticipant = useMemo(
    () => snapshot?.participants.find((p) => p.isHost) ?? null,
    [snapshot]
  );

  const myBetsByFace = useMemo(() => {
    const map: Record<number, number> = {};
    if (!snapshot) return map;
    for (const bet of snapshot.myBets) {
      map[bet.selectedNumber] = (map[bet.selectedNumber] ?? 0) + bet.amount;
    }
    return map;
  }, [snapshot]);

  if (!snapshot) {
    return null;
  }

  const {
    config,
    myIsHost,
    roundNumber,
    phase,
    timeLeft,
    diceResults,
    maskedFaceBets,
    lastRoundResult,
  } = snapshot;

  const isHost = myIsHost;
  const hostWallet = hostParticipant?.roomWallet ?? 0;
  const isBettingOpen = phase === 'BETTING_OPEN' && !isHost;
  const myWallet = selfParticipant?.roomWallet ?? 0;

  const handleExitOrEnd = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      isHost ? 'End Room?' : 'Exit Room?',
      isHost
        ? 'Ending the room will settle the session and show the Room Overview for everyone.'
        : 'You can exit anytime and view your Room Overview.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: isHost ? 'End Room' : 'Exit Room',
          style: 'destructive',
          onPress: async () => {
            if (isHost) {
              await endRoom();
            } else {
              await exitRoom();
            }
            router.replace('/room/summary');
          },
        },
      ]
    );
  };

  const handleSelectFace = (num: number) => {
    if (!isBettingOpen) return;
    Haptics.selectionAsync();
    setSelectedNumber(selectedNumber === num ? null : num);
  };

  const handlePlaceBet = async () => {
    if (!isBettingOpen || selectedNumber === null) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    await placeBet(selectedNumber, betAmount);
  };

  const handleMax = () => {
    if (myWallet < 10) return;
    Haptics.selectionAsync();
    const maxAllowed = Math.floor(myWallet / 10) * 10;
    setBetAmount(maxAllowed);
  };

  const phaseLabel =
    phase === 'SHAKING'
      ? 'SHAKING BOX...'
      : phase === 'BETTING_OPEN'
      ? 'PLACE BETS'
      : phase === 'ROLLING'
      ? 'LIFTING BOX...'
      : 'ROUND REVEALED';

  return (
    <LinearGradient colors={Colors.gradientCanopy} style={styles.root}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <AdBanner style={styles.bannerTop} />

        {/* Top Room HUD */}
        <View style={styles.topHud}>
          <BackButton3D onPress={handleExitOrEnd} label={isHost ? 'End' : 'Exit'} />

          <View style={styles.roomBadge}>
            <Text style={styles.roomNameText} numberOfLines={1}>
              {config.roomName}
            </Text>
            <Text style={styles.roomCodeText}>
              {config.roomCode} • {snapshot.participants.length} players
            </Text>
          </View>

          <View style={styles.walletHud}>
            <Text style={styles.walletHudLabel}>
              {isHost ? '👑 HOST BANK' : '🪙 ROOM COINS'}
            </Text>
            <Text style={styles.walletHudValue}>
              ₹{(isHost ? hostWallet : myWallet).toLocaleString('en-IN')}
            </Text>
          </View>
        </View>

        {/* Round Marquee */}
        <View style={styles.marquee}>
          <View style={styles.roundPill}>
            <Text style={styles.roundPillText}>ROUND #{roundNumber}</Text>
          </View>
          <Text style={styles.phaseText}>{phaseLabel}</Text>
          <View style={styles.timerBadge}>
            <Text style={styles.timerText}>{timeLeft}s</Text>
          </View>
        </View>

        {connectionStatus === 'reconnecting' || connectionStatus === 'offline' ? (
          <Text style={styles.errorBanner}>
            {connectionStatus === 'reconnecting'
              ? '🔄 Reconnecting to table...'
              : '⚠️ Connection lost — check your internet'}
          </Text>
        ) : error ? (
          <Text style={styles.errorBanner}>⚠️ {error}</Text>
        ) : null}

        {/* Dealer & Emerald Felt Table Stage */}
        <View style={styles.diceTableWrap}>
          <DealerTableStage
            phase={phase}
            roundNumber={roundNumber}
            diceResults={diceResults}
          />
          {phase === 'SETTLED' && lastRoundResult ? (
            <View style={styles.settledOverlay}>
              <Text style={styles.settledText}>
                {isHost
                  ? `Host Net: ${lastRoundResult.hostNetDelta >= 0 ? '+' : ''}₹${lastRoundResult.hostNetDelta.toLocaleString('en-IN')}`
                  : lastRoundResult.myTotalBet === 0
                  ? 'Skipped this round'
                  : lastRoundResult.myHasWon
                  ? `🎉 Won ₹${lastRoundResult.myTotalWon.toLocaleString('en-IN')}!`
                  : `Lost ₹${lastRoundResult.myTotalBet.toLocaleString('en-IN')}`}
              </Text>
            </View>
          ) : null}
        </View>

        {/* 2x3 Betting Mat with Masked Opponent Chips */}
        <LinearGradient colors={Colors.gradientWood} style={styles.matFrame}>
          <View style={styles.matGrid}>
            {[1, 2, 3, 4, 5, 6].map((num) => {
              const meta = SYMBOL_META[num];
              const isSelected = selectedNumber === num;
              const myStake = myBetsByFace[num] ?? 0;
              const summary = maskedFaceBets[num];
              const otherCount = summary?.otherBettorsCount ?? 0;
              const otherColors = summary?.otherBettorColors ?? [];

              return (
                <TouchableOpacity
                  key={num}
                  onPress={() => handleSelectFace(num)}
                  disabled={!isBettingOpen}
                  activeOpacity={0.85}
                  style={[
                    styles.faceCard,
                    { backgroundColor: meta.gradient[0], borderColor: meta.border },
                    isSelected && styles.faceCardSelected,
                    myStake > 0 && styles.faceCardHasMyBet,
                  ]}
                >
                  {/* Masked Opponent Dots (visual only, NO rupee amounts) */}
                  {otherCount > 0 ? (
                    <View style={styles.otherBetsRow}>
                      {otherColors.slice(0, 4).map((color, idx) => (
                        <View
                          key={`${num}-dot-${idx}`}
                          style={[styles.otherDot, { backgroundColor: color }]}
                        />
                      ))}
                      {otherCount > 4 ? (
                        <Text style={styles.otherMore}>+{otherCount - 4}</Text>
                      ) : null}
                    </View>
                  ) : null}

                  <Image
                    source={DICE_FACE_BY_NUMBER[num]}
                    style={styles.faceImage}
                    resizeMode="contain"
                  />
                  <Text style={styles.faceName}>{meta.name}</Text>

                  {/* My exact bet amount */}
                  {myStake > 0 ? (
                    <View style={styles.myBetPill}>
                      <Text style={styles.myBetText}>
                        ₹{myStake.toLocaleString('en-IN')}
                      </Text>
                    </View>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </LinearGradient>

        {/* Bottom Controls */}
        {isHost ? (
          <View style={styles.hostFooter}>
            <Text style={styles.hostNote}>
              👑 Host View • Opponent bet amounts are private to players until settled
            </Text>
            <TouchableOpacity
              onPress={handleExitOrEnd}
              activeOpacity={0.88}
              style={styles.endRoomBtn}
            >
              <Text style={styles.endRoomText}>END ROOM & VIEW OVERVIEW</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.playerFooter}>
            <View style={styles.chipRow}>
              {CHIP_AMOUNTS.map((amt) => {
                const active = betAmount === amt;
                return (
                  <TouchableOpacity
                    key={amt}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setBetAmount(amt);
                    }}
                    style={[styles.chipBtn, active && styles.chipBtnActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {amt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity onPress={handleMax} style={styles.chipBtn}>
                <Text style={styles.chipText}>MAX</Text>
              </TouchableOpacity>

              <View style={styles.stepper}>
                <TouchableOpacity
                  onPress={() => setBetAmount(betAmount - 10)}
                  style={styles.stepBtn}
                >
                  <Text style={styles.stepBtnText}>-10</Text>
                </TouchableOpacity>
                <Text style={styles.stepValue}>₹{betAmount}</Text>
                <TouchableOpacity
                  onPress={() => setBetAmount(betAmount + 10)}
                  style={styles.stepBtn}
                >
                  <Text style={styles.stepBtnText}>+10</Text>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              onPress={handlePlaceBet}
              disabled={!isBettingOpen || selectedNumber === null || myWallet < betAmount}
              activeOpacity={0.88}
              style={[
                styles.placeBetBtn,
                (!isBettingOpen || selectedNumber === null || myWallet < betAmount) &&
                  styles.placeBetBtnDisabled,
              ]}
            >
              <LinearGradient
                colors={
                  isBettingOpen && selectedNumber !== null
                    ? Colors.gradientGold
                    : ['#4C1D95', '#3B0764']
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.placeBetGradient}
              >
                <Text
                  style={[
                    styles.placeBetText,
                    (!isBettingOpen || selectedNumber === null) &&
                      styles.placeBetTextDisabled,
                  ]}
                >
                  {!isBettingOpen
                    ? phaseLabel
                    : selectedNumber === null
                    ? 'TAP A SYMBOL TO BET (OR SKIP ROUND)'
                    : `PLACE ₹${betAmount} ON ${SYMBOL_META[selectedNumber].name}`}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}
      </SafeAreaView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  safeArea: { flex: 1 },
  bannerTop: { marginTop: 2 },
  topHud: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 8,
  },
  roomBadge: {
    flex: 1,
    backgroundColor: 'rgba(28, 12, 50, 0.85)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  roomNameText: {
    color: Colors.goldBright,
    fontSize: 13,
    fontWeight: '900',
  },
  roomCodeText: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '700',
  },
  walletHud: {
    backgroundColor: 'rgba(13, 61, 41, 0.88)',
    borderRadius: 12,
    paddingHorizontal: 10,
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
    marginBottom: 6,
    backgroundColor: 'rgba(18, 8, 34, 0.82)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  roundPill: {
    backgroundColor: Colors.gold,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  roundPillText: {
    color: '#1C0A04',
    fontSize: 11,
    fontWeight: '900',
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
  errorBanner: {
    color: '#FCA5A5',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 4,
  },
  diceTableWrap: {
    flex: 1,
    marginHorizontal: 0,
    marginBottom: 4,
    position: 'relative',
  },
  settledOverlay: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    backgroundColor: 'rgba(18, 8, 34, 0.9)',
    borderWidth: 1.5,
    borderColor: Colors.gold,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  settledText: {
    color: Colors.goldBright,
    fontSize: 13,
    fontWeight: '900',
  },
  matFrame: {
    marginHorizontal: 10,
    borderRadius: 18,
    padding: 8,
    borderWidth: 1.5,
    borderColor: 'rgba(251, 191, 36, 0.35)',
  },
  matGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'space-between',
  },
  faceCard: {
    width: '31.8%',
    height: 82,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.16)',
    position: 'relative',
  },
  faceCardSelected: {
    borderColor: Colors.goldBright,
    borderWidth: 2.5,
  },
  faceCardHasMyBet: {
    borderColor: Colors.success,
  },
  otherBetsRow: {
    position: 'absolute',
    top: 4,
    right: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  otherDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    borderWidth: 0.7,
    borderColor: '#FFFFFF',
  },
  otherMore: {
    color: Colors.textPrimary,
    fontSize: 8,
    fontWeight: '900',
  },
  faceImage: {
    width: 34,
    height: 34,
  },
  faceName: {
    color: Colors.textPrimary,
    fontSize: 10,
    fontWeight: '900',
    marginTop: 2,
    letterSpacing: 0.6,
  },
  myBetPill: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    backgroundColor: Colors.gold,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  myBetText: {
    color: '#1C0A04',
    fontSize: 9,
    fontWeight: '900',
  },
  hostFooter: {
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 6,
    gap: 8,
  },
  hostNote: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  endRoomBtn: {
    backgroundColor: '#991B1B',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F87171',
  },
  endRoomText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  playerFooter: {
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 6,
    gap: 8,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  chipBtn: {
    backgroundColor: 'rgba(28, 12, 50, 0.9)',
    borderRadius: 14,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  chipBtnActive: {
    backgroundColor: Colors.gold,
    borderColor: Colors.goldBright,
  },
  chipText: {
    color: Colors.textPrimary,
    fontSize: 11,
    fontWeight: '800',
  },
  chipTextActive: {
    color: '#1C0A04',
    fontWeight: '900',
  },
  stepper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(28, 12, 50, 0.9)',
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  stepBtn: {
    backgroundColor: 'rgba(251, 191, 36, 0.2)',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  stepBtnText: {
    color: Colors.goldBright,
    fontSize: 11,
    fontWeight: '900',
  },
  stepValue: {
    color: Colors.textPrimary,
    fontSize: 12,
    fontWeight: '900',
  },
  placeBetBtn: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  placeBetBtnDisabled: {
    opacity: 0.85,
  },
  placeBetGradient: {
    paddingVertical: 13,
    alignItems: 'center',
  },
  placeBetText: {
    color: '#1C0A04',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  placeBetTextDisabled: {
    color: Colors.textSecondary,
  },
});

export default RoomGameScreen;
