"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, KeyRound, MessageCircle, RefreshCw, Send, Trash2 } from "lucide-react";
import { Interruptor, SeloRede, Vazio, botao, botaoForte, quando } from "./comum";

interface Conta { id: string; usuario: string; nome: string; ok: boolean }
interface Mensagem {
  message?: string;
  buttons?: Array<{ title: string; url: string }>;
  template?: { elements: Array<{ title: string; subtitle?: string; imageUrl?: string; buttons: Array<{ title: string; url: string }> }> };
}
interface EstadoDirect {
  chave: string; conta_id: string; conta_nome: string; ligado: boolean; ativo: boolean; comentarios: boolean; whatsapp: string;
  grupo_geral: string; grupo_geral_padrao: string; grupos: Array<{ jid: string; nome: string; digitado: string; pronto: boolean }>; numero_lido: string; convites_em: string; botao_avisar: boolean; botao_grupo: boolean; erro: string; conferido_em: string; teste_em: string;
  endereco: string; modo_teste: boolean; ultimo_codigo: string;
  numeros: { recebidas: number; respondidas: number; erros: number; pessoas: number; visitas: number };
  historico: Array<{ id: string; tipo: string; usuario: string; texto: string; no_story: boolean; status: string; resumo: string; codigo: string; criado_em: string }>;
  contas?: Conta[];
}

const STATUS: Record<string, [string, string]> = {
  respondido: ["Respondido", "bg-ok-suave text-ok"],
  simulado: ["Simulado", "bg-alerta-suave text-alerta"],
  pendente: ["Na fila", "bg-alerta-suave text-alerta"],
  ignorado: ["Com você", "bg-rebaixo text-tinta-2"],
  erro: ["Erro", "bg-erro-suave text-erro"],
};

async function pedir(corpo?: Record<string, unknown>) {
  try {
    const r = await fetch("/api/zernio", corpo ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) } : { cache: "no-store" });
    const d = await r.json().catch(() => ({}));
    return r.ok ? { ok: true as const, d } : { ok: false as const, erro: (d.erro as string) || "Não deu certo." };
  } catch {
    return { ok: false as const, erro: "Sem resposta do painel. Ele está rodando?" };
  }
}

export function AbaDirect() {
  const [e, setE] = useState<EstadoDirect | null>(null);
  const [contas, setContas] = useState<Conta[] | null>(null);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState("");

  const aplicar = useCallback((d: EstadoDirect) => {
    setE(d);
    if (d.contas) setContas(d.contas);
  }, []);

  useEffect(() => {
    let vivo = true;
    const ler = async () => {
      const r = await pedir();
      if (!vivo) return;
      if (r.ok) aplicar(r.d);
      else setAviso({ ok: false, texto: r.erro });
    };
    ler();
    const t = window.setInterval(() => document.visibilityState === "visible" && ler(), 20_000);
    return () => {
      vivo = false;
      window.clearInterval(t);
    };
  }, [aplicar]);

  const acao = async (nome: string, corpo: Record<string, unknown> = {}, sucesso = "") => {
    setOcupado(nome);
    setAviso(null);
    const r = await pedir({ acao: nome, ...corpo });
    setOcupado("");
    if (!r.ok) {
      setAviso({ ok: false, texto: r.erro });
      return null;
    }
    if (r.d.historico) aplicar(r.d);
    if (sucesso) setAviso({ ok: true, texto: sucesso });
    return r.d;
  };

  if (!e) return aviso ? <Recado aviso={aviso} /> : <div className="h-72 animate-pulse rounded-[18px] bg-rebaixo" aria-busy />;

  return (
    <div className="space-y-6">
      {aviso && <Recado aviso={aviso} />}
      {e.erro && (
        <div role="alert" className="flex items-start gap-3 rounded-[12px] bg-erro-suave px-4 py-3 text-sm text-erro">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="max-w-[72ch]">
            <strong className="block">{e.erro}</strong>
            Enquanto isso, a arte do story volta a dizer &quot;Link na bio&quot;.
          </span>
        </div>
      )}
      <Situacao e={e} acao={acao} ocupado={ocupado} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] largo:grid-cols-[minmax(0,1fr)_420px]">
        <div className="min-w-0 space-y-6">
          <Conexao e={e} contas={contas} acao={acao} ocupado={ocupado} />
          <Ajustes key={e.conta_id} e={e} acao={acao} ocupado={ocupado} />
        </div>
        <Simulador ultimo={e.ultimo_codigo} />
      </div>
      <Historico e={e} />
    </div>
  );
}

type AcaoDirect = (nome: string, corpo?: Record<string, unknown>, sucesso?: string) => Promise<Record<string, unknown> | null>;
interface Parte { e: EstadoDirect; acao: AcaoDirect; ocupado: string }

function Recado({ aviso }: { aviso: { ok: boolean; texto: string } }) {
  return (
    <div role={aviso.ok ? "status" : "alert"} className={`rounded-[12px] px-4 py-3 text-sm font-medium ${aviso.ok ? "bg-ok-suave text-ok" : "bg-erro-suave text-erro"}`}>
      {aviso.texto}
    </div>
  );
}

function Situacao({ e, acao, ocupado }: Parte) {
  const titulo = e.ativo ? (e.modo_teste ? "Ligado em modo teste" : "Respondendo sozinho") : "Desligado";
  const texto = e.ativo
    ? e.modo_teste
      ? "As mensagens chegam e a resposta fica só simulada. Desligue o modo teste para responder de verdade."
      : "Quem responde QUERO no story recebe a oferta no direct. A arte já convida para isso."
    : e.conta_id
      ? "Ligue para a arte do story trocar “Link na bio” por “Responda QUERO”."
      : "Conecte o Zernio abaixo. Até lá, a arte do story continua com “Link na bio” e o código já funciona na sua bio.";
  const n = e.numeros;
  return (
    <section aria-label="Situação" className="caixa flex flex-col overflow-hidden lg:flex-row lg:items-stretch">
      <div className="flex flex-1 items-start gap-4 px-5 py-4">
        <Interruptor
          ligado={e.ligado}
          desativado={!e.conta_id || !!ocupado}
          rotulo="Responder o direct sozinho"
          onChange={(v) => acao("ligar", { ligado: v }, v ? "Ligado. Os próximos stories já saem com “Responda QUERO”." : "Desligado. Os próximos stories voltam a dizer “Link na bio”.")}
        />
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-tinta">{titulo}</h2>
          <p className="mt-0.5 max-w-[60ch] text-sm text-tinta-2">{texto}</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 border-t border-linha sm:grid-cols-4 lg:border-l lg:border-t-0">
        {([["Mensagens", n.recebidas], ["Respondidas", n.respondidas], ["Pessoas", n.pessoas], ["Visitas por código", n.visitas]] as const).map(([r, v]) => (
          <div key={r} className="px-5 py-4">
            <dt className="text-xs font-semibold text-tinta-3">{r}</dt>
            <dd className="num mt-1 text-2xl font-bold leading-none text-tinta">{v}</dd>
            <dd className="mt-1.5 text-xs text-tinta-3">em 7 dias</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function FormChaveZernio({ acao, ocupado, aoSalvar }: { acao: AcaoDirect; ocupado: string; aoSalvar?: () => void }) {
  const [chave, setChave] = useState("");
  const salvar = async (ev: FormEvent) => {
    ev.preventDefault();
    if (await acao("salvar_chave", { chave }, "Chave conferida e salva.")) {
      setChave("");
      aoSalvar?.();
    }
  };
  return (
    <form className="flex flex-col gap-2 sm:flex-row" onSubmit={salvar}>
      <label className="flex-1">
        <span className="sr-only">Chave da API do Zernio</span>
        <input value={chave} onChange={(ev) => setChave(ev.target.value)} type="password" autoComplete="off" required placeholder="Cole a chave da API do Zernio" className="campo h-10 w-full font-mono text-xs" />
      </label>
      <button type="submit" className={`${botaoForte} h-10 px-4 text-sm`} disabled={!!ocupado}>
        <KeyRound className="h-4 w-4" /> {ocupado === "salvar_chave" ? "Conferindo..." : "Salvar chave"}
      </button>
    </form>
  );
}

function Conexao({ e, contas, acao, ocupado }: Parte & { contas: Conta[] | null }) {
  const [trocando, setTrocando] = useState(false);
  const [removendo, setRemovendo] = useState(false);
  const conectar = async () => {
    // A janela abre no clique: aberta depois da resposta, o navegador bloqueia
    const janela = window.open("", "_blank");
    const d = await acao("conectar_instagram");
    if (d?.url && janela) {
      janela.opener = null;
      janela.location.href = String(d.url);
    } else janela?.close();
  };

  if (!e.chave) {
    return (
      <section className="caixa p-5 sm:p-6">
        <h2 className="text-lg font-bold text-tinta">Ligue o Zernio em 3 passos</h2>
        <p className="mt-1 max-w-[72ch] text-sm text-tinta-2">O Buffer continua publicando. O Zernio só recebe e responde as mensagens, e a conta grátis cobre 2 perfis.</p>
        <ol className="mt-5 space-y-4 text-sm text-tinta-2">
          {[
            ["Crie a conta em zernio.com", "Dentro dela, conecte o Instagram. A conta precisa ser Profissional (Empresa ou Criador)."],
            ["Libere as mensagens no Instagram", "No celular: Configurações, Mensagens e respostas ao story, Controles de mensagens, Ferramentas conectadas. Ligue “Permitir acesso às mensagens”."],
            ["Gere a chave e cole aqui", "No Zernio, abra API Keys e crie uma chave com acesso total. O pega confere na hora e cria o aviso de mensagens sozinho."],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-3">
              <span className="num grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--sec-redes-bg)] text-xs font-bold text-[var(--sec-redes-fg)]">{i + 1}</span>
              <span className="max-w-[72ch]">
                <strong className="block text-tinta">{t}</strong>
                {d}
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-6">
          <FormChaveZernio acao={acao} ocupado={ocupado} />
        </div>
      </section>
    );
  }

  const escolher = !e.conta_id || contas !== null;
  return (
    <section className="caixa overflow-hidden">
      <div className="flex flex-wrap items-center gap-4 px-5 py-4">
        <SeloRede rede="instagram" tamanho={40} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-tinta">{e.conta_nome ? `@${e.conta_nome}` : "Escolha a conta do Instagram"}</h2>
          <p className="text-xs text-tinta-3">
            <span className="num">Chave {e.chave}</span>
            {e.conferido_em && ` · conferido ${quando(e.conferido_em)}`}
            {e.teste_em && ` · teste recebido ${quando(e.teste_em)}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {e.conta_id && (
            <button type="button" className={botao} disabled={!!ocupado} onClick={async () => {
              const d = (await acao("testar")) as EstadoDirect | null;
              if (d) await acao("contas", {}, d.erro ? "" : "Teste enviado. Se deu certo, aparece “teste recebido” ao lado da chave.");
            }}>
              <CheckCircle2 className="h-3.5 w-3.5" /> {ocupado === "testar" ? "Testando..." : "Testar conexão"}
            </button>
          )}
          <button type="button" className={botao} disabled={!!ocupado} onClick={() => acao("contas")}>
            <RefreshCw className="h-3.5 w-3.5" /> {e.conta_id ? "Trocar conta" : "Buscar contas"}
          </button>
          <button type="button" className={botao} onClick={() => setTrocando(!trocando)}>Trocar chave</button>
          {removendo ? (
            <>
              <button type="button" className={`${botao} border-erro/40 text-erro`} disabled={!!ocupado} onClick={async () => {
                await acao("remover", {}, "Zernio desconectado.");
                setRemovendo(false);
              }}>Confirmar</button>
              <button type="button" className={botao} onClick={() => setRemovendo(false)}>Não</button>
            </>
          ) : (
            <button type="button" className={`${botao} w-9 px-0`} aria-label="Desconectar o Zernio" title="Desconectar" onClick={() => setRemovendo(true)}>
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
      {trocando && (
        <div className="border-t border-linha px-5 py-4">
          <FormChaveZernio acao={acao} ocupado={ocupado} aoSalvar={() => setTrocando(false)} />
        </div>
      )}
      {escolher && (
        <div className="border-t border-linha bg-rebaixo/40 px-5 py-4">
          {contas?.length ? (
            <ul className="space-y-2">
              {contas.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-3 text-sm">
                  <span className="min-w-0 flex-1 truncate font-semibold text-tinta">@{c.usuario || c.nome}</span>
                  {!c.ok && <span className="text-xs text-erro">Conecte de novo no Zernio</span>}
                  <button type="button" className={c.id === e.conta_id ? botao : botaoForte} disabled={!!ocupado || !c.ok} onClick={() => acao("escolher_conta", { conta_id: c.id }, `@${c.usuario || c.nome} pronta. Agora ligue a resposta automática.`)}>
                    {ocupado === "escolher_conta" ? "Ligando..." : c.id === e.conta_id && !e.erro ? "Em uso" : "Usar esta"}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-tinta-2">{contas ? "Nenhum Instagram conectado no Zernio ainda." : "Busque as contas, ou conecte o Instagram agora."}</p>
          )}
          <button type="button" className={`${botao} mt-3`} disabled={!!ocupado} onClick={conectar}>
            <ExternalLink className="h-3.5 w-3.5" /> Conectar um Instagram
          </button>
          <p className="mt-2 text-xs text-tinta-3">Abre em outra aba. Quando terminar, volte e clique em Buscar contas.</p>
        </div>
      )}
    </section>
  );
}

/** 5543999998888 -> +55 43 99999-8888 */
const numeroBonito = (n: string) => n.replace(/^55(\d{2})(\d{4,5})(\d{4})$/, "+55 $1 $2-$3");

function Ajustes({ e, acao, ocupado }: Parte) {
  const [whatsapp, setWhatsapp] = useState(e.whatsapp);
  const [geral, setGeral] = useState(e.grupo_geral);
  const [comentarios, setComentarios] = useState(e.comentarios);
  const [avisar, setAvisar] = useState(e.botao_avisar);
  const [grupo, setGrupo] = useState(e.botao_grupo);
  const [links, setLinks] = useState<Record<string, string>>(() => Object.fromEntries(e.grupos.map((g) => [g.jid, g.digitado])));
  const numero = e.whatsapp || e.numero_lido;
  const faltam = e.grupos.filter((g) => !g.pronto);
  const digitou = Boolean(e.whatsapp || e.grupo_geral || e.grupos.some((g) => g.digitado));
  return (
    <form
      className="caixa p-5 sm:p-6"
      onSubmit={(ev) => {
        ev.preventDefault();
        acao("salvar_ajustes", { whatsapp, grupo_geral: geral, comentarios, botao_avisar: avisar, botao_grupo: grupo, convites: links }, "Ajustes salvos.");
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-tinta">Botões da resposta</h2>
          <p className="mt-1 max-w-[72ch] text-sm text-tinta-2">Junto com “Ver oferta” vão até 2 botões. O número e os convites vêm do WhatsApp ligado ao pega.</p>
        </div>
        <button type="button" className={botao} disabled={!!ocupado} onClick={() => acao("ler_whatsapp", {}, "Número e convites atualizados.")}>
          <RefreshCw className={`h-3.5 w-3.5 ${ocupado === "ler_whatsapp" ? "animate-spin" : ""}`} /> {ocupado === "ler_whatsapp" ? "Lendo..." : "Ler do WhatsApp agora"}
        </button>
      </div>
      <div className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <div className="flex items-start gap-3">
          <Interruptor ligado={avisar} onChange={setAvisar} rotulo="Botão Avisar se baixar" />
          <div className="min-w-0 text-sm">
            <p className="font-semibold text-tinta">Avisar se baixar</p>
            <p className="mt-0.5 text-tinta-2">{numero ? `Abre a conversa com ${numeroBonito(numero)}.` : "Sem número: conecte o WhatsApp no pega."}</p>
            <p className="mt-0.5 text-xs text-tinta-3">A pessoa manda o pedido pronto e ele entra em Pedidos VIP.</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Interruptor ligado={grupo} onChange={setGrupo} rotulo="Botão do grupo" />
          <div className="min-w-0 text-sm">
            <p className="font-semibold text-tinta">Entrar no grupo</p>
            <p className="mt-0.5 text-tinta-2">{e.grupos.length ? `${e.grupos.length - faltam.length} de ${e.grupos.length} grupos com convite.` : "Nenhum grupo na Esteira ainda."}</p>
            <p className="mt-0.5 text-xs text-tinta-3">Quem pede um tênis recebe o convite do grupo de moda. Sem grupo do nicho, vai o geral.</p>
          </div>
        </div>
      </div>
      {faltam.length > 0 && e.convites_em && (
        <p className="mt-4 text-sm text-alerta">Sem convite: {faltam.map((g) => g.nome).join(", ")}. O número precisa ser administrador do grupo, ou cole o link abaixo.</p>
      )}
      <details className="mt-5 border-t border-linha pt-4" open={digitou || undefined}>
        <summary className="cursor-pointer text-sm font-semibold text-tinta">Usar outro número ou convite</summary>
        <p className="mt-1 max-w-[72ch] text-xs text-tinta-3">Só preencha o que quiser trocar. Campo vazio usa o que veio do WhatsApp.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block min-w-0 text-xs font-semibold text-tinta-2">
            WhatsApp, com DDD
            <input value={whatsapp} onChange={(ev) => setWhatsapp(ev.target.value)} inputMode="tel" placeholder={numeroBonito(e.numero_lido) || "11 99999-8888"} className="campo mt-1 w-full text-xs" />
          </label>
          <label className="block min-w-0 text-xs font-semibold text-tinta-2">
            Convite do grupo geral
            <input value={geral} onChange={(ev) => setGeral(ev.target.value)} placeholder={e.grupo_geral_padrao || "https://chat.whatsapp.com/..."} className="campo mt-1 w-full text-xs" />
          </label>
          {e.grupos.map((g) => (
            <label key={g.jid} className="block min-w-0 text-xs font-semibold text-tinta-2">
              <span className="block truncate">{g.nome}</span>
              <input value={links[g.jid] || ""} onChange={(ev) => setLinks({ ...links, [g.jid]: ev.target.value })} placeholder={g.pronto && !g.digitado ? "Lido do WhatsApp" : "https://chat.whatsapp.com/..."} className="campo mt-1 w-full text-xs" />
            </label>
          ))}
        </div>
      </details>
      <div className="mt-5 flex items-center gap-3 border-t border-linha pt-5">
        <Interruptor ligado={comentarios} onChange={setComentarios} rotulo="Responder comentários" />
        <span className="text-sm text-tinta-2">Mandar o link no direct para quem comentar QUERO em um post do feed</span>
      </div>
      <button type="submit" className={`${botaoForte} mt-6 h-10 px-4 text-sm`} disabled={!!ocupado}>
        {ocupado === "salvar_ajustes" ? "Salvando..." : "Salvar ajustes"}
      </button>
    </form>
  );
}

function Simulador({ ultimo }: { ultimo: string }) {
  const [texto, setTexto] = useState("QUERO");
  const [story, setStory] = useState(true);
  const [r, setR] = useState<{ enviado: string; resumo: string; mensagens: Mensagem[] } | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const simular = async (t: string, noStory: boolean) => {
    if (!t.trim()) return;
    setOcupado(true);
    setErro("");
    const d = await pedir({ acao: "simular", texto: t, no_story: noStory });
    setOcupado(false);
    if (d.ok) setR({ enviado: t, ...d.d });
    else setErro(d.erro);
  };
  const exemplo = (t: string, noStory: boolean) => {
    setTexto(t);
    setStory(noStory);
    simular(t, noStory);
  };
  return (
    <section className="caixa min-w-0 self-start p-5" aria-label="Simulador">
      <h2 className="text-lg font-bold text-tinta">Veja o que ele responde</h2>
      <p className="mt-1 text-sm text-tinta-2">Usa suas ofertas de verdade e não envia nada.</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {([["QUERO", true], [ultimo || "K47", false], ["quero air fryer até 300", false], ["que lindo", true]] as const).map(([t, s]) => (
          <button key={t} type="button" className={`${botao} h-8 px-2.5 text-xs`} onClick={() => exemplo(t, s)}>{t}</button>
        ))}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(ev) => { ev.preventDefault(); simular(texto, story); }}>
        <label className="min-w-0 flex-1">
          <span className="sr-only">Mensagem da pessoa</span>
          <input value={texto} onChange={(ev) => setTexto(ev.target.value)} maxLength={200} className="campo h-10 w-full text-sm" />
        </label>
        <button type="submit" className={`${botaoForte} h-10 w-10 px-0`} aria-label="Simular" disabled={ocupado}><Send className="h-4 w-4" /></button>
      </form>
      <label className="mt-2 flex items-center gap-2 text-xs text-tinta-2">
        <input type="checkbox" checked={story} onChange={(ev) => setStory(ev.target.checked)} /> Respondendo ao último story
      </label>
      {erro && <p role="alert" className="mt-3 text-sm text-erro">{erro}</p>}
      {r && (
        <div className="mt-4 space-y-2 border-t border-linha pt-4" aria-live="polite">
          <p className="ml-auto w-fit max-w-[85%] break-words rounded-[16px] bg-acao px-3 py-2 text-sm text-acao-texto">{r.enviado}</p>
          {r.mensagens.map((m, i) => (
            <div key={i} className="min-w-0">
              {m.message && <p className="w-fit max-w-[90%] whitespace-pre-line break-words rounded-[16px] bg-rebaixo px-3 py-2 text-sm text-tinta">{m.message}</p>}
              {m.buttons?.map((b) => <Link key={b.title} b={b} />)}
              {m.template && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {m.template.elements.map((c, k) => (
                    <div key={k} className="w-[230px] shrink-0 overflow-hidden rounded-[16px] border border-linha">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {c.imageUrl && <img src={c.imageUrl.replace(/^https?:\/\/[^/]+/, "")} alt="" className="aspect-square w-full bg-white object-contain" />}
                      <div className="p-3">
                        <p className="line-clamp-2 text-sm font-semibold text-tinta">{c.title}</p>
                        <p className="num mt-0.5 text-xs text-tinta-2">{c.subtitle}</p>
                        {c.buttons.map((b) => <Link key={b.title} b={b} />)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
          <p className="text-xs text-tinta-3">{r.resumo}</p>
        </div>
      )}
    </section>
  );
}

function Link({ b }: { b: { title: string; url: string } }) {
  return (
    <a href={b.url} target="_blank" rel="noopener noreferrer" className="mt-1.5 block rounded-[10px] bg-rebaixo px-3 py-2 text-center text-xs font-semibold text-tinta transition hover:bg-linha">
      {b.title}
    </a>
  );
}

function Historico({ e }: { e: EstadoDirect }) {
  return (
    <section className="caixa overflow-hidden">
      <h2 className="px-5 pt-5 text-lg font-bold text-tinta">Últimas mensagens</h2>
      {e.historico.length === 0 ? (
        <Vazio titulo="Nenhuma mensagem ainda" texto="Assim que alguém responder um story, a conversa aparece aqui com o que foi enviado." />
      ) : (
        <ul className="mt-3 divide-y divide-linha">
          {e.historico.map((h) => {
            const [nome, cor] = STATUS[h.status] || STATUS.ignorado;
            return (
              <li key={h.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 px-5 py-3 lg:grid-cols-[180px_minmax(0,1fr)_minmax(0,1fr)_110px_70px] lg:items-center">
                <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-tinta">
                  <MessageCircle className="h-4 w-4 shrink-0 text-tinta-3" />
                  <span className="truncate">{h.usuario ? `@${h.usuario}` : "Sem nome"}</span>
                </span>
                <span className="col-span-2 min-w-0 truncate text-sm text-tinta-2 lg:col-span-1">
                  {h.texto || "(sem texto)"}
                  <span className="text-xs text-tinta-3">{h.tipo === "comentario" ? " · comentário" : h.no_story ? " · no story" : ""}{h.codigo && ` · ${h.codigo}`}</span>
                </span>
                <span className="col-span-2 min-w-0 text-xs text-tinta-3 lg:col-span-1">{h.resumo}</span>
                <span className={`w-fit rounded-full px-2 py-0.5 text-xs font-semibold ${cor}`}>{nome}</span>
                <span className="num text-right text-xs text-tinta-3">{quando(h.criado_em)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
