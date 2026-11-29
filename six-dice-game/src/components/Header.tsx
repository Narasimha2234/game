import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useGameStore } from '../store/gameStore';
import { useAuthStore } from '../store/authStore';
import { Colors } from '../constants/colors';

const Header: React.FC = () => {
  const { soundEnabled, hapticEnabled, toggleSound } = useGameStore();
  const { user, walletBalance, refreshWallet, refillDemoWallet, logout } = useAuthStore();

  const isDemo = !!(user?.isDemo || user?.email?.startsWith('demo_'));

  const handleToggleSound = () => {
    if (hapticEnabled && Platform.OS !== 'web') {
      Haptics.selectionAsync();
    }
    toggleSound();
  };

  const handleTapBalance = async () => {
    if (hapticEnabled && Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    if (isDemo) {
      await refillDemoWallet();
    } else {
      refreshWallet();
    }
  };

  return (
    <View style={styles.container}>
      {/* Left: Brand Logo & Title */}
      <View style={styles.brandBlock}>
        <View style={styles.logoBadge}>
          <Text style={styles.logoBadgeIcon}>🎲</Text>
        </View>
        <View style={styles.titleColumn}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>GOOD</Text>
            <Text style={styles.titleAccent}>GUDI</Text>
            {isDemo && (
              <View style={styles.demoBadge}>
                <Text style={styles.demoBadgeText}>DEMO</Text>
              </View>
            )}
          </View>
          <Text style={styles.subtitle}>
            {isDemo ? 'PRACTICE MODE • VIRTUAL CHIPS' : 'REAL-TIME DICE GAME'}
          </Text>
        </View>
      </View>

      {/* Right: Coin Balance Chip & Controls */}
      <View style={styles.rightSection}>
        {/* Coin Balance Chip */}
        <TouchableOpacity
          style={[styles.balanceChip, isDemo && styles.demoBalanceChip]}
          onPress={handleTapBalance}
          activeOpacity={0.8}
        >
          <Text style={styles.coinIcon}>{isDemo ? '🎮' : '🪙'}</Text>
          <Text style={styles.balanceText}>
            {Number(walletBalance).toLocaleString('en-IN')}
          </Text>
          <View style={[styles.plusBtn, isDemo && styles.demoPlusBtn]}>
            <Text style={styles.plusText}>{isDemo ? '↻' : '₹'}</Text>
          </View>
        </TouchableOpacity>

        {/* Exit Button for Demo Mode */}
        {isDemo && (
          <TouchableOpacity
            style={styles.exitBtn}
            onPress={() => logout()}
            activeOpacity={0.7}
          >
            <Text style={styles.exitBtnText}>Exit</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  brandBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(124,58,237,0.25)',
    borderWidth: 1.5,
    borderColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
    elevation: 6,
  },
  logoBadgeIcon: {
    fontSize: 20,
  },
  titleColumn: {
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    color: '#ffffff',
    fontSize: 18,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '700',
    letterSpacing: 1,
  },
  titleAccent: {
    color: '#38bdf8',
    fontSize: 18,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '700',
    letterSpacing: 1,
    marginLeft: 4,
  },
  subtitle: {
    color: 'rgba(148,163,184,0.7)',
    fontSize: 9,
    fontFamily: 'Outfit_600SemiBold',
    letterSpacing: 1,
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  balanceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(17,24,39,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(124,58,237,0.35)',
    borderRadius: 20,
    paddingLeft: 8,
    paddingRight: 4,
    paddingVertical: 3,
    gap: 6,
  },
  coinIcon: {
    fontSize: 14,
  },
  balanceText: {
    color: '#ffffff',
    fontSize: 13,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '700',
  },
  plusBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#7c3aed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusText: {
    color: '#ffffff',
    fontSize: 14,
    fontFamily: 'Outfit_700Bold',
    lineHeight: 16,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(17,24,39,0.7)',
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnOff: {
    opacity: 0.5,
  },
  soundIconText: {
    fontSize: 14,
  },
  demoBadge: {
    backgroundColor: '#f59e0b',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
    marginLeft: 6,
  },
  demoBadgeText: {
    color: '#000000',
    fontSize: 9,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  demoBalanceChip: {
    borderColor: 'rgba(245, 158, 11, 0.45)',
    backgroundColor: 'rgba(30, 27, 20, 0.9)',
  },
  demoPlusBtn: {
    backgroundColor: '#f59e0b',
  },
  exitBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exitBtnText: {
    color: '#f87171',
    fontSize: 11,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '700',
  },
});

export default Header;
