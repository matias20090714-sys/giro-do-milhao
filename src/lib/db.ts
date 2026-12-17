import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Pool, PoolClient } from "pg";
import type { SpinOutcome } from "./tiger-config";

export interface UserRow {
  id: string;
  name: string;
  email: string;
  cpf: string;
  birth_date: string;
  password_hash: string;
  role: "USER" | "ADMIN";
  kyc_status: "PENDING" | "VERIFIED";
  daily_deposit_limit_cents: number;
  self_excluded_until: string | null;
  demo_balance_cents: number;
  balance_cents: number;
  created_at: string;
}

export interface TransactionRow {
  id: string;
  user_id: string;
  wallet_mode: "DEMO" | "REAL";
  type: "DEPOSIT_PIX" | "WITHDRAW_PIX" | "BET" | "WIN" | "BONUS" | "REFUND";
  amount_cents: number;
  balance_after_cents: number;
  status: "PENDING" | "COMPLETED" | "FAILED";
  pix_txid: string | null;
  pix_copy_paste: string | null;
  metadata_json: string | null;
  created_at: string;
}

export interface GameRoundRow {
  id: string;
  user_id: string;
  wallet_mode: "DEMO" | "REAL";
  game_code: string;
  bet_cents: number;
  payout_cents: number;
  multiplier: number;
  is_bonus_respin: number;
  grid_json: string;
  winning_lines_json: string;
  server_seed_hash: string;
  created_at: string;
}

export interface HouseAccountRow {
  id: number;
  balance_cents: number;
  total_deposits_cents: number;
  total_approved_payouts_cents: number;
  updated_at: string;
}

interface SessionRow {
  token: string;
  user_id: string;
  expires_at: string;
  created_at: string;
}

interface JsonStoreData {
  users: UserRow[];
  sessions: SessionRow[];
  transactions: TransactionRow[];
  game_rounds: GameRoundRow[];
  house_account: HouseAccountRow;
}

export interface WithdrawalJoined {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  user_cpf: string;
  amount_cents: number;
  status: "PENDING" | "COMPLETED" | "FAILED";
  pix_txid: string | null;
  metadata_json: string | null;
  created_at: string;
}

function hashPassword(password: string): string {
  const salt = "giro-do-milhao-salt-2026";
  return crypto.scryptSync(password, salt, 32).toString("hex");
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const candidate = hashPassword(password);
  return crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(storedHash));
}

export function hashPasswordForStorage(password: string): string {
  return hashPassword(password);
}

function buildSeedState(): JsonStoreData {
  const now = new Date().toISOString();
  const demoUserId = "usr_demo_brasil_01";
  return {
    users: [
      {
        id: demoUserId,
        name: "Operador Demo (Admin)",
        email: "demo@girodomilhao.br",
        cpf: "52998224725",
        birth_date: "1994-05-18",
        password_hash: hashPassword("demo1234"),
        role: "ADMIN",
        kyc_status: "VERIFIED",
        daily_deposit_limit_cents: 500000,
        self_excluded_until: null,
        demo_balance_cents: 100000,
        balance_cents: 0,
        created_at: now,
      },
    ],
    sessions: [],
    transactions: [
      {
        id: `tx_${crypto.randomUUID()}`,
        user_id: demoUserId,
        wallet_mode: "DEMO",
        type: "BONUS",
        amount_cents: 100000,
        balance_after_cents: 100000,
        status: "COMPLETED",
        pix_txid: null,
        pix_copy_paste: null,
        metadata_json: JSON.stringify({ note: "Saldo inicial Modo Demo" }),
        created_at: now,
      },
    ],
    game_rounds: [],
    house_account: {
      id: 1,
      balance_cents: 0,
      total_deposits_cents: 0,
      total_approved_payouts_cents: 0,
      updated_at: now,
    },
  };
}

// ---------- PostgreSQL Backend (when DATABASE_URL is configured) ----------

declare global {
  var __giroPgPool: Pool | undefined;
  var __giroPgInitPromise: Promise<void> | undefined;
  var __giroJsonMutex: Promise<void> | undefined;
}

function usePostgres(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

function getPgPool(): Pool {
  if (!globalThis.__giroPgPool) {
    const connStr = process.env.DATABASE_URL!;
    const isLocal = connStr.includes("localhost") || connStr.includes("127.0.0.1");
    globalThis.__giroPgPool = new Pool({
      connectionString: connStr,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 10,
    });
  }
  return globalThis.__giroPgPool;
}

async function ensurePgSchema(): Promise<Pool> {
  const pool = getPgPool();
  if (!globalThis.__giroPgInitPromise) {
    globalThis.__giroPgInitPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          cpf TEXT NOT NULL UNIQUE,
          birth_date TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'USER',
          kyc_status TEXT NOT NULL DEFAULT 'PENDING',
          daily_deposit_limit_cents BIGINT NOT NULL DEFAULT 500000,
          self_excluded_until TEXT,
          demo_balance_cents BIGINT NOT NULL DEFAULT 100000 CHECK (demo_balance_cents >= 0),
          balance_cents BIGINT NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sessions (
          token TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS transactions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          wallet_mode TEXT NOT NULL DEFAULT 'REAL',
          type TEXT NOT NULL,
          amount_cents BIGINT NOT NULL,
          balance_after_cents BIGINT NOT NULL,
          status TEXT NOT NULL,
          pix_txid TEXT,
          pix_copy_paste TEXT,
          metadata_json TEXT,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS game_rounds (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          wallet_mode TEXT NOT NULL DEFAULT 'DEMO',
          game_code TEXT NOT NULL,
          bet_cents BIGINT NOT NULL,
          payout_cents BIGINT NOT NULL,
          multiplier DOUBLE PRECISION NOT NULL DEFAULT 1,
          is_bonus_respin INTEGER NOT NULL DEFAULT 0,
          grid_json TEXT NOT NULL,
          winning_lines_json TEXT NOT NULL,
          server_seed_hash TEXT NOT NULL,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS house_account (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          balance_cents BIGINT NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
          total_deposits_cents BIGINT NOT NULL DEFAULT 0,
          total_approved_payouts_cents BIGINT NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_tx_user_created ON transactions(user_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_tx_withdraw_status ON transactions(type, status, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_rounds_user_created ON game_rounds(user_id, created_at DESC);
      `);

      const countRes = await pool.query("SELECT COUNT(*)::int AS total FROM users");
      const now = new Date().toISOString();
      if (Number(countRes.rows[0]?.total ?? 0) === 0) {
        const seed = buildSeedState();
        const u = seed.users[0];
        await pool.query(
          `INSERT INTO users (id, name, email, cpf, birth_date, password_hash, role, kyc_status, daily_deposit_limit_cents, demo_balance_cents, balance_cents, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
           ON CONFLICT DO NOTHING`,
          [
            u.id,
            u.name,
            u.email,
            u.cpf,
            u.birth_date,
            u.password_hash,
            u.role,
            u.kyc_status,
            u.daily_deposit_limit_cents,
            u.demo_balance_cents,
            u.balance_cents,
            u.created_at,
          ]
        );
        const tx = seed.transactions[0];
        await pool.query(
          `INSERT INTO transactions (id, user_id, wallet_mode, type, amount_cents, balance_after_cents, status, metadata_json, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT DO NOTHING`,
          [
            tx.id,
            tx.user_id,
            tx.wallet_mode,
            tx.type,
            tx.amount_cents,
            tx.balance_after_cents,
            tx.status,
            tx.metadata_json,
            tx.created_at,
          ]
        );
      }

      await pool.query(
        `INSERT INTO house_account (id, balance_cents, total_deposits_cents, total_approved_payouts_cents, updated_at)
         VALUES (1, 0, 0, 0, $1)
         ON CONFLICT (id) DO NOTHING`,
        [now]
      );
    })();
  }
  await globalThis.__giroPgInitPromise;
  return pool;
}

async function withPgTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const pool = await ensurePgSchema();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

function mapUser(r: Record<string, unknown>): UserRow {
  return {
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    cpf: String(r.cpf),
    birth_date: String(r.birth_date),
    password_hash: String(r.password_hash),
    role: (r.role as "USER" | "ADMIN") ?? "USER",
    kyc_status: (r.kyc_status as "PENDING" | "VERIFIED") ?? "PENDING",
    daily_deposit_limit_cents: Number(r.daily_deposit_limit_cents),
    self_excluded_until: r.self_excluded_until ? String(r.self_excluded_until) : null,
    demo_balance_cents: Number(r.demo_balance_cents),
    balance_cents: Number(r.balance_cents),
    created_at: String(r.created_at),
  };
}

function mapTx(r: Record<string, unknown>): TransactionRow {
  return {
    id: String(r.id),
    user_id: String(r.user_id),
    wallet_mode: (r.wallet_mode as "DEMO" | "REAL") ?? "REAL",
    type: r.type as TransactionRow["type"],
    amount_cents: Number(r.amount_cents),
    balance_after_cents: Number(r.balance_after_cents),
    status: r.status as TransactionRow["status"],
    pix_txid: r.pix_txid ? String(r.pix_txid) : null,
    pix_copy_paste: r.pix_copy_paste ? String(r.pix_copy_paste) : null,
    metadata_json: r.metadata_json ? String(r.metadata_json) : null,
    created_at: String(r.created_at),
  };
}

function mapRound(r: Record<string, unknown>): GameRoundRow {
  return {
    id: String(r.id),
    user_id: String(r.user_id),
    wallet_mode: (r.wallet_mode as "DEMO" | "REAL") ?? "DEMO",
    game_code: String(r.game_code),
    bet_cents: Number(r.bet_cents),
    payout_cents: Number(r.payout_cents),
    multiplier: Number(r.multiplier),
    is_bonus_respin: Number(r.is_bonus_respin),
    grid_json: String(r.grid_json),
    winning_lines_json: String(r.winning_lines_json),
    server_seed_hash: String(r.server_seed_hash),
    created_at: String(r.created_at),
  };
}

// ---------- JSON Store Fallback (Local Dev & Vercel Preview without DATABASE_URL) ----------

function getJsonStorePath(): string {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join("/tmp", "giro-do-milhao.json");
  }
  const dataDir = path.join(process.cwd(), "data");
  fs.mkdirSync(dataDir, { recursive: true });
  return path.join(dataDir, "giro-do-milhao.json");
}

function readJsonStore(): JsonStoreData {
  const filePath = getJsonStorePath();
  if (!fs.existsSync(filePath)) {
    const initial = buildSeedState();
    fs.writeFileSync(filePath, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw) as JsonStoreData;
}

function writeJsonStore(data: JsonStoreData): void {
  const filePath = getJsonStorePath();
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpPath, filePath);
}

async function withJsonStore<T>(fn: (store: JsonStoreData) => T | Promise<T>, mutate = true): Promise<T> {
  const prev = globalThis.__giroJsonMutex ?? Promise.resolve();
  let release!: () => void;
  globalThis.__giroJsonMutex = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    const store = readJsonStore();
    const res = await fn(store);
    if (mutate) {
      writeJsonStore(store);
    }
    return res;
  } finally {
    release();
  }
}

// ---------- Unified Public Repository API ----------

export async function createSessionRecord(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

  if (usePostgres()) {
    const pool = await ensurePgSchema();
    await pool.query(
      "INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES ($1, $2, $3, $4)",
      [token, userId, expiresAt, now.toISOString()]
    );
    return token;
  }

  return withJsonStore((store) => {
    store.sessions.push({
      token,
      user_id: userId,
      expires_at: expiresAt,
      created_at: now.toISOString(),
    });
    return token;
  });
}

export async function getUserBySessionToken(token: string): Promise<UserRow | null> {
  const nowIso = new Date().toISOString();

  if (usePostgres()) {
    const pool = await ensurePgSchema();
    const res = await pool.query(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = $1 AND s.expires_at > $2`,
      [token, nowIso]
    );
    return res.rows[0] ? mapUser(res.rows[0]) : null;
  }

  return withJsonStore(
    (store) => {
      const sess = store.sessions.find((s) => s.token === token && s.expires_at > nowIso);
      if (!sess) return null;
      return store.users.find((u) => u.id === sess.user_id) ?? null;
    },
    false
  );
}

export async function deleteSessionToken(token: string): Promise<void> {
  if (usePostgres()) {
    const pool = await ensurePgSchema();
    await pool.query("DELETE FROM sessions WHERE token = $1", [token]);
    return;
  }

  await withJsonStore((store) => {
    store.sessions = store.sessions.filter((s) => s.token !== token);
  });
}

export async function findUserByEmail(email: string): Promise<UserRow | null> {
  if (usePostgres()) {
    const pool = await ensurePgSchema();
    const res = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
    return res.rows[0] ? mapUser(res.rows[0]) : null;
  }

  return withJsonStore((store) => store.users.find((u) => u.email === email) ?? null, false);
}

export async function findUserById(id: string): Promise<UserRow | null> {
  if (usePostgres()) {
    const pool = await ensurePgSchema();
    const res = await pool.query("SELECT * FROM users WHERE id = $1", [id]);
    return res.rows[0] ? mapUser(res.rows[0]) : null;
  }

  return withJsonStore((store) => store.users.find((u) => u.id === id) ?? null, false);
}

export async function registerUserTx(input: {
  name: string;
  email: string;
  cpf: string;
  birthDate: string;
  passwordHash: string;
}): Promise<UserRow> {
  const userId = `usr_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const initialDemoCents = 100000;

  if (usePostgres()) {
    return withPgTransaction(async (client) => {
      const existing = await client.query(
        "SELECT id FROM users WHERE email = $1 OR cpf = $2",
        [input.email, input.cpf]
      );
      if (existing.rows.length > 0) {
        throw new Error("DUPLICATE_USER");
      }

      const inserted = await client.query(
        `INSERT INTO users (id, name, email, cpf, birth_date, password_hash, role, kyc_status, daily_deposit_limit_cents, demo_balance_cents, balance_cents, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, 'USER', 'PENDING', 500000, $7, 0, $8)
         RETURNING *`,
        [
          userId,
          input.name,
          input.email,
          input.cpf,
          input.birthDate,
          input.passwordHash,
          initialDemoCents,
          now,
        ]
      );

      await client.query(
        `INSERT INTO transactions (id, user_id, wallet_mode, type, amount_cents, balance_after_cents, status, metadata_json, created_at)
         VALUES ($1, $2, 'DEMO', 'BONUS', $3, $4, 'COMPLETED', $5, $6)`,
        [
          `tx_${crypto.randomUUID()}`,
          userId,
          initialDemoCents,
          initialDemoCents,
          JSON.stringify({ note: "Saldo inicial do Modo Demo" }),
          now,
        ]
      );

      return mapUser(inserted.rows[0]);
    });
  }

  return withJsonStore((store) => {
    if (store.users.some((u) => u.email === input.email || u.cpf === input.cpf)) {
      throw new Error("DUPLICATE_USER");
    }

    const user: UserRow = {
      id: userId,
      name: input.name,
      email: input.email,
      cpf: input.cpf,
      birth_date: input.birthDate,
      password_hash: input.passwordHash,
      role: "USER",
      kyc_status: "PENDING",
      daily_deposit_limit_cents: 500000,
      self_excluded_until: null,
      demo_balance_cents: initialDemoCents,
      balance_cents: 0,
      created_at: now,
    };
    store.users.push(user);
    store.transactions.push({
      id: `tx_${crypto.randomUUID()}`,
      user_id: userId,
      wallet_mode: "DEMO",
      type: "BONUS",
      amount_cents: initialDemoCents,
      balance_after_cents: initialDemoCents,
      status: "COMPLETED",
      pix_txid: null,
      pix_copy_paste: null,
      metadata_json: JSON.stringify({ note: "Saldo inicial do Modo Demo" }),
      created_at: now,
    });
    return user;
  });
}

export async function updateUserKycOrLimits(
  userId: string,
  patch: {
    kycStatus?: "PENDING" | "VERIFIED";
    dailyDepositLimitCents?: number;
    selfExcludedUntil?: string | null;
  }
): Promise<UserRow> {
  if (usePostgres()) {
    const pool = await ensurePgSchema();
    if (patch.kycStatus !== undefined) {
      await pool.query("UPDATE users SET kyc_status = $1 WHERE id = $2", [patch.kycStatus, userId]);
    }
    if (patch.dailyDepositLimitCents !== undefined) {
      await pool.query("UPDATE users SET daily_deposit_limit_cents = $1 WHERE id = $2", [
        patch.dailyDepositLimitCents,
        userId,
      ]);
    }
    if (patch.selfExcludedUntil !== undefined) {
      await pool.query("UPDATE users SET self_excluded_until = $1 WHERE id = $2", [
        patch.selfExcludedUntil,
        userId,
      ]);
    }
    const res = await pool.query("SELECT * FROM users WHERE id = $1", [userId]);
    return mapUser(res.rows[0]);
  }

  return withJsonStore((store) => {
    const user = store.users.find((u) => u.id === userId);
    if (!user) throw new Error("NOT_FOUND");
    if (patch.kycStatus !== undefined) user.kyc_status = patch.kycStatus;
    if (patch.dailyDepositLimitCents !== undefined) {
      user.daily_deposit_limit_cents = patch.dailyDepositLimitCents;
    }
    if (patch.selfExcludedUntil !== undefined) {
      user.self_excluded_until = patch.selfExcludedUntil;
    }
    return user;
  });
}

export async function getUserActivity(
  userId: string,
  isAdmin: boolean
): Promise<{
  transactions: TransactionRow[];
  rounds: GameRoundRow[];
  pendingWithdrawalsCount: number;
}> {
  if (usePostgres()) {
    const pool = await ensurePgSchema();
    const txRes = await pool.query(
      "SELECT * FROM transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30",
      [userId]
    );
    const rndRes = await pool.query(
      "SELECT * FROM game_rounds WHERE user_id = $1 ORDER BY created_at DESC LIMIT 25",
      [userId]
    );
    let pendingWithdrawalsCount = 0;
    if (isAdmin) {
      const pRes = await pool.query(
        "SELECT COUNT(*)::int AS total FROM transactions WHERE type = 'WITHDRAW_PIX' AND status = 'PENDING'"
      );
      pendingWithdrawalsCount = Number(pRes.rows[0]?.total ?? 0);
    }
    return {
      transactions: txRes.rows.map(mapTx),
      rounds: rndRes.rows.map(mapRound),
      pendingWithdrawalsCount,
    };
  }

  return withJsonStore(
    (store) => {
      const transactions = store.transactions
        .filter((t) => t.user_id === userId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 30);
      const rounds = store.game_rounds
        .filter((r) => r.user_id === userId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 25);
      const pendingWithdrawalsCount = isAdmin
        ? store.transactions.filter((t) => t.type === "WITHDRAW_PIX" && t.status === "PENDING").length
        : 0;
      return { transactions, rounds, pendingWithdrawalsCount };
    },
    false
  );
}

export async function resetDemoBalanceTx(userId: string): Promise<UserRow> {
  const targetDemoCents = 100000;
  const now = new Date().toISOString();

  if (usePostgres()) {
    return withPgTransaction(async (client) => {
      const res = await client.query(
        "UPDATE users SET demo_balance_cents = $1 WHERE id = $2 RETURNING *",
        [targetDemoCents, userId]
      );
      await client.query(
        `INSERT INTO transactions (id, user_id, wallet_mode, type, amount_cents, balance_after_cents, status, metadata_json, created_at)
         VALUES ($1, $2, 'DEMO', 'BONUS', $3, $4, 'COMPLETED', $5, $6)`,
        [
          `tx_${crypto.randomUUID()}`,
          userId,
          targetDemoCents,
          targetDemoCents,
          JSON.stringify({ note: "Recarga de fichas no Modo Demo" }),
          now,
        ]
      );
      return mapUser(res.rows[0]);
    });
  }

  return withJsonStore((store) => {
    const user = store.users.find((u) => u.id === userId);
    if (!user) throw new Error("NOT_FOUND");
    user.demo_balance_cents = targetDemoCents;
    store.transactions.push({
      id: `tx_${crypto.randomUUID()}`,
      user_id: userId,
      wallet_mode: "DEMO",
      type: "BONUS",
      amount_cents: targetDemoCents,
      balance_after_cents: targetDemoCents,
      status: "COMPLETED",
      pix_txid: null,
      pix_copy_paste: null,
      metadata_json: JSON.stringify({ note: "Recarga de fichas no Modo Demo" }),
      created_at: now,
    });
    return user;
  });
}

export async function createPixDepositTx(input: {
  userId: string;
  amountCents: number;
  pixTxid: string;
  pixCopyPaste: string;
}): Promise<{ transactionId: string }> {
  const todayPrefix = new Date().toISOString().slice(0, 10);
  const txId = `tx_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  if (usePostgres()) {
    return withPgTransaction(async (client) => {
      const userRes = await client.query("SELECT * FROM users WHERE id = $1 FOR UPDATE", [
        input.userId,
      ]);
      const user = mapUser(userRes.rows[0]);

      const sumRes = await client.query(
        `SELECT COALESCE(SUM(amount_cents), 0) AS total
         FROM transactions
         WHERE user_id = $1 AND type = 'DEPOSIT_PIX' AND status = 'COMPLETED' AND created_at LIKE $2`,
        [input.userId, `${todayPrefix}%`]
      );
      const todayTotal = Number(sumRes.rows[0]?.total ?? 0);
      if (todayTotal + input.amountCents > user.daily_deposit_limit_cents) {
        throw new Error("DAILY_LIMIT_EXCEEDED");
      }

      await client.query(
        `INSERT INTO transactions (id, user_id, wallet_mode, type, amount_cents, balance_after_cents, status, pix_txid, pix_copy_paste, metadata_json, created_at)
         VALUES ($1, $2, 'REAL', 'DEPOSIT_PIX', $3, $4, 'PENDING', $5, $6, $7, $8)`,
        [
          txId,
          input.userId,
          input.amountCents,
          user.balance_cents,
          input.pixTxid,
          input.pixCopyPaste,
          JSON.stringify({ mode: "PIX_DEMO_SANDBOX" }),
          now,
        ]
      );
      return { transactionId: txId };
    });
  }

  return withJsonStore((store) => {
    const user = store.users.find((u) => u.id === input.userId);
    if (!user) throw new Error("NOT_FOUND");
    const todayTotal = store.transactions
      .filter(
        (t) =>
          t.user_id === input.userId &&
          t.type === "DEPOSIT_PIX" &&
          t.status === "COMPLETED" &&
          t.created_at.startsWith(todayPrefix)
      )
      .reduce((acc, t) => acc + t.amount_cents, 0);
    if (todayTotal + input.amountCents > user.daily_deposit_limit_cents) {
      throw new Error("DAILY_LIMIT_EXCEEDED");
    }

    store.transactions.push({
      id: txId,
      user_id: input.userId,
      wallet_mode: "REAL",
      type: "DEPOSIT_PIX",
      amount_cents: input.amountCents,
      balance_after_cents: user.balance_cents,
      status: "PENDING",
      pix_txid: input.pixTxid,
      pix_copy_paste: input.pixCopyPaste,
      metadata_json: JSON.stringify({ mode: "PIX_DEMO_SANDBOX" }),
      created_at: now,
    });
    return { transactionId: txId };
  });
}

export async function confirmPixDepositTx(userId: string, transactionId: string): Promise<UserRow> {
  const now = new Date().toISOString();

  if (usePostgres()) {
    return withPgTransaction(async (client) => {
      const txRes = await client.query(
        "SELECT * FROM transactions WHERE id = $1 AND user_id = $2 FOR UPDATE",
        [transactionId, userId]
      );
      if (txRes.rows.length === 0) throw new Error("NOT_FOUND");
      const txRow = mapTx(txRes.rows[0]);
      if (txRow.status !== "PENDING" || txRow.type !== "DEPOSIT_PIX") {
        throw new Error("ALREADY_PROCESSED");
      }

      const userRes = await client.query("SELECT * FROM users WHERE id = $1 FOR UPDATE", [userId]);
      const freshUser = mapUser(userRes.rows[0]);
      const newBalance = freshUser.balance_cents + txRow.amount_cents;

      const updatedUserRes = await client.query(
        "UPDATE users SET balance_cents = $1 WHERE id = $2 RETURNING *",
        [newBalance, userId]
      );
      await client.query(
        "UPDATE transactions SET status = 'COMPLETED', balance_after_cents = $1 WHERE id = $2",
        [newBalance, txRow.id]
      );
      await client.query(
        `UPDATE house_account
         SET balance_cents = balance_cents + $1,
             total_deposits_cents = total_deposits_cents + $2,
             updated_at = $3
         WHERE id = 1`,
        [txRow.amount_cents, txRow.amount_cents, now]
      );

      return mapUser(updatedUserRes.rows[0]);
    });
  }

  return withJsonStore((store) => {
    const txRow = store.transactions.find((t) => t.id === transactionId && t.user_id === userId);
    if (!txRow) throw new Error("NOT_FOUND");
    if (txRow.status !== "PENDING" || txRow.type !== "DEPOSIT_PIX") {
      throw new Error("ALREADY_PROCESSED");
    }
    const user = store.users.find((u) => u.id === userId);
    if (!user) throw new Error("NOT_FOUND");

    user.balance_cents += txRow.amount_cents;
    txRow.status = "COMPLETED";
    txRow.balance_after_cents = user.balance_cents;

    store.house_account.balance_cents += txRow.amount_cents;
    store.house_account.total_deposits_cents += txRow.amount_cents;
    store.house_account.updated_at = now;

    return user;
  });
}

export async function requestPixWithdrawTx(input: {
  userId: string;
  amountCents: number;
  pixTxid: string;
}): Promise<{ user: UserRow; withdrawalId: string }> {
  const txId = `tx_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  if (usePostgres()) {
    return withPgTransaction(async (client) => {
      const userRes = await client.query("SELECT * FROM users WHERE id = $1 FOR UPDATE", [
        input.userId,
      ]);
      const freshUser = mapUser(userRes.rows[0]);
      if (freshUser.balance_cents < input.amountCents) {
        throw new Error("INSUFFICIENT_BALANCE");
      }

      const newBalance = freshUser.balance_cents - input.amountCents;
      const updatedRes = await client.query(
        "UPDATE users SET balance_cents = $1 WHERE id = $2 RETURNING *",
        [newBalance, input.userId]
      );

      // House Account stays untouched until admin explicitly approves
      await client.query(
        `INSERT INTO transactions (id, user_id, wallet_mode, type, amount_cents, balance_after_cents, status, pix_txid, metadata_json, created_at)
         VALUES ($1, $2, 'REAL', 'WITHDRAW_PIX', $3, $4, 'PENDING', $5, $6, $7)`,
        [
          txId,
          input.userId,
          -input.amountCents,
          newBalance,
          input.pixTxid,
          JSON.stringify({ pixKeyType: "CPF", requiresManualApproval: true }),
          now,
        ]
      );

      return { user: mapUser(updatedRes.rows[0]), withdrawalId: txId };
    });
  }

  return withJsonStore((store) => {
    const user = store.users.find((u) => u.id === input.userId);
    if (!user) throw new Error("NOT_FOUND");
    if (user.balance_cents < input.amountCents) {
      throw new Error("INSUFFICIENT_BALANCE");
    }

    user.balance_cents -= input.amountCents;
    store.transactions.push({
      id: txId,
      user_id: input.userId,
      wallet_mode: "REAL",
      type: "WITHDRAW_PIX",
      amount_cents: -input.amountCents,
      balance_after_cents: user.balance_cents,
      status: "PENDING",
      pix_txid: input.pixTxid,
      pix_copy_paste: null,
      metadata_json: JSON.stringify({ pixKeyType: "CPF", requiresManualApproval: true }),
      created_at: now,
    });
    return { user, withdrawalId: txId };
  });
}

export async function spinSlotTx(input: {
  userId: string;
  walletMode: "DEMO" | "REAL";
  betCents: number;
  outcome: SpinOutcome;
}): Promise<{ roundId: string; user: UserRow }> {
  const roundId = `rnd_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  if (usePostgres()) {
    return withPgTransaction(async (client) => {
      const userRes = await client.query("SELECT * FROM users WHERE id = $1 FOR UPDATE", [
        input.userId,
      ]);
      const freshUser = mapUser(userRes.rows[0]);
      const currentBalance =
        input.walletMode === "DEMO" ? freshUser.demo_balance_cents : freshUser.balance_cents;

      if (currentBalance < input.betCents) {
        throw new Error(input.walletMode === "DEMO" ? "INSUFFICIENT_DEMO" : "INSUFFICIENT_REAL");
      }

      const afterBetBalance = currentBalance - input.betCents;
      const finalBalance = afterBetBalance + input.outcome.totalPayoutCents;

      const updatedRes =
        input.walletMode === "DEMO"
          ? await client.query("UPDATE users SET demo_balance_cents = $1 WHERE id = $2 RETURNING *", [
              finalBalance,
              input.userId,
            ])
          : await client.query("UPDATE users SET balance_cents = $1 WHERE id = $2 RETURNING *", [
              finalBalance,
              input.userId,
            ]);

      await client.query(
        `INSERT INTO transactions (id, user_id, wallet_mode, type, amount_cents, balance_after_cents, status, metadata_json, created_at)
         VALUES ($1, $2, $3, 'BET', $4, $5, 'COMPLETED', $6, $7)`,
        [
          `tx_${crypto.randomUUID()}`,
          input.userId,
          input.walletMode,
          -input.betCents,
          afterBetBalance,
          JSON.stringify({ game: "giro-do-milhao", roundId }),
          now,
        ]
      );

      if (input.outcome.totalPayoutCents > 0) {
        await client.query(
          `INSERT INTO transactions (id, user_id, wallet_mode, type, amount_cents, balance_after_cents, status, metadata_json, created_at)
           VALUES ($1, $2, $3, 'WIN', $4, $5, 'COMPLETED', $6, $7)`,
          [
            `tx_${crypto.randomUUID()}`,
            input.userId,
            input.walletMode,
            input.outcome.totalPayoutCents,
            finalBalance,
            JSON.stringify({
              game: "giro-do-milhao",
              roundId,
              boardMultiplier: input.outcome.boardMultiplier,
              isBonusRespin: input.outcome.isBonusRespin,
            }),
            now,
          ]
        );
      }

      await client.query(
        `INSERT INTO game_rounds (id, user_id, wallet_mode, game_code, bet_cents, payout_cents, multiplier, is_bonus_respin, grid_json, winning_lines_json, server_seed_hash, created_at)
         VALUES ($1, $2, $3, 'giro-do-milhao', $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          roundId,
          input.userId,
          input.walletMode,
          input.betCents,
          input.outcome.totalPayoutCents,
          input.outcome.boardMultiplier,
          input.outcome.isBonusRespin ? 1 : 0,
          JSON.stringify(input.outcome.grid),
          JSON.stringify(input.outcome.winningLines),
          input.outcome.serverSeedHash,
          now,
        ]
      );

      return { roundId, user: mapUser(updatedRes.rows[0]) };
    });
  }

  return withJsonStore((store) => {
    const user = store.users.find((u) => u.id === input.userId);
    if (!user) throw new Error("NOT_FOUND");
    const currentBalance =
      input.walletMode === "DEMO" ? user.demo_balance_cents : user.balance_cents;

    if (currentBalance < input.betCents) {
      throw new Error(input.walletMode === "DEMO" ? "INSUFFICIENT_DEMO" : "INSUFFICIENT_REAL");
    }

    const afterBetBalance = currentBalance - input.betCents;
    const finalBalance = afterBetBalance + input.outcome.totalPayoutCents;

    if (input.walletMode === "DEMO") {
      user.demo_balance_cents = finalBalance;
    } else {
      user.balance_cents = finalBalance;
    }

    store.transactions.push({
      id: `tx_${crypto.randomUUID()}`,
      user_id: input.userId,
      wallet_mode: input.walletMode,
      type: "BET",
      amount_cents: -input.betCents,
      balance_after_cents: afterBetBalance,
      status: "COMPLETED",
      pix_txid: null,
      pix_copy_paste: null,
      metadata_json: JSON.stringify({ game: "giro-do-milhao", roundId }),
      created_at: now,
    });

    if (input.outcome.totalPayoutCents > 0) {
      store.transactions.push({
        id: `tx_${crypto.randomUUID()}`,
        user_id: input.userId,
        wallet_mode: input.walletMode,
        type: "WIN",
        amount_cents: input.outcome.totalPayoutCents,
        balance_after_cents: finalBalance,
        status: "COMPLETED",
        pix_txid: null,
        pix_copy_paste: null,
        metadata_json: JSON.stringify({
          game: "giro-do-milhao",
          roundId,
          boardMultiplier: input.outcome.boardMultiplier,
          isBonusRespin: input.outcome.isBonusRespin,
        }),
        created_at: now,
      });
    }

    store.game_rounds.push({
      id: roundId,
      user_id: input.userId,
      wallet_mode: input.walletMode,
      game_code: "giro-do-milhao",
      bet_cents: input.betCents,
      payout_cents: input.outcome.totalPayoutCents,
      multiplier: input.outcome.boardMultiplier,
      is_bonus_respin: input.outcome.isBonusRespin ? 1 : 0,
      grid_json: JSON.stringify(input.outcome.grid),
      winning_lines_json: JSON.stringify(input.outcome.winningLines),
      server_seed_hash: input.outcome.serverSeedHash,
      created_at: now,
    });

    return { roundId, user };
  });
}

export async function getAdminWithdrawalsOverview(): Promise<{
  withdrawals: WithdrawalJoined[];
  houseSummary: {
    houseBalanceCents: number;
    totalDepositsCents: number;
    totalApprovedPayoutsCents: number;
    pendingPayoutsCents: number;
    houseNetProfitCents: number;
  };
}> {
  if (usePostgres()) {
    const pool = await ensurePgSchema();
    const rowsRes = await pool.query(
      `SELECT t.*, u.name AS user_name, u.email AS user_email, u.cpf AS user_cpf
       FROM transactions t
       JOIN users u ON u.id = t.user_id
       WHERE t.type = 'WITHDRAW_PIX'
       ORDER BY CASE WHEN t.status = 'PENDING' THEN 0 ELSE 1 END, t.created_at DESC
       LIMIT 50`
    );
    const houseRes = await pool.query("SELECT * FROM house_account WHERE id = 1");
    const pendingRes = await pool.query(
      "SELECT COALESCE(SUM(ABS(amount_cents)), 0) AS total FROM transactions WHERE type = 'WITHDRAW_PIX' AND status = 'PENDING'"
    );
    const ggrRes = await pool.query(
      "SELECT COALESCE(SUM(bet_cents - payout_cents), 0) AS ggr FROM game_rounds WHERE wallet_mode = 'REAL'"
    );

    const house = houseRes.rows[0];
    return {
      withdrawals: rowsRes.rows.map((r) => ({
        id: String(r.id),
        user_id: String(r.user_id),
        user_name: String(r.user_name),
        user_email: String(r.user_email),
        user_cpf: String(r.user_cpf),
        amount_cents: Math.abs(Number(r.amount_cents)),
        status: r.status as WithdrawalJoined["status"],
        pix_txid: r.pix_txid ? String(r.pix_txid) : null,
        metadata_json: r.metadata_json ? String(r.metadata_json) : null,
        created_at: String(r.created_at),
      })),
      houseSummary: {
        houseBalanceCents: Number(house?.balance_cents ?? 0),
        totalDepositsCents: Number(house?.total_deposits_cents ?? 0),
        totalApprovedPayoutsCents: Number(house?.total_approved_payouts_cents ?? 0),
        pendingPayoutsCents: Number(pendingRes.rows[0]?.total ?? 0),
        houseNetProfitCents: Number(ggrRes.rows[0]?.ggr ?? 0),
      },
    };
  }

  return withJsonStore(
    (store) => {
      const userMap = new Map(store.users.map((u) => [u.id, u]));
      const withdrawals: WithdrawalJoined[] = store.transactions
        .filter((t) => t.type === "WITHDRAW_PIX")
        .sort((a, b) => {
          if (a.status === "PENDING" && b.status !== "PENDING") return -1;
          if (a.status !== "PENDING" && b.status === "PENDING") return 1;
          return b.created_at.localeCompare(a.created_at);
        })
        .slice(0, 50)
        .map((t) => {
          const owner = userMap.get(t.user_id);
          return {
            id: t.id,
            user_id: t.user_id,
            user_name: owner?.name ?? "Usuário",
            user_email: owner?.email ?? "",
            user_cpf: owner?.cpf ?? "00000000000",
            amount_cents: Math.abs(t.amount_cents),
            status: t.status,
            pix_txid: t.pix_txid,
            metadata_json: t.metadata_json,
            created_at: t.created_at,
          };
        });

      const pendingPayoutsCents = store.transactions
        .filter((t) => t.type === "WITHDRAW_PIX" && t.status === "PENDING")
        .reduce((acc, t) => acc + Math.abs(t.amount_cents), 0);

      const houseNetProfitCents = store.game_rounds
        .filter((r) => r.wallet_mode === "REAL")
        .reduce((acc, r) => acc + (r.bet_cents - r.payout_cents), 0);

      return {
        withdrawals,
        houseSummary: {
          houseBalanceCents: store.house_account.balance_cents,
          totalDepositsCents: store.house_account.total_deposits_cents,
          totalApprovedPayoutsCents: store.house_account.total_approved_payouts_cents,
          pendingPayoutsCents,
          houseNetProfitCents,
        },
      };
    },
    false
  );
}

export async function reviewWithdrawalTx(input: {
  adminId: string;
  transactionId: string;
  decision: "APPROVE" | "REJECT";
  reason?: string;
}): Promise<void> {
  const now = new Date().toISOString();

  if (usePostgres()) {
    return withPgTransaction(async (client) => {
      const txRes = await client.query(
        "SELECT * FROM transactions WHERE id = $1 AND type = 'WITHDRAW_PIX' FOR UPDATE",
        [input.transactionId]
      );
      if (txRes.rows.length === 0) throw new Error("NOT_FOUND");
      const txRow = mapTx(txRes.rows[0]);
      if (txRow.status !== "PENDING") throw new Error("ALREADY_REVIEWED");

      const existingMeta = txRow.metadata_json ? JSON.parse(txRow.metadata_json) : {};
      const withdrawAmount = Math.abs(txRow.amount_cents);

      if (input.decision === "APPROVE") {
        const houseRes = await client.query("SELECT * FROM house_account WHERE id = 1 FOR UPDATE");
        const houseBalance = Number(houseRes.rows[0]?.balance_cents ?? 0);
        if (houseBalance < withdrawAmount) {
          throw new Error("INSUFFICIENT_HOUSE_FUNDS");
        }

        await client.query(
          `UPDATE house_account
           SET balance_cents = balance_cents - $1,
               total_approved_payouts_cents = total_approved_payouts_cents + $2,
               updated_at = $3
           WHERE id = 1`,
          [withdrawAmount, withdrawAmount, now]
        );

        await client.query(
          "UPDATE transactions SET status = 'COMPLETED', metadata_json = $1 WHERE id = $2",
          [
            JSON.stringify({
              ...existingMeta,
              reviewedBy: input.adminId,
              reviewedAt: now,
              decision: "APPROVED",
            }),
            txRow.id,
          ]
        );
      } else {
        const ownerRes = await client.query("SELECT * FROM users WHERE id = $1 FOR UPDATE", [
          txRow.user_id,
        ]);
        const owner = mapUser(ownerRes.rows[0]);
        const restoredBalance = owner.balance_cents + withdrawAmount;

        await client.query("UPDATE users SET balance_cents = $1 WHERE id = $2", [
          restoredBalance,
          owner.id,
        ]);
        await client.query(
          "UPDATE transactions SET status = 'FAILED', metadata_json = $1 WHERE id = $2",
          [
            JSON.stringify({
              ...existingMeta,
              reviewedBy: input.adminId,
              reviewedAt: now,
              decision: "REJECTED",
              reason: input.reason || "Recusado na revisão manual",
            }),
            txRow.id,
          ]
        );
        await client.query(
          `INSERT INTO transactions (id, user_id, wallet_mode, type, amount_cents, balance_after_cents, status, metadata_json, created_at)
           VALUES ($1, $2, 'REAL', 'REFUND', $3, $4, 'COMPLETED', $5, $6)`,
          [
            `tx_${crypto.randomUUID()}`,
            owner.id,
            withdrawAmount,
            restoredBalance,
            JSON.stringify({
              refundedWithdrawalId: txRow.id,
              reason: input.reason || "Estorno de saque recusado pelo operador",
            }),
            now,
          ]
        );
      }
    });
  }

  await withJsonStore((store) => {
    const txRow = store.transactions.find(
      (t) => t.id === input.transactionId && t.type === "WITHDRAW_PIX"
    );
    if (!txRow) throw new Error("NOT_FOUND");
    if (txRow.status !== "PENDING") throw new Error("ALREADY_REVIEWED");

    const existingMeta = txRow.metadata_json ? JSON.parse(txRow.metadata_json) : {};
    const withdrawAmount = Math.abs(txRow.amount_cents);

    if (input.decision === "APPROVE") {
      if (store.house_account.balance_cents < withdrawAmount) {
        throw new Error("INSUFFICIENT_HOUSE_FUNDS");
      }
      store.house_account.balance_cents -= withdrawAmount;
      store.house_account.total_approved_payouts_cents += withdrawAmount;
      store.house_account.updated_at = now;

      txRow.status = "COMPLETED";
      txRow.metadata_json = JSON.stringify({
        ...existingMeta,
        reviewedBy: input.adminId,
        reviewedAt: now,
        decision: "APPROVED",
      });
    } else {
      const owner = store.users.find((u) => u.id === txRow.user_id);
      if (!owner) throw new Error("NOT_FOUND");
      owner.balance_cents += withdrawAmount;

      txRow.status = "FAILED";
      txRow.metadata_json = JSON.stringify({
        ...existingMeta,
        reviewedBy: input.adminId,
        reviewedAt: now,
        decision: "REJECTED",
        reason: input.reason || "Recusado na revisão manual",
      });

      store.transactions.push({
        id: `tx_${crypto.randomUUID()}`,
        user_id: owner.id,
        wallet_mode: "REAL",
        type: "REFUND",
        amount_cents: withdrawAmount,
        balance_after_cents: owner.balance_cents,
        status: "COMPLETED",
        pix_txid: null,
        pix_copy_paste: null,
        metadata_json: JSON.stringify({
          refundedWithdrawalId: txRow.id,
          reason: input.reason || "Estorno de saque recusado pelo operador",
        }),
        created_at: now,
      });
    }
  });
}
