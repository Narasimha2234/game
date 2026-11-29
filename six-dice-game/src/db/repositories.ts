import { getDatabase } from './database';

export const STARTING_WALLET_BALANCE = 10000;
export const DEFAULT_REFILL_AMOUNT = 10000;

export interface PlayerProfile {
  id: number;
  name: string;
  walletBalance: number;
  totalGamesPlayed: number;
  totalWagered: number;
  totalWon: number;
  soundEnabled: boolean;
  hapticEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionRecord {
  id: string;
  type: 'bonus' | 'refill' | 'game_play' | 'bet_win';
  amount: number;
  balanceAfter: number;
  roundNumber: number | null;
  note: string;
  status: string;
  createdAt: string;
}

export interface TransactionSummary {
  totalInflow: number;
  totalOutflow: number;
  totalCount: number;
  totalWon: number;
  totalLost: number;
  roundsPlayed: number;
}

export interface BetRecord {
  id: string;
  selectedNumber: number;
  amount: number;
  status: string;
  matchingCount?: number;
  payout?: number;
}

export interface RoundSettlementUserResult {
  roundNumber: number;
  diceResults: number[];
  totalBet: number;
  totalWon: number;
  hasWon: boolean;
  bets: {
    selectedNumber: number;
    amount: number;
    payout: number;
    matchingCount: number;
    status: string;
  }[];
}

interface PlayerRow {
  id: number;
  name: string;
  wallet_balance: number;
  total_games_played: number;
  total_wagered: number;
  total_won: number;
  sound_enabled: number;
  haptic_enabled: number;
  created_at: string;
  updated_at: string;
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function mapPlayerRow(row: PlayerRow): PlayerProfile {
  return {
    id: row.id,
    name: row.name,
    walletBalance: Number(row.wallet_balance) || 0,
    totalGamesPlayed: Number(row.total_games_played) || 0,
    totalWagered: Number(row.total_wagered) || 0,
    totalWon: Number(row.total_won) || 0,
    soundEnabled: row.sound_enabled === 1,
    hapticEnabled: row.haptic_enabled === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Loads the single local player profile, creating it with starting chips on first launch.
 */
export async function getOrCreatePlayer(): Promise<PlayerProfile> {
  const db = await getDatabase();
  const existing = await db.getFirstAsync<PlayerRow>(
    'SELECT * FROM player_profile WHERE id = 1'
  );
  if (existing) {
    return mapPlayerRow(existing);
  }

  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const check = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM player_profile WHERE id = 1'
    );
    if (check) return;

    await db.runAsync(
      `INSERT INTO player_profile (
        id, name, wallet_balance, total_games_played, total_wagered, total_won,
        sound_enabled, haptic_enabled, created_at, updated_at
      ) VALUES (1, ?, ?, 0, 0, 0, 1, 1, ?, ?)`,
      ['Player', STARTING_WALLET_BALANCE, now, now]
    );

    await db.runAsync(
      `INSERT INTO transactions (id, type, amount, balance_after, round_number, note, status, created_at)
       VALUES (?, 'bonus', ?, ?, NULL, ?, 'completed', ?)`,
      [generateId('tx'), STARTING_WALLET_BALANCE, STARTING_WALLET_BALANCE, 'Welcome bonus chips', now]
    );
  });

  const created = await db.getFirstAsync<PlayerRow>(
    'SELECT * FROM player_profile WHERE id = 1'
  );
  if (!created) {
    throw new Error('Failed to initialize local player profile');
  }
  return mapPlayerRow(created);
}

export async function getNextRoundNumber(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ next_round: number }>(
    'SELECT COALESCE(MAX(round_number), 1000) + 1 AS next_round FROM rounds'
  );
  return row?.next_round ?? 1001;
}

export async function getPendingBetsForRound(roundNumber: number): Promise<BetRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string;
    selected_number: number;
    amount: number;
    status: string;
    matching_count: number;
    payout: number;
  }>(
    'SELECT id, selected_number, amount, status, matching_count, payout FROM bets WHERE round_number = ? ORDER BY created_at ASC',
    [roundNumber]
  );

  return rows.map((r) => ({
    id: r.id,
    selectedNumber: r.selected_number,
    amount: Number(r.amount),
    status: r.status,
    matchingCount: r.matching_count,
    payout: Number(r.payout),
  }));
}

/**
 * Atomically checks balance, deducts bet stake, records the bet, and logs a game_play transaction.
 */
export async function placeBetTransaction(
  roundNumber: number,
  selectedNumber: number,
  amount: number
): Promise<{ bet: BetRecord; walletBalance: number }> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const betId = generateId('bet');
  const txId = generateId('tx');
  let newBalance = 0;

  await db.withTransactionAsync(async () => {
    const player = await db.getFirstAsync<{ wallet_balance: number }>(
      'SELECT wallet_balance FROM player_profile WHERE id = 1'
    );
    const currentBalance = Number(player?.wallet_balance ?? 0);

    if (currentBalance < amount) {
      throw new Error(`Insufficient balance. Need ₹${amount}, available ₹${currentBalance}.`);
    }

    newBalance = currentBalance - amount;

    await db.runAsync(
      `UPDATE player_profile
       SET wallet_balance = ?, total_wagered = total_wagered + ?, updated_at = ?
       WHERE id = 1`,
      [newBalance, amount, now]
    );

    await db.runAsync(
      `INSERT INTO bets (id, round_number, selected_number, amount, matching_count, payout, status, created_at)
       VALUES (?, ?, ?, ?, 0, 0, 'pending', ?)`,
      [betId, roundNumber, selectedNumber, amount, now]
    );

    await db.runAsync(
      `INSERT INTO transactions (id, type, amount, balance_after, round_number, note, status, created_at)
       VALUES (?, 'game_play', ?, ?, ?, ?, 'completed', ?)`,
      [txId, amount, newBalance, roundNumber, `Round #${roundNumber} bet on face #${selectedNumber}`, now]
    );
  });

  return {
    bet: {
      id: betId,
      selectedNumber,
      amount,
      status: 'pending',
    },
    walletBalance: newBalance,
  };
}

/**
 * Atomically settles all pending bets for a completed round and credits any winnings.
 */
export async function settleRoundTransaction(
  roundNumber: number,
  diceResults: number[]
): Promise<{ walletBalance: number; userResult: RoundSettlementUserResult | null }> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  let updatedBalance = 0;
  let userResult: RoundSettlementUserResult | null = null;

  await db.withTransactionAsync(async () => {
    const pendingBets = await db.getAllAsync<{
      id: string;
      selected_number: number;
      amount: number;
    }>(
      `SELECT id, selected_number, amount FROM bets WHERE round_number = ? AND status = 'pending'`,
      [roundNumber]
    );

    let totalBet = 0;
    let totalWon = 0;
    const settledBets: RoundSettlementUserResult['bets'] = [];

    for (const bet of pendingBets) {
      const stake = Number(bet.amount);
      totalBet += stake;

      const matchingCount = diceResults.filter((d) => d === bet.selected_number).length;
      // Six-dice rule: at least 2 matching dice required to win; payout = stake + (matchingCount * stake)
      const payout = matchingCount >= 2 ? stake * (matchingCount + 1) : 0;
      const status = payout > 0 ? 'won' : 'lost';
      totalWon += payout;

      await db.runAsync(
        `UPDATE bets SET matching_count = ?, payout = ?, status = ? WHERE id = ?`,
        [matchingCount, payout, status, bet.id]
      );

      settledBets.push({
        selectedNumber: bet.selected_number,
        amount: stake,
        payout,
        matchingCount,
        status,
      });
    }

    await db.runAsync(
      `INSERT INTO rounds (round_number, dice_results, total_bet, total_payout, status, created_at, settled_at)
       VALUES (?, ?, ?, ?, 'SETTLED', ?, ?)
       ON CONFLICT(round_number) DO UPDATE SET
         dice_results = excluded.dice_results,
         total_bet = excluded.total_bet,
         total_payout = excluded.total_payout,
         status = 'SETTLED',
         settled_at = excluded.settled_at`,
      [roundNumber, JSON.stringify(diceResults), totalBet, totalWon, now, now]
    );

    const player = await db.getFirstAsync<{ wallet_balance: number }>(
      'SELECT wallet_balance FROM player_profile WHERE id = 1'
    );
    updatedBalance = Number(player?.wallet_balance ?? 0) + totalWon;

    if (pendingBets.length > 0) {
      await db.runAsync(
        `UPDATE player_profile
         SET wallet_balance = ?,
             total_games_played = total_games_played + 1,
             total_won = total_won + ?,
             updated_at = ?
         WHERE id = 1`,
        [updatedBalance, totalWon, now]
      );

      if (totalWon > 0) {
        await db.runAsync(
          `INSERT INTO transactions (id, type, amount, balance_after, round_number, note, status, created_at)
           VALUES (?, 'bet_win', ?, ?, ?, ?, 'completed', ?)`,
          [
            generateId('tx'),
            totalWon,
            updatedBalance,
            roundNumber,
            `Round #${roundNumber} payout`,
            now,
          ]
        );
      }

      userResult = {
        roundNumber,
        diceResults,
        totalBet,
        totalWon,
        hasWon: totalWon > 0,
        bets: settledBets,
      };
    }
  });

  return {
    walletBalance: updatedBalance,
    userResult,
  };
}

/**
 * Adds free virtual chips to the local wallet and logs a refill transaction.
 */
export async function refillWalletTransaction(
  amount: number = DEFAULT_REFILL_AMOUNT
): Promise<PlayerProfile> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const player = await db.getFirstAsync<{ wallet_balance: number }>(
      'SELECT wallet_balance FROM player_profile WHERE id = 1'
    );
    const nextBalance = Number(player?.wallet_balance ?? 0) + amount;

    await db.runAsync(
      'UPDATE player_profile SET wallet_balance = ?, updated_at = ? WHERE id = 1',
      [nextBalance, now]
    );

    await db.runAsync(
      `INSERT INTO transactions (id, type, amount, balance_after, round_number, note, status, created_at)
       VALUES (?, 'refill', ?, ?, NULL, ?, 'completed', ?)`,
      [generateId('tx'), amount, nextBalance, 'Free local chip refill', now]
    );
  });

  return getOrCreatePlayer();
}

export async function getTransactions(limit: number = 100): Promise<TransactionRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string;
    type: TransactionRecord['type'];
    amount: number;
    balance_after: number;
    round_number: number | null;
    note: string | null;
    status: string;
    created_at: string;
  }>(
    `SELECT id, type, amount, balance_after, round_number, note, status, created_at
     FROM transactions
     ORDER BY created_at DESC
     LIMIT ?`,
    [limit]
  );

  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    amount: Number(r.amount),
    balanceAfter: Number(r.balance_after),
    roundNumber: r.round_number,
    note: r.note || 'Wallet transaction',
    status: r.status,
    createdAt: r.created_at,
  }));
}

export async function getTransactionSummary(): Promise<TransactionSummary> {
  const db = await getDatabase();
  const txRow = await db.getFirstAsync<{
    total_inflow: number | null;
    total_outflow: number | null;
    total_count: number | null;
  }>(
    `SELECT
       COALESCE(SUM(CASE WHEN type IN ('bonus', 'refill', 'bet_win') THEN amount ELSE 0 END), 0) AS total_inflow,
       COALESCE(SUM(CASE WHEN type IN ('game_play') THEN amount ELSE 0 END), 0) AS total_outflow,
       COUNT(*) AS total_count
     FROM transactions`
  );

  const betRow = await db.getFirstAsync<{
    total_won: number | null;
    total_lost: number | null;
    rounds_played: number | null;
  }>(
    `SELECT
       COALESCE(SUM(CASE WHEN status = 'won' THEN payout ELSE 0 END), 0) AS total_won,
       COALESCE(SUM(CASE WHEN status = 'lost' THEN amount ELSE 0 END), 0) AS total_lost,
       COUNT(DISTINCT round_number) AS rounds_played
     FROM bets`
  );

  return {
    totalInflow: Number(txRow?.total_inflow ?? 0),
    totalOutflow: Number(txRow?.total_outflow ?? 0),
    totalCount: Number(txRow?.total_count ?? 0),
    totalWon: Number(betRow?.total_won ?? 0),
    totalLost: Number(betRow?.total_lost ?? 0),
    roundsPlayed: Number(betRow?.rounds_played ?? 0),
  };
}

export async function updatePlayerName(name: string): Promise<PlayerProfile> {
  const db = await getDatabase();
  const trimmed = name.trim() || 'Player';
  const now = new Date().toISOString();

  await db.runAsync(
    'UPDATE player_profile SET name = ?, updated_at = ? WHERE id = 1',
    [trimmed, now]
  );
  return getOrCreatePlayer();
}

export async function updatePlayerPreferences(
  soundEnabled: boolean,
  hapticEnabled: boolean
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    'UPDATE player_profile SET sound_enabled = ?, haptic_enabled = ?, updated_at = ? WHERE id = 1',
    [soundEnabled ? 1 : 0, hapticEnabled ? 1 : 0, now]
  );
}

export async function resetLocalData(): Promise<PlayerProfile> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM bets');
    await db.runAsync('DELETE FROM rounds');
    await db.runAsync('DELETE FROM transactions');
    await db.runAsync(
      `UPDATE player_profile
       SET wallet_balance = ?,
           total_games_played = 0,
           total_wagered = 0,
           total_won = 0,
           updated_at = ?
       WHERE id = 1`,
      [STARTING_WALLET_BALANCE, now]
    );
    await db.runAsync(
      `INSERT INTO transactions (id, type, amount, balance_after, round_number, note, status, created_at)
       VALUES (?, 'bonus', ?, ?, NULL, ?, 'completed', ?)`,
      [generateId('tx'), STARTING_WALLET_BALANCE, STARTING_WALLET_BALANCE, 'Fresh start bonus chips', now]
    );
  });

  return getOrCreatePlayer();
}
