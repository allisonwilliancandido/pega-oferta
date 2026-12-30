"use client";

import { useMemo, useRef, useState, type CSSProperties } from "react";
import { Flame, Search, X } from "lucide-react";
import { CartaoOferta } from "./oferta";
import { Cupons } from "./cupons";
import { Palco } from "./palco";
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
  /** Foto tirada por alguem, e nao produto em fundo branco. */
  fotoAmbiente: boolean;
  /** Tem resolucao para aparecer grande. */
  fotoGrande: boolean;
  /** Entre as mais novas: so essas abrem a pagina, em destaque. */
  recente: boolean;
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

/** Vagas da grade por vez. */
const POR_VEZ = 30;
const NO_PALCO = 5;
/** No maximo um cartao grande a cada tantos: mais que isso vira bagunca. */
const INTERVALO_GRANDE = 9;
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

/** Maiores descontos que tenham foto boa o bastante para o tamanho do palco. */
function escolherPalco(ofertas: OfertaVitrine[]) {
  const aceitas = ofertas.filter((o) => o.preco > 0 && o.desconto <= DESCONTO_MAXIMO_NO_TOPO);
  const porDesconto = [...aceitas].sort((a, b) => b.desconto - a.desconto);
  const nitidas = porDesconto.filter((o) => o.fotoGrande);
  if (nitidas.length > 0) return nitidas.slice(0, NO_PALCO);
  return (porDesconto.filter((o) => o.imagem).length ? porDesconto.filter((o) => o.imagem) : ofertas).slice(0, NO_PALCO);
}

/**
 * Monta a pagina da grade contando vagas: o cartao grande ocupa 4 (2x2). Assim a ultima linha fecha
 * em 5, 3 e 2 colunas antes do botao "Ver mais".
 */
function montarGrade(ofertas: OfertaVitrine[], vagas: number, comGrandes: boolean) {
  const itens: Array<{ oferta: OfertaVitrine; grande: boolean }> = [];
  let ocupadas = 0;
  let ultimo = -INTERVALO_GRANDE;
  for (const [i, oferta] of ofertas.entries()) {
    if (ocupadas >= vagas) break;
    // Precisa de pequenos depois dele para preencher as duas linhas ao lado
    const temVizinhos = Math.min(vagas - ocupadas - 4, ofertas.length - i - 1) >= 6;
    const grande = comGrandes && oferta.fotoGrande && temVizinhos && i - ultimo >= INTERVALO_GRANDE;
    if (grande) ultimo = i;
    ocupadas += grande ? 4 : 1;
    itens.push({ oferta, grande });
  }
  return itens;
}

export function Vitrine({
  fontes,
  marca,
  ofertas,
  cupons,
}: {
  /** Classes que definem --fonte-cartaz e --fonte-texto. */
  fontes: string;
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
  const palco = useMemo(() => escolherPalco(ofertas.filter((o) => o.recente)), [ofertas]);
  const lista = useRef<HTMLElement>(null);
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

  // Sem nenhum filtro, o que esta no palco nao se repete logo abaixo
  const semFiltro = !buscando && !loja && !soCupom && ordem === "recentes";
  const semRepetir = semFiltro && ofertas.length > palco.length;
  const mostradas = semRepetir ? filtradas.filter((o) => !palco.includes(o)) : filtradas;
  const naTela = montarGrade(mostradas, visiveis, semFiltro);
  const restantes = mostradas.length - naTela.length;

  /** Troca de filtro no meio da lista: volta ao comeco dela, senao a pessoa ve o fim do resultado. */
  function aoFiltrar() {
    setVisiveis(POR_VEZ);
    const el = lista.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView();
  }

  function limpar() {
    setBusca("");
    setLoja("");
    setSoCupom(false);
    setVisiveis(POR_VEZ);
  }

  return (
    <div
      className={`vitrine ${fontes}`}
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
          <Palco ofertas={palco}>
            <h1>{tituloDaPagina(lojas)}</h1>
            <p>{marca.subtitulo}</p>
          </Palco>
        )}

        {!buscando && <Cupons iniciais={cupons} />}

        <section className="v-secao" id="ofertas" ref={lista}>
          <div className="v-larg">
            {ofertas.length === 0 ? (
              <div className="v-vazio">
                <h2>Nenhuma oferta publicada ainda</h2>
                <p>As próximas ofertas aparecem aqui assim que forem enviadas.</p>
              </div>
            ) : (
              <>
                <div className="v-secao-topo">
                  <h2>{buscando ? "Resultado da busca" : semRepetir ? "Mais ofertas" : "Ofertas"}</h2>
                  <p aria-live="polite">
                    {plural(mostradas.length, "oferta", "ofertas")}
                    {semFiltro && `, a última publicada ${ofertas[0]!.quando}`}
                  </p>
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
                          aoFiltrar();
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
                            aoFiltrar();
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
                            aoFiltrar();
                          }}
                        />
                        Com cupom
                      </label>
                    )}
                    <label className="v-ordem">
                      <span>Ordenar</span>
                      <select value={ordem} onChange={(e) => {
                          setOrdem(e.target.value as Ordem);
                          aoFiltrar();
                        }}>
                        <option value="recentes">Mais recentes</option>
                        <option value="desconto">Maior desconto</option>
                        <option value="preco">Menor preço</option>
                      </select>
                    </label>
                  </div>
                </div>

                {mostradas.length === 0 ? (
                  <div className="v-vazio">
                    <h3>Nenhuma oferta com esse filtro</h3>
                    <p>Tente outra palavra ou veja a lista completa.</p>
                    <button type="button" className="v-botao" onClick={limpar}>
                      Ver todas as ofertas
                    </button>
                  </div>
                ) : (
                  <ul className="v-grade">
                    {naTela.map(({ oferta, grande }) => (
                      <CartaoOferta key={oferta.id} oferta={oferta} grande={grande} />
                    ))}
                  </ul>
                )}

                {restantes > 0 && (
                  <div className="v-mais">
                    <button
                      type="button"
                      className="v-botao v-botao-claro"
                      onClick={() => setVisiveis((v) => v + POR_VEZ)}
                    >
                      Ver mais ofertas ({restantes})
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
