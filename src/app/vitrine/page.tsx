import type { Metadata } from "next";
import { getConfigOperacao, getDb, type Oferta } from "@/lib/db";
import { getDbV3, isMenorPrecoHistorico, type Cupom } from "@/lib/db-v3";
import { NOMES_LOJAS, type LojaDetectada } from "@/lib/afiliado";
import { coresDaVitrine } from "@/lib/cores-vitrine";
import { limparTextoInterno } from "@/lib/cupom-arte";
import { cupomConfiavel, descricaoPublicaCupom } from "@/lib/cupom-texto";
import { precoAntigoConfiavel } from "@/lib/preco";
import { Vitrine, type CupomVitrine, type OfertaVitrine } from "@/components/vitrine/vitrine";
import "./vitrine.css";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const config = getConfigOperacao();
  const title = `${config.nome_vitrine}: ofertas e cupons`;
  const description = config.subtitulo_vitrine;
  return {
    title,
    description,
    openGraph: { title, description, type: "website", locale: "pt_BR", siteName: config.nome_vitrine },
    twitter: { card: "summary", title, description },
  };
}

/** Calculado no servidor: no navegador daria texto diferente do HTML recebido. */
function haQuantoTempo(iso: string, agora: number): string {
  const min = Math.floor((agora - new Date(iso).getTime()) / 60_000);
  if (!Number.isFinite(min) || min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const horas = Math.floor(min / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.floor(horas / 24);
  return dias === 1 ? "há 1 dia" : `há ${dias} dias`;
}

/** So o que a pagina mostra vai para o navegador (nada de link original nem texto da fonte). */
function paraVitrine(o: Oferta, agora: number): OfertaVitrine {
  const precoAntigo = precoAntigoConfiavel(o.titulo, o.preco, o.preco_antigo);
  // Preco antigo recusado leva junto o desconto que saiu dele
  const desconto = precoAntigo
    ? o.desconto_pct || Math.round((1 - o.preco / precoAntigo) * 100)
    : o.preco_antigo && o.preco_antigo > o.preco
      ? 0
      : o.desconto_pct || 0;
  return {
    id: o.id,
    titulo: o.titulo,
    loja: o.loja,
    lojaNome: NOMES_LOJAS[o.loja as LojaDetectada] || o.loja,
    preco: o.preco,
    precoAntigo,
    desconto,
    cupom: cupomConfiavel(o.cupom, o.titulo) ? o.cupom : "",
    imagem: o.imagem_url || "",
    menorPreco: isMenorPrecoHistorico(o.hash_dedup, o.preco),
    quando: haQuantoTempo(o.enviada_em || o.criado_em, agora),
  };
}

export default function VitrinePage() {
  const config = getConfigOperacao();
  const agora = Date.now();

  const ofertas = getDb()
    .prepare(
      "SELECT * FROM ofertas WHERE status = 'enviada' AND exemplo = 0 ORDER BY COALESCE(enviada_em, criado_em) DESC LIMIT 60"
    )
    .all() as unknown as Oferta[];

  // Pega mais que 8 porque os lidos errado saem depois da consulta
  const cupons = (
    getDbV3()
      .prepare("SELECT * FROM cupons WHERE status IN ('ativo', 'acabando') ORDER BY criado_em DESC LIMIT 60")
      .all() as unknown as Cupom[]
  )
    // A origem ("[WhatsApp · grupo]") e so do painel
    .map((c) => ({ ...c, descricao: limparTextoInterno(c.descricao) }))
    .filter((c) => cupomConfiavel(c.codigo, c.descricao))
    .slice(0, 8);

  return (
    <Vitrine
      marca={{
        nome: config.nome_vitrine,
        subtitulo: config.subtitulo_vitrine,
        arroba: config.arroba_marca,
        // A quadrada (dezenas de KB no HTML) so vai quando nao ha a horizontal
        logo: config.logo_vitrine_data_url ? "" : config.logo_data_url,
        logoHorizontal: config.logo_vitrine_data_url,
        cores: coresDaVitrine(config.cor_vitrine, config.cor_escura_vitrine),
      }}
      ofertas={ofertas.map((o) => paraVitrine(o, agora))}
      cupons={cupons.map(
        (c): CupomVitrine => ({
          id: c.id,
          codigo: c.codigo,
          loja: c.loja,
          lojaNome: NOMES_LOJAS[c.loja as LojaDetectada] || c.loja,
          descricao: descricaoPublicaCupom(c.descricao),
          status: c.status,
          validade: c.validade,
        })
      )}
    />
  );
}
