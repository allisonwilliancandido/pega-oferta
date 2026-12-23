"use client";

import { useState } from "react";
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
          <p>Copie o código e cole no carrinho.</p>
        </div>
        <ul className="v-cupons">
          {cupons.map((c) => {
            const expirado = c.status === "expirado";
            const reportado = reportados.includes(c.id);
            return (
              <li key={c.id} className="v-cupom">
                <div className="v-cupom-loja">
                  <LogoLoja loja={c.loja} nome={c.lojaNome} />
                </div>
                <p className="v-cupom-texto">{c.descricao || `Cupom para ${c.lojaNome}`}</p>
                {c.validade && <p className="v-meta">Validade: {c.validade}</p>}
                {c.status !== "ativo" && (
                  <p className="v-cupom-aviso">
                    {expirado ? "Avisaram que expirou" : "Pode ter acabado"}
                  </p>
                )}
                <BotaoCopiar codigo={c.codigo} desativado={expirado} />
                <button
                  type="button"
                  className="v-reportar"
                  onClick={() => reportar(c.id)}
                  disabled={reportado || expirado}
                >
                  {reportado ? "Aviso enviado" : "Avisar que não funciona"}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
