"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowUpRight, TrendingDown } from "lucide-react";
import { BotaoCopiar } from "./botao-copiar";
import { LogoLoja } from "./logo-loja";
import type { OfertaVitrine } from "./vitrine";

// Copia local: "@/lib/afiliado" usa node:crypto e nao entra no navegador
const formatoMoeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const formatarMoeda = (valor: number) => formatoMoeda.format(valor);

/** Produto de loja aparece inteiro; foto tirada por alguem ocupa o quadro. Sem foto, entra o logo da loja. */
export function Foto({ oferta, prioridade }: { oferta: OfertaVitrine; prioridade?: boolean }) {
  const [falhou, setFalhou] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  // A imagem pode falhar antes do React assumir a pagina, e ai o onError nao dispara
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setFalhou(true);
  }, []);

  return (
    <span className={`v-foto${oferta.fotoAmbiente ? " v-foto-ambiente" : ""}`}>
      {oferta.imagem && !falhou ? (
        <img
          ref={ref}
          src={oferta.imagem}
          alt=""
          loading={prioridade ? "eager" : "lazy"}
          fetchPriority={prioridade ? "high" : undefined}
          decoding="async"
          className="v-foto-img"
          onError={() => setFalhou(true)}
        />
      ) : (
        <span className="v-foto-vazia">
          <LogoLoja loja={oferta.loja} nome={oferta.lojaNome} />
        </span>
      )}
    </span>
  );
}

/** Preco de etiqueta: "R$" e centavos pequenos, inteiro grande. O leitor de tela ouve o valor corrido. */
export function PrecoEtiqueta({ valor }: { valor: number }) {
  if (valor <= 0) return <span className="v-preco-loja">Preço na loja</span>;
  const partes = formatoMoeda.formatToParts(valor);
  const inteiro = partes
    .filter((p) => p.type === "integer" || p.type === "group")
    .map((p) => p.value)
    .join("");
  const centavos = partes.find((p) => p.type === "fraction")?.value;
  // Quantos algarismos cabem na linha: o CSS usa para o numero nunca passar da coluna
  const casas = inteiro.replace(/\D/g, "").length + (inteiro.includes(".") ? 0.5 : 0);
  return (
    <span className="v-etiqueta" style={{ "--casas": casas } as CSSProperties}>
      <span className="v-oculto">{formatarMoeda(valor)}</span>
      <span className="v-etiqueta-num" aria-hidden="true">
        <small>R$</small>
        {inteiro}
        <small>,{centavos}</small>
      </span>
    </span>
  );
}

export function PrecoAntigo({ oferta }: { oferta: OfertaVitrine }) {
  if (!oferta.precoAntigo || oferta.preco <= 0) return null;
  return (
    <span className="v-preco-antigo">
      <span className="v-oculto">preço anterior </span>
      <s>{formatarMoeda(oferta.precoAntigo)}</s>
    </span>
  );
}

/** Etiqueta com furo, como a do logo. */
export function Desconto({ pct }: { pct: number }) {
  if (pct <= 0) return null;
  return (
    <span className="v-desconto">
      <span className="v-oculto">desconto de </span>
      {pct}%<span aria-hidden="true"> off</span>
    </span>
  );
}

export function MenorPreco() {
  return (
    <p className="v-menor">
      <TrendingDown aria-hidden="true" />
      Menor preço registrado
    </p>
  );
}

export const linkDaOferta = (id: string) => ({
  href: `/ir/${id}`,
  target: "_blank",
  rel: "noreferrer nofollow sponsored",
});

/** O link do titulo cobre o cartao inteiro; so o botao de copiar cupom fica por cima dele. */
export function CartaoOferta({ oferta, grande }: { oferta: OfertaVitrine; grande?: boolean }) {
  return (
    <li className={`v-oferta${grande ? " v-oferta-grande" : ""}`}>
      <div className="v-oferta-foto">
        <Foto oferta={oferta} />
        <Desconto pct={oferta.desconto} />
        <span className="v-ir" aria-hidden="true">
          <ArrowUpRight />
        </span>
        {oferta.cupom && <BotaoCopiar codigo={oferta.cupom} />}
      </div>
      <div className="v-oferta-corpo">
        <h3>
          <a className="v-link-cartao" {...linkDaOferta(oferta.id)}>
            {oferta.titulo}
          </a>
        </h3>
        <p className="v-oferta-preco">
          <PrecoEtiqueta valor={oferta.preco} />
          <PrecoAntigo oferta={oferta} />
        </p>
        {oferta.menorPreco && <MenorPreco />}
        <p className="v-meta">
          {oferta.lojaNome}, {oferta.quando}
        </p>
      </div>
    </li>
  );
}
