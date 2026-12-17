"use client";

import React, { useState, useRef, useEffect } from "react";
import { Volume2, VolumeX, Zap, Info, Sparkles, RotateCw, ChevronDown } from "lucide-react";
import {
  ALLOWED_BETS_CENTS,
  PAYLINES,
  SpinOutcome,
  SYMBOL_LIST,
  SYMBOLS,
  SymbolId,
} from "@/lib/tiger-config";
import { formatBRL } from "@/lib/brazil";
import type { PublicUser } from "@/lib/auth";
import { soundEngine } from "@/lib/sound";
import { SymbolGraphic } from "./TigerSymbols";

interface TigerSlotMachineProps {
  user: PublicUser | null;
  mode: "demo" | "real";
  onModeChange: (mode: "demo" | "real") => void;
  onRequireAuth: () => void;
  onRequireDeposit: () => void;
  onResetDemoBalance: () => void;
  onSpinCompleted: (user: PublicUser) => void;
}

const DEFAULT_GRID: SymbolId[] = [
  "ingot",
  "wild",
  "jade",
  "coin",
  "wild",
  "coin",
  "orange",
  "envelope",
  "firecracker",
];

const PAYLINE_COORDS: Record<number, { x1: number; y1: number; x2: number; y2: number }> = {
  1: { x1: 12, y1: 16.6, x2: 88, y2: 16.6 },
  2: { x1: 12, y1: 50, x2: 88, y2: 50 },
  3: { x1: 12, y1: 83.3, x2: 88, y2: 83.3 },
  4: { x1: 14, y1: 16.6, x2: 86, y2: 83.3 },
  5: { x1: 14, y1: 83.3, x2: 86, y2: 16.6 },
};

export function TigerSlotMachine({
  user,
  mode,
  onModeChange,
  onRequireAuth,
  onRequireDeposit,
  onResetDemoBalance,
  onSpinCompleted,
}: TigerSlotMachineProps) {
  const [grid, setGrid] = useState<SymbolId[]>(DEFAULT_GRID);
  const [betCents, setBetCents] = useState<number>(500);
  const [spinningCols, setSpinningCols] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [leverPulled, setLeverPulled] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showPaytable, setShowPaytable] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<SpinOutcome | null>(null);
  const [bonusBanner, setBonusBanner] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const spinLockRef = useRef(false);

  useEffect(() => {
    soundEngine.muted = muted;
  }, [muted]);

  const winningCellSet = new Set<number>();
  if (!isSpinning && lastOutcome) {
    for (const line of lastOutcome.winningLines) {
      for (const cell of line.cells) winningCellSet.add(cell);
    }
  }

  function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  const activeBalanceCents = user
    ? mode === "demo"
      ? user.demoBalanceCents
      : user.balanceCents
    : 0;

  async function handleSpin(viaLever = false) {
    if (spinLockRef.current) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    if (activeBalanceCents < betCents) {
      if (mode === "demo") {
        setErrorMsg("Saldo demo insuficiente. Clique em Recarregar Demo para ganhar R$ 1.000,00 em fichas.");
      } else {
        setErrorMsg("Saldo da Carteira Principal insuficiente. Faça um depósito PIX para continuar.");
        onRequireDeposit();
      }
      return;
    }

    spinLockRef.current = true;
    setIsSpinning(true);
    setErrorMsg(null);
    setLastOutcome(null);
    setBonusBanner(null);

    if (viaLever) {
      setLeverPulled(true);
      soundEngine.playLeverPull();
      setTimeout(() => setLeverPulled(false), 380);
    } else {
      soundEngine.playLeverPull();
    }

    setSpinningCols([true, true, true]);

    try {
      const response = await fetch("/api/slot/spin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ betCents, mode }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Erro ao girar");
      }

      const outcome: SpinOutcome = data.outcome;
      const stepDelay = turbo ? 140 : 320;

      if (outcome.isBonusRespin && outcome.respinFrames.length > 0) {
        soundEngine.playBonusTrigger();
        const targetLabel = outcome.bonusTargetSymbol
          ? SYMBOLS[outcome.bonusTargetSymbol].namePt
          : "Símbolo da Sorte";
        setBonusBanner(`CARTA DA SORTE ATIVADA! Símbolo: ${targetLabel}`);

        for (let f = 0; f < outcome.respinFrames.length; f++) {
          setSpinningCols([true, true, true]);
          await sleep(turbo ? 220 : 420);
          setGrid(outcome.respinFrames[f]);
          setSpinningCols([false, false, false]);
          soundEngine.playReelStop(f % 3);
          await sleep(turbo ? 200 : 380);
        }
      } else {
        await sleep(turbo ? 220 : 480);
        // Stop col 0
        setGrid((prev) => {
          const next = [...prev];
          next[0] = outcome.grid[0];
          next[3] = outcome.grid[3];
          next[6] = outcome.grid[6];
          return next;
        });
        setSpinningCols([false, true, true]);
        soundEngine.playReelStop(0);

        await sleep(stepDelay);
        // Stop col 1
        setGrid((prev) => {
          const next = [...prev];
          next[1] = outcome.grid[1];
          next[4] = outcome.grid[4];
          next[7] = outcome.grid[7];
          return next;
        });
        setSpinningCols([false, false, true]);
        soundEngine.playReelStop(1);

        await sleep(stepDelay);
        // Stop col 2
        setGrid(outcome.grid);
        setSpinningCols([false, false, false]);
        soundEngine.playReelStop(2);
      }

      setLastOutcome(outcome);
      onSpinCompleted(data.user);

      if (outcome.totalPayoutCents > 0) {
        soundEngine.playWin(outcome.totalPayoutCents >= betCents * 5 || outcome.boardMultiplier === 10);
      }
    } catch (err) {
      setSpinningCols([false, false, false]);
      setErrorMsg(err instanceof Error ? err.message : "Falha ao conectar com o servidor.");
    } finally {
      setIsSpinning(false);
      spinLockRef.current = false;
    }
  }

  return (
    <div className="relative rounded-3xl border-2 border-amber-500/40 bg-gradient-to-b from-[#2b090e] via-[#17090d] to-[#0a1611] p-4 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
      {/* Top Marquee */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300 mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            Slot 3x3 • 5 Linhas • 10x Tabuleiro Cheio
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
            Giro do Milhão <span className="text-amber-400">3x3</span>
          </h2>
        </div>

        {/* Mode Switcher: Demo vs Aposta */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-white/15 bg-black/45 p-1">
            <button
              type="button"
              disabled={isSpinning}
              onClick={() => onModeChange("demo")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                mode === "demo"
                  ? "bg-teal-500 text-emerald-950 shadow"
                  : "text-emerald-100/75 hover:text-white"
              }`}
            >
              Modo Demo {user ? `(${formatBRL(user.demoBalanceCents)})` : ""}
            </button>
            <button
              type="button"
              disabled={isSpinning}
              onClick={() => onModeChange("real")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                mode === "real"
                  ? "bg-amber-400 text-emerald-950 shadow"
                  : "text-emerald-100/75 hover:text-white"
              }`}
            >
              Modo Aposta {user ? `(${formatBRL(user.balanceCents)})` : ""}
            </button>
          </div>

          {mode === "demo" && user && (
            <button
              type="button"
              onClick={onResetDemoBalance}
              className="rounded-xl border border-teal-500/40 bg-teal-500/10 px-2.5 py-2 text-[11px] font-bold text-teal-300 hover:bg-teal-500/20 cursor-pointer"
            >
              Recarregar Demo
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTurbo((t) => !t)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold border transition cursor-pointer ${
              turbo
                ? "border-amber-400 bg-amber-400/20 text-amber-300"
                : "border-white/15 bg-black/30 text-emerald-100/80 hover:text-white"
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            Turbo
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label="Alternar som"
            className="rounded-xl border border-white/15 bg-black/30 p-2 text-emerald-100/80 hover:text-white cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setShowPaytable((v) => !v)}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs font-bold text-emerald-100/80 hover:text-white cursor-pointer"
          >
            <Info className="w-3.5 h-3.5 text-amber-400" />
            Prêmios
          </button>
        </div>
      </div>

      {/* Bonus Banner */}
      {bonusBanner && (
        <div className="mb-4 rounded-xl border border-amber-300 bg-gradient-to-r from-amber-500/30 via-red-600/30 to-amber-500/30 px-4 py-2 text-center text-sm font-black text-amber-200 animate-pulse">
          {bonusBanner}
        </div>
      )}

      {/* Cabinet + Mechanical Lever */}
      <div className="flex items-center justify-center gap-3 sm:gap-5">
        {/* 3x3 Reel Window */}
        <div className="relative flex-1 max-w-[440px] rounded-2xl border-4 border-amber-500/70 bg-gradient-to-b from-[#160508] to-[#0a0406] p-3 sm:p-4 shadow-inner">
          {/* Winning Payline SVG Overlay */}
          {!isSpinning && lastOutcome && lastOutcome.winningLines.length > 0 && (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-3 sm:inset-4 z-20 h-[calc(100%-1.5rem)] sm:h-[calc(100%-2rem)] w-[calc(100%-1.5rem)] sm:w-[calc(100%-2rem)]"
            >
              {lastOutcome.winningLines.map((line) => {
                const coords = PAYLINE_COORDS[line.lineIndex];
                return (
                  <line
                    key={line.lineIndex}
                    x1={coords.x1}
                    y1={coords.y1}
                    x2={coords.x2}
                    y2={coords.y2}
                    stroke="#fde047"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeOpacity="0.9"
                  />
                );
              })}
            </svg>
          )}

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5 relative z-10">
            {grid.map((symbolId, idx) => {
              const col = idx % 3;
              const colSpinning = spinningCols[col];
              const isWinner = winningCellSet.has(idx);

              return (
                <div
                  key={idx}
                  className={`aspect-square rounded-xl border flex flex-col items-center justify-center transition-all duration-200 ${
                    isWinner
                      ? "border-amber-300 bg-gradient-to-b from-amber-500/30 to-red-900/60 animate-win-pulse"
                      : "border-amber-500/20 bg-gradient-to-b from-[#261116] to-[#13090c]"
                  }`}
                >
                  <div className={colSpinning ? "animate-reel-spin" : ""}>
                    <SymbolGraphic
                      symbol={symbolId}
                      className="w-12 h-12 sm:w-16 sm:h-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Mechanical Lever (Palanca) */}
        <div className="flex flex-col items-center select-none">
          <button
            type="button"
            onClick={() => handleSpin(true)}
            disabled={isSpinning}
            title="Puxe a alavanca para girar!"
            className="group relative flex flex-col items-center cursor-pointer disabled:opacity-60 focus:outline-none"
          >
            {/* Pivot Box */}
            <div className="relative h-44 sm:h-52 w-10 sm:w-12 rounded-2xl border-2 border-amber-500/50 bg-gradient-to-b from-zinc-800 to-zinc-950 flex flex-col items-center justify-start p-1.5 shadow-xl">
              {/* Slot Track */}
              <div className="w-2.5 h-32 sm:h-40 rounded-full bg-black/80 border border-amber-500/20" />
              {/* Moving Shaft + Knob */}
              <div
                className={`absolute left-1/2 -translate-x-1/2 flex flex-col items-center transition-transform duration-300 ease-out ${
                  leverPulled ? "translate-y-24 sm:translate-y-28" : "translate-y-1"
                }`}
              >
                <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-gradient-to-br from-red-400 via-red-600 to-red-900 border-2 border-amber-300 shadow-[0_0_20px_rgba(239,68,68,0.6)] group-hover:scale-110 transition-transform" />
                <div className="w-2 h-10 bg-gradient-to-r from-zinc-400 via-white to-zinc-500 rounded-b-full -mt-1" />
              </div>
            </div>
            <span className="mt-2 inline-flex items-center gap-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
              Puxar <ChevronDown className="w-3 h-3" />
            </span>
          </button>
        </div>
      </div>

      {/* Result Readout */}
      <div className="mt-4 min-h-[60px] rounded-2xl border border-amber-500/25 bg-black/45 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        {errorMsg ? (
          <p className="text-sm font-medium text-red-300">{errorMsg}</p>
        ) : isSpinning ? (
          <p className="text-sm font-semibold text-amber-200 animate-pulse">
            Girando os rolos da sorte...
          </p>
        ) : lastOutcome ? (
          lastOutcome.totalPayoutCents > 0 ? (
            <div className="flex flex-wrap items-center justify-between w-full gap-2">
              <div>
                <p className="text-xs uppercase tracking-wider text-emerald-300 font-bold">
                  {lastOutcome.boardMultiplier === 10
                    ? "GRANDE VITÓRIA • MULTIPLICADOR 10X!"
                    : `Você ganhou em ${lastOutcome.winningLines.length} linha(s)!`}
                </p>
                <p className="text-xs text-emerald-100/75">
                  {lastOutcome.winningLines
                    .map((l) => `${l.label} (${SYMBOLS[l.symbol].namePt})`)
                    .join(" • ")}
                </p>
              </div>
              <div className="text-2xl font-black text-amber-300 drop-shadow">
                +{formatBRL(lastOutcome.totalPayoutCents)}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between w-full text-sm text-emerald-200/70">
              <span>Quase! Puxe a alavanca ou clique em Girar novamente.</span>
              <span className="font-mono text-xs text-emerald-200/40">
                Hash: {lastOutcome.serverSeedHash.slice(0, 10)}...
              </span>
            </div>
          )
        ) : (
          <div className="flex items-center justify-between w-full text-sm text-emerald-200/75">
            <span>Combine 3 símbolos iguais em qualquer uma das 5 linhas para ganhar!</span>
            <span className="text-xs font-semibold text-amber-300">Wild substitui todos</span>
          </div>
        )}
      </div>

      {/* Controls: Bet Sizing + Big Spin Button */}
      <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div>
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-200/70 mb-1.5">
            Valor da Aposta
          </span>
          <div className="flex flex-wrap gap-1.5">
            {ALLOWED_BETS_CENTS.map((val) => (
              <button
                key={val}
                type="button"
                disabled={isSpinning}
                onClick={() => setBetCents(val)}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-bold border transition cursor-pointer ${
                  betCents === val
                    ? "border-amber-400 bg-amber-400 text-emerald-950 shadow"
                    : "border-white/15 bg-black/40 text-emerald-100 hover:border-amber-400/50"
                }`}
              >
                {formatBRL(val)}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleSpin(false)}
          disabled={isSpinning}
          className="sm:w-48 flex items-center justify-center gap-2 rounded-2xl gold-shimmer py-3.5 px-6 text-base font-black uppercase tracking-wide text-emerald-950 shadow-[0_10px_30px_rgba(245,196,81,0.35)] hover:brightness-105 active:scale-[0.98] transition cursor-pointer disabled:opacity-60"
        >
          <RotateCw className={`w-5 h-5 ${isSpinning ? "animate-spin" : ""}`} />
          {isSpinning ? "Girando..." : "Girar"}
        </button>
      </div>

      {/* Paytable Drawer */}
      {showPaytable && (
        <div className="mt-5 rounded-2xl border border-amber-500/30 bg-black/55 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-amber-300">
              Tabela de Pagamentos (Multiplicador sobre Aposta por Linha)
            </h3>
            <span className="text-xs text-emerald-200/70">
              Aposta por linha = Total / {PAYLINES.length}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {SYMBOL_LIST.map((sym) => (
              <div
                key={sym.id}
                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 p-2.5"
              >
                <SymbolGraphic symbol={sym.id} className="w-10 h-10 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-white leading-tight">{sym.namePt}</p>
                  <p className="text-xs font-extrabold text-amber-300">3x = {sym.multiplier}x</p>
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-emerald-200/75">
            <strong>Bônus Tabuleiro Cheio (10x):</strong> Preencha as 9 posições com o mesmo símbolo (+ Wilds) para multiplicar o prêmio total por 10x. <strong>Carta da Sorte:</strong> Aleatoriamente, o Tigre fixa símbolos correspondentes e faz re-giros extras!
          </p>
        </div>
      )}
    </div>
  );
}
