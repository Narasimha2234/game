import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Colors } from '../constants/colors';
import { DICE_FACE_BY_NUMBER } from '../constants/diceFaces';
import BackButton3D from '../components/BackButton3D';
import Icon3D from '../components/Icon3D';
import AdBanner from '../components/AdBanner';
import { useRoomStore } from '../store/roomStore';
import { RoomMaxPlayers } from '../room/types';

const MAX_PLAYER_OPTIONS: {
  label: string;
  sub: string;
  emoji: string;
  value: RoomMaxPlayers;
}[] = [
  { label: '0–10', sub: 'Small Table', emoji: '🪑', value: 10 },
  { label: '10–20', sub: 'Party Table', emoji: '🎪', value: 20 },
  { label: '∞', sub: 'Open Mela', emoji: '👑', value: null },
];

const STARTING_COIN_PRESETS = [100, 500, 1000, 5000];
const HOST_BANKROLL_PRESETS = [10000, 25000, 50000, 100000];

const RoomEntryScreen: React.FC = () => {
  const router = useRouter();
  const {
    createRoom,
    joinRoom,
    isBusy,
    error,
    clearError,
    serverHealth,
    checkServerHealth,
  } = useRoomStore();

  useEffect(() => {
    checkServerHealth();
  }, [checkServerHealth]);

  const [mode, setMode] = useState<'create' | 'join'>('create');

  // Host setup state
  const [hostName, setHostName] = useState('Festival Host');
  const [roomName, setRoomName] = useState('Mela VIP Table');
  const [maxPlayers, setMaxPlayers] = useState<RoomMaxPlayers>(10);
  const [startingCoins, setStartingCoins] = useState<number>(500);
  const [customCoinsText, setCustomCoinsText] = useState('500');
  const [hostBankroll, setHostBankroll] = useState<number>(50000);

  // Join setup state
  const [joinCode, setJoinCode] = useState('');
  const [playerName, setPlayerName] = useState('Player');

  const switchMode = (next: 'create' | 'join') => {
    Haptics.selectionAsync();
    clearError();
    setMode(next);
  };

  const handleSelectStartingCoins = (amt: number) => {
    Haptics.selectionAsync();
    setStartingCoins(amt);
    setCustomCoinsText(String(amt));
  };

  const handleCustomCoinsChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    setCustomCoinsText(cleaned);
    const parsed = parseInt(cleaned, 10);
    if (!Number.isNaN(parsed) && parsed > 0) {
      setStartingCoins(parsed);
    }
  };

  const handleCreateRoom = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const snapshot = await createRoom({
      hostName: hostName.trim() || 'Host',
      roomName: roomName.trim() || 'Mela Table',
      maxPlayers,
      startingCoins: Math.max(50, startingCoins),
      hostStartingBankroll: hostBankroll,
    });
    if (snapshot) {
      router.replace('/room/lobby');
    }
  };

  const handleJoinRoom = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const snapshot = await joinRoom({
      roomCode: joinCode.trim().toUpperCase(),
      playerName: playerName.trim() || 'Player',
    });
    if (snapshot) {
      router.replace('/room/lobby');
    }
  };

  const seatLabel =
    maxPlayers === null ? 'Unlimited Seats' : `Up to ${maxPlayers} Seats`;

  return (
    <LinearGradient colors={Colors.gradientCanopy} style={styles.root}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <AdBanner style={styles.bannerTop} />

        {/* Header */}
        <View style={styles.header}>
          <BackButton3D onPress={() => router.back()} />
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>MELA TABLES</Text>
            <Text style={styles.headerSub}>Play with friends • Private rooms</Text>
          </View>
          <Icon3D imageSource={DICE_FACE_BY_NUMBER[6]} size={38} variant="gold" />
        </View>

        {/* Live Server Health Status Pill */}
        {serverHealth && !serverHealth.ok ? (
          <TouchableOpacity
            onPress={() => checkServerHealth()}
            activeOpacity={0.85}
            style={styles.serverOfflinePill}
          >
            <Text style={styles.serverOfflineText}>
              🔴 {serverHealth.message} (Tap to retry)
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* 3D Extruded Mode Switcher */}
        <View style={styles.tabRow}>
          <TouchableOpacity
            onPress={() => switchMode('create')}
            activeOpacity={0.88}
            style={[styles.tabLip, mode === 'create' && styles.tabLipActiveGold]}
          >
            <LinearGradient
              colors={
                mode === 'create'
                  ? Colors.gradientGold
                  : ['#2C1447', '#1E0B33']
              }
              style={styles.tabBtn}
            >
              <Text
                style={[
                  styles.tabText,
                  mode === 'create' && styles.tabTextDark,
                ]}
              >
                👑 HOST TABLE
              </Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => switchMode('join')}
            activeOpacity={0.88}
            style={[styles.tabLip, mode === 'join' && styles.tabLipActivePink]}
          >
            <LinearGradient
              colors={
                mode === 'join'
                  ? Colors.gradientPrimary
                  : ['#2C1447', '#1E0B33']
              }
              style={styles.tabBtn}
            >
              <Text
                style={[
                  styles.tabText,
                  mode === 'join' && styles.tabTextLight,
                ]}
              >
                🎟️ JOIN TABLE
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flexOne}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {error ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>⚠️ {error}</Text>
              </View>
            ) : null}

            {mode === 'create' ? (
              <View style={styles.boardLip}>
                <LinearGradient colors={Colors.gradientWood} style={styles.card}>
                  <View style={styles.topGloss} />
                  <View style={[styles.rivet, styles.rivetTL]} />
                  <View style={[styles.rivet, styles.rivetTR]} />

                  {/* Live Emerald Felt Table Preview */}
                  <LinearGradient
                    colors={Colors.gradientFelt}
                    style={styles.feltPreview}
                  >
                    <View style={styles.feltInnerBorder} pointerEvents="none" />
                    <View style={styles.previewTop}>
                      <Icon3D emoji="👑" size={38} variant="gold" />
                      <View style={styles.previewMeta}>
                        <Text style={styles.previewTableName} numberOfLines={1}>
                          {roomName.trim() || 'Mela VIP Table'}
                        </Text>
                        <Text style={styles.previewSub}>
                          Host: {hostName.trim() || 'Host'} • {seatLabel}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.previewPills}>
                      <View style={styles.previewBadge}>
                        <Text style={styles.previewBadgeText}>
                          🪙 ₹{startingCoins.toLocaleString('en-IN')} / Player
                        </Text>
                      </View>
                      <View style={styles.previewBadge}>
                        <Text style={styles.previewBadgeText}>
                          🏦 ₹{(hostBankroll / 1000).toFixed(0)}K Bank
                        </Text>
                      </View>
                    </View>
                  </LinearGradient>

                  {/* Table & Host Name Wells */}
                  <View style={styles.inputWell}>
                    <Text style={styles.wellIcon}>🎪</Text>
                    <View style={styles.wellBody}>
                      <Text style={styles.wellLabel}>TABLE NAME</Text>
                      <TextInput
                        value={roomName}
                        onChangeText={setRoomName}
                        placeholder="e.g. Diwali Night Table"
                        placeholderTextColor={Colors.textMuted}
                        style={styles.wellInput}
                        maxLength={28}
                      />
                    </View>
                  </View>

                  <View style={styles.inputWell}>
                    <Text style={styles.wellIcon}>👑</Text>
                    <View style={styles.wellBody}>
                      <Text style={styles.wellLabel}>HOST ALIAS</Text>
                      <TextInput
                        value={hostName}
                        onChangeText={setHostName}
                        placeholder="Host Name"
                        placeholderTextColor={Colors.textMuted}
                        style={styles.wellInput}
                        maxLength={20}
                      />
                    </View>
                  </View>

                  {/* Seat Capacity Arcade Cards */}
                  <Text style={styles.arcadeSection}>TABLE SEATS</Text>
                  <View style={styles.optionRow}>
                    {MAX_PLAYER_OPTIONS.map((opt) => {
                      const active = maxPlayers === opt.value;
                      return (
                        <TouchableOpacity
                          key={opt.label}
                          onPress={() => {
                            Haptics.selectionAsync();
                            setMaxPlayers(opt.value);
                          }}
                          activeOpacity={0.85}
                          style={[
                            styles.optionLip,
                            active && styles.optionLipActive,
                          ]}
                        >
                          <LinearGradient
                            colors={
                              active
                                ? ['#4C1D95', '#2E1065']
                                : ['#2B120C', '#1D0B07']
                            }
                            style={styles.optionCard}
                          >
                            <Text style={styles.optionEmoji}>{opt.emoji}</Text>
                            <Text
                              style={[
                                styles.optionMain,
                                active && styles.optionMainActive,
                              ]}
                            >
                              {opt.label}
                            </Text>
                            <Text style={styles.optionSub}>{opt.sub}</Text>
                          </LinearGradient>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Player Starting Chips */}
                  <Text style={styles.arcadeSection}>
                    STARTING CHIPS PER PLAYER
                  </Text>
                  <View style={styles.presetRow}>
                    {STARTING_COIN_PRESETS.map((amt) => {
                      const active = startingCoins === amt;
                      return (
                        <TouchableOpacity
                          key={amt}
                          onPress={() => handleSelectStartingCoins(amt)}
                          activeOpacity={0.85}
                          style={[
                            styles.chipLip,
                            active && styles.chipLipActive,
                          ]}
                        >
                          <View
                            style={[
                              styles.presetChip,
                              active && styles.presetChipActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.presetText,
                                active && styles.presetTextActive,
                              ]}
                            >
                              🪙 ₹{amt >= 1000 ? `${amt / 1000}K` : amt}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <View style={styles.inputWellCompact}>
                    <Text style={styles.wellIcon}>✏️</Text>
                    <TextInput
                      value={customCoinsText}
                      onChangeText={handleCustomCoinsChange}
                      keyboardType="numeric"
                      placeholder="Custom chips (min ₹50)"
                      placeholderTextColor={Colors.textMuted}
                      style={styles.wellInput}
                    />
                  </View>

                  {/* Host Settlement Bankroll */}
                  <Text style={styles.arcadeSection}>HOST BANKROLL</Text>
                  <View style={styles.presetRow}>
                    {HOST_BANKROLL_PRESETS.map((amt) => {
                      const active = hostBankroll === amt;
                      return (
                        <TouchableOpacity
                          key={amt}
                          onPress={() => {
                            Haptics.selectionAsync();
                            setHostBankroll(amt);
                          }}
                          activeOpacity={0.85}
                          style={[
                            styles.chipLip,
                            active && styles.chipLipActive,
                          ]}
                        >
                          <View
                            style={[
                              styles.presetChip,
                              active && styles.presetChipActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.presetText,
                                active && styles.presetTextActive,
                              ]}
                            >
                              🏦 ₹{(amt / 1000).toFixed(0)}K
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* 3D Glossy Open Table CTA */}
                  <TouchableOpacity
                    onPress={handleCreateRoom}
                    disabled={isBusy}
                    activeOpacity={0.88}
                    style={styles.ctaLipGold}
                  >
                    <LinearGradient
                      colors={Colors.gradientGold}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.ctaBtn}
                    >
                      <View style={styles.ctaSheen} />
                      <Text style={styles.ctaDarkText}>
                        {isBusy ? 'OPENING TABLE...' : '🚀 OPEN TABLE & GET CODE'}
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </LinearGradient>
              </View>
            ) : (
              <View style={styles.boardLip}>
                <LinearGradient colors={Colors.gradientWood} style={styles.card}>
                  <View style={styles.topGloss} />
                  <View style={[styles.rivet, styles.rivetTL]} />
                  <View style={[styles.rivet, styles.rivetTR]} />

                  {/* Carnival Table Pass Hero */}
                  <LinearGradient
                    colors={Colors.gradientFelt}
                    style={styles.joinHero}
                  >
                    <View style={styles.feltInnerBorder} pointerEvents="none" />
                    <Icon3D emoji="🎟️" size={46} variant="gold" />
                    <Text style={styles.joinHeroTitle}>TABLE PASS</Text>
                    <Text style={styles.joinHeroSub}>
                      Enter the 4-letter code shared by your Host
                    </Text>

                    <View style={styles.codeSlot}>
                      <TextInput
                        value={joinCode}
                        onChangeText={(t) => setJoinCode(t.toUpperCase())}
                        placeholder="GD-XXXX"
                        placeholderTextColor="rgba(250, 204, 21, 0.35)"
                        autoCapitalize="characters"
                        style={styles.codeInput}
                        maxLength={10}
                      />
                    </View>
                  </LinearGradient>

                  {/* Player Display Name Well */}
                  <View style={styles.inputWell}>
                    <Text style={styles.wellIcon}>🎮</Text>
                    <View style={styles.wellBody}>
                      <Text style={styles.wellLabel}>YOUR PLAYER ALIAS</Text>
                      <TextInput
                        value={playerName}
                        onChangeText={setPlayerName}
                        placeholder="Enter your name"
                        placeholderTextColor={Colors.textMuted}
                        style={styles.wellInput}
                        maxLength={20}
                      />
                    </View>
                  </View>

                  <View style={styles.perkRow}>
                    <View style={styles.perkPill}>
                      <Text style={styles.perkText}>🪙 Free Room Chips</Text>
                    </View>
                    <View style={styles.perkPill}>
                      <Text style={styles.perkText}>🔒 Private Bets</Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    onPress={handleJoinRoom}
                    disabled={isBusy}
                    activeOpacity={0.88}
                    style={styles.ctaLipGold}
                  >
                    <LinearGradient
                      colors={Colors.gradientButton}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.ctaBtn}
                    >
                      <View style={styles.ctaSheen} />
                      <Text style={styles.ctaDarkText}>
                        {isBusy ? 'SEATING YOU...' : '🎲 TAKE A SEAT'}
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </LinearGradient>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  safeArea: { flex: 1 },
  flexOne: { flex: 1 },
  bannerTop: { marginTop: 2 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  headerCenter: { alignItems: 'center' },
  headerTitle: {
    color: Colors.goldBright,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1.4,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  headerSub: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  serverOfflinePill: {
    marginHorizontal: 14,
    marginBottom: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.22)',
    borderWidth: 1,
    borderColor: Colors.danger,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  serverOfflineText: {
    color: '#FCA5A5',
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  tabRow: {
    flexDirection: 'row',
    marginHorizontal: 14,
    marginBottom: 10,
    gap: 10,
  },
  tabLip: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: '#12071F',
    paddingBottom: 4,
  },
  tabLipActiveGold: {
    backgroundColor: Colors.amberDeep,
  },
  tabLipActivePink: {
    backgroundColor: '#5B21B6',
  },
  tabBtn: {
    paddingVertical: 11,
    borderRadius: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  tabText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  tabTextDark: {
    color: '#2A1006',
  },
  tabTextLight: {
    color: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingBottom: 24,
  },
  errorBanner: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    borderWidth: 1,
    borderColor: Colors.danger,
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  boardLip: {
    borderRadius: 22,
    backgroundColor: '#230A05',
    paddingBottom: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 10,
  },
  card: {
    borderRadius: 20,
    padding: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(250, 204, 21, 0.45)',
    overflow: 'hidden',
  },
  topGloss: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 1.5,
    backgroundColor: 'rgba(254, 240, 138, 0.35)',
  },
  rivet: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.gold,
    borderWidth: 1,
    borderColor: Colors.amberDeep,
  },
  rivetTL: { top: 8, left: 8 },
  rivetTR: { top: 8, right: 8 },
  feltPreview: {
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(250, 204, 21, 0.4)',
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
    borderColor: 'rgba(250, 204, 21, 0.18)',
  },
  previewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  previewMeta: { flex: 1 },
  previewTableName: {
    color: Colors.goldBright,
    fontSize: 16,
    fontWeight: '900',
  },
  previewSub: {
    color: '#A7F3D0',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  previewPills: {
    flexDirection: 'row',
    gap: 8,
  },
  previewBadge: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.25)',
  },
  previewBadgeText: {
    color: '#FFFBEB',
    fontSize: 11,
    fontWeight: '800',
  },
  inputWell: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 6, 30, 0.72)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.25)',
    gap: 10,
  },
  inputWellCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 6, 30, 0.72)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 8,
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.22)',
    gap: 8,
  },
  wellIcon: {
    fontSize: 20,
  },
  wellBody: {
    flex: 1,
  },
  wellLabel: {
    color: Colors.gold,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  wellInput: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
    paddingVertical: 2,
    flex: 1,
  },
  arcadeSection: {
    color: '#FDE68A',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.1,
    marginTop: 6,
    marginBottom: 7,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
  },
  optionLip: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: '#120604',
    paddingBottom: 3,
  },
  optionLipActive: {
    backgroundColor: Colors.amberDeep,
  },
  optionCard: {
    borderRadius: 13,
    paddingVertical: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  optionEmoji: {
    fontSize: 16,
    marginBottom: 2,
  },
  optionMain: {
    color: Colors.textPrimary,
    fontSize: 15,
    fontWeight: '900',
  },
  optionMainActive: {
    color: Colors.goldBright,
  },
  optionSub: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 7,
  },
  chipLip: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: '#140604',
    paddingBottom: 3,
  },
  chipLipActive: {
    backgroundColor: Colors.amberDeep,
  },
  presetChip: {
    paddingVertical: 9,
    borderRadius: 11,
    alignItems: 'center',
    backgroundColor: 'rgba(28, 12, 48, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  presetChipActive: {
    backgroundColor: Colors.gold,
    borderColor: Colors.goldBright,
  },
  presetText: {
    color: Colors.textPrimary,
    fontSize: 11,
    fontWeight: '800',
  },
  presetTextActive: {
    color: '#230A04',
    fontWeight: '900',
  },
  joinHero: {
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(250, 204, 21, 0.4)',
    overflow: 'hidden',
  },
  joinHeroTitle: {
    color: Colors.goldBright,
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 1.6,
    marginTop: 8,
  },
  joinHeroSub: {
    color: '#A7F3D0',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
    marginBottom: 12,
  },
  codeSlot: {
    width: '100%',
    backgroundColor: 'rgba(8, 28, 20, 0.85)',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: Colors.gold,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  codeInput: {
    color: Colors.goldBright,
    textAlign: 'center',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 5,
  },
  perkRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  perkPill: {
    flex: 1,
    backgroundColor: 'rgba(13, 71, 52, 0.55)',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.35)',
  },
  perkText: {
    color: '#A7F3D0',
    fontSize: 11,
    fontWeight: '800',
  },
  ctaLipGold: {
    marginTop: 16,
    borderRadius: 16,
    backgroundColor: Colors.amberDeep,
    paddingBottom: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 7,
  },
  ctaBtn: {
    borderRadius: 15,
    paddingVertical: 14,
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  ctaSheen: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    height: 1.5,
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
  },
  ctaDarkText: {
    color: '#2A1006',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
});

export default RoomEntryScreen;
