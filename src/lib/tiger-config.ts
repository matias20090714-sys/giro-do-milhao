export type SymbolId =
  | "wild"
  | "ingot"
  | "jade"
  | "coin"
  | "envelope"
  | "firecracker"
  | "orange";

export interface SymbolDefinition {
  id: SymbolId;
  namePt: string;
  multiplier: number; // Multiplier on lineBet (totalBet / 5) per winning payline
  weight: number;
  color: string;
}

export const SYMBOLS: Record<SymbolId, SymbolDefinition> = {
  wild: {
    id: "wild",
    namePt: "Tigre Dourado (Wild)",
    multiplier: 125,
    weight: 4,
    color: "#f5c451",
  },
  ingot: {
    id: "ingot",
    namePt: "Lingote Imperial",
    multiplier: 55,
    weight: 5,
    color: "#fbbf24",
  },
  jade: {
    id: "jade",
    namePt: "Amuleto Jade",
    multiplier: 24,
    weight: 9,
    color: "#34d399",
  },
  coin: {
    id: "coin",
    namePt: "Saco de Moedas",
    multiplier: 12,
    weight: 14,
    color: "#fcd34d",
  },
  envelope: {
    id: "envelope",
    namePt: "Envelope Vermelho",
    multiplier: 7,
    weight: 18,
    color: "#f87171",
  },
  firecracker: {
    id: "firecracker",
    namePt: "Fogos da Sorte",
    multiplier: 5,
    weight: 24,
    color: "#fb923c",
  },
  orange: {
    id: "orange",
    namePt: "Laranja Dourada",
    multiplier: 3,
    weight: 28,
    color: "#f97316",
  },
};

export const SYMBOL_LIST: SymbolDefinition[] = Object.values(SYMBOLS);

export const PAYLINES: { index: number; label: string; cells: [number, number, number] }[] = [
  { index: 1, label: "Linha Superior", cells: [0, 1, 2] },
  { index: 2, label: "Linha Central", cells: [3, 4, 5] },
  { index: 3, label: "Linha Inferior", cells: [6, 7, 8] },
  { index: 4, label: "Diagonal \\", cells: [0, 4, 8] },
  { index: 5, label: "Diagonal /", cells: [6, 4, 2] },
];

export const ALLOWED_BETS_CENTS = [100, 200, 500, 1000, 2500, 5000, 10000];

export interface WinningLine {
  lineIndex: number;
  label: string;
  cells: [number, number, number];
  symbol: SymbolId;
  lineMultiplier: number;
  payoutCents: number;
}

export interface SpinOutcome {
  grid: SymbolId[];
  winningLines: WinningLine[];
  basePayoutCents: number;
  boardMultiplier: number;
  totalPayoutCents: number;
  isBonusRespin: boolean;
  bonusTargetSymbol: SymbolId | null;
  respinFrames: SymbolId[][];
  serverSeedHash: string;
}
