import * as SQLite from 'expo-sqlite';

const DB_NAME = 'goodgudi.db';
const CURRENT_DB_VERSION = 2;

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Returns the singleton SQLite database instance, running schema migrations on first open.
 */
export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return dbInstance;
  }

  if (!initPromise) {
    initPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await migrateDatabase(db);
      dbInstance = db;
      return db;
    })();
  }

  return initPromise;
}

async function migrateDatabase(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
  `);

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = row?.user_version ?? 0;

  if (currentVersion < 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS player_profile (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        name TEXT NOT NULL DEFAULT 'Player',
        wallet_balance REAL NOT NULL DEFAULT 10000,
        total_games_played INTEGER NOT NULL DEFAULT 0,
        total_wagered REAL NOT NULL DEFAULT 0,
        total_won REAL NOT NULL DEFAULT 0,
        sound_enabled INTEGER NOT NULL DEFAULT 1,
        haptic_enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS rounds (
        round_number INTEGER PRIMARY KEY,
        dice_results TEXT NOT NULL,
        total_bet REAL NOT NULL DEFAULT 0,
        total_payout REAL NOT NULL DEFAULT 0,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        settled_at TEXT
      );

      CREATE TABLE IF NOT EXISTS bets (
        id TEXT PRIMARY KEY,
        round_number INTEGER NOT NULL,
        selected_number INTEGER NOT NULL,
        amount REAL NOT NULL,
        matching_count INTEGER NOT NULL DEFAULT 0,
        payout REAL NOT NULL DEFAULT 0,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_bets_round_number ON bets(round_number);

      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        amount REAL NOT NULL,
        balance_after REAL NOT NULL,
        round_number INTEGER,
        note TEXT,
        status TEXT NOT NULL DEFAULT 'completed',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at DESC);

      PRAGMA user_version = 1;
    `);
  }

  if (currentVersion < 2) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS room_history (
        id TEXT PRIMARY KEY,
        room_name TEXT NOT NULL,
        room_code TEXT NOT NULL,
        host_name TEXT NOT NULL,
        ended_by_host INTEGER NOT NULL DEFAULT 0,
        rounds_played INTEGER NOT NULL DEFAULT 0,
        my_player_id TEXT NOT NULL,
        my_name TEXT NOT NULL,
        my_is_host INTEGER NOT NULL DEFAULT 0,
        my_total_won REAL NOT NULL DEFAULT 0,
        my_total_lost REAL NOT NULL DEFAULT 0,
        my_final_wallet REAL NOT NULL DEFAULT 0,
        host_final_wallet REAL NOT NULL DEFAULT 0,
        standings_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_room_history_created_at ON room_history(created_at DESC);

      PRAGMA user_version = ${CURRENT_DB_VERSION};
    `);
  }
}
