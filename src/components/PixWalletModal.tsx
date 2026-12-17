"use client";

import React, { useState, useEffect } from "react";
import { X, QrCode, Copy, CheckCircle2, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import type { PublicUser } from "@/lib/auth";
import { formatBRL, formatCPF } from "@/lib/brazil";

interface PixWalletModalProps {
  open: boolean;
  initialTab?: "deposit" | "withdraw";
  user: PublicUser | null;
  onClose: () => void;
  onUserUpdated: (user: PublicUser) => void;
  onOpenKyc: () => void;
}

const PRESET_AMOUNTS = [2000, 5000, 10000, 50000];

export function PixWalletModal({
  open,
  initialTab = "deposit",
  user,
  onClose,
  onUserUpdated,
  onOpenKyc,
}: PixWalletModalProps) {
  const [tab, setTab] = useState<"deposit" | "withdraw">(initialTab);
  const [amountCents, setAmountCents] = useState(5000);
  const [pixKeyCpf, setPixKeyCpf] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pendingPix, setPendingPix] = useState<{
    transactionId: string;
    pixTxid: string;
    amountCents: number;
    pixCopyPaste: string;
    qrDataUrl: string;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setError(null);
      setSuccessMsg(null);
    }
  }, [open, initialTab]);

  if (!open || !user) return null;

  async function handleGeneratePix() {
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/wallet/pix/deposit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountCents }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao gerar PIX");
      setPendingPix(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao gerar PIX");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmDemoPix() {
    if (!pendingPix) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/wallet/pix/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transactionId: pendingPix.transactionId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao confirmar PIX");
      onUserUpdated(data.user);
      setSuccessMsg(`Depósito de ${formatBRL(pendingPix.amountCents)} creditado no saldo demo!`);
      setPendingPix(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao confirmar PIX");
    } finally {
      setLoading(false);
    }
  }

  async function handleWithdraw(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/wallet/pix/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountCents, pixKeyCpf }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao sacar");
      onUserUpdated(data.user);
      setSuccessMsg(
        data.message ||
          `Saque de ${formatBRL(amountCents)} enviado! Aguardando liberação do administrador.`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao sacar");
    } finally {
      setLoading(false);
    }
  }

  function copyPayload() {
    if (!pendingPix) return;
    navigator.clipboard.writeText(pendingPix.pixCopyPaste);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-emerald-500/30 bg-[#0b1913] p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <QrCode className="w-5 h-5 text-emerald-400" />
              Carteira PIX (Ambiente Demo)
            </h2>
            <p className="text-xs text-emerald-200/70">
              Saldo da Carteira Principal:{" "}
              <strong className="text-amber-300">{formatBRL(user.balanceCents)}</strong>{" "}
              <span className="text-emerald-200/50">(Modo Demo não é sacável)</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-200/70 hover:bg-white/10 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/40 p-1 mb-4">
          <button
            type="button"
            onClick={() => {
              setTab("deposit");
              setError(null);
              setSuccessMsg(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
              tab === "deposit" ? "bg-emerald-600 text-white" : "text-emerald-200/70 hover:text-white"
            }`}
          >
            <ArrowDownToLine className="w-4 h-4" />
            Depositar PIX
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("withdraw");
              setError(null);
              setSuccessMsg(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
              tab === "withdraw" ? "bg-amber-500 text-emerald-950" : "text-emerald-200/70 hover:text-white"
            }`}
          >
            <ArrowUpFromLine className="w-4 h-4" />
            Sacar PIX
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/50 px-3.5 py-2.5 text-sm text-red-200">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3.5 py-2.5 text-sm text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            {successMsg}
          </div>
        )}

        {tab === "deposit" ? (
          pendingPix ? (
            <div className="space-y-4 text-center">
              <div className="inline-block rounded-2xl bg-white p-3 shadow-lg">
                <img src={pendingPix.qrDataUrl} alt="QR Code PIX Demo" className="w-48 h-48" />
              </div>
              <div className="text-sm text-emerald-100">
                Valor: <strong className="text-amber-300">{formatBRL(pendingPix.amountCents)}</strong> • TXID:{" "}
                <span className="font-mono text-xs text-emerald-300">{pendingPix.pixTxid}</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-emerald-700/50 bg-black/40 p-2.5">
                <input
                  readOnly
                  value={pendingPix.pixCopyPaste}
                  className="flex-1 bg-transparent font-mono text-xs text-emerald-200 outline-none"
                />
                <button
                  type="button"
                  onClick={copyPayload}
                  className="flex items-center gap-1 rounded-lg bg-emerald-800 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copied ? "Copiado" : "Copiar"}
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPendingPix(null)}
                  className="flex-1 rounded-xl border border-emerald-700/60 py-2.5 text-sm font-semibold text-emerald-200 hover:bg-white/5"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDemoPix}
                  disabled={loading}
                  className="flex-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 py-2.5 text-sm font-bold text-emerald-950 hover:brightness-105 cursor-pointer"
                >
                  {loading ? "Confirmando..." : "Simular Pagamento PIX"}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-emerald-200/80 mb-2">
                  Escolha o valor (BRL)
                </label>
                <div className="grid grid-cols-4 gap-2 mb-3">
                  {PRESET_AMOUNTS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAmountCents(val)}
                      className={`rounded-xl py-2 text-sm font-bold border transition ${
                        amountCents === val
                          ? "border-amber-400 bg-amber-400/15 text-amber-300"
                          : "border-emerald-800 bg-black/30 text-emerald-100 hover:border-emerald-600"
                      }`}
                    >
                      {formatBRL(val)}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={10}
                  max={5000}
                  step={5}
                  value={Math.round(amountCents / 100)}
                  onChange={(e) => setAmountCents(Math.max(10, Number(e.target.value)) * 100)}
                  className="w-full rounded-xl border border-emerald-700/60 bg-black/40 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
              <p className="text-xs text-emerald-200/70">
                Limite diário configurado: <strong>{formatBRL(user.dailyDepositLimitCents)}</strong>. Em produção,
                o PSP valida automaticamente que o pagador possui o mesmo CPF ({user.cpfMasked}).
              </p>
              <button
                type="button"
                onClick={handleGeneratePix}
                disabled={loading}
                className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 py-3 font-bold text-emerald-950 transition cursor-pointer"
              >
                {loading ? "Gerando QR Code..." : `Gerar QR Code PIX (${formatBRL(amountCents)})`}
              </button>
            </div>
          )
        ) : (
          <form onSubmit={handleWithdraw} className="space-y-4">
            {user.kycStatus !== "VERIFIED" && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-950/40 p-3 text-xs text-amber-200 flex items-center justify-between gap-2">
                <span>Saques exigem verificação KYC concluída.</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenKyc();
                  }}
                  className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1 font-bold text-emerald-950"
                >
                  Verificar KYC
                </button>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-emerald-200/80 mb-1">
                Valor do Saque (Mínimo R$ 20,00)
              </label>
              <input
                type="number"
                min={20}
                step={5}
                value={Math.round(amountCents / 100)}
                onChange={(e) => setAmountCents(Math.max(20, Number(e.target.value)) * 100)}
                className="w-full rounded-xl border border-emerald-700/60 bg-black/40 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-emerald-200/80 mb-1">
                Chave PIX (CPF do Titular: {user.cpfMasked})
              </label>
              <input
                type="text"
                required
                value={pixKeyCpf}
                onChange={(e) => setPixKeyCpf(formatCPF(e.target.value))}
                placeholder="Digite seu CPF completo (demo: 529.982.247-25)"
                className="w-full rounded-xl border border-emerald-700/60 bg-black/40 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 py-3 font-bold text-emerald-950 transition cursor-pointer"
            >
              {loading ? "Processando..." : `Solicitar Saque PIX (${formatBRL(amountCents)})`}
            </button>
            <p className="text-[11px] text-center text-emerald-200/65">
              O saque fica com status <strong>Pendente</strong> até ser permitido no Painel do Operador.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
