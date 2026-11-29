import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  TransactionRecord,
  TransactionSummary,
  getTransactionSummary,
  getTransactions,
} from '../db/repositories';
import { Colors } from '../constants/colors';
import { DICE_FACE_BY_NUMBER, LOGO_DIE_ASSET } from '../constants/diceFaces';
import Icon3D, { Icon3DVariant } from '../components/Icon3D';
import BackButton3D from '../components/BackButton3D';
import AdBanner from '../components/AdBanner';

type FilterType = 'all' | 'bet_win' | 'game_play' | 'refill';

const FILTERS: Array<{ id: FilterType; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'bet_win', label: 'Won' },
  { id: 'game_play', label: 'Bets' },
  { id: 'refill', label: 'Chips' },
];

const FACE_NAMES: Record<number, string> = {
  1: 'Bat',
  2: 'Diamond',
  3: 'Heart',
  4: 'Leaf',
  5: 'Tree',
  6: 'Crown',
};

function parseFaceNumber(note: string): number | null {
  const match = note.match(/face #([1-6])/i);
  return match ? Number(match[1]) : null;
}

function formatFriendlyEntry(tx: TransactionRecord): {
  title: string;
  subtitle: string;
  emoji?: string;
  imageSource?: number;
  variant: Icon3DVariant;
  isCredit: boolean;
} {
  if (tx.type === 'bet_win') {
    return {
      title: 'Won Round',
      subtitle: tx.roundNumber ? `Round #${tx.roundNumber} • Prize won` : 'Round prize won',
      emoji: '🏆',
      variant: 'gold',
      isCredit: true,
    };
  }

  if (tx.type === 'game_play') {
    const faceNum = parseFaceNumber(tx.note);
    const faceName = faceNum ? FACE_NAMES[faceNum] : null;
    return {
      title: 'Placed Bet',
      subtitle: tx.roundNumber
        ? `Round #${tx.roundNumber}${faceName ? ` • ${faceName}` : ''}`
        : faceName || 'Table bet',
      imageSource: faceNum ? DICE_FACE_BY_NUMBER[faceNum] : LOGO_DIE_ASSET,
      variant: 'wood',
      isCredit: false,
    };
  }

  if (tx.type === 'refill') {
    return {
      title: 'Free Chips Added',
      subtitle: 'Added to your wallet',
      emoji: '🪙',
      variant: 'emerald',
      isCredit: true,
    };
  }

  return {
    title: 'Welcome Bonus',
    subtitle: 'Starting festival chips',
    emoji: '🎁',
    variant: 'plum',
    isCredit: true,
  };
}

interface HistoryScreenProps {
  onBack?: () => void;
}

const HistoryScreen: React.FC<HistoryScreenProps> = ({ onBack }) => {
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [summary, setSummary] = useState<TransactionSummary>({
    totalInflow: 0,
    totalOutflow: 0,
    totalCount: 0,
    totalWon: 0,
    totalLost: 0,
    roundsPlayed: 0,
  });
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const [list, stats] = await Promise.all([
        getTransactions(100),
        getTransactionSummary(),
      ]);
      setTransactions(list);
      setSummary(stats);
    } catch (err) {
      console.error('Failed to load local history:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const onRefresh = () => {
    setRefreshing(true);
    loadHistory();
  };

  const filteredTransactions =
    activeFilter === 'all'
      ? transactions
      : transactions.filter((tx) =>
          activeFilter === 'refill'
            ? tx.type === 'refill' || tx.type === 'bonus'
            : tx.type === activeFilter
        );

  const renderTransactionItem = useCallback(({ item: tx }: { item: TransactionRecord }) => {
    const item = formatFriendlyEntry(tx);
    const formattedDate = tx.createdAt
      ? new Date(tx.createdAt).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '—';

    return (
      <View style={styles.txCard}>
        <View style={styles.txLeft}>
          <Icon3D
            emoji={item.emoji}
            imageSource={item.imageSource}
            size={40}
            variant={item.variant}
          />
          <View style={styles.txInfo}>
            <Text style={styles.txTypeTitle}>{item.title}</Text>
            <Text style={styles.txNote} numberOfLines={1}>
              {item.subtitle}
            </Text>
            <Text style={styles.txDate}>{formattedDate}</Text>
          </View>
        </View>

        <View style={styles.txRight}>
          <Text
            style={[
              styles.txAmount,
              item.isCredit ? styles.txAmountPositive : styles.txAmountNegative,
            ]}
          >
            {item.isCredit ? '+' : '-'}₹{Number(tx.amount).toLocaleString('en-IN')}
          </Text>
          <Text style={styles.balanceAfter}>
            Wallet: ₹{Number(tx.balanceAfter).toLocaleString('en-IN')}
          </Text>
        </View>
      </View>
    );
  }, []);

  const listHeader = (
    <View style={styles.listHeaderWrap}>
      {/* Extruded Wood Summary Card: Total Won / Total Lost / Rounds */}
      <View style={styles.summaryLip}>
        <LinearGradient colors={Colors.gradientWood} style={styles.statsCard}>
          <View style={styles.topGloss} />
          <View style={styles.statRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValuePositive}>
                +₹{summary.totalWon.toLocaleString('en-IN')}
              </Text>
              <Text style={styles.statLabel}>Total Won</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statItem}>
              <Text style={styles.statValueNegative}>
                -₹{summary.totalLost.toLocaleString('en-IN')}
              </Text>
              <Text style={styles.statLabel}>Total Lost</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statItem}>
              <Text style={styles.statValue}>{summary.roundsPlayed}</Text>
              <Text style={styles.statLabel}>Rounds</Text>
            </View>
          </View>
        </LinearGradient>
      </View>

      {/* Simple Filter Tabs */}
      <View style={styles.filterRow}>
        {FILTERS.map((f) => {
          const isSelected = activeFilter === f.id;
          return (
            <TouchableOpacity
              key={f.id}
              onPress={() => setActiveFilter(f.id)}
              style={[styles.filterPill, isSelected && styles.filterPillActive]}
              activeOpacity={0.8}
            >
              <Text style={[styles.filterText, isSelected && styles.filterTextActive]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>RECENT ACTIVITY</Text>
        <TouchableOpacity onPress={onRefresh}>
          <Text style={styles.refreshText}>↻ Refresh</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const listEmpty = loading ? (
    <View style={styles.loadingBox}>
      <ActivityIndicator color={Colors.gold} size="small" />
      <Text style={styles.loadingText}>Loading history...</Text>
    </View>
  ) : (
    <View style={styles.emptyCard}>
      <Icon3D imageSource={LOGO_DIE_ASSET} size={50} variant="gold" style={{ marginBottom: 12 }} />
      <Text style={styles.emptyTitle}>No History Yet</Text>
      <Text style={styles.emptyDesc}>
        Play a round on the board to see your wins, losses, and chip refills here.
      </Text>
    </View>
  );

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

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {onBack && <BackButton3D onPress={onBack} />}
            <Icon3D emoji="📜" size={40} variant="teal" />
            <View>
              <Text style={styles.title}>GAME HISTORY</Text>
              <Text style={styles.subtitle}>Your wins, losses & free chips</Text>
            </View>
          </View>
        </View>

        <FlatList
          data={loading ? [] : filteredTransactions}
          keyExtractor={(item) => item.id}
          renderItem={renderTransactionItem}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={listEmpty}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          initialNumToRender={15}
          maxToRenderPerBatch={15}
          windowSize={7}
          removeClippedSubviews
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.gold}
              colors={[Colors.gold]}
            />
          }
        />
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
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  title: {
    color: Colors.textPrimary,
    fontSize: 21,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontFamily: 'Outfit_400Regular',
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 10,
  },
  listHeaderWrap: {
    gap: 12,
    marginBottom: 2,
  },
  summaryLip: {
    borderRadius: 22,
    backgroundColor: '#240B06',
    paddingBottom: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 7,
  },
  statsCard: {
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(250, 204, 21, 0.5)',
    overflow: 'hidden',
  },
  topGloss: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    height: 1.5,
    backgroundColor: 'rgba(254, 240, 138, 0.35)',
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    color: Colors.goldBright,
    fontSize: 19,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
  },
  statValuePositive: {
    color: '#4ADE80',
    fontSize: 18,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
  },
  statValueNegative: {
    color: '#FCA5A5',
    fontSize: 18,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
  },
  statLabel: {
    color: '#FDE68A',
    fontSize: 11,
    fontFamily: 'Outfit_600SemiBold',
    marginTop: 3,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(254, 240, 138, 0.22)',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(38, 17, 59, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.25)',
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: 'rgba(250, 204, 21, 0.22)',
    borderColor: Colors.gold,
  },
  filterText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontFamily: 'Outfit_600SemiBold',
  },
  filterTextActive: {
    color: Colors.goldBright,
    fontFamily: 'Outfit_700Bold',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginTop: 2,
  },
  sectionTitle: {
    color: '#FDE68A',
    fontSize: 11,
    fontFamily: 'Outfit_700Bold',
    letterSpacing: 1.2,
  },
  refreshText: {
    color: Colors.gold,
    fontSize: 12,
    fontFamily: 'Outfit_600SemiBold',
  },
  loadingBox: {
    padding: 30,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontFamily: 'Outfit_400Regular',
  },
  emptyCard: {
    borderRadius: 20,
    backgroundColor: Colors.glassBackground,
    borderWidth: 1.5,
    borderColor: Colors.glassBorder,
    padding: 28,
    alignItems: 'center',
    marginTop: 8,
  },
  emptyTitle: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontFamily: 'Outfit_700Bold',
    marginBottom: 4,
  },
  emptyDesc: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontFamily: 'Outfit_400Regular',
    textAlign: 'center',
    lineHeight: 17,
  },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.22)',
    borderRadius: 16,
    padding: 12,
  },
  txLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  txInfo: {
    flex: 1,
  },
  txTypeTitle: {
    color: '#FFFBEB',
    fontSize: 14,
    fontFamily: 'Outfit_700Bold',
  },
  txNote: {
    color: Colors.textSecondary,
    fontSize: 11.5,
    fontFamily: 'Outfit_400Regular',
    marginTop: 1,
  },
  txDate: {
    color: Colors.textMuted,
    fontSize: 10,
    fontFamily: 'Outfit_400Regular',
    marginTop: 2,
  },
  txRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  txAmount: {
    fontSize: 15,
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
  },
  txAmountPositive: {
    color: '#4ADE80',
  },
  txAmountNegative: {
    color: '#FCA5A5',
  },
  balanceAfter: {
    color: Colors.textMuted,
    fontSize: 10,
    fontFamily: 'Outfit_500Medium',
  },
});

export default HistoryScreen;
