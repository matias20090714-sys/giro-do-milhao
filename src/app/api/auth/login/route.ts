import { NextRequest, NextResponse } from "next/server";
import { findUserByEmail, findUserById, verifyPassword } from "@/lib/db";
import { createSession, setSessionCookie, toPublicUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (body.demoLogin === true) {
      const demoUser = await findUserById("usr_demo_brasil_01");
      if (!demoUser) {
        return NextResponse.json({ error: "Conta demo não encontrada." }, { status: 404 });
      }
      const token = await createSession(demoUser.id);
      await setSessionCookie(token);
      return NextResponse.json({ user: toPublicUser(demoUser) });
    }

    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    const user = await findUserByEmail(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json({ error: "E-mail ou senha incorretos." }, { status: 401 });
    }

    const token = await createSession(user.id);
    await setSessionCookie(token);

    return NextResponse.json({ user: toPublicUser(user) });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Erro ao autenticar." }, { status: 500 });
  }
}
