import { NextResponse } from "next/server";
import { getCurrentUser, toPublicUser } from "@/lib/auth";
import { resetDemoBalanceTx } from "@/lib/db";

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Faça login primeiro." }, { status: 401 });
    }

    const updatedUser = await resetDemoBalanceTx(user.id);
    return NextResponse.json({ user: toPublicUser(updatedUser) });
  } catch (err) {
    console.error("Demo reset error:", err);
    return NextResponse.json({ error: "Erro ao recarregar saldo demo." }, { status: 500 });
  }
}
