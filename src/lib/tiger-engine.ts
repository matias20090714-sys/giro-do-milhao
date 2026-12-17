import crypto from "node:crypto";
import {
  PAYLINES,
  SpinOutcome,
  SYMBOL_LIST,
  SYMBOLS,
  SymbolId,
  WinningLine,
} from "./tiger-config";

const TOTAL_WEIGHT = SYMBOL_LIST.reduce((acc, s) => acc + s.weight, 0);

function pickWeightedSymbol(excludeWild = false): SymbolId {
  const pool = excludeWild ? SYMBOL_LIST.filter((s) => s.id !== "wild") : SYMBOL_LIST;
  const maxWeight = excludeWild ? TOTAL_WEIGHT - SYMBOLS.wild.weight : TOTAL_WEIGHT;
  let roll = crypto.randomInt(0, maxWeight);
  for (const sym of pool) {
    if (roll < sym.weight) return sym.id;
    roll -= sym.weight;
  }
  return "orange";
}

function generateRandomGrid(): SymbolId[] {
  return Array.from({ length: 9 }, () => pickWeightedSymbol(false));
}

function evaluateLine(cells: [SymbolId, SymbolId, SymbolId]): SymbolId | null {
  const nonWild = cells.filter((c) => c !== "wild");
  if (nonWild.length === 0) return "wild";
  const first = nonWild[0];
  return nonWild.every((c) => c === first) ? first : null;
}

function isFullBoardMatch(grid: SymbolId[]): boolean {
  const nonWild = grid.filter((c) => c !== "wild");
  if (nonWild.length === 0) return true;
  const target = nonWild[0];
  return nonWild.every((c) => c === target);
}

export function evaluateGrid(
  grid: SymbolId[],
  betCents: number
): {
  winningLines: WinningLine[];
  basePayoutCents: number;
  boardMultiplier: number;
  totalPayoutCents: number;
} {
  const winningLines: WinningLine[] = [];
  let basePayoutCents = 0;
  const lineBetCents = Math.round(betCents / PAYLINES.length);

  for (const line of PAYLINES) {
    const [a, b, c] = line.cells;
    const matched = evaluateLine([grid[a], grid[b], grid[c]]);
    if (matched) {
      const mult = SYMBOLS[matched].multiplier;
      const linePayout = lineBetCents * mult;
      basePayoutCents += linePayout;
      winningLines.push({
        lineIndex: line.index,
        label: line.label,
        cells: line.cells,
        symbol: matched,
        lineMultiplier: mult,
        payoutCents: linePayout,
      });
    }
  }

  const boardMultiplier = winningLines.length > 0 && isFullBoardMatch(grid) ? 10 : 1;
  const totalPayoutCents = basePayoutCents * boardMultiplier;

  return { winningLines, basePayoutCents, boardMultiplier, totalPayoutCents };
}

/**
 * Executes a server-authoritative Fortune Tiger style 3x3 spin.
 */
export function spinTigerSlot(betCents: number): SpinOutcome {
  const serverSeed = crypto.randomBytes(32).toString("hex");
  const serverSeedHash = crypto.createHash("sha256").update(serverSeed).digest("hex");

  // ~3% chance of triggering "Carta da Sorte" (Tigre da Sorte Respin Bonus)
  const triggerBonus = crypto.randomInt(0, 100) < 3;

  if (!triggerBonus) {
    const grid = generateRandomGrid();
    const evaluation = evaluateGrid(grid, betCents);
    return {
      grid,
      ...evaluation,
      isBonusRespin: false,
      bonusTargetSymbol: null,
      respinFrames: [],
      serverSeedHash,
    };
  }

  const targetSymbol = pickWeightedSymbol(true);
  const respinFrames: SymbolId[][] = [];

  const locked = new Set<number>();
  const seedCount = crypto.randomInt(2, 4);
  while (locked.size < seedCount) {
    locked.add(crypto.randomInt(0, 9));
  }

  let currentGrid: SymbolId[] = Array.from({ length: 9 }, (_, idx) => {
    if (locked.has(idx)) {
      return crypto.randomInt(0, 5) === 0 ? "wild" : targetSymbol;
    }
    let sym = pickWeightedSymbol(true);
    if (sym === targetSymbol) sym = targetSymbol === "orange" ? "firecracker" : "orange";
    return sym;
  });
  respinFrames.push([...currentGrid]);

  for (let step = 0; step < 4; step++) {
    let addedNew = false;
    const nextGrid: SymbolId[] = [...currentGrid];

    for (let i = 0; i < 9; i++) {
      if (locked.has(i)) continue;
      const roll = crypto.randomInt(0, 100);
      if (roll < 26) {
        nextGrid[i] = targetSymbol;
        locked.add(i);
        addedNew = true;
      } else if (roll < 31) {
        nextGrid[i] = "wild";
        locked.add(i);
        addedNew = true;
      } else {
        let filler = pickWeightedSymbol(true);
        if (filler === targetSymbol) filler = targetSymbol === "orange" ? "firecracker" : "orange";
        nextGrid[i] = filler;
      }
    }

    currentGrid = nextGrid;
    respinFrames.push([...currentGrid]);

    if (!addedNew || locked.size === 9) {
      break;
    }
  }

  const evaluation = evaluateGrid(currentGrid, betCents);

  return {
    grid: currentGrid,
    ...evaluation,
    isBonusRespin: true,
    bonusTargetSymbol: targetSymbol,
    respinFrames,
    serverSeedHash,
  };
}
