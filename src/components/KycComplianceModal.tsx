"use client";

import React, { useState, useEffect } from "react";
import { X, ShieldCheck, UserCheck, AlertTriangle } from "lucide-react";
import type { PublicUser } from "@/lib/auth";
import { formatBRL } from "@/lib/brazil";

interface KycComplianceModalProps {
  open: boolean;
  user: PublicUser | null;
  onClose: () => void;
  onUserUpdated: (user: PublicUser) => void;
}

export function KycComplianceModal({
  open,
  user,
  onClose,
  onUserUpdated,
}: KycComplianceModalProps) {
  const [loading, setLoading] = useState(false);
  const [limitReais, setLimitReais] = useState(
    user ? Math.round(user.dailyDepositLimitCents / 100) : 5000
  );

  useEffect(() => {
    if (user) {
      setLimitReais(Math.round(user.dailyDepositLimitCents / 100));
    }
  }, [user]);

  if (!open || !user) return null;

  async function runAction(payload: Record<string, unknown>) {
    setLoading(true);
    try {
      const res = await fetch("/api/kyc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        onUserUpdated(data.user);
      }
    } finally {
      setLoading(false);
    }
  }

  const isExcluded =
    Boolean(user.selfExcludedUntil) && new Date(user.selfExcludedUntil as string) > new Date();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-amber-500/30 bg-[#0b1913] p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-white">KYC & Jogo Responsável (Brasil)</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-200/70 hover:bg-white/10 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* KYC Status Card */}
        <div className="rounded-xl border border-emerald-700/50 bg-black/35 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-emerald-200/70">Titular / CPF</p>
              <p className="font-semibold text-white">
                {user.name} • <span className="font-mono text-amber-300">{user.cpfMasked}</span>
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                user.kycStatus === "VERIFIED"
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
              }`}
            >
              {user.kycStatus === "VERIFIED" ? "KYC Verificado" : "KYC Pendente"}
            </span>
          </div>

          {user.kycStatus !== "VERIFIED" ? (
            <button
              type="button"
              disabled={loading}
              onClick={() => runAction({ action: "verify_kyc" })}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-emerald-950 hover:bg-emerald-400 cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              Simular Validação CPF + Biometria Facial (SPA/MF)
            </button>
          ) : (
            <p className="text-xs text-emerald-300/80">
              Identidade validada no ambiente demo. Saques PIX habilitados para chave CPF do titular.
            </p>
          )}
        </div>

        {/* Daily Deposit Limit */}
        <div className="rounded-xl border border-emerald-700/50 bg-black/35 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white">Limite Diário de Depósito</span>
            <span className="text-xs text-amber-300 font-semibold">
              Atual: {formatBRL(user.dailyDepositLimitCents)}
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              min={20}
              max={50000}
              value={limitReais}
              onChange={(e) => setLimitReais(Number(e.target.value))}
              className="flex-1 rounded-xl border border-emerald-700/60 bg-black/40 px-3 py-2 text-sm text-white"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => runAction({ action: "set_limits", dailyDepositLimitCents: limitReais * 100 })}
              className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-emerald-950 hover:bg-amber-400 cursor-pointer"
            >
              Salvar Limite
            </button>
          </div>
        </div>

        {/* Self-exclusion */}
        <div className="rounded-xl border border-red-500/30 bg-red-950/20 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-white flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-red-400" />
              Pausa / Autoexclusão (24h)
            </p>
            <p className="text-xs text-emerald-200/70">
              Bloqueia novas apostas temporariamente conforme regras de Jogo Responsável.
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => runAction({ action: "toggle_self_exclusion", enable: !isExcluded })}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
              isExcluded
                ? "bg-emerald-600 text-white"
                : "bg-red-600 hover:bg-red-500 text-white"
            }`}
          >
            {isExcluded ? "Desativar Pausa" : "Ativar Pausa 24h"}
          </button>
        </div>
      </div>
    </div>
  );
}
