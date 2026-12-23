import { NextResponse } from "next/server";
import { avisosDasTravas } from "@/lib/grupos";

export const dynamic = "force-dynamic";

/** Travas paradas agora (limite do dia, posts por dia das redes), para o aviso na tela. */
export async function GET() {
  return NextResponse.json({ avisos: avisosDasTravas() });
}
