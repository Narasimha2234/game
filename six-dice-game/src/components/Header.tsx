import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Animated,
  Modal,
  Pressable,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useGameStore } from '../store/gameStore';
import { usePlayerStore } from '../store/playerStore';
import { useCoinAnimationStore } from '../store/coinAnimationStore';
import { adManager } from '../ads/adManager';
import { Colors } from '../constants/colors';
import { LOGO_DIE_ASSET } from '../constants/diceFaces';
import Icon3D from './Icon3D';
import BackButton3D from './BackButton3D';

interface HeaderProps {
  onBack?: () => void;
}

const Header: React.FC<HeaderProps> = ({ onBack }) => {
  const { soundEnabled, hapticEnabled, toggleSound } = useGameStore();
  const { player, walletBalance, refillWallet } = usePlayerStore();
  const { setWalletAnchor, walletPulseTs, winCountUp, notifyWalletPulse } = useCoinAnimationStore();

  const coinPillRef = useRef<View>(null);
  const pulseScale = useRef(new Animated.Value(1)).current;
  const [displayedBalance, setDisplayedBalance] = useState<number>(walletBalance);
  const [vaultVisible, setVaultVisible] = useState(false);
  const [isLoadingReward, setIsLoadingReward] = useState(false);
  const [vaultNotice, setVaultNotice] = useState<string | null>(null);
  const displayedBalanceRef = useRef<number>(walletBalance);
  const lastWinTsRef = useRef<number>(0);

  const measureWallet = () => {
    coinPillRef.current?.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) {
        setWalletAnchor({ x: x + width * 0.25, y: y + height / 2 });
      }
    });
  };

  useEffect(() => {
    const timer = setTimeout(measureWallet, 200);
    return () => clearTimeout(timer);
  }, []);

  // Pulse wallet pill when coins depart or arrive
  useEffect(() => {
    if (!walletPulseTs) return;
    pulseScale.setValue(1.14);
    Animated.spring(pulseScale, {
      toValue: 1,
      friction: 4,
      tension: 140,
      useNativeDriver: true,
    }).start();
  }, [walletPulseTs, pulseScale]);

  // Smoothly count up wallet balance as winning coins arrive, or sync immediately otherwise
  useEffect(() => {
    if (winCountUp && winCountUp.ts !== lastWinTsRef.current && winCountUp.amount > 0) {
      lastWinTsRef.current = winCountUp.ts;
      const target = walletBalance;
      const start = Math.max(0, target - winCountUp.amount);
      const duration = 1100;
      const startTime = Date.now();

      const interval = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const t = Math.min(1, elapsed / duration);
        // Ease-out cubic count-up
        const eased = 1 - Math.pow(1 - t, 3);
        const current = Math.round(start + (target - start) * eased);
        displayedBalanceRef.current = current;
        setDisplayedBalance(current);
        if (t >= 1) {
          clearInterval(interval);
        }
      }, 30);

      return () => clearInterval(interval);
    } else {
      displayedBalanceRef.current = walletBalance;
      setDisplayedBalance(walletBalance);
    }
  }, [walletBalance, winCountUp]);

  const handleToggleSound = () => {
    if (hapticEnabled && Platform.OS !== 'web') {
      Haptics.selectionAsync();
    }
    toggleSound();
  };

  const handleTapBalance = () => {
    if (hapticEnabled && Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setVaultNotice(null);
    adManager.preloadRewarded();
    setVaultVisible(true);
  };

  const handleWatchRewardVideo = async () => {
    if (isLoadingReward) return;
    if (hapticEnabled && Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    setIsLoadingReward(true);
    setVaultNotice(null);
    // Close modal before presenting native RewardedAd so Android/iOS dialog layers don't block the ad
    setVaultVisible(false);
    const earned = await adManager.showRewardedSpinAd();
    setIsLoadingReward(false);

    if (earned) {
      await refillWallet(100);
      notifyWalletPulse();
      if (hapticEnabled && Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } else {
      setVaultNotice('Watch the full video to earn +100 chips.');
      setVaultVisible(true);
    }
  };

  return (
    <View style={styles.wrapper}>
      {/* Extruded 3D Wood Crest Shell */}
      <View style={styles.woodLip}>
        <LinearGradient
          colors={Colors.gradientWood}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.woodBar}
        >
          <View style={styles.woodHighlight} />
          <View style={[styles.rivet, styles.rivetL]} />
          <View style={[styles.rivet, styles.rivetR]} />

          {/* Left: Optional Back + Custom 3D Symbol-Face Die Logo + Brand */}
          <View style={styles.brandBlock}>
            {onBack && <BackButton3D onPress={onBack} />}
            <Icon3D imageSource={LOGO_DIE_ASSET} size={40} variant="gold" />
            <View style={styles.titleColumn}>
              <View style={styles.titleRow}>
                <Text style={styles.title}>GOOD</Text>
                <Text style={styles.titleAccent}>GUDI</Text>
              </View>
              <View style={styles.playerPill}>
                <Text style={styles.subtitle} numberOfLines={1}>
                  🎪 {player?.name || 'Player'}
                </Text>
              </View>
            </View>
          </View>

          {/* Right: Sound Toggle + 3D Coin Vault Pill */}
          <View style={styles.rightSection}>
            <TouchableOpacity
              onPress={handleToggleSound}
              activeOpacity={0.75}
              style={styles.soundBtn}
            >
              <Icon3D
                emoji={soundEnabled ? '🔊' : '🔇'}
                size={34}
                variant={soundEnabled ? 'plum' : 'wood'}
              />
            </TouchableOpacity>

            <Animated.View
              ref={coinPillRef}
              onLayout={measureWallet}
              style={[styles.coinOuter, { transform: [{ scale: pulseScale }] }]}
            >
              <TouchableOpacity onPress={handleTapBalance} activeOpacity={0.82}>
                <LinearGradient colors={['#2E1065', '#150628']} style={styles.coinPill}>
                  <View style={styles.coinBadge}>
                    <Text style={styles.coinEmoji}>🪙</Text>
                  </View>
                  <Text style={styles.balanceText}>
                    {Number(displayedBalance).toLocaleString('en-IN')}
                  </Text>
                  <LinearGradient colors={Colors.gradientGold} style={styles.plusBtn}>
                    <Text style={styles.plusText}>+</Text>
                  </LinearGradient>
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </LinearGradient>
      </View>

      {/* Premium Mela Carnival Coin Vault Modal */}
      <Modal
        visible={vaultVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setVaultVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setVaultVisible(false)}>
          <Pressable style={styles.modalShell} onPress={() => {}}>
            <LinearGradient
              colors={['#4C1D95', '#2E1065', '#1B0A2E']}
              style={styles.modalCard}
            >
              <View style={styles.modalGloss} />

              <Icon3D emoji="🪙" size={58} variant="gold" style={{ marginBottom: 8 }} />
              <Text style={styles.modalTitle}>COIN VAULT</Text>
              <Text style={styles.modalSubtitle}>Free offline festival chips</Text>

              {/* Emerald Felt Current Balance Box */}
              <LinearGradient colors={Colors.gradientFelt} style={styles.modalBalanceBox}>
                <Text style={styles.modalBalanceLabel}>CURRENT BALANCE</Text>
                <Text style={styles.modalBalanceValue}>
                  ₹{Number(walletBalance).toLocaleString('en-IN')}
                </Text>
              </LinearGradient>

              <Text style={styles.packHeading}>NEED MORE CHIPS?</Text>
              <TouchableOpacity
                style={[styles.rewardLip, isLoadingReward && { opacity: 0.7 }]}
                onPress={handleWatchRewardVideo}
                disabled={isLoadingReward}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={['#10B981', '#059669']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.rewardBtn}
                >
                  <Text style={styles.rewardEmoji}>🎬</Text>
                  <Text style={styles.rewardText}>
                    {isLoadingReward ? 'LOADING VIDEO...' : 'WATCH AD FOR +100'}
                  </Text>
                  {!isLoadingReward && <Text style={styles.rewardEmoji}>🪙</Text>}
                </LinearGradient>
              </TouchableOpacity>

              {vaultNotice && (
                <Text style={styles.vaultNoticeText}>{vaultNotice}</Text>
              )}

              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setVaultVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.closeBtnText}>CLOSE</Text>
              </TouchableOpacity>
            </LinearGradient>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 3,
  },
  woodLip: {
    borderRadius: 20,
    backgroundColor: '#240B06',
    paddingBottom: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
  woodBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(250, 204, 21, 0.55)',
    overflow: 'hidden',
  },
  woodHighlight: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    height: 2,
    backgroundColor: 'rgba(254, 240, 138, 0.4)',
    borderRadius: 2,
  },
  rivet: {
    position: 'absolute',
    top: 6,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: Colors.gold,
    opacity: 0.75,
  },
  rivetL: { left: 6 },
  rivetR: { right: 6 },
  brandBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  backBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleColumn: {
    justifyContent: 'center',
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    color: Colors.textPrimary,
    fontSize: 17,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    letterSpacing: 1.2,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  titleAccent: {
    color: Colors.gold,
    fontSize: 17,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    letterSpacing: 1.2,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  playerPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(25, 11, 40, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.28)',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  subtitle: {
    color: '#FDE68A',
    fontSize: 9.5,
    fontFamily: 'Outfit_600SemiBold',
    letterSpacing: 0.4,
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  soundBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinOuter: {
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 5,
  },
  coinPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 5,
    paddingRight: 5,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.gold,
  },
  coinBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(250, 204, 21, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinEmoji: {
    fontSize: 14,
  },
  balanceText: {
    color: '#FEF9C3',
    fontSize: 14,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  plusBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FEF9C3',
  },
  plusText: {
    color: '#3B150E',
    fontSize: 14,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    lineHeight: 16,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 18, 0.84)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalShell: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 26,
    backgroundColor: '#240B06',
    paddingBottom: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.65,
    shadowRadius: 14,
    elevation: 14,
  },
  modalCard: {
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.gold,
    overflow: 'hidden',
  },
  modalGloss: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 2,
    backgroundColor: 'rgba(254, 240, 138, 0.4)',
  },
  modalTitle: {
    color: Colors.goldBright,
    fontSize: 20,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  modalSubtitle: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontFamily: 'Outfit_400Regular',
    marginTop: 2,
    marginBottom: 14,
  },
  modalBalanceBox: {
    width: '100%',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(74, 222, 128, 0.5)',
    marginBottom: 16,
  },
  modalBalanceLabel: {
    color: '#A7F3D0',
    fontSize: 10,
    fontFamily: 'Outfit_700Bold',
    letterSpacing: 1.1,
  },
  modalBalanceValue: {
    color: '#4ADE80',
    fontSize: 28,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    marginTop: 2,
  },
  packHeading: {
    color: '#FDE68A',
    fontSize: 10,
    fontFamily: 'Outfit_700Bold',
    letterSpacing: 1,
    marginBottom: 8,
  },
  rewardLip: {
    width: '100%',
    borderRadius: 16,
    backgroundColor: '#064E3B',
    paddingBottom: 3.5,
    marginBottom: 12,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 6,
  },
  rewardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  rewardEmoji: {
    fontSize: 16,
  },
  rewardText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  vaultNoticeText: {
    color: '#FDE68A',
    fontSize: 11.5,
    fontFamily: 'Outfit_500Medium',
    textAlign: 'center',
    marginBottom: 10,
  },
  closeBtn: {
    width: '100%',
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
  },
  closeBtnText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontFamily: 'Outfit_700Bold',
    letterSpacing: 1.2,
  },
});

export default Header;
