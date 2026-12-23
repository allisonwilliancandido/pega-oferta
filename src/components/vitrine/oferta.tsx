"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, TrendingDown } from "lucide-react";
import { BotaoCopiar } from "./botao-copiar";
import { LogoLoja } from "./logo-loja";
import type { OfertaVitrine } from "./vitrine";

// Copia local: "@/lib/afiliado" usa node:crypto e nao entra no navegador
const formatoMoeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const formatarMoeda = (valor: number) => formatoMoeda.format(valor);

/** Foto do produto inteira. Sem foto, ou se a loja recusar a imagem, entra o logo da loja. */
function Foto({ oferta, prioridade }: { oferta: OfertaVitrine; prioridade?: boolean }) {
  const [falhou, setFalhou] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  // A imagem pode falhar antes do React assumir a pagina, e ai o onError nao dispara
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setFalhou(true);
  }, []);

  return (
    <span className="v-foto">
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

function Preco({ oferta }: { oferta: OfertaVitrine }) {
  if (oferta.preco <= 0) return <p className="v-preco v-preco-loja">Preço na loja</p>;
  return (
    <div className="v-precos">
      {oferta.precoAntigo && (
        <p className="v-preco-antigo">
          <span className="v-oculto">De </span>
          <s>{formatarMoeda(oferta.precoAntigo)}</s>
        </p>
      )}
      <p className="v-preco">
        {oferta.precoAntigo && <span className="v-oculto">por </span>}
        {formatarMoeda(oferta.preco)}
        {oferta.desconto > 0 && (
          <span className="v-desconto">
            <span className="v-oculto">desconto de </span>
            {oferta.desconto}%<span aria-hidden="true"> off</span>
          </span>
        )}
      </p>
    </div>
  );
}

/** O link cobre o cartao inteiro; so o botao de copiar cupom fica por cima dele. */
function LinkOferta({ oferta }: { oferta: OfertaVitrine }) {
  return (
    <a
      className="v-link-cartao"
      href={`/ir/${oferta.id}`}
      target="_blank"
      rel="noreferrer nofollow sponsored"
    >
      {oferta.titulo}
    </a>
  );
}

function MenorPreco() {
  return (
    <p className="v-menor">
      <TrendingDown aria-hidden="true" />
      Menor preço registrado
    </p>
  );
}

export function OfertaDestaque({ oferta }: { oferta: OfertaVitrine }) {
  return (
    <article className="v-destaque v-cartao">
      <Foto oferta={oferta} prioridade />
      <div className="v-destaque-corpo">
        <p className="v-destaque-rotulo">
          {oferta.desconto > 0 ? "Maior desconto entre as recentes" : "Oferta mais recente"}
        </p>
        <h2>
          <LinkOferta oferta={oferta} />
        </h2>
        <p className="v-meta">
          {oferta.lojaNome}, {oferta.quando}
        </p>
        <div className="v-destaque-compra">
          <Preco oferta={oferta} />
          {oferta.menorPreco && <MenorPreco />}
          {oferta.cupom && <BotaoCopiar codigo={oferta.cupom} />}
          <span className="v-botao" aria-hidden="true">
            Ver oferta na loja
            <ArrowUpRight />
          </span>
        </div>
      </div>
    </article>
  );
}

export function OfertaLinha({ oferta }: { oferta: OfertaVitrine }) {
  return (
    <li className="v-linha v-cartao">
      <Foto oferta={oferta} />
      <div>
        <h3>
          <LinkOferta oferta={oferta} />
        </h3>
        <Preco oferta={oferta} />
      </div>
    </li>
  );
}

export function CartaoOferta({ oferta }: { oferta: OfertaVitrine }) {
  return (
    <li className="v-oferta v-cartao">
      <Foto oferta={oferta} />
      <div className="v-oferta-corpo">
        <p className="v-meta">
          {oferta.lojaNome}, {oferta.quando}
        </p>
        <h3>
          <LinkOferta oferta={oferta} />
        </h3>
        <div className="v-oferta-pe">
          <Preco oferta={oferta} />
          {oferta.menorPreco && <MenorPreco />}
          {oferta.cupom && <BotaoCopiar codigo={oferta.cupom} />}
        </div>
      </div>
    </li>
  );
}
