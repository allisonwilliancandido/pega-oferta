"use client";

import type { Formato } from "@/lib/estudio/motor";

export interface OfertaEstudio {
  id: string;
  titulo: string;
  loja: string;
  preco: number;
  preco_antigo: number | null;
  cupom: string;
  imagem_url: string;
  criado_em: string;
  expirada: boolean;
  categoria: number;
  mensagem: string;
}

export interface ItemAgenda {
  id: string;
  nome: string;
  feed: string;
  story: string;
  destinos: Array<{ id: string; nome: string; rede: string; formato: Formato }>;
  oferta_id: string;
  repetir_horas: number;
  termina_em: string;
  proximo_em: string;
  status: "ativo" | "pausado" | "concluido";
  criado_em: string;
  envios: Array<{
    id: string;
    nome: string;
    rede: string;
    formato: Formato;
    status: "pendente" | "enviando" | "enviado" | "simulado" | "erro";
    detalhe: string;
    criado_em: string;
    atualizado_em: string;
  }>;
}

export const LOJAS: Record<string, string> = {
  amazon: "Amazon",
  mercadolivre: "Mercado Livre",
  shopee: "Shopee",
  aliexpress: "AliExpress",
  natura: "Natura",
  avon: "Avon",
  awin: "Awin",
};

export const REDES: Record<string, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  twitter: "X",
  threads: "Threads",
  bluesky: "Bluesky",
  mastodon: "Mastodon",
  facebook: "Facebook",
  linkedin: "LinkedIn",
};

export const REPETIR: Array<[number, string]> = [
  [0, "Não repetir"],
  [3, "A cada 3 horas"],
  [6, "A cada 6 horas"],
  [12, "A cada 12 horas"],
  [24, "Todo dia"],
  [48, "A cada 2 dias"],
  [72, "A cada 3 dias"],
  [168, "Toda semana"],
  [336, "A cada 2 semanas"],
];

export const textoRepetir = (h: number) => REPETIR.find(([v]) => v === h)?.[1] ?? `A cada ${h} horas`;

export const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Chama a API do painel. Erro vira Error com o texto que o servidor mandou. */
export async function api<T>(url: string, metodo = "GET", corpo?: unknown): Promise<T> {
  const r = await fetch(url, {
    method: metodo,
    cache: "no-store",
    ...(corpo === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) }),
  });
  const d = (await r.json().catch(() => ({}))) as T & { erro?: string };
  if (!r.ok) throw new Error(d.erro || "Algo deu errado. Tente de novo.");
  return d;
}

export const mensagemErro = (e: unknown) => (e instanceof Error ? e.message : "Algo deu errado. Tente de novo.");
