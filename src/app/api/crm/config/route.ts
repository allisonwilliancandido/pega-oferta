import { NextResponse } from "next/server";
import { getConfigVip, salvarConfigVip } from "@/lib/vip";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ config: getConfigVip() });
}

export async function PUT(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { aviso_auto?: unknown; confirmacao_auto?: unknown };
  const config = salvarConfigVip({
    ...(typeof body.aviso_auto === "boolean" ? { aviso_auto: body.aviso_auto } : {}),
    ...(typeof body.confirmacao_auto === "boolean" ? { confirmacao_auto: body.confirmacao_auto } : {}),
  });
  return NextResponse.json({ config });
}
