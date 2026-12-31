"use client";

import { useState } from "react";
import { CalendarClock, Pause, Play, RotateCcw, Send, Trash2 } from "lucide-react";
import { REDES, api, dataHora, mensagemErro, textoRepetir, type ItemAgenda } from "./comum";

const SELO: Record<ItemAgenda["envios"][number]["status"], [string, string]> = {
  pendente: ["selo-alerta", "na fila"],
  enviando: ["selo-alerta", "enviando"],
  enviado: ["selo-ok", "publicado"],
  simulado: ["selo-info", "simulado"],
  erro: ["selo-erro", "não saiu"],
};

export function Agenda({
  itens,
  aoMudar,
  aoCriar,
  avisar,
}: {
  itens: ItemAgenda[] | null;
  aoMudar: (itens: ItemAgenda[]) => void;
  aoCriar: () => void;
  avisar: (texto: string) => void;
}) {
  const [ocupado, setOcupado] = useState("");

  async function fazer(id: string, acao: string) {
    if (acao === "apagar" && !confirm("Apagar este agendamento? O que já foi publicado continua no ar.")) return;
    setOcupado(id);
    try {
      const d =
        acao === "apagar"
          ? await api<{ agenda: ItemAgenda[] }>(`/api/estudio/agenda?id=${encodeURIComponent(id)}`, "DELETE")
          : await api<{ agenda: ItemAgenda[] }>("/api/estudio/agenda", "PATCH", { id, acao });
      aoMudar(d.agenda);
      if (acao === "agora" || acao === "tentar") avisar("Na fila! Sai em instantes.");
    } catch (e) {
      avisar(mensagemErro(e));
    } finally {
      setOcupado("");
    }
  }

  if (!itens) return <p className="py-12 text-center text-sm text-tinta-3">Carregando a agenda...</p>;
  if (!itens.length) {
    return (
      <div className="caixa p-12 text-center">
        <CalendarClock className="mx-auto h-8 w-8 text-fogo" />
        <p className="mt-3 text-[15px] font-semibold text-tinta">Nenhum post agendado.</p>
        <p className="mb-5 mt-1 text-sm text-tinta-3">Monte uma arte e clique em Publicar ou agendar.</p>
        <button type="button" onClick={aoCriar} className="btn-primario">
          Criar uma arte
        </button>
      </div>
    );
  }

  const botao = "inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-linha-forte px-3 text-xs font-semibold text-tinta transition hover:border-fogo disabled:opacity-50";
  return (
    <ul className="grade-paineis">
      {itens.map((a) => {
        const capa = a.feed || a.story;
        const esperando = a.envios.some((e) => e.status === "pendente" || e.status === "enviando");
        const comErro = a.envios.some((e) => e.status === "erro");
        // Mostra a ultima vez que saiu: uma linha por destino
        const recentes = a.envios.slice(0, Math.max(a.destinos.length, 1));
        return (
          <li key={a.id} className="caixa flex flex-col gap-5 p-5 sm:flex-row">
            <img
              src={`/api/fotos/${capa}`}
              alt=""
              className={`w-[104px] shrink-0 self-start rounded-[10px] ${a.feed ? "aspect-[4/5]" : "aspect-[9/16]"}`}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="mr-1 truncate text-[15px] font-bold text-tinta">{a.nome}</h3>
                {a.status === "pausado" && <span className="selo selo-alerta">pausado</span>}
                {a.repetir_horas > 0 && a.status !== "concluido" && <span className="selo">{textoRepetir(a.repetir_horas)}</span>}
              </div>
              <p className="mt-1 text-sm text-tinta-2">
                {a.status === "ativo"
                  ? `Próximo post: ${dataHora(a.proximo_em)}`
                  : a.status === "pausado"
                    ? "Não publica enquanto estiver pausado"
                    : esperando
                      ? "Saindo agora, um destino por vez"
                      : "Encerrado"}
                {a.termina_em && a.status !== "concluido" ? ` · até ${new Date(a.termina_em).toLocaleDateString("pt-BR")}` : ""}
              </p>
              <p className="mt-2 text-xs text-tinta-3">
                {a.destinos.map((d) => (d.rede === "whatsapp" ? d.nome : `${REDES[d.rede] || d.rede} ${d.nome} (${d.formato})`)).join(" · ")}
              </p>
              {recentes.length > 0 && (
                <ul className="mt-3 space-y-1.5 border-t border-linha pt-3">
                  {recentes.map((e) => (
                    <li key={e.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-tinta-2">
                      <span className={`selo ${SELO[e.status][0]}`}>{SELO[e.status][1]}</span>
                      <span className="font-semibold text-tinta">
                        {e.nome}
                        {e.rede === "instagram" ? ` (${e.formato})` : ""}
                      </span>
                      <span className="num text-tinta-3">{dataHora(e.atualizado_em)}</span>
                      {(e.status === "erro" || e.status === "pendente") && e.detalhe && (
                        <span className="w-full text-tinta-3">{e.detalhe.startsWith("Intervalo") ? "Esperando o intervalo entre os envios." : e.detalhe}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {a.status !== "pausado" && !esperando && (
                  <button type="button" className={botao} disabled={ocupado === a.id} onClick={() => fazer(a.id, "agora")}>
                    <Send className="h-3.5 w-3.5" /> Publicar agora
                  </button>
                )}
                {comErro && a.status !== "pausado" && (
                  <button type="button" className={botao} disabled={ocupado === a.id} onClick={() => fazer(a.id, "tentar")}>
                    <RotateCcw className="h-3.5 w-3.5" /> Tentar de novo o que não saiu
                  </button>
                )}
                {a.status === "ativo" && a.repetir_horas > 0 && (
                  <button type="button" className={botao} disabled={ocupado === a.id} onClick={() => fazer(a.id, "pausar")}>
                    <Pause className="h-3.5 w-3.5" /> Pausar
                  </button>
                )}
                {a.status === "pausado" && (
                  <button type="button" className={botao} disabled={ocupado === a.id} onClick={() => fazer(a.id, "retomar")}>
                    <Play className="h-3.5 w-3.5" /> Retomar
                  </button>
                )}
                <button type="button" className={`${botao} hover:!border-erro hover:text-erro`} disabled={ocupado === a.id} onClick={() => fazer(a.id, "apagar")}>
                  <Trash2 className="h-3.5 w-3.5" /> Apagar
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
