import React from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Colors } from '../constants/colors';
import Icon3D from '../components/Icon3D';
import AdBanner from '../components/AdBanner';
import { useRouter } from 'expo-router';
import { useRoomStore } from '../store/roomStore';
import { RoomParticipant } from '../room/types';

const RoomSummaryScreen: React.FC = () => {
  const router = useRouter();
  const { lastSummary, clearSummary } = useRoomStore();

  const handleBackHome = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    clearSummary();
    if (router.canDismiss()) {
      router.dismissAll();
    }
    router.replace('/');
  };

  if (!lastSummary) {
    return (
      <LinearGradient colors={Colors.gradientCanopy} style={styles.root}>
        <SafeAreaView style={styles.emptySafe}>
          <Text style={styles.emptyTitle}>No Room Overview Available</Text>
          <TouchableOpacity onPress={handleBackHome} style={styles.homeBtn}>
            <Text style={styles.homeBtnText}>BACK TO HOME</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  const renderStanding = ({ item, index }: { item: RoomParticipant; index: number }) => {
    const isSelf = item.id === lastSummary.myPlayerId;
    return (
      <View style={[styles.standingRow, isSelf && styles.standingRowSelf]}>
        <Text style={styles.rankText}>#{index + 1}</Text>
        <View style={[styles.avatarDot, { backgroundColor: item.avatarColor }]} />
        <View style={styles.standingInfo}>
          <Text style={styles.standingName}>
            {item.name} {item.isHost ? '👑' : ''} {isSelf ? '(You)' : ''}
          </Text>
          <Text style={styles.standingSub}>
            Won ₹{item.totalWon.toLocaleString('en-IN')} • Lost ₹
            {item.totalLost.toLocaleString('en-IN')}
          </Text>
        </View>
        <Text style={styles.standingWallet}>
          ₹{item.roomWallet.toLocaleString('en-IN')}
        </Text>
      </View>
    );
  };

  return (
    <LinearGradient colors={Colors.gradientCanopy} style={styles.root}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <AdBanner style={styles.bannerTop} />

        {/* Header */}
        <View style={styles.header}>
          <Icon3D emoji="🏆" size={42} variant="gold" />
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>ROOM OVERVIEW</Text>
            <Text style={styles.headerSub}>
              {lastSummary.roomName} ({lastSummary.roomCode})
            </Text>
          </View>
        </View>

        {/* Overview Card */}
        <LinearGradient colors={Colors.gradientWood} style={styles.summaryCard}>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Host</Text>
            <Text style={styles.metaValue}>👑 {lastSummary.hostName}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Rounds Played</Text>
            <Text style={styles.metaValue}>{lastSummary.roundsPlayed}</Text>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>TOTAL WON</Text>
              <Text style={[styles.statVal, { color: Colors.success }]}>
                +₹{lastSummary.myTotalWon.toLocaleString('en-IN')}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>TOTAL LOST</Text>
              <Text style={[styles.statVal, { color: '#FCA5A5' }]}>
                -₹{lastSummary.myTotalLost.toLocaleString('en-IN')}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>FINAL WALLET</Text>
              <Text style={[styles.statVal, { color: Colors.goldBright }]}>
                ₹{lastSummary.myFinalWallet.toLocaleString('en-IN')}
              </Text>
            </View>
          </View>

          <Text style={styles.isolatedNote}>
            Your Solo app wallet remains untouched — room coins are isolated per room.
          </Text>
        </LinearGradient>

        {/* Standings */}
        <Text style={styles.sectionTitle}>TABLE STANDINGS</Text>
        <FlatList
          data={lastSummary.standings}
          keyExtractor={(item) => item.id}
          renderItem={renderStanding}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />

        {/* Back Home CTA */}
        <View style={styles.footer}>
          <TouchableOpacity
            onPress={handleBackHome}
            activeOpacity={0.88}
            style={styles.homeLip}
          >
            <LinearGradient
              colors={Colors.gradientGold}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.homeBtn}
            >
              <Text style={styles.homeBtnText}>BACK TO HOME</Text>
            </LinearGradient>
          </TouchableOpacity>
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
  emptyTitle: {
    color: Colors.textSecondary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  headerCenter: {
    flex: 1,
  },
  headerTitle: {
    color: Colors.goldBright,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  headerSub: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  summaryCard: {
    marginHorizontal: 14,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(251, 191, 36, 0.45)',
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  metaLabel: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  metaValue: {
    color: Colors.textPrimary,
    fontSize: 13,
    fontWeight: '900',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(18, 8, 34, 0.8)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  statLabel: {
    color: Colors.textMuted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  statVal: {
    fontSize: 14,
    fontWeight: '900',
    marginTop: 4,
  },
  isolatedNote: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 10,
  },
  sectionTitle: {
    color: Colors.goldBright,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.2,
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 8,
  },
  listContent: {
    paddingHorizontal: 14,
    paddingBottom: 16,
    gap: 8,
  },
  standingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(28, 12, 50, 0.85)',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  standingRowSelf: {
    borderColor: Colors.gold,
    backgroundColor: 'rgba(251, 191, 36, 0.14)',
  },
  rankText: {
    color: Colors.goldBright,
    fontSize: 13,
    fontWeight: '900',
    width: 28,
  },
  avatarDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 10,
  },
  standingInfo: {
    flex: 1,
  },
  standingName: {
    color: Colors.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  standingSub: {
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
  standingWallet: {
    color: Colors.success,
    fontSize: 14,
    fontWeight: '900',
  },
  footer: {
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  homeLip: {
    borderRadius: 16,
    backgroundColor: '#92400E',
    paddingBottom: 4,
  },
  homeBtn: {
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  homeBtnText: {
    color: '#1C0A04',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
  },
});

export default RoomSummaryScreen;
