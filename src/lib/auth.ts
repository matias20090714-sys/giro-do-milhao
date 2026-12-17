import { cookies } from "next/headers";
import {
  createSessionRecord,
  deleteSessionToken,
  getUserBySessionToken,
  UserRow,
} from "./db";
import { maskCPF } from "./brazil";

export const SESSION_COOKIE_NAME = "giro_milhao_session";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  cpfMasked: string;
  birthDate: string;
  role: "USER" | "ADMIN";
  kycStatus: "PENDING" | "VERIFIED";
  dailyDepositLimitCents: number;
  selfExcludedUntil: string | null;
  demoBalanceCents: number;
  balanceCents: number;
  createdAt: string;
}

export function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    cpfMasked: maskCPF(row.cpf),
    birthDate: row.birth_date,
    role: row.role,
    kycStatus: row.kyc_status,
    dailyDepositLimitCents: row.daily_deposit_limit_cents,
    selfExcludedUntil: row.self_excluded_until,
    demoBalanceCents: row.demo_balance_cents,
    balanceCents: row.balance_cents,
    createdAt: row.created_at,
  };
}

export async function createSession(userId: string): Promise<string> {
  return createSessionRecord(userId);
}

export async function getCurrentUser(): Promise<UserRow | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return getUserBySessionToken(token);
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await deleteSessionToken(token);
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}
