import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, toPublicUser } from "@/lib/auth";
import { stripDigits, validateCPF } from "@/lib/brazil";
import { requestPixWithdrawTx } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Faça login para sacar." }, { status: 401 });
    }

    if (user.kyc_status !== "VERIFIED") {
      return NextResponse.json(
        {
          error: "Conclua a verificação KYC antes de solicitar saque (exigência regulatória).",
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const amountCents = Math.round(Number(body.amountCents));
    const pixKeyCpf = stripDigits(String(body.pixKeyCpf ?? ""));

    if (!Number.isFinite(amountCents) || amountCents < 2000) {
      return NextResponse.json({ error: "Saque mínimo de R$ 20,00." }, { status: 400 });
    }
    if (!validateCPF(pixKeyCpf) || pixKeyCpf !== user.cpf) {
      return NextResponse.json(
        {
          error: "No Brasil, o saque PIX deve ser feito para uma chave CPF do próprio titular.",
        },
        { status: 400 }
      );
    }

    const pixTxid = `SAQUE${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
    const result = await requestPixWithdrawTx({
      userId: user.id,
      amountCents,
      pixTxid,
    });

    return NextResponse.json({
      user: toPublicUser(result.user),
      withdrawalId: result.withdrawalId,
      pixTxid,
      status: "PENDING",
      message: "Solicitação registrada! Aguardando aprovação manual do administrador.",
    });
  } catch (err) {
    if (err instanceof Error && err.message === "INSUFFICIENT_BALANCE") {
      return NextResponse.json(
        { error: "Saldo insuficiente na Carteira Principal para este saque." },
        { status: 400 }
      );
    }
    console.error("PIX withdraw error:", err);
    return NextResponse.json({ error: "Erro ao solicitar saque PIX." }, { status: 500 });
  }
}
