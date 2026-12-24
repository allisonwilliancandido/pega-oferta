"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import { BotaoCopiar } from "./botao-copiar";
import { Desconto, Foto, linkDaOferta, MenorPreco, PrecoAntigo, PrecoEtiqueta } from "./oferta";
import type { OfertaVitrine } from "./vitrine";

/**
 * Abertura: uma oferta por vez em tamanho de cartaz. Passa sozinha para a proxima (o tempo fica no CSS,
 * --v-tempo-palco), espera enquanto a pessoa olha ou mexe, e para de vez quando ela escolhe algo.
 */
export function Palco({ ofertas, children }: { ofertas: OfertaVitrine[]; children: ReactNode }) {
  const [ativa, setAtiva] = useState(0);
  const abas = useRef<Array<HTMLButtonElement | null>>([]);
  const oferta = ofertas[ativa];
  const varias = ofertas.length > 1;

  const palco = useRef<HTMLElement>(null);
  // null = sem troca automatica: antes do React assumir, ou para quem pediu menos movimento
  const [tocando, setTocando] = useState<boolean | null>(null);
  const [ponteiro, setPonteiro] = useState(false);
  const [teclado, setTeclado] = useState(false);
  const [aVista, setAVista] = useState(true);
  const emEspera = ponteiro || teclado || !aVista;

  useEffect(() => {
    const el = palco.current;
    if (!el || !varias || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setTocando(true);
    let naTela = true;
    const conferir = () => setAVista(naTela && !document.hidden);
    const observador = new IntersectionObserver(
      ([entrada]) => {
        naTela = Boolean(entrada?.isIntersecting);
        conferir();
      },
      { threshold: 0.4 }
    );
    observador.observe(el);
    document.addEventListener("visibilitychange", conferir);
    return () => {
      observador.disconnect();
      document.removeEventListener("visibilitychange", conferir);
    };
  }, [varias]);

  // Quem ja escolheu nao quer que a oferta saia da frente
  const parar = () => setTocando((t) => (t === null ? null : false));
  // O botao de pausar fica de fora: senao "continuar" pareceria nao funcionar com o mouse nele
  const foraDaPausa = (alvo: EventTarget) => !(alvo as Element).closest(".v-pausa");

  function aoTeclar(e: KeyboardEvent) {
    const n = ofertas.length;
    const destino = { ArrowRight: (ativa + 1) % n, ArrowLeft: (ativa + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    parar();
    setAtiva(destino);
    abas.current[destino]?.focus();
  }

  return (
    <section
      ref={palco}
      className={`v-palco${oferta ? "" : " v-palco-vazio"}`}
      // No toque, "over" vem com o dedo encostando e "leave" com ele saindo: a oferta nao troca no meio
      onPointerOver={(e) => setPonteiro(foraDaPausa(e.target))}
      onPointerLeave={() => setPonteiro(false)}
      onPointerCancel={() => setPonteiro(false)}
      onFocus={(e) => setTeclado(foraDaPausa(e.target) && e.target.matches(":focus-visible"))}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setTeclado(false);
      }}
    >
      <div className="v-palco-abertura">{children}</div>

      {oferta && (
        <>
          <div className="v-palco-fotos" aria-hidden="true">
            {ofertas.map((o, i) => (
              <div key={o.id} className="v-palco-foto" data-ativa={i === ativa}>
                <Foto oferta={o} prioridade={i === 0} />
              </div>
            ))}
          </div>

          {tocando !== null && (
            <button
              type="button"
              className="v-pausa"
              aria-label={tocando ? "Pausar a troca de ofertas" : "Continuar a troca de ofertas"}
              onClick={() => setTocando(!tocando)}
            >
              {tocando ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            </button>
          )}

          <div
            className="v-palco-texto"
            onClick={(e) => {
              if ((e.target as Element).closest("a, button")) parar();
            }}
            id="destaque"
            role={varias ? "tabpanel" : undefined}
            aria-labelledby={varias ? `destaque-${ativa}` : undefined}
          >
            {/* A chave refaz o bloco: cada troca entra com a transicao de @starting-style */}
            <article key={oferta.id} className="v-palco-oferta">
              <h2>{oferta.titulo}</h2>
              <p className="v-palco-meta">
                <Desconto pct={oferta.desconto} />
                <PrecoAntigo oferta={oferta} />
                <span>
                  {oferta.lojaNome}, {oferta.quando}
                </span>
              </p>
              <p className="v-palco-preco">
                <PrecoEtiqueta valor={oferta.preco} />
              </p>
              {oferta.menorPreco && <MenorPreco />}
              <div className="v-palco-acoes">
                <a className="v-botao" {...linkDaOferta(oferta.id)}>
                  Ver oferta na loja
                  <ArrowUpRight aria-hidden="true" />
                </a>
                {oferta.cupom && <BotaoCopiar codigo={oferta.cupom} />}
              </div>
            </article>
          </div>

          {varias && (
            <div
              className="v-trilho"
              role="tablist"
              aria-label="Ofertas em destaque"
              onKeyDown={aoTeclar}
              style={{ "--total": ofertas.length, "--ativa": ativa } as CSSProperties}
            >
              {ofertas.map((o, i) => (
                <button
                  key={o.id}
                  ref={(el) => {
                    abas.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`destaque-${i}`}
                  aria-controls="destaque"
                  aria-selected={i === ativa}
                  tabIndex={i === ativa ? 0 : -1}
                  aria-label={o.titulo}
                  className="v-trilho-item"
                  onClick={() => {
                    parar();
                    setAtiva(i);
                  }}
                >
                  <Foto oferta={o} />
                  <span className="v-trilho-texto">
                    <span className="v-trilho-titulo">{o.titulo}</span>
                    <PrecoEtiqueta valor={o.preco} />
                  </span>
                </button>
              ))}
              <span className="v-trilho-marca" aria-hidden="true">
                {/* A barra e o relogio: encheu, troca. A chave recomeca a contagem em cada oferta */}
                <span
                  key={ativa}
                  className="v-trilho-tempo"
                  data-tocando={tocando || undefined}
                  data-espera={emEspera || undefined}
                  onAnimationEnd={() => setAtiva((ativa + 1) % ofertas.length)}
                />
              </span>
            </div>
          )}
        </>
      )}
    </section>
  );
}
