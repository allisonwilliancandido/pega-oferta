import { NextResponse } from "next/server";
import { registrarCupomAutomatico } from "@/lib/scraper-og";
import { extrairCupomDeAviso } from "@/lib/cupom-texto";

export const dynamic = "force-dynamic";

function detectarLojaTexto(texto: string): string {
  const t = texto.toLowerCase();
  if (t.includes("amazon") || t.includes("amzn")) return "amazon";
  if (t.includes("mercado livre") || t.includes("mercadolivre") || t.includes("meli") || /\bml\b/.test(t))
    return "mercadolivre";
  if (t.includes("shopee") || t.includes("shope.ee")) return "shopee";
  if (t.includes("aliexpress") || /\bali\b/.test(t)) return "aliexpress";
  if (t.includes("avon")) return "avon";
  if (t.includes("natura")) return "natura";
  if (t.includes("magalu") || t.includes("magazine") || t.includes("kabum") || t.includes("casas bahia"))
    return "awin";
  return "outra";
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    texto?: string;
    origem_label?: string;
  };
  const texto = (body.texto || "").trim();
  if (!texto) return NextResponse.json({ ignorado: true }, { status: 400 });

  const codigo = extrairCupomDeAviso(texto);
  if (!codigo) {
    return NextResponse.json({ ignorado: true, motivo: "Nenhum codigo de cupom encontrado." });
  }

  const loja = detectarLojaTexto(texto);
  const origem = (body.origem_label || "Grupo WhatsApp").trim();
  const resumo = texto.replace(/https?:\/\/\S+/gi, "").replace(/\s+/g, " ").trim().slice(0, 80);
  registrarCupomAutomatico(codigo, loja, `[${origem}] ${resumo || "Cupom capturado"}`);

  return NextResponse.json({ ok: true, codigo, loja, origem }, { status: 201 });
}
