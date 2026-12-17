import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, toPublicUser } from "@/lib/auth";
import { spinSlotTx } from "@/lib/db";
import { ALLOWED_BETS_CENTS } from "@/lib/tiger-config";
import { spinTigerSlot } from "@/lib/tiger-engine";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Faça login para girar." }, { status: 401 });
    }

    if (user.self_excluded_until && new Date(user.self_excluded_until) > new Date()) {
      return NextResponse.json(
        {
          error: "Sua conta está em pausa de Jogo Responsável (autoexclusão ativa).",
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const betCents = Math.round(Number(body.betCents));
    const walletMode: "DEMO" | "REAL" = body.mode === "real" ? "REAL" : "DEMO";

    if (!ALLOWED_BETS_CENTS.includes(betCents)) {
      return NextResponse.json({ error: "Valor de aposta inválido." }, { status: 400 });
    }

    const outcome = spinTigerSlot(betCents);
    const { roundId, user: updatedUser } = await spinSlotTx({
      userId: user.id,
      walletMode,
      betCents,
      outcome,
    });

    return NextResponse.json({
      roundId,
      walletMode,
      betCents,
      outcome,
      user: toPublicUser(updatedUser),
    });
  } catch (err) {
    if (err instanceof Error && err.message === "INSUFFICIENT_DEMO") {
      return NextResponse.json(
        { error: "Saldo demo insuficiente. Clique em Recarregar Demo para continuar." },
        { status: 400 }
      );
    }
    if (err instanceof Error && err.message === "INSUFFICIENT_REAL") {
      return NextResponse.json(
        { error: "Saldo da carteira insuficiente. Faça um depósito PIX para apostar." },
        { status: 400 }
      );
    }
    console.error("Slot spin error:", err);
    return NextResponse.json({ error: "Erro ao processar giro." }, { status: 500 });
  }
}
