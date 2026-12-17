import { NextRequest, NextResponse } from "next/server";
import { hashPasswordForStorage, registerUserTx } from "@/lib/db";
import { createSession, setSessionCookie, toPublicUser } from "@/lib/auth";
import { isAdult18Plus, stripDigits, validateCPF } from "@/lib/brazil";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const cpf = stripDigits(String(body.cpf ?? ""));
    const birthDate = String(body.birthDate ?? "").trim();
    const password = String(body.password ?? "");

    if (name.length < 3) {
      return NextResponse.json({ error: "Informe seu nome completo." }, { status: 400 });
    }
    if (!email.includes("@")) {
      return NextResponse.json({ error: "E-mail inválido." }, { status: 400 });
    }
    if (!validateCPF(cpf)) {
      return NextResponse.json(
        { error: "CPF inválido. Verifique os dígitos informados." },
        { status: 400 }
      );
    }
    if (!isAdult18Plus(birthDate)) {
      return NextResponse.json(
        { error: "Apenas maiores de 18 anos podem se cadastrar (Lei 14.790/2023)." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "A senha deve ter pelo menos 6 caracteres." },
        { status: 400 }
      );
    }

    const createdUser = await registerUserTx({
      name,
      email,
      cpf,
      birthDate,
      passwordHash: hashPasswordForStorage(password),
    });

    const token = await createSession(createdUser.id);
    await setSessionCookie(token);

    return NextResponse.json({ user: toPublicUser(createdUser) }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "DUPLICATE_USER") {
      return NextResponse.json(
        { error: "Já existe uma conta cadastrada com este e-mail ou CPF." },
        { status: 409 }
      );
    }
    console.error("Register error:", err);
    return NextResponse.json({ error: "Erro ao criar conta." }, { status: 500 });
  }
}
