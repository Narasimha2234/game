import React from 'react';
import { TouchableOpacity, View, Text, StyleSheet, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Colors } from '../constants/colors';
import { useGameStore } from '../store/gameStore';

interface BackButton3DProps {
  onPress: () => void;
  label?: string;
}

/**
 * Crisp 3D-beveled gaming back button with a sharp geometric chevron and extruded lip.
 */
const BackButton3D: React.FC<BackButton3DProps> = ({ onPress, label }) => {
  const hapticEnabled = useGameStore((s) => s.hapticEnabled);

  const handlePress = () => {
    if (hapticEnabled && Platform.OS !== 'web') {
      Haptics.selectionAsync();
    }
    onPress();
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.8}
      style={styles.lip}
    >
      <LinearGradient
        colors={['#4C1D95', '#2E1065']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.face, label ? styles.faceWithLabel : styles.faceCompact]}
      >
        <View style={styles.sheen} />
        <View style={styles.chevronWrap}>
          <View style={styles.chevronTop} />
          <View style={styles.chevronBottom} />
        </View>
        {label ? <Text style={styles.label}>{label}</Text> : null}
      </LinearGradient>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  lip: {
    borderRadius: 12,
    backgroundColor: '#150628',
    paddingBottom: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 4,
    elevation: 5,
    alignSelf: 'flex-start',
  },
  face: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: Colors.gold,
    overflow: 'hidden',
  },
  faceCompact: {
    width: 34,
    height: 34,
  },
  faceWithLabel: {
    height: 34,
    paddingHorizontal: 12,
    gap: 6,
  },
  sheen: {
    position: 'absolute',
    top: 1,
    left: 4,
    right: 4,
    height: '38%',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderRadius: 8,
  },
  chevronWrap: {
    width: 10,
    height: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chevronTop: {
    width: 8,
    height: 2.4,
    borderRadius: 1.5,
    backgroundColor: Colors.goldBright,
    transform: [{ rotate: '-45deg' }, { translateY: 2 }],
  },
  chevronBottom: {
    width: 8,
    height: 2.4,
    borderRadius: 1.5,
    backgroundColor: Colors.goldBright,
    transform: [{ rotate: '45deg' }, { translateY: -2 }],
  },
  label: {
    color: Colors.textPrimary,
    fontSize: 13,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});

export default BackButton3D;
