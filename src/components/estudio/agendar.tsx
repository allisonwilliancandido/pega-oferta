"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, Loader2, Repeat, Send } from "lucide-react";
import { Gaveta } from "@/components/ui/gaveta";
import type { Formato } from "@/lib/estudio/motor";
import { ehConvite } from "@/lib/estudio/regras";
import { semMarcacao } from "@/lib/texto-redes";
import { REDES, REPETIR, api, mensagemErro, type ItemAgenda, type OfertaEstudio } from "./comum";
import { gerarBase64, gerarSvg, type Arte } from "./render";

interface Destino {
  id: string;
  nome: string;
  rede: string;
  avatar: string;
}
interface Opcoes {
  destinos: Destino[];
  convites: Array<{ nome: string; url: string }>;
  modo_teste: boolean;
  horario_inicio: string;
  horario_fim: string;
}

const LEMBRAR = "pega-oferta:estudio-destinos";
const chave = (id: string, f: Formato) => `${id}|${f}`;

/** Valor de <input type="datetime-local"> no horario da pessoa. */
function paraCampo(d: Date) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function foraDoHorario(hhmm: string, ini: string, fim: string) {
  if (ini === fim) return false;
  return ini < fim ? hhmm < ini || hhmm >= fim : hhmm < ini && hhmm >= fim;
}

function Marcar({ ligado, aoMudar, children }: { ligado: boolean; aoMudar: () => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-[12px] border border-linha px-3.5 py-2.5 text-sm font-medium text-tinta transition hover:border-linha-forte has-[:checked]:border-fogo has-[:checked]:bg-fogo-suave">
      <input type="checkbox" checked={ligado} onChange={aoMudar} className="h-4 w-4 shrink-0" />
      {children}
    </label>
  );
}

export function GavetaAgendar({
  arte,
  nome,
  oferta,
  aoFechar,
  aoAgendar,
}: {
  /** null = fechada. */
  arte: Arte | null;
  nome: string;
  oferta: OfertaEstudio | null;
  aoFechar: () => void;
  aoAgendar: (agenda: ItemAgenda[], texto: string) => void;
}) {
  const [opcoes, setOpcoes] = useState<Opcoes | null>(null);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [legenda, setLegenda] = useState("");
  const [social, setSocial] = useState("");
  const [agora, setAgora] = useState(false);
  const [quando, setQuando] = useState("");
  const [repetir, setRepetir] = useState(0);
  const [parar, setParar] = useState("");
  const [previas, setPrevias] = useState<Partial<Record<Formato, string>>>({});
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const aberta = Boolean(arte);
  const formato = arte?.formato ?? "feed";

  useEffect(() => {
    if (!arte) return;
    let vale = true;
    setErro("");
    setOpcoes(null);
    const convite = ehConvite(arte.layout);
    const texto = convite ? `*${arte.estado.title} ${arte.estado.line}*\n\n${[arte.estado.a, arte.estado.b].filter(Boolean).join(" ")}` : oferta?.mensagem || "";
    setLegenda(texto);
    setSocial(semMarcacao(texto).replace(/`/g, ""));
    setAgora(false);
    setRepetir(0);
    setParar("");
    const prox = new Date(Date.now() + 3_600_000);
    prox.setMinutes(0, 0, 0);
    setQuando(paraCampo(prox));
    api<Opcoes>("/api/estudio/agenda?destinos=1")
      .then((d) => {
        if (!vale) return;
        setOpcoes(d);
        // Os mesmos lugares da ultima vez. No Instagram, o formato que esta aberto na tela.
        let salvos: string[] = [];
        try {
          salvos = JSON.parse(localStorage.getItem(LEMBRAR) || "[]");
        } catch {
          /* sem storage */
        }
        setMarcados(new Set(d.destinos.filter((x) => salvos.includes(x.id)).map((x) => chave(x.id, arte.formato))));
      })
      .catch((e) => vale && setErro(mensagemErro(e)));

    const urls: string[] = [];
    for (const f of ["feed", "story"] as const) {
      gerarSvg({ ...arte, formato: f })
        .then((svg) => {
          if (!vale) return;
          const u = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
          urls.push(u);
          setPrevias((p) => ({ ...p, [f]: u }));
        })
        .catch(() => {});
    }
    return () => {
      vale = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
      setPrevias({});
    };
  }, [arte, oferta]);

  const destinos = opcoes?.destinos ?? [];
  const grupos = destinos.filter((d) => d.rede === "whatsapp");
  const instagram = destinos.filter((d) => d.rede === "instagram");
  const outras = destinos.filter((d) => d.rede !== "whatsapp" && d.rede !== "instagram");
  const escolhidos = useMemo(
    () => (opcoes?.destinos ?? []).flatMap((d) => (["feed", "story"] as const).filter((f) => marcados.has(chave(d.id, f))).map((f) => ({ ...d, formato: f }))),
    [opcoes, marcados]
  );
  const temGrupo = escolhidos.some((d) => d.rede === "whatsapp");
  // Story nao mostra legenda
  const temSocial = escolhidos.some((d) => d.rede !== "whatsapp" && !(d.rede === "instagram" && d.formato === "story"));

  function alternar(id: string, f: Formato) {
    setMarcados((s) => {
      const n = new Set(s);
      if (!n.delete(chave(id, f))) n.add(chave(id, f));
      return n;
    });
  }
  function todosGrupos() {
    const todos = grupos.every((g) => marcados.has(chave(g.id, formato)));
    setMarcados((s) => {
      const n = new Set(s);
      for (const g of grupos) {
        if (todos) n.delete(chave(g.id, formato));
        else n.add(chave(g.id, formato));
      }
      return n;
    });
  }

  const hora = agora ? paraCampo(new Date()).slice(11) : quando.slice(11);
  const avisos: string[] = [];
  if (opcoes?.modo_teste) avisos.push("O modo teste está ligado: o post vai aparecer como simulado e não sai de verdade.");
  if (opcoes && hora && foraDoHorario(hora, opcoes.horario_inicio, opcoes.horario_fim)) {
    avisos.push(`Esse horário está fora da sua janela de envio (${opcoes.horario_inicio} às ${opcoes.horario_fim}). O post espera a janela abrir.`);
  }
  if (repetir > 0 && oferta) avisos.push("O preço fica fixo na arte. Se a oferta mudar, pause a repetição na aba Agenda.");

  async function confirmar() {
    if (!arte) return;
    setErro("");
    if (!escolhidos.length) return setErro("Escolha pelo menos um lugar para publicar.");
    if (!agora && !quando) return setErro("Escolha o dia e a hora.");
    setEnviando(true);
    try {
      const artes: Partial<Record<Formato, string>> = {};
      for (const f of new Set(escolhidos.map((d) => d.formato))) artes[f] = await gerarBase64({ ...arte, formato: f });
      const d = await api<{ agenda: ItemAgenda[] }>("/api/estudio/agenda", "POST", {
        nome,
        artes,
        destinos: escolhidos.map(({ id, formato: f }) => ({ id, formato: f })),
        legenda,
        legenda_social: social,
        oferta_id: oferta?.id || "",
        quando: agora ? null : new Date(quando).toISOString(),
        repetir_horas: repetir,
        termina_em: repetir && parar ? new Date(`${parar}T23:59:59`).toISOString() : null,
      });
      try {
        localStorage.setItem(LEMBRAR, JSON.stringify([...new Set(escolhidos.map((x) => x.id))]));
      } catch {
        /* sem storage */
      }
      aoAgendar(d.agenda, agora ? "Na fila! O post sai em instantes, um destino por vez." : "Post agendado.");
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setEnviando(false);
    }
  }

  const rotulo = "mb-2 text-sm font-bold text-tinta";

  return (
    <Gaveta aberta={aberta} aoFechar={aoFechar} titulo="Publicar ou agendar" subtitulo="Escolha onde e quando. O Estúdio gera o tamanho certo para cada lugar.">
      <div className="space-y-6">
        <div className="flex items-end justify-center gap-4 rounded-[14px] bg-rebaixo p-4">
          {(["feed", "story"] as const).map((f) => {
            const usada = escolhidos.some((d) => d.formato === f);
            return (
              <figure key={f} className={`text-center transition-opacity ${usada ? "" : "opacity-40"}`}>
                <span className={`block w-[104px] overflow-hidden rounded-[8px] bg-superficie ${f === "feed" ? "aspect-[4/5]" : "aspect-[9/16]"}`}>
                  {previas[f] && <img src={previas[f]} alt={`Prévia do ${f}`} className="h-full w-full" />}
                </span>
                <figcaption className="mt-1.5 text-xs font-semibold text-tinta-2">{f === "feed" ? "Feed" : "Story"}</figcaption>
              </figure>
            );
          })}
        </div>

        <section>
          <h3 className={rotulo}>Onde publicar</h3>
          {!opcoes && !erro && <Loader2 className="h-5 w-5 animate-spin text-tinta-3" />}
          {opcoes && !destinos.length && (
            <p className="rounded-[12px] bg-rebaixo p-4 text-sm text-tinta-2">
              Nenhum destino conectado. Escolha os grupos em{" "}
              <Link href="/fila" className="font-semibold text-fogo underline">
                Esteira &amp; Fila
              </Link>{" "}
              e o Instagram em{" "}
              <Link href="/redes" className="font-semibold text-fogo underline">
                Outras Redes
              </Link>
              .
            </p>
          )}
          <div className="space-y-4">
            {instagram.map((d) => (
              <div key={d.id}>
                <p className="mb-1.5 text-xs font-semibold text-tinta-2">Instagram · {d.nome}</p>
                <div className="grid grid-cols-2 gap-2">
                  {(["feed", "story"] as const).map((f) => (
                    <Marcar key={f} ligado={marcados.has(chave(d.id, f))} aoMudar={() => alternar(d.id, f)}>
                      {f === "feed" ? "Feed" : "Story"}
                    </Marcar>
                  ))}
                </div>
              </div>
            ))}
            {grupos.length > 0 && (
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-tinta-2">Grupos do WhatsApp (recebem o {formato})</p>
                  <button type="button" onClick={todosGrupos} className="text-xs font-semibold text-fogo hover:underline">
                    {grupos.every((g) => marcados.has(chave(g.id, formato))) ? "Desmarcar todos" : "Marcar todos"}
                  </button>
                </div>
                <div className="max-h-[260px] space-y-2 overflow-y-auto">
                  {grupos.map((d) => (
                    <Marcar key={d.id} ligado={marcados.has(chave(d.id, formato))} aoMudar={() => alternar(d.id, formato)}>
                      <span className="truncate">{d.nome}</span>
                    </Marcar>
                  ))}
                </div>
              </div>
            )}
            {outras.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-semibold text-tinta-2">Outras redes (recebem o {formato})</p>
                <div className="space-y-2">
                  {outras.map((d) => (
                    <Marcar key={d.id} ligado={marcados.has(chave(d.id, formato))} aoMudar={() => alternar(d.id, formato)}>
                      <span className="truncate">
                        {REDES[d.rede] || d.rede} · {d.nome}
                      </span>
                    </Marcar>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {temGrupo && (
          <label className="block">
            <span className={`block ${rotulo}`}>Mensagem nos grupos</span>
            <textarea rows={7} value={legenda} maxLength={3000} onChange={(e) => setLegenda(e.target.value)} placeholder="Escreva o texto e cole o link que vai junto com a arte" className="campo" />
          </label>
        )}
        {temSocial && (
          <label className="block">
            <span className={`block ${rotulo}`}>Legenda nas redes</span>
            <textarea rows={5} value={social} maxLength={2200} onChange={(e) => setSocial(e.target.value)} placeholder="Legenda do post" className="campo" />
            {oferta && instagram.length > 0 && (
              <span className="mt-1.5 block text-xs text-tinta-3">No Instagram, o link da oferta sai como “link na bio”, porque lá o link da legenda não abre.</span>
            )}
          </label>
        )}
        {arte && ehConvite(arte.layout) && (temGrupo || temSocial) && opcoes && opcoes.convites.length > 0 && (
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-tinta-2">Colocar no texto o link de entrada do grupo</span>
            <select
              value=""
              onChange={(e) => {
                const url = e.target.value;
                if (!url) return;
                setLegenda((t) => `${t.trimEnd()}\n\n👉 ${url}`);
                setSocial((t) => `${t.trimEnd()}\n\n👉 ${url}`);
              }}
              className="campo"
            >
              <option value="">Escolher grupo...</option>
              {opcoes.convites.map((c) => (
                <option key={c.url} value={c.url}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
        )}

        <section>
          <h3 className={rotulo}>Quando</h3>
          <div className="mb-3 grid grid-cols-2 gap-2" role="group" aria-label="Quando publicar">
            {[false, true].map((v) => (
              <button
                key={String(v)}
                type="button"
                aria-pressed={agora === v}
                onClick={() => setAgora(v)}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] border text-sm font-semibold transition ${
                  agora === v ? "border-fogo bg-fogo-suave text-tinta" : "border-linha text-tinta-2 hover:border-linha-forte"
                }`}
              >
                {v ? <Send className="h-4 w-4" /> : <CalendarClock className="h-4 w-4" />}
                {v ? "Agora" : "Marcar horário"}
              </button>
            ))}
          </div>
          {!agora && (
            <input type="datetime-local" value={quando} min={paraCampo(new Date())} onChange={(e) => setQuando(e.target.value)} aria-label="Dia e hora do post" className="campo mb-3" />
          )}
          <div className={`grid gap-3 ${repetir ? "grid-cols-2" : ""}`}>
            <label className="block text-xs font-semibold text-tinta-2">
              <span className="mb-1.5 flex items-center gap-1.5">
                <Repeat className="h-3.5 w-3.5" /> Repetir
              </span>
              <select value={repetir} onChange={(e) => setRepetir(Number(e.target.value))} className="campo">
                {REPETIR.map(([h, t]) => (
                  <option key={h} value={h}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            {repetir > 0 && (
              <label className="block text-xs font-semibold text-tinta-2">
                <span className="mb-1.5 block">Parar em (opcional)</span>
                <input type="date" value={parar} min={quando.slice(0, 10)} onChange={(e) => setParar(e.target.value)} className="campo" />
              </label>
            )}
          </div>
        </section>

        {avisos.length > 0 && (
          <ul className="space-y-2 rounded-[12px] bg-alerta-suave p-4 text-xs font-medium text-alerta">
            {avisos.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        )}
        {erro && (
          <p role="alert" className="rounded-[12px] bg-erro-suave p-4 text-xs font-semibold text-erro">
            {erro}
          </p>
        )}
        <button type="button" onClick={confirmar} disabled={enviando || !opcoes} className="btn-primario w-full">
          {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : agora ? <Send className="h-4 w-4" /> : <CalendarClock className="h-4 w-4" />}
          {enviando ? "Gerando a arte..." : agora ? "Publicar agora" : "Agendar post"}
        </button>
      </div>
    </Gaveta>
  );
}
