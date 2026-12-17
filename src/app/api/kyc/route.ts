import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, toPublicUser } from "@/lib/auth";
import { updateUserKycOrLimits } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Faça login para continuar." }, { status: 401 });
    }

    const body = await req.json();
    let updated;

    if (body.action === "verify_kyc") {
      updated = await updateUserKycOrLimits(user.id, { kycStatus: "VERIFIED" });
    } else if (body.action === "set_limits") {
      const limitCents = Number(body.dailyDepositLimitCents);
      if (!Number.isFinite(limitCents) || limitCents < 2000 || limitCents > 5000000) {
        return NextResponse.json(
          { error: "Limite diário deve estar entre R$ 20,00 e R$ 50.000,00." },
          { status: 400 }
        );
      }
      updated = await updateUserKycOrLimits(user.id, {
        dailyDepositLimitCents: Math.round(limitCents),
      });
    } else if (body.action === "toggle_self_exclusion") {
      const enable = Boolean(body.enable);
      const until = enable ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() : null;
      updated = await updateUserKycOrLimits(user.id, { selfExcludedUntil: until });
    } else {
      return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
    }

    return NextResponse.json({ user: toPublicUser(updated) });
  } catch (err) {
    console.error("KYC error:", err);
    return NextResponse.json({ error: "Erro ao atualizar verificação." }, { status: 500 });
  }
}
