import crypto from "node:crypto";
import QRCode from "qrcode";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { buildDemoPixEmvPayload } from "@/lib/brazil";
import { createPixDepositTx } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Faça login para depositar." }, { status: 401 });
    }

    const body = await req.json();
    const amountCents = Math.round(Number(body.amountCents));
    if (!Number.isFinite(amountCents) || amountCents < 1000 || amountCents > 500000) {
      return NextResponse.json(
        { error: "Valor do depósito deve estar entre R$ 10,00 e R$ 5.000,00." },
        { status: 400 }
      );
    }

    const pixTxid = `GIRO${crypto.randomBytes(8).toString("hex").toUpperCase()}`;
    const pixCopyPaste = buildDemoPixEmvPayload(pixTxid, amountCents);
    const qrDataUrl = await QRCode.toDataURL(pixCopyPaste, {
      margin: 1,
      width: 240,
      color: { dark: "#07110d", light: "#ffffff" },
    });

    const { transactionId } = await createPixDepositTx({
      userId: user.id,
      amountCents,
      pixTxid,
      pixCopyPaste,
    });

    return NextResponse.json({
      transactionId,
      pixTxid,
      amountCents,
      pixCopyPaste,
      qrDataUrl,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "DAILY_LIMIT_EXCEEDED") {
      return NextResponse.json(
        { error: "Valor excede seu limite diário de depósito (Jogo Responsável)." },
        { status: 400 }
      );
    }
    console.error("PIX deposit error:", err);
    return NextResponse.json({ error: "Erro ao gerar QR Code PIX." }, { status: 500 });
  }
}
