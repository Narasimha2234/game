import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  ImageBackground,
  Animated,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Colors } from '../constants/colors';
import { DICE_FACE_BY_NUMBER } from '../constants/diceFaces';
import { usePlayerStore } from '../store/playerStore';
import { useGameStore } from '../store/gameStore';
import Icon3D from '../components/Icon3D';

export type AppScreen = 'home' | 'game' | 'profile' | 'history' | 'rewards';

const HOME_BG_PORTRAIT = require('../../assets/images/home_bg_portrait.png');

interface HomeScreenProps {
  onNavigate: (screen: AppScreen) => void;
}

const HomeScreen: React.FC<HomeScreenProps> = ({ onNavigate }) => {
  const { player, walletBalance } = usePlayerStore();
  const { hapticEnabled } = useGameStore();

  const playPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(playPulse, {
          toValue: 1.03,
          duration: 950,
          useNativeDriver: true,
        }),
        Animated.timing(playPulse, {
          toValue: 1,
          duration: 950,
          useNativeDriver: true,
        }),
      ])
    );

    pulseLoop.start();
    return () => pulseLoop.stop();
  }, [playPulse]);

  const navigateWithHaptic = (screen: AppScreen) => {
    if (hapticEnabled && Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    onNavigate(screen);
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Full-bleed 9:16 3D Dice Board Background with Top Spotlight Glow */}
      <ImageBackground
        source={HOME_BG_PORTRAIT}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
      >
        <SafeAreaView style={styles.safeArea}>
          {/* Top Bar: Wallet Pill (Left) + Profile & Free Coins Stack (Right) */}
          <View style={styles.topBar}>
            <View style={styles.walletPill}>
              <View style={styles.walletIconWrap}>
                <Text style={styles.walletEmoji}>🪙</Text>
              </View>
              <Text style={styles.walletText}>
                ₹{Number(walletBalance).toLocaleString('en-IN')}
              </Text>
            </View>

            <View style={styles.topRightCol}>
              <TouchableOpacity
                onPress={() => navigateWithHaptic('profile')}
                activeOpacity={0.82}
                style={styles.profileBtn}
              >
                <View style={styles.profileTextCol}>
                  <Text style={styles.profileName} numberOfLines={1}>
                    {player?.name || 'Player'}
                  </Text>
                  <Text style={styles.profileLabel}>PROFILE →</Text>
                </View>
                <Icon3D
                  imageSource={DICE_FACE_BY_NUMBER[6]}
                  size={40}
                  variant="gold"
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigateWithHaptic('rewards')}
                activeOpacity={0.85}
                style={styles.freeCoinsLip}
              >
                <LinearGradient
                  colors={Colors.gradientGold}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.freeCoinsBtn}
                >
                  <Text style={styles.freeCoinsEmoji}>🎁</Text>
                  <Text style={styles.freeCoinsText}>FREE COINS</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>

          {/* Spacer keeping the 3D dice board artwork completely clear in the center */}
          <View style={styles.boardClearSpace} pointerEvents="none" />

          {/* Bottom Brand Title, Highlights & PLAY NOW CTA */}
          <View style={styles.bottomSection}>
            <View style={styles.brandBlock}>
              <View style={styles.brandTitleRow}>
                <Text style={styles.brandWhite}>GOOD</Text>
                <Text style={styles.brandGold}>GUDI</Text>
              </View>
              <Text style={styles.tagline}>FESTIVAL SIX-DICE BOARD</Text>
            </View>

            <View style={styles.highlightsRow}>

            </View>

            <Animated.View style={{ transform: [{ scale: playPulse }] }}>
              <TouchableOpacity
                onPress={() => navigateWithHaptic('game')}
                activeOpacity={0.88}
                style={styles.playLip}
              >
                <LinearGradient
                  colors={Colors.gradientButton}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.playBtn}
                >
                  <View style={styles.playSheen} />
                  <Text style={styles.playText}>PLAY NOW</Text>
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </SafeAreaView>
      </ImageBackground>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.backgroundDeep,
  },
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 18,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  walletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(38, 17, 59, 0.9)',
    borderWidth: 1.5,
    borderColor: Colors.gold,
    borderRadius: 22,
    paddingLeft: 6,
    paddingRight: 14,
    paddingVertical: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 5,
    elevation: 5,
  },
  walletIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(250, 204, 21, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletEmoji: {
    fontSize: 15,
  },
  walletText: {
    color: '#FEF9C3',
    fontSize: 14,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
  },
  topRightCol: {
    alignItems: 'flex-end',
    gap: 8,
  },
  profileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: 'rgba(59, 21, 14, 0.9)',
    borderWidth: 1.5,
    borderColor: 'rgba(250, 204, 21, 0.5)',
    borderRadius: 24,
    paddingLeft: 12,
    paddingRight: 5,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 5,
    elevation: 6,
  },
  profileTextCol: {
    alignItems: 'flex-end',
    maxWidth: 105,
  },
  profileName: {
    color: Colors.textPrimary,
    fontSize: 13,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '700',
  },
  profileLabel: {
    color: Colors.goldBright,
    fontSize: 9,
    fontFamily: 'Outfit_700Bold',
    letterSpacing: 0.7,
  },
  freeCoinsLip: {
    borderRadius: 14,
    backgroundColor: '#9A3412',
    paddingBottom: 2.5,
    shadowColor: Colors.gold,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 6,
    elevation: 6,
  },
  freeCoinsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 13,
    borderWidth: 1.2,
    borderColor: '#FEF9C3',
  },
  freeCoinsEmoji: {
    fontSize: 12,
  },
  freeCoinsText: {
    color: '#3B150E',
    fontSize: 10.5,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  boardClearSpace: {
    flex: 1,
  },
  bottomSection: {
    gap: 12,
  },
  brandBlock: {
    alignItems: 'center',
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandWhite: {
    color: Colors.textPrimary,
    fontSize: 34,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    letterSpacing: 2.5,
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 8,
  },
  brandGold: {
    color: Colors.gold,
    fontSize: 34,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    letterSpacing: 2.5,
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 8,
  },
  tagline: {
    color: '#FDE68A',
    fontSize: 11,
    fontFamily: 'Outfit_600SemiBold',
    letterSpacing: 2,
    marginTop: -2,
  },
  highlightsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  highlightPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(38, 17, 59, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.35)',
    borderRadius: 14,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  highlightEmoji: {
    fontSize: 14,
  },
  highlightText: {
    color: '#FEF9C3',
    fontSize: 11.5,
    fontFamily: 'Outfit_600SemiBold',
  },
  playLip: {
    borderRadius: 22,
    backgroundColor: '#9A3412',
    paddingBottom: 5,
    shadowColor: Colors.gold,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 10,
  },
  playBtn: {
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#FEF9C3',
    paddingVertical: 17,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  playSheen: {
    position: 'absolute',
    top: 1,
    left: 18,
    right: 18,
    height: '40%',
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
    borderRadius: 14,
  },
  playText: {
    color: '#3B150E',
    fontSize: 20,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    letterSpacing: 2,
  },
});

export default HomeScreen;
