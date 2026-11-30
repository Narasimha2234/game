import React, { useEffect } from 'react';
import {
  FlatList,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Colors } from '../constants/colors';
import BackButton3D from '../components/BackButton3D';
import Icon3D from '../components/Icon3D';
import AdBanner from '../components/AdBanner';
import { useRouter } from 'expo-router';
import { useRoomStore } from '../store/roomStore';
import { RoomParticipant } from '../room/types';

const RoomLobbyScreen: React.FC = () => {
  const router = useRouter();
  const { snapshot, startGame, exitRoom, endRoom, isBusy } = useRoomStore();

  useEffect(() => {
    if (snapshot?.status === 'IN_GAME') {
      router.replace('/room/game');
    } else if (snapshot?.status === 'ENDED') {
      router.replace('/room/summary');
    }
  }, [snapshot?.status, router]);

  if (!snapshot) {
    return (
      <LinearGradient colors={Colors.gradientCanopy} style={styles.root}>
        <SafeAreaView style={styles.emptySafe}>
          <Text style={styles.emptyText}>Room session not active.</Text>
          <TouchableOpacity
            onPress={() => router.replace('/')}
            style={styles.emptyBtn}
          >
            <Text style={styles.emptyBtnText}>RETURN HOME</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  const { config, participants, myIsHost, myPlayerId } = snapshot;
  const isHost = myIsHost;
  const hostName = participants.find((p) => p.isHost)?.name ?? 'Host';
  const maxLabel =
    config.maxPlayers === null ? 'Unlimited' : `${participants.length}/${config.maxPlayers}`;

  const handleShareCode = async () => {
    Haptics.selectionAsync();
    try {
      await Share.share({
        message: `Join my GoodGudi room "${config.roomName}"! Code: ${config.roomCode} (Starting coins: ₹${config.startingCoins})`,
      });
    } catch {
      // Ignore share cancellation
    }
  };

  const handleStart = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    await startGame();
  };

  const handleLeave = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (isHost) {
      await endRoom();
    } else {
      await exitRoom();
    }
    router.replace('/room/summary');
  };

  const renderParticipant = ({ item }: { item: RoomParticipant }) => {
    const isSelf = item.id === myPlayerId;
    return (
      <View style={styles.playerRow}>
        <View style={[styles.avatarDot, { backgroundColor: item.avatarColor }]} />
        <View style={styles.playerInfo}>
          <Text style={styles.playerName}>
            {item.name} {item.isHost ? '👑' : ''} {isSelf ? '(You)' : ''}
          </Text>
          <Text style={styles.playerRole}>
            {item.isHost ? 'Room Host • Bankroll' : 'Player • Room Wallet'}
          </Text>
        </View>
        <View style={styles.walletPill}>
          <Text style={styles.walletText}>₹{item.roomWallet.toLocaleString('en-IN')}</Text>
        </View>
      </View>
    );
  };

  return (
    <LinearGradient colors={Colors.gradientCanopy} style={styles.root}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <AdBanner style={styles.bannerTop} />

        {/* Header */}
        <View style={styles.header}>
          <BackButton3D onPress={handleLeave} label={isHost ? 'End' : 'Exit'} />
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {config.roomName.toUpperCase()}
            </Text>
            <Text style={styles.headerSub}>Lobby • Waiting to start</Text>
          </View>
          <Icon3D emoji="🎲" size={38} variant="gold" />
        </View>

        {/* Room Code Ticket */}
        <LinearGradient colors={Colors.gradientWood} style={styles.codeCard}>
          <Text style={styles.codeCaption}>ROOM CODE — TAP TO SHARE</Text>
          <TouchableOpacity onPress={handleShareCode} activeOpacity={0.85}>
            <Text style={styles.codeBig}>{config.roomCode}</Text>
          </TouchableOpacity>
          <View style={styles.badgeRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>👥 {maxLabel}</Text>
            </View>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                🪙 ₹{config.startingCoins.toLocaleString('en-IN')} / player
              </Text>
            </View>
          </View>
          <TouchableOpacity onPress={handleShareCode} style={styles.shareBtn}>
            <Text style={styles.shareBtnText}>📤 SHARE INVITE CODE</Text>
          </TouchableOpacity>
        </LinearGradient>

        {/* Participant Roster */}
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>PLAYERS AT TABLE ({participants.length})</Text>
          <Text style={styles.listSub}>Simulated players joining...</Text>
        </View>

        <FlatList
          data={participants}
          keyExtractor={(item) => item.id}
          renderItem={renderParticipant}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />

        {/* Bottom CTA */}
        <View style={styles.footer}>
          {isHost ? (
            <TouchableOpacity
              onPress={handleStart}
              disabled={isBusy}
              activeOpacity={0.88}
              style={styles.startLip}
            >
              <LinearGradient
                colors={Colors.gradientGold}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.startBtn}
              >
                <Text style={styles.startText}>
                  {isBusy ? 'STARTING...' : '🎲 START ROOM GAME'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <View style={styles.waitingBar}>
              <Text style={styles.waitingText}>
                ⏳ Waiting for {hostName} to start the game...
              </Text>
            </View>
          )}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  safeArea: { flex: 1 },
  bannerTop: { marginTop: 2 },
  emptySafe: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 14,
  },
  emptyBtn: {
    backgroundColor: Colors.gold,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyBtnText: {
    color: '#1C0A04',
    fontWeight: '900',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  headerTitle: {
    color: Colors.goldBright,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  headerSub: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  codeCard: {
    marginHorizontal: 14,
    borderRadius: 20,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(251, 191, 36, 0.45)',
  },
  codeCaption: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  codeBig: {
    color: Colors.goldBright,
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 5,
    marginVertical: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  badge: {
    backgroundColor: 'rgba(18, 8, 34, 0.72)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  badgeText: {
    color: Colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  shareBtn: {
    marginTop: 12,
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
    borderWidth: 1,
    borderColor: Colors.gold,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  shareBtnText: {
    color: Colors.goldBright,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 14,
    marginBottom: 8,
  },
  listTitle: {
    color: Colors.goldBright,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  listSub: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 14,
    paddingBottom: 16,
    gap: 8,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(28, 12, 50, 0.85)',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  avatarDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginRight: 10,
  },
  playerInfo: {
    flex: 1,
  },
  playerName: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  playerRole: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  walletPill: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.45)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  walletText: {
    color: Colors.success,
    fontSize: 13,
    fontWeight: '900',
  },
  footer: {
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  startLip: {
    borderRadius: 16,
    backgroundColor: '#92400E',
    paddingBottom: 4,
  },
  startBtn: {
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
  },
  startText: {
    color: '#1C0A04',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  waitingBar: {
    backgroundColor: 'rgba(28, 12, 50, 0.9)',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  waitingText: {
    color: Colors.goldBright,
    fontSize: 13,
    fontWeight: '700',
  },
});

export default RoomLobbyScreen;
