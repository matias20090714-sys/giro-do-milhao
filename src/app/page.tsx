"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Wallet,
  ShieldCheck,
  ShieldAlert,
  LogOut,
  LogIn,
  History,
  Flame,
  Sparkles,
  Lock,
  ArrowDownToLine,
  ArrowUpFromLine,
} from "lucide-react";
import type { PublicUser } from "@/lib/auth";
import { formatBRL } from "@/lib/brazil";
import type { TransactionRow, GameRoundRow } from "@/lib/db";
import { TigerSlotMachine } from "@/components/TigerSlotMachine";
import { AuthModal } from "@/components/AuthModal";
import { PixWalletModal } from "@/components/PixWalletModal";
import { KycComplianceModal } from "@/components/KycComplianceModal";
import { AdminWithdrawalsModal } from "@/components/AdminWithdrawalsModal";

const UPCOMING_GAMES = [
  {
    name: "Crash do Milhão",
    tag: "Em Breve",
    desc: "Multiplicador em tempo real com cashout automático e histórico provably fair.",
    gradient: "from-emerald-900/60 to-teal-950/80",
  },
  {
    name: "Mines do Ouro",
    tag: "Em Breve",
    desc: "Tabuleiro 5x5 configurável com saque instantâneo a cada gema revelada.",
    gradient: "from-amber-900/50 to-stone-950/80",
  },
  {
    name: "Roleta Brasileira",
    tag: "Agregador API",
    desc: "Integração via agregador certificado com crupiês em português (pt-BR).",
    gradient: "from-red-900/50 to-zinc-950/80",
  },
];

export default function CasinoLobbyPage() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [rounds, setRounds] = useState<GameRoundRow[]>([]);
  const [pendingWithdrawalsCount, setPendingWithdrawalsCount] = useState(0);
  const [loadingSession, setLoadingSession] = useState(true);
  const [historyTab, setHistoryTab] = useState<"rounds" | "ledger">("rounds");
  const [playMode, setPlayMode] = useState<"demo" | "real">("demo");

  const [authOpen, setAuthOpen] = useState(false);
  const [pixOpen, setPixOpen] = useState(false);
  const [pixTab, setPixTab] = useState<"deposit" | "withdraw">("deposit");
  const [kycOpen, setKycOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      const data = await res.json();
      setUser(data.user ?? null);
      setTransactions(data.transactions ?? []);
      setRounds(data.rounds ?? []);
      setPendingWithdrawalsCount(data.pendingWithdrawalsCount ?? 0);
    } finally {
      setLoadingSession(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  async function handleQuickDemoLogin() {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ demoLogin: true }),
    });
    if (res.ok) {
      await refreshSession();
    }
  }

  async function handleResetDemoBalance() {
    const res = await fetch("/api/wallet/demo-reset", { method: "POST" });
    if (res.ok) {
      await refreshSession();
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/session", { method: "DELETE" });
    setUser(null);
    setTransactions([]);
    setRounds([]);
    setPendingWithdrawalsCount(0);
  }

  function openPix(tab: "deposit" | "withdraw") {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    setPixTab(tab);
    setPixOpen(true);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[radial-gradient(ellipse_at_top,_#123225_0%,_#07110d_60%)]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-emerald-500/20 bg-[#07110d]/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-red-600 flex items-center justify-center font-black text-emerald-950 shadow-lg">
              GM
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-lg tracking-tight text-white">
                  Giro do <span className="text-amber-400">Milhão</span>
                </span>
                <span className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                  Brasil Sandbox
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-emerald-200/60">
                Modo Demo + Carteira PIX com Aprovação Manual
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {loadingSession ? (
              <div className="h-9 w-36 rounded-xl bg-white/5 animate-pulse" />
            ) : user ? (
              <>
                <div className="hidden md:flex items-center gap-1.5 rounded-xl border border-teal-500/35 bg-teal-950/40 px-2.5 py-1.5 text-xs">
                  <span className="text-teal-300 font-semibold">Demo:</span>
                  <span className="font-black text-white">{formatBRL(user.demoBalanceCents)}</span>
                </div>

                <div className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-black/50 px-3 py-1.5">
                  <Wallet className="w-4 h-4 text-amber-400" />
                  <span className="text-sm font-black text-white">
                    {formatBRL(user.balanceCents)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => openPix("deposit")}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-3 py-2 text-xs sm:text-sm font-bold text-emerald-950 transition cursor-pointer"
                >
                  <ArrowDownToLine className="w-4 h-4" />
                  <span className="hidden sm:inline">Depositar</span> PIX
                </button>

                <button
                  type="button"
                  onClick={() => openPix("withdraw")}
                  className="hidden sm:flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-2 text-xs font-bold text-amber-300 transition cursor-pointer"
                >
                  <ArrowUpFromLine className="w-3.5 h-3.5" />
                  Sacar
                </button>

                {user.role === "ADMIN" && (
                  <button
                    type="button"
                    onClick={() => setAdminOpen(true)}
                    className="relative flex items-center gap-1.5 rounded-xl border border-red-400/45 bg-red-500/15 hover:bg-red-500/25 px-3 py-2 text-xs font-bold text-amber-200 cursor-pointer"
                  >
                    <ShieldAlert className="w-4 h-4 text-amber-300" />
                    <span className="hidden lg:inline">Permitir Saques</span>
                    {pendingWithdrawalsCount > 0 && (
                      <span className="rounded-full bg-amber-400 px-1.5 py-0.2 text-[10px] font-black text-emerald-950">
                        {pendingWithdrawalsCount}
                      </span>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setKycOpen(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-2.5 py-2 text-xs font-semibold text-emerald-100 cursor-pointer"
                  title="KYC e Jogo Responsável"
                >
                  <ShieldCheck
                    className={`w-4 h-4 ${
                      user.kycStatus === "VERIFIED" ? "text-emerald-400" : "text-amber-400"
                    }`}
                  />
                  <span className="hidden xl:inline">
                    {user.kycStatus === "VERIFIED" ? "KYC OK" : "KYC"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sair"
                  className="rounded-xl border border-white/10 bg-white/5 p-2 text-emerald-200/70 hover:text-white cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleQuickDemoLogin}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 px-3.5 py-2 text-xs sm:text-sm font-black text-emerald-950 shadow hover:brightness-105 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  Entrar Demo / Operador
                </button>
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3.5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-emerald-900 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  Entrar / CPF
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        {!user && !loadingSession && (
          <div className="rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-500/15 via-emerald-900/40 to-red-900/25 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-lg sm:text-xl font-black text-white">
                Bem-vindo ao Giro do Milhão — Cassino Online Brasil (Sandbox)
              </h1>
              <p className="text-sm text-emerald-100/80 mt-1">
                Alterne entre <strong>Modo Demo</strong> (fichas gratuitas) e{" "}
                <strong>Modo Aposta</strong> (carteira PIX com saques sujeitos à sua aprovação manual).
              </p>
            </div>
            <button
              type="button"
              onClick={handleQuickDemoLogin}
              className="shrink-0 rounded-xl bg-amber-400 hover:bg-amber-300 px-5 py-3 text-sm font-black text-emerald-950 shadow-lg cursor-pointer"
            >
              Ativar Conta Operador Demo
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 cols: Slot Game + Lobby Roadmap */}
          <div className="lg:col-span-8 space-y-6">
            <TigerSlotMachine
              user={user}
              mode={playMode}
              onModeChange={setPlayMode}
              onRequireAuth={() => setAuthOpen(true)}
              onRequireDeposit={() => openPix("deposit")}
              onResetDemoBalance={handleResetDemoBalance}
              onSpinCompleted={() => {
                refreshSession();
              }}
            />

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Flame className="w-4 h-4 text-amber-400" />
                  Expansão do Catálogo (Próximas Fases)
                </h3>
                <span className="text-xs text-emerald-200/60">Arquitetura modular para novos jogos</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {UPCOMING_GAMES.map((game) => (
                  <div
                    key={game.name}
                    className={`rounded-2xl border border-white/10 bg-gradient-to-br ${game.gradient} p-4 flex flex-col justify-between`}
                  >
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/40 border border-white/15 px-2 py-0.5 text-[10px] font-bold text-amber-300 mb-2">
                        <Lock className="w-3 h-3" />
                        {game.tag}
                      </span>
                      <h4 className="font-bold text-white text-sm">{game.name}</h4>
                      <p className="text-xs text-emerald-100/70 mt-1">{game.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right 4 cols: Player Card + History & Ledger */}
          <aside className="lg:col-span-4 space-y-4">
            {user && (
              <div className="rounded-2xl border border-emerald-500/25 bg-[#0b1913] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-emerald-200/65">
                      {user.role === "ADMIN" ? "Operador / Admin" : "Jogador Conectado"}
                    </p>
                    <p className="font-bold text-white">{user.name}</p>
                    <p className="text-xs font-mono text-emerald-300/80">CPF: {user.cpfMasked}</p>
                  </div>
                  <div className="flex flex-col gap-1.5 items-end">
                    <button
                      type="button"
                      onClick={() => setKycOpen(true)}
                      className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-400/20 cursor-pointer"
                    >
                      KYC &amp; Limites
                    </button>
                    {user.role === "ADMIN" && (
                      <button
                        type="button"
                        onClick={() => setAdminOpen(true)}
                        className="rounded-xl border border-red-400/40 bg-red-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-red-500/25 cursor-pointer"
                      >
                        Painel Saques ({pendingWithdrawalsCount})
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-emerald-500/25 bg-[#0b1913] p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <History className="w-4 h-4 text-amber-400" />
                  Atividade da Conta
                </h3>
                <div className="flex rounded-lg bg-black/40 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setHistoryTab("rounds")}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                      historyTab === "rounds" ? "bg-emerald-700 text-white" : "text-emerald-200/65"
                    }`}
                  >
                    Giros
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryTab("ledger")}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                      historyTab === "ledger" ? "bg-emerald-700 text-white" : "text-emerald-200/65"
                    }`}
                  >
                    PIX / Extrato
                  </button>
                </div>
              </div>

              {!user ? (
                <p className="text-xs text-emerald-200/60 py-6 text-center">
                  Entre na conta demo para visualizar o histórico de apostas e transações PIX.
                </p>
              ) : historyTab === "rounds" ? (
                rounds.length === 0 ? (
                  <p className="text-xs text-emerald-200/60 py-6 text-center">
                    Nenhum giro registrado ainda. Puxe a alavanca!
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                    {rounds.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-semibold text-white">
                            <span
                              className={`mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                r.wallet_mode === "DEMO"
                                  ? "bg-teal-500/20 text-teal-300"
                                  : "bg-amber-500/20 text-amber-300"
                              }`}
                            >
                              {r.wallet_mode}
                            </span>
                            Aposta {formatBRL(r.bet_cents)}
                            {r.is_bonus_respin ? (
                              <span className="ml-1.5 text-[10px] font-bold text-amber-300">
                                ★ Bônus
                              </span>
                            ) : null}
                            {r.multiplier > 1 ? (
                              <span className="ml-1.5 text-[10px] font-bold text-emerald-300">
                                {r.multiplier}x
                              </span>
                            ) : null}
                          </p>
                          <p className="text-[11px] text-emerald-200/50 font-mono mt-0.5">
                            {new Date(r.created_at).toLocaleTimeString("pt-BR")} •{" "}
                            {r.server_seed_hash.slice(0, 8)}
                          </p>
                        </div>
                        <span
                          className={`font-black ${
                            r.payout_cents > 0 ? "text-amber-300" : "text-emerald-200/45"
                          }`}
                        >
                          {r.payout_cents > 0 ? `+${formatBRL(r.payout_cents)}` : "R$ 0,00"}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              ) : transactions.length === 0 ? (
                <p className="text-xs text-emerald-200/60 py-6 text-center">
                  Sem movimentações financeiras ainda.
                </p>
              ) : (
                <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                  {transactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-semibold text-white">
                          <span
                            className={`mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              tx.wallet_mode === "DEMO"
                                ? "bg-teal-500/20 text-teal-300"
                                : "bg-amber-500/20 text-amber-300"
                            }`}
                          >
                            {tx.wallet_mode}
                          </span>
                          {tx.type}
                        </p>
                        <p className="text-[11px] text-emerald-200/50">
                          {new Date(tx.created_at).toLocaleTimeString("pt-BR")} •{" "}
                          <span
                            className={
                              tx.status === "PENDING"
                                ? "text-amber-300 font-bold"
                                : tx.status === "FAILED"
                                ? "text-red-300 font-bold"
                                : ""
                            }
                          >
                            {tx.status === "PENDING"
                              ? "AGUARDANDO APROVAÇÃO"
                              : tx.status}
                          </span>
                        </p>
                      </div>
                      <div className="text-right">
                        <p
                          className={`font-black ${
                            tx.amount_cents >= 0 ? "text-emerald-300" : "text-red-300"
                          }`}
                        >
                          {tx.amount_cents >= 0 ? "+" : ""}
                          {formatBRL(tx.amount_cents)}
                        </p>
                        <p className="text-[10px] text-emerald-200/50">
                          Saldo: {formatBRL(tx.balance_after_cents)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>

      {/* Compliance Footer */}
      <footer className="border-t border-emerald-500/15 bg-black/40 py-5 px-4 text-center text-xs text-emerald-200/60">
        <div className="mx-auto max-w-5xl space-y-1">
          <p className="font-semibold text-emerald-100/80">
            Giro do Milhão • 18+ • Jogue com Responsabilidade • Ambiente Sandbox (Sem Dinheiro Real)
          </p>
          <p>
            RNG equitativo entre Modo Demo e Modo Aposta (conforme exigências da Lei nº 14.790/2023 e SPA/MF),
            KYC por CPF, limites de depósito e fila de revisão manual para saques.
          </p>
        </div>
      </footer>

      {/* Modals */}
      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={() => refreshSession()}
      />

      <PixWalletModal
        open={pixOpen}
        initialTab={pixTab}
        user={user}
        onClose={() => setPixOpen(false)}
        onUserUpdated={() => refreshSession()}
        onOpenKyc={() => setKycOpen(true)}
      />

      <KycComplianceModal
        open={kycOpen}
        user={user}
        onClose={() => setKycOpen(false)}
        onUserUpdated={() => refreshSession()}
      />

      <AdminWithdrawalsModal
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        onDecisionApplied={() => refreshSession()}
      />
    </div>
  );
}
