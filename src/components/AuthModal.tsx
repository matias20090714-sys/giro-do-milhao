"use client";

import React, { useState } from "react";
import { X, ShieldCheck, Sparkles } from "lucide-react";
import type { PublicUser } from "@/lib/auth";
import { formatCPF, validateCPF } from "@/lib/brazil";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (user: PublicUser) => void;
}

export function AuthModal({ open, onClose, onAuthenticated }: AuthModalProps) {
  const [tab, setTab] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Register fields
  const [name, setName] = useState("");
  const [cpf, setCpf] = useState("");
  const [birthDate, setBirthDate] = useState("1995-01-15");

  if (!open) return null;

  async function handleDemoLogin() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoLogin: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao entrar");
      onAuthenticated(data.user);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao entrar na conta demo");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (tab === "login") {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erro ao fazer login");
        onAuthenticated(data.user);
        onClose();
      } else {
        if (!validateCPF(cpf)) {
          throw new Error("CPF inválido. Digite um CPF válido com 11 dígitos.");
        }
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, cpf, birthDate, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erro ao cadastrar");
        onAuthenticated(data.user);
        onClose();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro inesperado");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-amber-500/30 bg-[#0b1913] p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-white">Acesso Giro do Milhão</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-200/70 hover:bg-white/10 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleDemoLogin}
          disabled={loading}
          className="w-full mb-5 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 px-4 py-3 font-bold text-emerald-950 shadow-lg hover:brightness-105 transition cursor-pointer disabled:opacity-60"
        >
          <Sparkles className="w-4 h-4" />
          Entrar Rápido como Operador / Demo (Carteira R$ 0,00)
        </button>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/40 p-1 mb-4">
          <button
            type="button"
            onClick={() => {
              setTab("login");
              setError(null);
            }}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              tab === "login" ? "bg-emerald-800 text-white" : "text-emerald-200/70 hover:text-white"
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("register");
              setError(null);
            }}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              tab === "register" ? "bg-emerald-800 text-white" : "text-emerald-200/70 hover:text-white"
            }`}
          >
            Criar Conta (CPF)
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/50 px-3.5 py-2.5 text-sm text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {tab === "register" && (
            <>
              <div>
                <label className="block text-xs font-medium text-emerald-200/80 mb-1">
                  Nome Completo
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Maria Oliveira"
                  className="w-full rounded-xl border border-emerald-700/60 bg-black/40 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-emerald-200/80 mb-1">
                    CPF (Validação Real)
                  </label>
                  <input
                    type="text"
                    required
                    value={cpf}
                    onChange={(e) => setCpf(formatCPF(e.target.value))}
                    placeholder="000.000.000-00"
                    className="w-full rounded-xl border border-emerald-700/60 bg-black/40 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-emerald-200/80 mb-1">
                    Nascimento (18+)
                  </label>
                  <input
                    type="date"
                    required
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full rounded-xl border border-emerald-700/60 bg-black/40 px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-emerald-200/80 mb-1">E-mail</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com.br"
              className="w-full rounded-xl border border-emerald-700/60 bg-black/40 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-emerald-200/80 mb-1">Senha</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full rounded-xl border border-emerald-700/60 bg-black/40 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 font-bold text-white transition cursor-pointer disabled:opacity-60"
          >
            {loading ? "Processando..." : tab === "login" ? "Entrar" : "Criar Conta & Receber R$ 1.000 Demo"}
          </button>
        </form>
      </div>
    </div>
  );
}
