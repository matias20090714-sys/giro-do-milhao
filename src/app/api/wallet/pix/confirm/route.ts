import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, toPublicUser } from "@/lib/auth";
import { confirmPixDepositTx } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Faça login para confirmar." }, { status: 401 });
    }

    const body = await req.json();
    const transactionId = String(body.transactionId ?? "");
    if (!transactionId) {
      return NextResponse.json({ error: "transactionId obrigatório." }, { status: 400 });
    }

    const updatedUser = await confirmPixDepositTx(user.id, transactionId);
    return NextResponse.json({ user: toPublicUser(updatedUser) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ error: "Depósito não encontrado." }, { status: 404 });
    }
    if (msg === "ALREADY_PROCESSED") {
      return NextResponse.json({ error: "Este depósito já foi processado." }, { status: 409 });
    }
    console.error("PIX confirm error:", err);
    return NextResponse.json({ error: "Erro ao confirmar PIX demo." }, { status: 500 });
  }
}
