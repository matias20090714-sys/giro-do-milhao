"use client";

import React, { useEffect, useState, useCallback } from "react";
import { X, ShieldAlert, Check, Ban, RefreshCw, Landmark, TrendingUp, Clock } from "lucide-react";
import { formatBRL } from "@/lib/brazil";

interface WithdrawalItem {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userCpfMasked: string;
  amountCents: number;
  status: "PENDING" | "COMPLETED" | "FAILED";
  pixTxid: string | null;
  createdAt: string;
}

interface HouseSummary {
  houseBalanceCents: number;
  totalDepositsCents: number;
  totalApprovedPayoutsCents: number;
  pendingPayoutsCents: number;
  houseNetProfitCents: number;
}

interface AdminWithdrawalsModalProps {
  open: boolean;
  onClose: () => void;
  onDecisionApplied: () => void;
}

export function AdminWithdrawalsModal({
  open,
  onClose,
  onDecisionApplied,
}: AdminWithdrawalsModalProps) {
  const [items, setItems] = useState<WithdrawalItem[]>([]);
  const [summary, setSummary] = useState<HouseSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadWithdrawals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/withdrawals", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao carregar saques");
      setItems(data.withdrawals ?? []);
      setSummary(data.houseSummary ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao carregar");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      loadWithdrawals();
    }
  }, [open, loadWithdrawals]);

  if (!open) return null;

  async function handleDecision(transactionId: string, decision: "APPROVE" | "REJECT") {
    setBusyId(transactionId);
    setError(null);
    try {
      const res = await fetch("/api/admin/withdrawals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transactionId, decision }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao processar decisão");
      await loadWithdrawals();
      onDecisionApplied();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao decidir");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-amber-500/35 bg-[#0b1913] p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-400" />
              Caixa da Casa &amp; Liberação de Saques
            </h2>
            <p className="text-xs text-emerald-200/70">
              Nenhum dinheiro é separado ou descontado da sua Conta da Casa antes de você clicar em <strong>Permitir</strong>.
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={loadWithdrawals}
              className="rounded-lg p-1.5 text-emerald-200/70 hover:bg-white/10 hover:text-white cursor-pointer"
              title="Atualizar"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-emerald-200/70 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Treasury Summary */}
        {summary && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-emerald-500/30 bg-black/40 p-3">
              <p className="text-[11px] text-emerald-200/70 flex items-center gap-1">
                <Landmark className="w-3.5 h-3.5 text-emerald-400" />
                Saldo Conta da Casa
              </p>
              <p className="text-lg font-black text-emerald-300 mt-0.5">
                {formatBRL(summary.houseBalanceCents)}
              </p>
              <p className="text-[10px] text-emerald-200/50">
                Intacto até você aprovar
              </p>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-black/40 p-3">
              <p className="text-[11px] text-amber-200/70 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                Saques Aguardando
              </p>
              <p className="text-lg font-black text-amber-300 mt-0.5">
                {formatBRL(summary.pendingPayoutsCents)}
              </p>
              <p className="text-[10px] text-emerald-200/50">
                Já pagos: {formatBRL(summary.totalApprovedPayoutsCents)}
              </p>
            </div>

            <div className="rounded-xl border border-white/15 bg-black/40 p-3">
              <p className="text-[11px] text-emerald-200/70 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-amber-300" />
                Resultado Casa (GGR)
              </p>
              <p
                className={`text-lg font-black mt-0.5 ${
                  summary.houseNetProfitCents >= 0 ? "text-white" : "text-red-300"
                }`}
              >
                {summary.houseNetProfitCents >= 0 ? "+" : ""}
                {formatBRL(summary.houseNetProfitCents)}
              </p>
              <p className="text-[10px] text-emerald-200/50">
                Margem teórica: 13,63% (RTP 86,37%)
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-950/50 px-3.5 py-2.5 text-sm text-red-200">
            {error}
          </div>
        )}

        <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
          {items.length === 0 ? (
            <p className="text-sm text-emerald-200/60 text-center py-8">
              Nenhuma solicitação de saque encontrada ainda.
            </p>
          ) : (
            items.map((w) => (
              <div
                key={w.id}
                className="rounded-xl border border-emerald-700/40 bg-black/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-sm">{w.userName}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        w.status === "PENDING"
                          ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                          : w.status === "COMPLETED"
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                          : "bg-red-500/20 text-red-300 border border-red-500/40"
                      }`}
                    >
                      {w.status === "PENDING"
                        ? "Aguardando Aprovação"
                        : w.status === "COMPLETED"
                        ? "Pago / Aprovado"
                        : "Rejeitado / Estornado"}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-200/70 mt-0.5">
                    CPF: <span className="font-mono">{w.userCpfMasked}</span> • TXID:{" "}
                    <span className="font-mono">{w.pixTxid ?? "-"}</span>
                  </p>
                  <p className="text-[11px] text-emerald-200/50">
                    {new Date(w.createdAt).toLocaleString("pt-BR")}
                  </p>
                </div>

                <div className="flex items-center gap-2 sm:gap-3">
                  <span className="text-base font-black text-amber-300 mr-1">
                    {formatBRL(w.amountCents)}
                  </span>

                  {w.status === "PENDING" && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === w.id}
                        onClick={() => handleDecision(w.id, "APPROVE")}
                        className="flex items-center gap-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-3 py-2 text-xs font-bold text-emerald-950 cursor-pointer disabled:opacity-60"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Permitir
                      </button>
                      <button
                        type="button"
                        disabled={busyId === w.id}
                        onClick={() => handleDecision(w.id, "REJECT")}
                        className="flex items-center gap-1 rounded-xl bg-red-600 hover:bg-red-500 px-3 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        Recusar
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
