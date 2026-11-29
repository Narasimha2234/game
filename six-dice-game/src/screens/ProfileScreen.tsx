import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  TextInput,
  Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePlayerStore } from '../store/playerStore';
import { useGameStore } from '../store/gameStore';
import { Colors } from '../constants/colors';
import { DICE_FACE_BY_NUMBER } from '../constants/diceFaces';
import Icon3D from '../components/Icon3D';
import BackButton3D from '../components/BackButton3D';
import AdBanner from '../components/AdBanner';

const HERO_HEIGHT = 172;

interface ProfileScreenProps {
  onBack?: () => void;
  onOpenHistory?: () => void;
}

const ProfileScreen: React.FC<ProfileScreenProps> = ({ onBack, onOpenHistory }) => {
  const { player, walletBalance, updateName } = usePlayerStore();
  const { soundEnabled, hapticEnabled, toggleSound, toggleHaptic } = useGameStore();

  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(player?.name || 'Player');
  const scrollY = useRef(new Animated.Value(0)).current;

  const handleSaveName = async () => {
    await updateName(nameInput);
    setIsEditingName(false);
  };

  // Smooth parallax transforms for the hero card
  const heroTranslateY = scrollY.interpolate({
    inputRange: [-80, 0, 140],
    outputRange: [24, 0, -45],
    extrapolate: 'clamp',
  });
  const heroScale = scrollY.interpolate({
    inputRange: [-80, 0, 140],
    outputRange: [1.08, 1, 0.94],
    extrapolate: 'clamp',
  });
  const heroOpacity = scrollY.interpolate({
    inputRange: [0, 130],
    outputRange: [1, 0.35],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.backgroundDeep} />
      <LinearGradient
        colors={Colors.gradientCanopy}
        style={StyleSheet.absoluteFill}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
      />

      <SafeAreaView style={styles.safeArea}>
        {/* Top Banner Ad */}
        <AdBanner style={{ marginBottom: 2 }} />

        {/* Top Navigation Row */}
        {onBack && (
          <View style={styles.navBar}>
            <BackButton3D onPress={onBack} label="Home" />
          </View>
        )}

        <Animated.ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true }
          )}
        >
          {/* Parallax Hero Profile Header */}
          <Animated.View
            style={[
              styles.heroParallaxWrap,
              {
                opacity: heroOpacity,
                transform: [{ translateY: heroTranslateY }, { scale: heroScale }],
              },
            ]}
          >
            <View style={styles.heroLip}>
              <LinearGradient colors={Colors.gradientWood} style={styles.heroCard}>
                <View style={styles.topGloss} />
                <View style={styles.heroGlow} pointerEvents="none" />

                <Icon3D
                  imageSource={DICE_FACE_BY_NUMBER[6]}
                  size={68}
                  variant="gold"
                />

                {isEditingName ? (
                  <View style={styles.nameEditRow}>
                    <TextInput
                      style={styles.nameInput}
                      value={nameInput}
                      onChangeText={setNameInput}
                      maxLength={20}
                      autoFocus
                      placeholder="Player name"
                      placeholderTextColor={Colors.textMuted}
                    />
                    <TouchableOpacity style={styles.saveNameBtn} onPress={handleSaveName}>
                      <Text style={styles.saveNameText}>Save</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    onPress={() => {
                      setNameInput(player?.name || 'Player');
                      setIsEditingName(true);
                    }}
                    style={styles.nameRow}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.playerName} numberOfLines={1}>
                      {player?.name || 'Player'}
                    </Text>
                    <View style={styles.editPill}>
                      <Text style={styles.editBadge}>✎ Edit</Text>
                    </View>
                  </TouchableOpacity>
                )}

                <Text style={styles.heroSubtitle}>Goodgudi Player</Text>
              </LinearGradient>
            </View>
          </Animated.View>
          {/* Wallet Balance Card */}
          <View style={styles.vaultLip}>
            <LinearGradient colors={Colors.gradientFelt} style={styles.vaultCard}>
              <View style={styles.vaultLeft}>
                <Text style={styles.vaultLabel}>MY WALLET</Text>
                <Text style={styles.vaultAmount}>
                  ₹{Number(walletBalance).toLocaleString('en-IN')}
                </Text>
                <Text style={styles.vaultSub}>Saved offline on your device</Text>
              </View>
              <Icon3D emoji="🪙" size={44} variant="gold" />
            </LinearGradient>
          </View>

          {/* Game History Navigation Card */}
          {onOpenHistory && (
            <TouchableOpacity
              style={styles.historyCard}
              onPress={onOpenHistory}
              activeOpacity={0.82}
            >
              <View style={styles.settingLeft}>
                <Icon3D emoji="📜" size={38} variant="teal" />
                <View>
                  <Text style={styles.settingLabel}>Game History</Text>
                  <Text style={styles.historySub}>View your wins, bets & chip refills</Text>
                </View>
              </View>
              <Text style={styles.chevron}>→</Text>
            </TouchableOpacity>
          )}

          {/* Game Settings */}
          <Text style={styles.sectionHeading}>GAME SETTINGS</Text>
          <View style={styles.settingsCard}>
            <TouchableOpacity
              style={styles.settingRow}
              onPress={toggleSound}
              activeOpacity={0.8}
            >
              <View style={styles.settingLeft}>
                <Icon3D emoji={soundEnabled ? '🔊' : '🔇'} size={36} variant="plum" />
                <Text style={styles.settingLabel}>Sound Effects</Text>
              </View>
              <View style={[styles.switchTrack, soundEnabled && styles.switchTrackOn]}>
                <View style={[styles.switchThumb, soundEnabled && styles.switchThumbOn]} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.settingRow, { borderBottomWidth: 0 }]}
              onPress={toggleHaptic}
              activeOpacity={0.8}
            >
              <View style={styles.settingLeft}>
                <Icon3D emoji="📳" size={36} variant="teal" />
                <Text style={styles.settingLabel}>Vibration</Text>
              </View>
              <View style={[styles.switchTrack, hapticEnabled && styles.switchTrackOn]}>
                <View style={[styles.switchThumb, hapticEnabled && styles.switchThumbOn]} />
              </View>
            </TouchableOpacity>
          </View>
        </Animated.ScrollView>
      </SafeAreaView>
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
  },
  navBar: {
    paddingHorizontal: 14,
    paddingTop: 6,
    zIndex: 10,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
  },
  backText: {
    color: Colors.textPrimary,
    fontSize: 15,
    fontFamily: 'Outfit_700Bold',
  },
  heroParallaxWrap: {
    width: '100%',
  },
  heroLip: {
    borderRadius: 24,
    backgroundColor: '#240B06',
    paddingBottom: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 8,
  },
  heroCard: {
    height: HERO_HEIGHT,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(250, 204, 21, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  topGloss: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: 1.5,
    backgroundColor: 'rgba(254, 240, 138, 0.38)',
  },
  heroGlow: {
    position: 'absolute',
    top: -40,
    width: 220,
    height: 120,
    borderRadius: 110,
    backgroundColor: 'rgba(250, 204, 21, 0.12)',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  playerName: {
    color: Colors.textPrimary,
    fontSize: 21,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    flexShrink: 1,
  },
  editPill: {
    backgroundColor: 'rgba(250, 204, 21, 0.16)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.4)',
  },
  editBadge: {
    color: Colors.goldBright,
    fontSize: 10,
    fontFamily: 'Outfit_600SemiBold',
  },
  nameEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '85%',
  },
  nameInput: {
    flex: 1,
    backgroundColor: 'rgba(25, 11, 40, 0.9)',
    borderWidth: 1.5,
    borderColor: Colors.gold,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    color: '#ffffff',
    fontSize: 15,
    fontFamily: 'Outfit_600SemiBold',
  },
  saveNameBtn: {
    backgroundColor: Colors.gold,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  saveNameText: {
    color: '#3B150E',
    fontSize: 12,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
  },
  heroSubtitle: {
    color: '#FDE68A',
    fontSize: 12,
    fontFamily: 'Outfit_500Medium',
    letterSpacing: 0.4,
  },
  content: {
    paddingTop: 12,
    paddingHorizontal: 14,
    paddingBottom: 28,
    gap: 14,
  },
  historyCard: {
    backgroundColor: Colors.glassBackground,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(20, 184, 166, 0.45)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historySub: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontFamily: 'Outfit_400Regular',
    marginTop: 1,
  },
  chevron: {
    color: Colors.goldBright,
    fontSize: 18,
    fontFamily: 'Outfit_700Bold',
  },
  vaultLip: {
    borderRadius: 20,
    backgroundColor: '#042319',
    paddingBottom: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 6,
    elevation: 6,
  },
  vaultCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(74, 222, 128, 0.5)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  vaultLeft: {
    flex: 1,
  },
  vaultLabel: {
    color: '#A7F3D0',
    fontSize: 10,
    fontFamily: 'Outfit_700Bold',
    letterSpacing: 1,
  },
  vaultAmount: {
    color: '#4ADE80',
    fontSize: 28,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    marginTop: 2,
  },
  vaultSub: {
    color: 'rgba(255, 251, 235, 0.72)',
    fontSize: 11,
    fontFamily: 'Outfit_400Regular',
    marginTop: 2,
  },
  sectionHeading: {
    color: '#FDE68A',
    fontSize: 11,
    fontFamily: 'Outfit_700Bold',
    letterSpacing: 1.2,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  settingsCard: {
    backgroundColor: Colors.glassBackground,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    paddingHorizontal: 14,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  settingLabel: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontFamily: 'Outfit_600SemiBold',
  },
  switchTrack: {
    width: 48,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    padding: 3,
    justifyContent: 'center',
  },
  switchTrackOn: {
    backgroundColor: '#22C55E',
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFBEB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.35,
    shadowRadius: 2,
    elevation: 2,
  },
  switchThumbOn: {
    alignSelf: 'flex-end',
  },
});

export default ProfileScreen;
