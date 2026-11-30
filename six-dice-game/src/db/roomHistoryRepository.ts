import { getDatabase } from './database';
import type { RoomParticipant, RoomSummaryReport } from '../room/types';

export interface RoomHistoryRecord extends RoomSummaryReport {
  id: string;
  createdAt: string;
}

export interface RoomHistoryStats {
  totalRooms: number;
  totalRounds: number;
  totalWon: number;
  totalLost: number;
}

let cachedDeviceId: string | null = null;

function generateDeviceId(): string {
  const randA = Math.random().toString(36).slice(2, 10);
  const randB = Math.random().toString(36).slice(2, 10);
  return `dev_${Date.now().toString(36)}_${randA}${randB}`;
}

/**
 * Returns a persistent deviceId stored in local SQLite (`app_meta`).
 * Survives app restarts; wiped only on app uninstall.
 */
export async function getOrCreateDeviceId(): Promise<string> {
  if (cachedDeviceId) {
    return cachedDeviceId;
  }

  const db = await getDatabase();
  const existing = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['device_id'],
  );

  if (existing?.value) {
    cachedDeviceId = existing.value;
    return existing.value;
  }

  const newId = generateDeviceId();
  await db.runAsync(
    'INSERT OR IGNORE INTO app_meta (key, value) VALUES (?, ?)',
    ['device_id', newId],
  );
  const confirmed = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['device_id'],
  );
  cachedDeviceId = confirmed?.value ?? newId;
  return cachedDeviceId;
}

export async function saveRoomHistory(report: RoomSummaryReport): Promise<void> {
  const db = await getDatabase();
  const id = `${report.roomCode}_${report.myPlayerId}_${report.roundsPlayed}`;
  const now = new Date().toISOString();

  await db.runAsync(
    `INSERT OR REPLACE INTO room_history (
      id, room_name, room_code, host_name, ended_by_host, rounds_played,
      my_player_id, my_name, my_is_host, my_total_won, my_total_lost,
      my_final_wallet, host_final_wallet, standings_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      report.roomName,
      report.roomCode,
      report.hostName,
      report.endedByHost ? 1 : 0,
      report.roundsPlayed,
      report.myPlayerId,
      report.myName,
      report.myIsHost ? 1 : 0,
      report.myTotalWon,
      report.myTotalLost,
      report.myFinalWallet,
      report.hostFinalWallet,
      JSON.stringify(report.standings ?? []),
      now,
    ],
  );
}

interface RoomHistoryRow {
  id: string;
  room_name: string;
  room_code: string;
  host_name: string;
  ended_by_host: number;
  rounds_played: number;
  my_player_id: string;
  my_name: string;
  my_is_host: number;
  my_total_won: number;
  my_total_lost: number;
  my_final_wallet: number;
  host_final_wallet: number;
  standings_json: string;
  created_at: string;
}

export async function getRoomHistory(limit = 50): Promise<{
  records: RoomHistoryRecord[];
  stats: RoomHistoryStats;
}> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<RoomHistoryRow>(
    'SELECT * FROM room_history ORDER BY created_at DESC LIMIT ?',
    [limit],
  );

  const statsRow = await db.getFirstAsync<{
    total_rooms: number;
    total_rounds: number;
    total_won: number;
    total_lost: number;
  }>(
    `SELECT
      COUNT(*) AS total_rooms,
      COALESCE(SUM(rounds_played), 0) AS total_rounds,
      COALESCE(SUM(my_total_won), 0) AS total_won,
      COALESCE(SUM(my_total_lost), 0) AS total_lost
     FROM room_history`,
  );

  const records: RoomHistoryRecord[] = rows.map((r) => {
    let standings: RoomParticipant[] = [];
    try {
      standings = JSON.parse(r.standings_json);
    } catch {
      standings = [];
    }
    return {
      id: r.id,
      roomName: r.room_name,
      roomCode: r.room_code,
      hostName: r.host_name,
      endedByHost: r.ended_by_host === 1,
      roundsPlayed: r.rounds_played,
      myPlayerId: r.my_player_id,
      myName: r.my_name,
      myIsHost: r.my_is_host === 1,
      myTotalWon: r.my_total_won,
      myTotalLost: r.my_total_lost,
      myFinalWallet: r.my_final_wallet,
      hostFinalWallet: r.host_final_wallet,
      standings,
      createdAt: r.created_at,
    };
  });

  return {
    records,
    stats: {
      totalRooms: statsRow?.total_rooms ?? 0,
      totalRounds: statsRow?.total_rounds ?? 0,
      totalWon: statsRow?.total_won ?? 0,
      totalLost: statsRow?.total_lost ?? 0,
    },
  };
}
