import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  Platform,
  Alert,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useGameStore } from '../store/gameStore';
import { usePlayerStore } from '../store/playerStore';
import { Colors, SYMBOL_META } from '../constants/colors';

const RollButton: React.FC = () => {
  const {
    phase,
    serverPhase,
    hapticEnabled,
    placeBet,
    isPlacingBet,
    betAmount,
    selectedNumber,
  } = useGameStore();
  const { walletBalance } = usePlayerStore();

  const isBettingOpen = serverPhase === 'BETTING_OPEN';
  const isRolling = serverPhase === 'ROLLING';
  const isDisabled = !isBettingOpen || isRolling || isPlacingBet;

  const handlePress = async () => {
    if (isDisabled) return;

    if (betAmount < 10 || betAmount % 10 !== 0) {
      Alert.alert(
        'Invalid Bet Amount',
        'Please place bets in multiples of ₹10 (e.g. ₹10, ₹20, ₹50, ₹100).'
      );
      return;
    }

    if (walletBalance < betAmount) {
      Alert.alert(
        'Insufficient Balance',
        `You need ₹${betAmount} chips to place this bet. Current balance: ₹${walletBalance}.\n\nTap the coin pill at the top to claim free chips!`
      );
      return;
    }

    if (hapticEnabled && Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    try {
      const success = await placeBet();
      if (success && hapticEnabled && Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (err: any) {
      Alert.alert('Bet Failed', err?.message || 'Could not place bet.');
    }
  };

  const symbolName = SYMBOL_META[selectedNumber]?.name || 'SYMBOL';
  let buttonText = `PLACE ₹${betAmount} ON ${symbolName}`;
  if (isPlacingBet) buttonText = 'PLACING BET...';
  else if (isRolling) buttonText = 'DICE ROLLING...';
  else if (serverPhase !== 'BETTING_OPEN') buttonText = 'ROUND SETTLING...';

  return (
    <View style={styles.wrapper}>
      <View style={[styles.extrudedLip, isDisabled && styles.extrudedLipDisabled]}>
        <Pressable
          onPress={handlePress}
          style={({ pressed }) => [
            styles.pressable,
            pressed && !isDisabled && styles.pressed,
          ]}
          disabled={isDisabled}
        >
          <LinearGradient
            colors={
              isDisabled
                ? ['#4C1D95', '#3B0764', '#2E1065']
                : Colors.gradientButton
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.gradient, isDisabled && styles.gradientDisabled]}
          >
            <View style={styles.topSheen} />
            <Text style={[styles.label, isDisabled && styles.labelDisabled]}>
              {buttonText}
            </Text>
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 4,
  },
  extrudedLip: {
    borderRadius: 18,
    backgroundColor: '#9A3412',
    paddingBottom: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
  extrudedLipDisabled: {
    backgroundColor: '#1E1B4B',
    paddingBottom: 2,
  },
  pressable: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  pressed: {
    transform: [{ translateY: 2 }],
  },
  gradient: {
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#FEF9C3',
  },
  gradientDisabled: {
    borderColor: 'rgba(167, 139, 250, 0.35)',
  },
  topSheen: {
    position: 'absolute',
    top: 1,
    left: 14,
    right: 14,
    height: '40%',
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    borderRadius: 12,
  },
  label: {
    color: '#3B150E',
    fontSize: 15,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  labelDisabled: {
    color: '#E9D5FF',
  },
});

export default RollButton;
