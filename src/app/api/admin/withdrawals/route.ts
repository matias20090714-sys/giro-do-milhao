import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { maskCPF } from "@/lib/brazil";
import { getAdminWithdrawalsOverview, reviewWithdrawalTx } from "@/lib/db";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
    }

    const overview = await getAdminWithdrawalsOverview();
    const withdrawals = overview.withdrawals.map((r) => ({
      id: r.id,
      userId: r.user_id,
      userName: r.user_name,
      userEmail: r.user_email,
      userCpfMasked: maskCPF(r.user_cpf),
      amountCents: r.amount_cents,
      status: r.status,
      pixTxid: r.pix_txid,
      metadataJson: r.metadata_json,
      createdAt: r.created_at,
    }));

    return NextResponse.json({
      withdrawals,
      houseSummary: overview.houseSummary,
    });
  } catch (err) {
    console.error("Admin withdrawals GET error:", err);
    return NextResponse.json({ error: "Erro ao carregar saques." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "ADMIN") {
      return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
    }

    const body = await req.json();
    const transactionId = String(body.transactionId ?? "");
    const decision = String(body.decision ?? "").toUpperCase();
    const reason = String(body.reason ?? "").trim();

    if (!transactionId || !["APPROVE", "REJECT"].includes(decision)) {
      return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400 });
    }

    await reviewWithdrawalTx({
      adminId: admin.id,
      transactionId,
      decision: decision as "APPROVE" | "REJECT",
      reason,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ error: "Solicitação de saque não encontrada." }, { status: 404 });
    }
    if (msg === "ALREADY_REVIEWED") {
      return NextResponse.json({ error: "Este saque já foi analisado." }, { status: 409 });
    }
    if (msg === "INSUFFICIENT_HOUSE_FUNDS") {
      return NextResponse.json(
        { error: "Saldo insuficiente na Conta da Casa para liquidar este saque." },
        { status: 400 }
      );
    }
    console.error("Admin withdrawals POST error:", err);
    return NextResponse.json({ error: "Erro ao processar decisão de saque." }, { status: 500 });
  }
}
