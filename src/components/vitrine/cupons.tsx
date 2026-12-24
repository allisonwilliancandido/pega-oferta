"use client";

import { useState, type CSSProperties } from "react";
import { BotaoCopiar } from "./botao-copiar";
import { LogoLoja } from "./logo-loja";
import type { CupomVitrine } from "./vitrine";

export function Cupons({ iniciais }: { iniciais: CupomVitrine[] }) {
  const [cupons, setCupons] = useState(iniciais);
  const [reportados, setReportados] = useState<string[]>([]);

  if (cupons.length === 0) return null;

  async function reportar(id: string) {
    if (reportados.includes(id)) return;
    setReportados((r) => [...r, id]);
    try {
      const res = await fetch(`/api/cupons/${id}/reportar`, { method: "POST" });
      if (!res.ok) throw new Error(String(res.status));
      const { cupom } = (await res.json()) as { cupom?: { status: string } };
      if (cupom) {
        setCupons((lista) => lista.map((c) => (c.id === id ? { ...c, status: cupom.status } : c)));
      }
    } catch {
      // Nao chegou ao servidor: libera para a pessoa tentar de novo
      setReportados((r) => r.filter((x) => x !== id));
    }
  }

  return (
    <section className="v-secao v-secao-cupons" id="cupons">
      <div className="v-larg">
        <div className="v-secao-topo">
          <h2>Cupons para usar na loja</h2>
          <p>Toque para copiar e cole no carrinho da loja.</p>
        </div>
        <ul
          className="v-cupons"
          // 5 ou 6 em tres colunas: em quatro sobraria um sozinho na segunda linha
          style={{ "--colunas": cupons.length === 5 || cupons.length === 6 ? 3 : 4 } as CSSProperties}
        >
          {cupons.map((c) => {
            const expirado = c.status === "expirado";
            const reportado = reportados.includes(c.id);
            return (
              <li key={c.id} className="v-cupom" data-expirado={expirado || undefined}>
                <div className="v-cupom-corpo">
                  <div className="v-cupom-topo">
                    <span className="v-cupom-loja">
                      <LogoLoja loja={c.loja} nome={c.loja === "outra" ? "Outra loja" : c.lojaNome} />
                    </span>
                    <button
                      type="button"
                      className="v-reportar"
                      aria-label={`Avisar que o cupom ${c.codigo} não funciona`}
                      onClick={() => reportar(c.id)}
                      disabled={reportado || expirado}
                    >
                      {reportado ? "Aviso enviado" : "Não funciona?"}
                    </button>
                  </div>
                  <p className="v-cupom-texto">
                    {c.descricao || (c.loja === "outra" ? "Cupom de loja parceira" : `Cupom para ${c.lojaNome}`)}
                  </p>
                  {c.validade && <p className="v-meta">Validade: {c.validade}</p>}
                  {c.status !== "ativo" && (
                    <p className="v-cupom-aviso">
                      {expirado ? "Avisaram que expirou" : "Pode ter acabado"}
                    </p>
                  )}
                </div>
                <BotaoCopiar codigo={c.codigo} desativado={expirado} />
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
