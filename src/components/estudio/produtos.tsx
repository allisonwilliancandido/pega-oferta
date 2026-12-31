"use client";

import { useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { Gaveta } from "@/components/ui/gaveta";
import { CATEGORIAS } from "@/lib/estudio/dados";
import { LOJAS, api, brl, mensagemErro, type OfertaEstudio } from "./comum";

/** Produtos que as fontes trouxeram: um clique leva foto, nome e preco para a arte. */
export function GavetaProdutos({
  aberta,
  categoria,
  aoFechar,
  aoEscolher,
}: {
  aberta: boolean;
  categoria: number;
  aoFechar: () => void;
  aoEscolher: (o: OfertaEstudio) => Promise<void>;
}) {
  const [busca, setBusca] = useState("");
  const [loja, setLoja] = useState("");
  const [soCategoria, setSoCategoria] = useState(true);
  const [pagina, setPagina] = useState(0);
  const [ofertas, setOfertas] = useState<OfertaEstudio[]>([]);
  const [temMais, setTemMais] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [usando, setUsando] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!aberta) return;
    let vale = true;
    setCarregando(true);
    setErro("");
    const t = setTimeout(
      async () => {
        const p = new URLSearchParams({ q: busca, loja, pagina: String(pagina) });
        if (soCategoria) p.set("categoria", String(categoria));
        try {
          const d = await api<{ ofertas: OfertaEstudio[]; tem_mais: boolean }>(`/api/estudio/ofertas?${p}`);
          if (!vale) return;
          setOfertas((a) => (pagina ? [...a, ...d.ofertas] : d.ofertas));
          setTemMais(d.tem_mais);
        } catch (e) {
          if (vale) setErro(mensagemErro(e));
        } finally {
          if (vale) setCarregando(false);
        }
      },
      busca ? 300 : 0
    );
    return () => {
      vale = false;
      clearTimeout(t);
    };
  }, [aberta, busca, loja, soCategoria, categoria, pagina]);

  async function escolher(o: OfertaEstudio) {
    setUsando(o.id);
    setErro("");
    try {
      await aoEscolher(o);
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setUsando("");
    }
  }

  return (
    <Gaveta
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Produtos encontrados"
      subtitulo="Escolha um produto: a foto, o nome e o preço vão direto para a arte."
    >
      <div className="mb-4 space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-tinta-3" />
          <input
            type="search"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              setPagina(0);
            }}
            placeholder="Buscar produto..."
            aria-label="Buscar produto"
            className="campo !pl-10"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={loja}
            onChange={(e) => {
              setLoja(e.target.value);
              setPagina(0);
            }}
            aria-label="Filtrar por loja"
            className="campo !min-h-[36px] !w-auto !py-1 text-xs"
          >
            <option value="">Todas as lojas</option>
            {Object.entries(LOJAS).map(([id, nome]) => (
              <option key={id} value={id}>
                {nome}
              </option>
            ))}
          </select>
          {categoria > 0 && (
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-tinta-2">
              <input
                type="checkbox"
                checked={soCategoria}
                onChange={(e) => {
                  setSoCategoria(e.target.checked);
                  setPagina(0);
                }}
                className="h-4 w-4"
              />
              Só de {CATEGORIAS[categoria].n}
            </label>
          )}
        </div>
      </div>

      {erro && (
        <p role="alert" className="mb-4 rounded-[12px] bg-erro-suave px-3.5 py-2.5 text-xs font-semibold text-erro">
          {erro}
        </p>
      )}

      <ul className="grid grid-cols-2 gap-3">
        {ofertas.map((o) => (
          <li key={o.id}>
            <button
              type="button"
              onClick={() => escolher(o)}
              disabled={Boolean(usando)}
              className="flex h-full w-full flex-col overflow-hidden rounded-[14px] border border-linha bg-superficie text-left transition hover:border-fogo disabled:opacity-60"
            >
              <span className="relative block aspect-square w-full bg-white">
                <img src={o.imagem_url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-contain p-2" />
                {usando === o.id && (
                  <span className="absolute inset-0 grid place-items-center bg-white/70">
                    <Loader2 className="h-6 w-6 animate-spin text-[#351641]" />
                  </span>
                )}
              </span>
              <span className="flex flex-1 flex-col gap-1 p-3">
                <span className="line-clamp-2 text-xs font-semibold leading-snug text-tinta">{o.titulo}</span>
                <span className="mt-auto flex flex-wrap items-baseline gap-x-1.5">
                  <span className="num text-sm font-bold text-tinta">{o.preco > 0 ? brl(o.preco) : "Sem preço"}</span>
                  {o.preco_antigo && o.preco_antigo > o.preco ? (
                    <span className="num text-[11px] text-tinta-3 line-through">{brl(o.preco_antigo)}</span>
                  ) : null}
                </span>
                <span className="text-[11px] text-tinta-3">
                  {LOJAS[o.loja] || "Outra loja"}
                  {o.expirada ? " · oferta antiga, confira o preço" : ""}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {!carregando && !ofertas.length && !erro && (
        <p className="py-10 text-center text-sm text-tinta-3">
          {soCategoria && categoria > 0
            ? `Nenhum produto de ${CATEGORIAS[categoria].n} com esse filtro. Desmarque a categoria para ver todos.`
            : "Nenhum produto com foto por aqui. Eles aparecem quando as fontes trazem ofertas."}
        </p>
      )}
      {carregando && <Loader2 className="mx-auto my-6 h-5 w-5 animate-spin text-tinta-3" />}
      {temMais && !carregando && (
        <button type="button" onClick={() => setPagina((p) => p + 1)} className="btn-secundario mt-4 w-full">
          Ver mais
        </button>
      )}
    </Gaveta>
  );
}
