import { NextResponse } from "next/server";
import { intervaloVipValido } from "@/lib/intervalo-vip";
import { getConfigVip, salvarConfigVip } from "@/lib/vip";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ config: getConfigVip() });
}

export async function PUT(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    aviso_auto?: unknown;
    confirmacao_auto?: unknown;
    intervalo_segundos?: unknown;
  };
  if (body.intervalo_segundos !== undefined && !intervaloVipValido(body.intervalo_segundos)) {
    return NextResponse.json({ erro: "Intervalo deve ser um número inteiro de 0 a 3600 segundos." }, { status: 400 });
  }
  const config = salvarConfigVip({
    ...(typeof body.aviso_auto === "boolean" ? { aviso_auto: body.aviso_auto } : {}),
    ...(typeof body.confirmacao_auto === "boolean" ? { confirmacao_auto: body.confirmacao_auto } : {}),
    ...(body.intervalo_segundos !== undefined ? { intervalo_segundos: body.intervalo_segundos as number } : {}),
  });
  return NextResponse.json({ config });
}
