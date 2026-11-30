import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useGameStore } from '../store/gameStore';
import { Colors } from '../constants/colors';

const HostCountdownCards: React.FC = () => {
  const {
    serverPhase,
    timeLeft,
    roundNumber,
    betTimeSeconds,
    rollTimeSeconds,
    intervalTimeSeconds,
  } = useGameStore();

  const isShaking = serverPhase === 'SHAKING';
  const isBettingOpen = serverPhase === 'BETTING_OPEN';
  const isRolling = serverPhase === 'ROLLING';

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value(1)).current;

  const totalDuration = isShaking
    ? 5
    : isBettingOpen
    ? betTimeSeconds
    : isRolling
    ? rollTimeSeconds
    : intervalTimeSeconds;

  const progressRatio = Math.max(0, Math.min(1, timeLeft / Math.max(1, totalDuration)));

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: progressRatio,
      duration: 450,
      useNativeDriver: false,
    }).start();
  }, [progressRatio, progressAnim]);

  useEffect(() => {
    if (isBettingOpen || isRolling) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.07,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }
  }, [isBettingOpen, isRolling, pulseAnim]);

  let badgeColor = '#4ADE80';
  let barColors: readonly [string, string] = ['#4ADE80', '#16A34A'];
  let statusText = 'BETS OPEN';
  let phaseHint = 'Tap symbols to place chips';

  if (isShaking) {
    badgeColor = '#FACC15';
    barColors = ['#FDE047', '#EA580C'];
    statusText = 'SHAKING BOX';
    phaseHint = 'Dealer is shaking the dice...';
  } else if (isRolling) {
    badgeColor = '#FACC15';
    barColors = ['#FDE047', '#EA580C'];
    statusText = 'LIFTING BOX';
    phaseHint = 'Revealing dice on table...';
  } else if (serverPhase === 'SETTLED') {
    badgeColor = '#F472B6';
    barColors = ['#F472B6', '#9333EA'];
    statusText = 'SETTLED';
    phaseHint = 'Next round starting...';
  }

  const isUrgent = isBettingOpen && timeLeft <= 5;
  if (isUrgent) {
    badgeColor = '#FB7185';
    barColors = ['#FB7185', '#E11D48'];
  }

  const barWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.container}>
      {/* Extruded 3D Marquee Shell */}
      <View style={styles.marqueeLip}>
        <LinearGradient
          colors={['#2E1065', '#1F0B3A', '#150628']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.marqueeBody, { borderColor: `${badgeColor}77` }]}
        >
          <View style={styles.topGloss} />

          {/* Left: 3D Brass Round Shield */}
          <View style={styles.shieldLip}>
            <LinearGradient colors={Colors.gradientGold} style={styles.shieldFace}>
              <Text style={styles.shieldLabel}>ROUND</Text>
              <Text style={styles.shieldNumber}>#{roundNumber}</Text>
            </LinearGradient>
          </View>

          {/* Center: Live Phase Pill + Animated Progress Bar */}
          <View style={styles.centerStage}>
            <View style={styles.statusRow}>
              <View
                style={[
                  styles.statusPill,
                  {
                    backgroundColor: `${badgeColor}22`,
                    borderColor: `${badgeColor}99`,
                  },
                ]}
              >
                <View style={[styles.statusDot, { backgroundColor: badgeColor }]} />
                <Text style={[styles.statusText, { color: badgeColor }]}>{statusText}</Text>
              </View>
              <Text style={styles.hintText} numberOfLines={1}>
                {phaseHint}
              </Text>
            </View>

            {/* Progress Track */}
            <View style={styles.progressTrack}>
              <Animated.View style={[styles.progressFillWrap, { width: barWidth }]}>
                <LinearGradient
                  colors={barColors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.progressFill}
                />
              </Animated.View>
            </View>
          </View>

          {/* Right: 3D Recessed Countdown Dial */}
          <Animated.View
            style={[
              styles.dialOuter,
              {
                borderColor: badgeColor,
                shadowColor: badgeColor,
              },
              (isBettingOpen || isRolling) && { transform: [{ scale: pulseAnim }] },
            ]}
          >
            <LinearGradient colors={['#1A0836', '#0D041C']} style={styles.dialInner}>
              <Text style={[styles.timerValue, { color: badgeColor }]}>{timeLeft}</Text>
              <Text style={styles.timerUnit}>SEC</Text>
            </LinearGradient>
          </Animated.View>
        </LinearGradient>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  marqueeLip: {
    borderRadius: 18,
    backgroundColor: '#0E041C',
    paddingBottom: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 6,
    elevation: 7,
  },
  marqueeBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1.5,
    gap: 10,
    overflow: 'hidden',
  },
  topGloss: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    height: 1.5,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  shieldLip: {
    borderRadius: 12,
    backgroundColor: '#78350F',
    paddingBottom: 2.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 3,
    elevation: 4,
  },
  shieldFace: {
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#FEF9C3',
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignItems: 'center',
  },
  shieldLabel: {
    color: '#78350F',
    fontSize: 7.5,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    letterSpacing: 1,
  },
  shieldNumber: {
    color: '#3B150E',
    fontSize: 14,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
  },
  centerStage: {
    flex: 1,
    gap: 6,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 9.5,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  hintText: {
    color: '#E9D5FF',
    fontSize: 10.5,
    fontFamily: 'Outfit_500Medium',
    flex: 1,
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
  },
  progressFillWrap: {
    height: '100%',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    flex: 1,
  },
  dialOuter: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
    padding: 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.65,
    shadowRadius: 6,
    elevation: 6,
  },
  dialInner: {
    flex: 1,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerValue: {
    fontSize: 15,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    lineHeight: 16,
  },
  timerUnit: {
    color: '#A78BFA',
    fontSize: 7,
    fontFamily: 'Outfit_700Bold',
    letterSpacing: 0.6,
  },
});

export default HostCountdownCards;
