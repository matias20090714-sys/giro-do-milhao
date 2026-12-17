"use client";

import React from "react";
import { SymbolId } from "@/lib/tiger-config";

export function SymbolGraphic({ symbol, className = "w-14 h-14" }: { symbol: SymbolId; className?: string }) {
  switch (symbol) {
    case "wild":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-label="Tigre Dourado">
          <defs>
            <radialGradient id="tigerGold" cx="50%" cy="40%" r="60%">
              <stop offset="0%" stopColor="#fff3b0" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="32" r="28" fill="url(#tigerGold)" stroke="#fde68a" strokeWidth="2.5" />
          {/* Ears */}
          <polygon points="14,20 18,8 26,15" fill="#d97706" stroke="#fef3c7" strokeWidth="1.5" />
          <polygon points="50,20 46,8 38,15" fill="#d97706" stroke="#fef3c7" strokeWidth="1.5" />
          {/* Stripes */}
          <path d="M26 14 L32 20 L38 14" stroke="#451a03" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <path d="M14 30 L21 32 M50 30 L43 32" stroke="#451a03" strokeWidth="2.5" strokeLinecap="round" />
          {/* Eyes */}
          <ellipse cx="23" cy="29" rx="3.4" ry="2.6" fill="#064e3b" />
          <ellipse cx="41" cy="29" rx="3.4" ry="2.6" fill="#064e3b" />
          <circle cx="24" cy="28.5" r="1.1" fill="#ecfdf5" />
          <circle cx="42" cy="28.5" r="1.1" fill="#ecfdf5" />
          {/* Muzzle & Crown */}
          <ellipse cx="32" cy="39" rx="9" ry="7" fill="#fef3c7" />
          <polygon points="29,36 35,36 32,40" fill="#b91c1c" />
          <path d="M27 42 Q32 46 37 42" stroke="#78350f" strokeWidth="2" fill="none" strokeLinecap="round" />
          <rect x="18" y="49" width="28" height="11" rx="5.5" fill="#991b1b" stroke="#fde68a" strokeWidth="1.2" />
          <text x="32" y="57.2" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#fde68a">
            WILD
          </text>
        </svg>
      );

    case "ingot":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-label="Lingote Imperial">
          <defs>
            <linearGradient id="ingotG" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
          </defs>
          <path d="M10 34 Q32 48 54 34 L48 48 Q32 56 16 48 Z" fill="url(#ingotG)" stroke="#fef9c3" strokeWidth="2" />
          <ellipse cx="32" cy="30" rx="14" ry="8" fill="#fde047" stroke="#92400e" strokeWidth="2" />
          <path d="M16 32 Q32 42 48 32" stroke="#b45309" strokeWidth="2" fill="none" />
          <circle cx="32" cy="28" r="3" fill="#fffbeb" opacity="0.8" />
        </svg>
      );

    case "jade":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-label="Amuleto Jade">
          <defs>
            <radialGradient id="jadeG" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#a7f3d0" />
              <stop offset="60%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#064e3b" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="34" r="21" fill="url(#jadeG)" stroke="#fde68a" strokeWidth="3" />
          <circle cx="32" cy="34" r="7" fill="#07110d" stroke="#fde68a" strokeWidth="2" />
          <path d="M28 11 L36 11 L34 15 L30 15 Z" fill="#dc2626" />
          <circle cx="22" cy="25" r="2.2" fill="#ecfdf5" opacity="0.7" />
        </svg>
      );

    case "coin":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-label="Saco de Moedas">
          <path d="M20 22 C13 30 12 52 32 54 C52 52 51 30 44 22 Z" fill="#b91c1c" stroke="#fcd34d" strokeWidth="2.2" />
          <path d="M23 14 L41 14 L38 22 L26 22 Z" fill="#dc2626" stroke="#fcd34d" strokeWidth="2" />
          <circle cx="32" cy="38" r="9.5" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
          <text x="32" y="42" textAnchor="middle" fontSize="11" fontWeight="900" fill="#78350f">
            R$
          </text>
        </svg>
      );

    case "envelope":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-label="Envelope Vermelho">
          <rect x="16" y="10" width="32" height="44" rx="5" fill="#dc2626" stroke="#fde047" strokeWidth="2.4" />
          <path d="M16 24 L32 34 L48 24" fill="none" stroke="#fde047" strokeWidth="2.2" />
          <circle cx="32" cy="33" r="7" fill="#fbbf24" stroke="#991b1b" strokeWidth="1.5" />
          <rect x="29.5" y="30.5" width="5" height="5" fill="#991b1b" />
        </svg>
      );

    case "firecracker":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-label="Fogos da Sorte">
          <rect x="24" y="20" width="16" height="32" rx="4" fill="#ef4444" stroke="#fde047" strokeWidth="2.2" />
          <rect x="24" y="27" width="16" height="5" fill="#f59e0b" />
          <rect x="24" y="40" width="16" height="5" fill="#f59e0b" />
          <path d="M32 20 Q34 12 41 10" stroke="#fde68a" strokeWidth="2.5" fill="none" />
          <circle cx="43" cy="10" r="4" fill="#fef08a" />
          <circle cx="48" cy="7" r="2" fill="#f97316" />
        </svg>
      );

    case "orange":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-label="Laranja Dourada">
          <defs>
            <radialGradient id="orangeG" cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="55%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#c2410c" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="36" r="18" fill="url(#orangeG)" stroke="#fed7aa" strokeWidth="2" />
          <path d="M32 18 Q38 10 46 14 Q40 21 32 18 Z" fill="#22c55e" stroke="#14532d" strokeWidth="1.5" />
          <path d="M32 18 L32 13" stroke="#78350f" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="25" cy="30" rx="3.5" ry="2" fill="#fff7ed" opacity="0.55" transform="rotate(-25 25 30)" />
        </svg>
      );
  }
}
