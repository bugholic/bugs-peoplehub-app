import * as SQLite from 'expo-sqlite';

/**
 * Local-first store for attendance punches. A tap writes a row here first (so it survives being offline, a killed
 * app or a reboot), then the sync worker in `hooks/use-punch-sync.tsx` replays it to the API with its `clientId`
 * (idempotency key) and `occurredAt` (when the user actually tapped).
 *
 * Rows are scoped by employee and Clerk organization, so a different account on the same device never replays them.
 */

export type PunchAction = 'check-in' | 'check-out';

export type OutboxStatus = 'pending' | 'failed';

export type OutboxPunch = {
  clientId: string;
  employeeId: string;
  orgId: string;
  action: PunchAction;
  /** ISO instant of the tap, captured before any location lookup. */
  occurredAt: string;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  status: OutboxStatus;
  attempts: number;
  lastError: string | null;
};

type Row = {
  client_id: string;
  employee_id: string;
  org_id: string;
  action: PunchAction;
  occurred_at: string;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  status: OutboxStatus;
  attempts: number;
  last_error: string | null;
};

const SCHEMA_VERSION = 1;

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function migrate(db: SQLite.SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL');
  const current = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = current?.user_version ?? 0;
  if (version >= SCHEMA_VERSION) return;

  if (version === 0) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS punch_outbox (
        client_id   TEXT PRIMARY KEY NOT NULL,
        employee_id TEXT NOT NULL,
        org_id      TEXT NOT NULL,
        action      TEXT NOT NULL CHECK (action IN ('check-in', 'check-out')),
        occurred_at TEXT NOT NULL,
        latitude    REAL,
        longitude   REAL,
        accuracy    REAL,
        status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'failed')),
        attempts    INTEGER NOT NULL DEFAULT 0,
        last_error  TEXT
      );
      CREATE INDEX IF NOT EXISTS punch_outbox_owner ON punch_outbox (employee_id, org_id, occurred_at);
    `);
    version = 1;
  }

  await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('peoplehub.db').then(async (db) => {
      await migrate(db);
      return db;
    });
    // A failed open must not be cached forever.
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

function fromRow(row: Row): OutboxPunch {
  return {
    clientId: row.client_id,
    employeeId: row.employee_id,
    orgId: row.org_id,
    action: row.action,
    occurredAt: row.occurred_at,
    latitude: row.latitude,
    longitude: row.longitude,
    accuracy: row.accuracy,
    status: row.status,
    attempts: row.attempts,
    lastError: row.last_error,
  };
}

export async function enqueuePunch(
  punch: Pick<OutboxPunch, 'clientId' | 'employeeId' | 'orgId' | 'action' | 'occurredAt'> &
    Partial<Pick<OutboxPunch, 'latitude' | 'longitude' | 'accuracy'>>,
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO punch_outbox (client_id, employee_id, org_id, action, occurred_at, latitude, longitude, accuracy)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    punch.clientId,
    punch.employeeId,
    punch.orgId,
    punch.action,
    punch.occurredAt,
    punch.latitude ?? null,
    punch.longitude ?? null,
    punch.accuracy ?? null,
  );
}

/** Pending and failed punches for this account, oldest first. */
export async function listPunches(employeeId: string, orgId: string): Promise<OutboxPunch[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    'SELECT * FROM punch_outbox WHERE employee_id = ? AND org_id = ? ORDER BY occurred_at ASC, rowid ASC',
    employeeId,
    orgId,
  );
  return rows.map(fromRow);
}

export async function getPunch(clientId: string): Promise<OutboxPunch | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<Row>('SELECT * FROM punch_outbox WHERE client_id = ?', clientId);
  return row ? fromRow(row) : null;
}

export async function removePunch(clientId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM punch_outbox WHERE client_id = ?', clientId);
}

/** A transient failure (offline, timeout, 5xx): keep it pending and count the attempt. */
export async function recordAttempt(clientId: string, error: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE punch_outbox SET attempts = attempts + 1, last_error = ? WHERE client_id = ?',
    error,
    clientId,
  );
}

/** A permanent rejection (the server said no): stop retrying and show it to the user. */
export async function markFailed(clientId: string, error: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE punch_outbox SET status = 'failed', attempts = attempts + 1, last_error = ? WHERE client_id = ?`,
    error,
    clientId,
  );
}
