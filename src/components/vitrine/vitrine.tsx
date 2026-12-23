"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { Flame, Search, X } from "lucide-react";
import { CartaoOferta, OfertaDestaque, OfertaLinha } from "./oferta";
import { Cupons } from "./cupons";
import { LogoLoja, temLogo } from "./logo-loja";

export interface OfertaVitrine {
  id: string;
  titulo: string;
  loja: string;
  lojaNome: string;
  preco: number;
  precoAntigo: number | null;
  desconto: number;
  cupom: string;
  imagem: string;
  menorPreco: boolean;
  quando: string;
}

export interface CupomVitrine {
  id: string;
  codigo: string;
  loja: string;
  lojaNome: string;
  descricao: string;
  status: string;
  validade: string;
}

interface Marca {
  nome: string;
  subtitulo: string;
  arroba: string;
  logo: string;
  logoHorizontal: string;
  cores: { marca: string; texto: string; escura: string };
}

type Ordem = "recentes" | "desconto" | "preco";

const POR_VEZ = 24;
const RECENTES_NO_TOPO = 24;
/** Acima disso o "preco antigo" costuma ser inflado: a oferta fica na lista, mas nao abre a pagina. */
const DESCONTO_MAXIMO_NO_TOPO = 70;

const semAcento = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Lojas que tem oferta na pagina, da que tem mais para a que tem menos. */
function contarLojas(ofertas: OfertaVitrine[]) {
  const mapa = new Map<string, { loja: string; nome: string; total: number }>();
  for (const o of ofertas) {
    const item = mapa.get(o.loja) || { loja: o.loja, nome: o.lojaNome, total: 0 };
    item.total++;
    mapa.set(o.loja, item);
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total);
}

/** "na Shopee", "no Mercado Livre"; loja sem artigo conhecido sai com "na". Espaco fixo: o nome nao quebra no meio. */
const naLoja = (l: { loja: string; nome: string }) =>
  `${l.loja === "mercadolivre" || l.loja === "aliexpress" ? "no" : "na"} ${l.nome}`.replace(/ /g, "\u00a0");

function tituloDaPagina(lojas: ReturnType<typeof contarLojas>) {
  const nomes = lojas
    .filter((l) => l.loja !== "outra" && l.loja !== "awin")
    .slice(0, 3)
    .map(naLoja);
  if (nomes.length === 0) return "Ofertas e cupons com link direto da loja";
  return `Ofertas ${new Intl.ListFormat("pt-BR", { type: "conjunction" }).format(nomes)}`;
}

/** Maiores descontos entre as mais recentes: uma oferta velha nao fica presa no topo. */
function escolherTopo(ofertas: OfertaVitrine[]) {
  const recentes = ofertas.slice(0, RECENTES_NO_TOPO);
  const porDesconto = recentes
    .filter((o) => o.desconto > 0 && o.desconto <= DESCONTO_MAXIMO_NO_TOPO && o.preco > 0)
    .sort((a, b) => b.desconto - a.desconto);
  const destaque =
    porDesconto.find((o) => o.imagem) ||
    recentes.find((o) => o.imagem && o.desconto <= DESCONTO_MAXIMO_NO_TOPO) ||
    recentes[0] ||
    null;
  const outras = porDesconto.filter((o) => o.id !== destaque?.id).slice(0, 4);
  // Uma ou duas linhas soltas deixam o quadro vazio; elas ja estao na lista abaixo
  return { destaque, outras: outras.length >= 3 ? outras : [] };
}

export function Vitrine({
  marca,
  ofertas,
  cupons,
}: {
  marca: Marca;
  ofertas: OfertaVitrine[];
  cupons: CupomVitrine[];
}) {
  const [busca, setBusca] = useState("");
  const [loja, setLoja] = useState("");
  const [ordem, setOrdem] = useState<Ordem>("recentes");
  const [soCupom, setSoCupom] = useState(false);
  const [visiveis, setVisiveis] = useState(POR_VEZ);

  const lojas = useMemo(() => contarLojas(ofertas), [ofertas]);
  const { destaque, outras } = useMemo(() => escolherTopo(ofertas), [ofertas]);
  const temCupom = useMemo(() => ofertas.some((o) => o.cupom), [ofertas]);

  const termos = semAcento(busca).split(/\s+/).filter(Boolean);
  const buscando = termos.length > 0;

  const filtradas = ofertas.filter((o) => {
    if (loja && o.loja !== loja) return false;
    if (soCupom && !o.cupom) return false;
    const texto = semAcento(`${o.titulo} ${o.lojaNome}`);
    return termos.every((t) => texto.includes(t));
  });
  if (ordem === "desconto") filtradas.sort((a, b) => b.desconto - a.desconto);
  // Sem preco conhecido vai para o fim, nao para o comeco
  if (ordem === "preco") filtradas.sort((a, b) => (a.preco || Infinity) - (b.preco || Infinity));

  function limpar() {
    setBusca("");
    setLoja("");
    setSoCupom(false);
    setVisiveis(POR_VEZ);
  }

  return (
    <div
      className="vitrine"
      style={
        {
          "--v-marca": marca.cores.marca,
          "--v-na-marca": marca.cores.texto,
          "--v-escura": marca.cores.escura,
        } as CSSProperties
      }
    >
      <a className="v-pular" href="#ofertas">
        Pular para as ofertas
      </a>

      <header className="v-topo">
        <div className="v-larg v-topo-linha">
          <a className="v-marca" href="/vitrine">
            {marca.logoHorizontal ? (
              <img src={marca.logoHorizontal} alt={marca.nome} className="v-marca-horizontal" />
            ) : marca.logo ? (
              <img src={marca.logo} alt="" className="v-marca-logo" />
            ) : (
              <span className="v-marca-logo v-marca-simbolo">
                <Flame aria-hidden="true" />
              </span>
            )}
            {!marca.logoHorizontal && <span className="v-marca-nome">{marca.nome}</span>}
          </a>

          {ofertas.length > 0 && (
            <div className="v-busca" role="search">
              <Search aria-hidden="true" />
              <input
                type="text"
                inputMode="search"
                enterKeyHint="search"
                aria-label="Buscar nas ofertas"
                placeholder="Buscar produto ou loja"
                value={busca}
                onChange={(e) => {
                  setBusca(e.target.value);
                  setVisiveis(POR_VEZ);
                  // Quem digita no meio da pagina veria a lista ja rolada
                  window.scrollTo({ top: 0 });
                }}
              />
              {busca && (
                <button type="button" onClick={() => setBusca("")} aria-label="Limpar busca">
                  <X aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          <nav className="v-nav" aria-label="Seções">
            {ofertas.length > 0 && <a href="#ofertas">Ofertas</a>}
            {cupons.length > 0 && !buscando && <a href="#cupons">Cupons</a>}
          </nav>
        </div>
      </header>

      <main>
        {/* Quem esta buscando quer o resultado: abertura e cupons saem da frente */}
        {!buscando && (
          <section className="v-abertura">
            <div className="v-larg">
              <div className="v-abertura-texto">
                <h1>{tituloDaPagina(lojas)}</h1>
                <div>
                  <p className="v-lead">{marca.subtitulo}</p>
                  {ofertas.length > 0 && (
                    <p className="v-fato">
                      {plural(ofertas.length, "oferta", "ofertas")}
                      {cupons.length > 0 && ` e ${plural(cupons.length, "cupom", "cupons")}`}. Última
                      publicada {ofertas[0]!.quando}.
                    </p>
                  )}
                </div>
              </div>

              {destaque && (
                <div className={`v-topofertas${outras.length ? "" : " v-topofertas-so"}`}>
                  <OfertaDestaque oferta={destaque} />
                  {outras.length > 0 && (
                    <div className="v-ranking">
                      <h2>Outros descontos altos</h2>
                      <ul>
                        {outras.map((o) => (
                          <OfertaLinha key={o.id} oferta={o} />
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {!buscando && <Cupons iniciais={cupons} />}

        <section className="v-secao" id="ofertas">
          <div className="v-larg">
            {ofertas.length === 0 ? (
              <div className="v-vazio">
                <h2>Nenhuma oferta publicada ainda</h2>
                <p>As próximas ofertas aparecem aqui assim que forem enviadas.</p>
              </div>
            ) : (
              <>
                <div className="v-secao-topo">
                  <h2>{buscando ? "Resultado da busca" : "Ofertas publicadas"}</h2>
                  <p aria-live="polite">{plural(filtradas.length, "oferta", "ofertas")}</p>
                </div>

                <div className="v-filtros">
                  {lojas.length > 1 && (
                    <div className="v-lojas" role="group" aria-label="Filtrar por loja">
                      <button
                        type="button"
                        className="v-chip"
                        aria-pressed={!loja}
                        onClick={() => {
                          setLoja("");
                          setVisiveis(POR_VEZ);
                        }}
                      >
                        Todas
                      </button>
                      {lojas.map((l) => (
                        <button
                          key={l.loja}
                          type="button"
                          className="v-chip"
                          aria-pressed={loja === l.loja}
                          aria-label={`${l.nome}, ${plural(l.total, "oferta", "ofertas")}`}
                          onClick={() => {
                            setLoja(loja === l.loja ? "" : l.loja);
                            setVisiveis(POR_VEZ);
                          }}
                        >
                          {temLogo(l.loja) ? <LogoLoja loja={l.loja} nome={l.nome} /> : l.nome}
                          <span className="v-chip-total">{l.total}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="v-ajustes">
                    {temCupom && (
                      <label className="v-marcar">
                        <input
                          type="checkbox"
                          checked={soCupom}
                          onChange={(e) => {
                            setSoCupom(e.target.checked);
                            setVisiveis(POR_VEZ);
                          }}
                        />
                        Com cupom
                      </label>
                    )}
                    <label className="v-ordem">
                      <span>Ordenar</span>
                      <select value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
                        <option value="recentes">Mais recentes</option>
                        <option value="desconto">Maior desconto</option>
                        <option value="preco">Menor preço</option>
                      </select>
                    </label>
                  </div>
                </div>

                {filtradas.length === 0 ? (
                  <div className="v-vazio">
                    <h3>Nenhuma oferta com esse filtro</h3>
                    <p>Tente outra palavra ou veja a lista completa.</p>
                    <button type="button" className="v-botao" onClick={limpar}>
                      Ver todas as ofertas
                    </button>
                  </div>
                ) : (
                  <ul className="v-grade">
                    {filtradas.slice(0, visiveis).map((o) => (
                      <CartaoOferta key={o.id} oferta={o} />
                    ))}
                  </ul>
                )}

                {filtradas.length > visiveis && (
                  <div className="v-mais">
                    <button
                      type="button"
                      className="v-botao v-botao-claro"
                      onClick={() => setVisiveis((v) => v + POR_VEZ)}
                    >
                      Ver mais {Math.min(POR_VEZ, filtradas.length - visiveis)} ofertas
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </main>

      <footer className="v-rodape">
        <div className="v-larg v-rodape-linha">
          <div>
            <p className="v-rodape-nome">
              {marca.nome}
              {marca.arroba && <span>{marca.arroba}</span>}
            </p>
            <a href="/">Entrar no painel</a>
          </div>
          <div className="v-rodape-avisos">
            <p>
              Os links desta página são de afiliado: se você comprar por eles, podemos receber uma
              comissão da loja, sem acréscimo no seu preço.
            </p>
            <p>
              Preço, estoque e cupom são definidos pela loja e podem mudar depois da publicação.
              Confira o valor antes de pagar. As marcas e logos pertencem aos seus donos.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
