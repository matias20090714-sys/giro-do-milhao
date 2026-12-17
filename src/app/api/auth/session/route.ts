import { NextResponse } from "next/server";
import { getCurrentUser, toPublicUser, clearSessionCookie } from "@/lib/auth";
import { getUserActivity } from "@/lib/db";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({
        user: null,
        transactions: [],
        rounds: [],
        pendingWithdrawalsCount: 0,
      });
    }

    const activity = await getUserActivity(user.id, user.role === "ADMIN");

    return NextResponse.json({
      user: toPublicUser(user),
      ...activity,
    });
  } catch (err) {
    console.error("Session GET error:", err);
    return NextResponse.json({ error: "Erro ao carregar sessão." }, { status: 500 });
  }
}

export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
