"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarClock, Download, FolderOpen, Images, Loader2, PackageSearch, Palette, Plus, RotateCcw, Save, Trash2, Upload, X } from "lucide-react";
import { CATEGORIAS, LOGO } from "@/lib/estudio/dados";
import { CORES, LAYOUTS, PRIMEIRO_CONVITE, alturaDo, chaveEstado, estadoPadrao, type EstadoArte, type Formato } from "@/lib/estudio/motor";
import { ehConvite, textosDaOferta, validarProjeto, type ProjetoEstudio } from "@/lib/estudio/regras";
import { Agenda } from "./agenda";
import { GavetaAgendar } from "./agendar";
import { api, dataHora, mensagemErro, type ItemAgenda, type OfertaEstudio } from "./comum";
import { GavetaProdutos } from "./produtos";
import { baixar, gerarBase64, gerarImagem, gerarSvg, nomeArquivo, prepararFoto, type Arte, type FotoOriginal } from "./render";

type Aba = "criar" | "agenda" | "artes";
interface ArteSalva {
  id: string;
  nome: string;
  capa: string;
  atualizado_em: string;
}

const ENQUADRE = { x: 0, y: 0, z: 100, rot: 0 };
const AJUSTES = [
  ["z", "Tamanho", 30, 180],
  ["x", "Horizontal", -400, 400],
  ["y", "Vertical", -470, 470],
  ["rot", "Rotação", -90, 90],
] as const;

export function Estudio({ ofertaInicial }: { ofertaInicial?: string }) {
  const [aba, setAba] = useState<Aba>("criar");
  const [categoria, setCategoria] = useState(4);
  const [layout, setLayout] = useState(0);
  const [formato, setFormato] = useState<Formato>("feed");
  const [estados, setEstados] = useState<Record<string, EstadoArte>>({});
  // Por categoria e tipo, como os textos: a oferta usada e a foto antes do recorte
  const [ofertas, setOfertas] = useState<Record<string, OfertaEstudio | null>>({});
  const [fotos, setFotos] = useState<Record<string, FotoOriginal | null>>({});
  const [salva, setSalva] = useState<{ id: string; nome: string } | null>(null);
  const [mudou, setMudou] = useState(false);

  const [previa, setPrevia] = useState("");
  const [erroPrevia, setErroPrevia] = useState("");
  const [produtosAberto, setProdutosAberto] = useState(false);
  const [publicando, setPublicando] = useState<Arte | null>(null);
  const [ocupado, setOcupado] = useState("");
  const [aviso, setAviso] = useState("");
  const [artes, setArtes] = useState<ArteSalva[] | null>(null);
  const [agenda, setAgenda] = useState<ItemAgenda[] | null>(null);
  const campoFoto = useRef<HTMLInputElement>(null);
  const campoProjeto = useRef<HTMLInputElement>(null);

  const chave = chaveEstado(categoria, layout);
  const estado = estados[chave] ?? estadoPadrao(categoria, layout);
  const oferta = ofertas[chave] ?? null;
  const foto = fotos[chave] ?? null;
  const convite = ehConvite(layout);
  const fundoPronto = layout > PRIMEIRO_CONVITE;
  const cat = CATEGORIAS[categoria];
  const arte: Arte = { estado, categoria, layout, formato };
  const nomeArte = salva?.nome || oferta?.titulo.slice(0, 80) || `${convite ? "Convite" : estado.title} · ${cat.n}`;

  const mudar = useCallback((k: string, base: EstadoArte, parte: Partial<EstadoArte>) => {
    setEstados((s) => ({ ...s, [k]: { ...(s[k] ?? base), ...parte } }));
    setMudou(true);
  }, []);
  const editar = (parte: Partial<EstadoArte>) => mudar(chave, estado, parte);

  // ---------- Previa ----------
  useEffect(() => {
    let vale = true;
    let url = "";
    gerarSvg({ estado, categoria, layout, formato })
      .then((svg) => {
        if (!vale) return;
        url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
        setPrevia(url);
        setErroPrevia("");
      })
      .catch((e) => vale && setErroPrevia(mensagemErro(e)));
    return () => {
      vale = false;
      // A imagem na tela ainda usa a antiga ate a nova carregar
      if (url) setTimeout(() => URL.revokeObjectURL(url), 2_000);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estados, categoria, layout, formato]);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(""), 4_500);
    return () => clearTimeout(t);
  }, [aviso]);

  useEffect(() => {
    if (!mudou) return;
    const segurar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", segurar);
    return () => window.removeEventListener("beforeunload", segurar);
  }, [mudou]);

  // A agenda aberta acompanha a fila (o servidor envia a cada 20 segundos)
  useEffect(() => {
    if (aba === "artes") api<{ artes: ArteSalva[] }>("/api/estudio/artes").then((d) => setArtes(d.artes)).catch((e) => setAviso(mensagemErro(e)));
    if (aba !== "agenda") return;
    const ler = () => api<{ agenda: ItemAgenda[] }>("/api/estudio/agenda").then((d) => setAgenda(d.agenda)).catch(() => {});
    ler();
    const t = setInterval(ler, 10_000);
    return () => clearInterval(t);
  }, [aba]);

  // ---------- Foto ----------
  const usarOferta = useCallback(
    async (o: OfertaEstudio) => {
      const r = await fetch(`/api/estudio/foto?oferta=${encodeURIComponent(o.id)}`);
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { erro?: string }).erro || "Não deu para baixar a foto.");
      const blob = await r.blob();
      const pronta = await prepararFoto(blob, true);
      const c = o.categoria || categoria;
      const l = layout > PRIMEIRO_CONVITE ? 0 : layout;
      const k = chaveEstado(c, l);
      // No convite Conversa so a foto entra: os textos falam do grupo, nao do produto
      const textos = l < PRIMEIRO_CONVITE ? textosDaOferta(o) : {};
      mudar(k, estadoPadrao(c, l), { ...ENQUADRE, ...textos, img: pronta.img });
      setFotos((f) => ({ ...f, [k]: { blob, recortada: pronta.recortada } }));
      if (l < PRIMEIRO_CONVITE) setOfertas((s) => ({ ...s, [k]: o }));
      setCategoria(c);
      setLayout(l);
      setProdutosAberto(false);
    },
    [categoria, layout, mudar]
  );

  // Veio do botao "Criar arte" da tela Ofertas
  const iniciou = useRef(false);
  useEffect(() => {
    if (!ofertaInicial || iniciou.current) return;
    iniciou.current = true;
    setOcupado("foto");
    api<{ ofertas: OfertaEstudio[] }>(`/api/estudio/ofertas?id=${encodeURIComponent(ofertaInicial)}`)
      .then((d) => {
        if (!d.ofertas[0]) throw new Error("Essa oferta não tem foto para usar.");
        return usarOferta(d.ofertas[0]);
      })
      .catch((e) => setAviso(mensagemErro(e)))
      .finally(() => setOcupado(""));
  }, [ofertaInicial, usarOferta]);

  async function enviarFoto(arquivo: File) {
    try {
      const pronta = await prepararFoto(arquivo, !fundoPronto);
      editar({ ...ENQUADRE, img: pronta.img });
      setFotos((f) => ({ ...f, [chave]: { blob: arquivo, recortada: pronta.recortada } }));
    } catch {
      setAviso("Escolha uma foto JPG, PNG ou WebP válida.");
    }
  }

  async function alternarRecorte() {
    if (!foto) return;
    const pronta = await prepararFoto(foto.blob, !foto.recortada);
    if (!foto.recortada && !pronta.recortada) return setAviso("Essa foto não tem fundo branco para tirar.");
    editar({ img: pronta.img });
    setFotos((f) => ({ ...f, [chave]: { ...foto, recortada: pronta.recortada } }));
  }

  function voltarExemplo() {
    editar({ ...ENQUADRE, img: "" });
    setFotos((f) => ({ ...f, [chave]: null }));
  }

  function restaurar() {
    const alvo = convite ? "este convite" : "os textos e a foto desta categoria (nos quatro layouts de oferta)";
    if (!confirm(`Voltar ${alvo} para o modelo original?`)) return;
    setEstados(({ [chave]: _, ...resto }) => resto);
    setOfertas((s) => ({ ...s, [chave]: null }));
    setFotos((s) => ({ ...s, [chave]: null }));
  }

  // ---------- Salvar, abrir e baixar ----------
  async function comEspera(nome: string, fn: () => Promise<void>) {
    setOcupado(nome);
    try {
      await fn();
    } catch (e) {
      setAviso(mensagemErro(e));
    } finally {
      setOcupado("");
    }
  }

  const salvar = () =>
    comEspera("salvar", async () => {
      // So o que esta na tela: cada arte salva e uma peca
      const projeto = { version: 4, category: categoria, layout, story: formato === "story", states: { [chave]: estado } };
      const d = await api<{ id: string; artes: ArteSalva[] }>("/api/estudio/artes", "POST", {
        id: salva?.id,
        nome: nomeArte,
        projeto,
        capa: await gerarBase64(arte, 360),
        oferta_id: oferta?.id || "",
      });
      setSalva({ id: d.id, nome: nomeArte });
      setArtes(d.artes);
      setMudou(false);
      setAviso("Arte salva em Minhas artes.");
    });

  function carregar(p: ProjetoEstudio) {
    setEstados(p.states);
    setCategoria(p.category);
    setLayout(p.layout);
    setFormato(p.story ? "story" : "feed");
    setOfertas({});
    setFotos({});
    setAba("criar");
  }
  const podeTrocar = () => !mudou || confirm("A arte atual tem mudanças que não foram salvas. Continuar mesmo assim?");

  const abrirArte = (id: string) =>
    podeTrocar() &&
    comEspera(id, async () => {
      const { arte: a } = await api<{ arte: { id: string; nome: string; oferta_id: string; projeto: ProjetoEstudio } }>(`/api/estudio/artes?id=${encodeURIComponent(id)}`);
      carregar(a.projeto);
      setSalva({ id: a.id, nome: a.nome });
      setMudou(false);
      if (a.oferta_id) {
        const d = await api<{ ofertas: OfertaEstudio[] }>(`/api/estudio/ofertas?id=${encodeURIComponent(a.oferta_id)}`);
        setOfertas({ [chaveEstado(a.projeto.category, a.projeto.layout)]: d.ofertas[0] ?? null });
      }
    });

  const apagarArte = (a: ArteSalva) =>
    confirm(`Apagar a arte "${a.nome}"? Os posts já agendados com ela continuam.`) &&
    comEspera(a.id, async () => {
      setArtes((await api<{ artes: ArteSalva[] }>(`/api/estudio/artes?id=${encodeURIComponent(a.id)}`, "DELETE")).artes);
      if (salva?.id === a.id) setSalva(null);
    });

  function novaArte() {
    if (!podeTrocar()) return;
    setEstados({});
    setOfertas({});
    setFotos({});
    setSalva(null);
    setMudou(false);
    setAba("criar");
  }

  async function abrirArquivo(f: File) {
    const p = validarProjeto(await f.text().then(JSON.parse).catch(() => null));
    if (!p) return setAviso("Esse arquivo não é um projeto do Estúdio.");
    if (!podeTrocar()) return;
    carregar(p);
    setSalva(null);
    setMudou(true);
  }

  // ---------- Tela ----------
  const campo = (k: "title" | "line" | "a" | "b" | "c" | "old" | "price" | "cta" | "note", rotulo: string, max: number) => (
    <label key={k} className="block text-xs font-semibold text-tinta-2">
      <span className="mb-1.5 block">{rotulo}</span>
      <input
        type="text"
        value={estado[k]}
        maxLength={max}
        inputMode={k === "old" || k === "price" ? "decimal" : undefined}
        onChange={(e) => editar({ [k]: e.target.value })}
        className="campo !min-h-[40px] !py-2"
      />
    </label>
  );
  const link = "text-xs font-semibold text-fogo hover:underline disabled:opacity-50";
  const acao = "inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-[11px] border border-linha-forte px-3 text-[13px] font-semibold text-tinta transition hover:border-fogo disabled:opacity-60";
  const secao = "border-t border-linha pt-3 [&>summary]:cursor-pointer [&>summary]:py-1 [&>summary]:text-sm [&>summary]:font-bold [&>summary]:text-tinta";
  const imagemEmUso = estado.img || (fundoPronto && !(layout === 6 && categoria !== 1) ? `/estudio/fundo-${layout - 5}.webp` : `/estudio/produto-${categoria}.webp`);

  const cartaoLayout = (i: number) => (
    <button
      key={i}
      type="button"
      aria-pressed={layout === i}
      onClick={() => setLayout(i)}
      className={`rounded-[12px] p-1 text-center text-xs font-semibold transition ${
        layout === i ? "text-tinta ring-2 ring-[color:var(--fogo)]" : "text-tinta-2 hover:text-tinta"
      }`}
    >
      <img src={`/estudio/modelo-${i}.jpg`} alt="" className="aspect-[4/5] w-full rounded-[8px]" />
      <span className="block pb-0.5 pt-1.5">{LAYOUTS[i]}</span>
    </button>
  );

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-[12px] border border-linha bg-superficie p-1" role="tablist" aria-label="Estúdio">
          {(
            [
              ["criar", "Criar", Palette],
              ["agenda", "Agenda", CalendarClock],
              ["artes", "Minhas artes", Images],
            ] as const
          ).map(([id, nome, Icone]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={aba === id}
              onClick={() => setAba(id)}
              className={`inline-flex h-9 items-center gap-2 rounded-[9px] px-3.5 text-[13px] font-semibold transition ${
                aba === id ? "bg-acao text-acao-texto" : "text-tinta-2 hover:text-tinta"
              }`}
            >
              <Icone className="h-4 w-4" />
              {nome}
            </button>
          ))}
        </div>
        {aba === "criar" && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={salvar} disabled={Boolean(ocupado)} className="btn-secundario !min-h-[40px]">
              {ocupado === "salvar" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Salvar
            </button>
            <button
              type="button"
              disabled={Boolean(ocupado)}
              onClick={() => comEspera("png", async () => baixar(await gerarImagem(arte, "image/png"), `${nomeArquivo(arte, LAYOUTS[layout])}.png`))}
              className="btn-secundario !min-h-[40px]"
            >
              <Download className="h-4 w-4" />
              Baixar PNG
            </button>
            <button type="button" onClick={() => setPublicando(arte)} disabled={Boolean(ocupado)} className="btn-primario !min-h-[40px]">
              <CalendarClock className="h-4 w-4" />
              Publicar ou agendar
            </button>
          </div>
        )}
        {aba === "artes" && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => campoProjeto.current?.click()} className="btn-secundario !min-h-[40px]">
              <FolderOpen className="h-4 w-4" />
              Abrir projeto do computador
            </button>
            <button type="button" onClick={novaArte} className="btn-primario !min-h-[40px]">
              <Plus className="h-4 w-4" />
              Nova arte
            </button>
          </div>
        )}
      </div>

      <input
        ref={campoFoto}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void enviarFoto(f);
        }}
      />
      <input
        ref={campoProjeto}
        type="file"
        hidden
        accept=".json,application/json"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void abrirArquivo(f);
        }}
      />

      {aba === "criar" && (
        <div className="grid items-start gap-5 lg:grid-cols-[212px_minmax(0,1fr)_288px] largo:grid-cols-[240px_minmax(0,1fr)_400px]">
          {/* Categoria e layouts */}
          <aside className="caixa order-2 p-4 lg:order-1">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-sm font-bold text-tinta">Categoria</h2>
              <span className="text-xs font-semibold text-tinta-3">{cat.n}</span>
            </div>
            <div className="grid grid-cols-5 gap-2.5">
              {CATEGORIAS.map((c, i) => (
                <button
                  key={c.n}
                  type="button"
                  title={c.n}
                  aria-label={c.n}
                  aria-pressed={categoria === i}
                  onClick={() => setCategoria(i)}
                  className={`mx-auto block aspect-square w-full max-w-[52px] overflow-hidden rounded-full ring-offset-2 ring-offset-[var(--superficie)] transition ${
                    categoria === i ? "ring-2 ring-[color:var(--tinta)]" : "hover:ring-2 hover:ring-[color:var(--linha-forte)]"
                  }`}
                  dangerouslySetInnerHTML={{ __html: c.icon }}
                />
              ))}
            </div>
            <h2 className="mb-2 mt-5 border-t border-linha pt-4 text-sm font-bold text-tinta">Ofertas</h2>
            <div className="grid grid-cols-4 gap-1.5 lg:grid-cols-2">{[0, 1, 2, 3].map(cartaoLayout)}</div>
            <h2 className="mb-2 mt-4 text-sm font-bold text-tinta">Convites para o grupo</h2>
            <div className="grid grid-cols-4 gap-1.5 lg:grid-cols-2">{[4, 5, 6, 7].map(cartaoLayout)}</div>
          </aside>

          {/* Arte */}
          <section className="order-1 lg:sticky lg:top-6 lg:order-2" aria-label="Prévia da arte">
            <div className="mb-3 flex justify-center">
              <div className="flex gap-1 rounded-[12px] border border-linha bg-superficie p-1" role="group" aria-label="Formato">
                {(["feed", "story"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={formato === f}
                    onClick={() => setFormato(f)}
                    className={`inline-flex h-9 items-center gap-2 rounded-[9px] px-4 text-[13px] font-semibold ${formato === f ? "bg-acao text-acao-texto" : "text-tinta-2 hover:text-tinta"}`}
                  >
                    <span aria-hidden className={`h-4 rounded-[3px] border-[1.5px] border-current ${f === "feed" ? "w-[13px]" : "w-[9px]"}`} />
                    {f === "feed" ? "Feed" : "Story"}
                  </button>
                ))}
              </div>
            </div>
            <div
              className="relative mx-auto overflow-hidden rounded-[6px] bg-rebaixo shadow-[var(--sombra-alta)]"
              style={{ aspectRatio: `1080 / ${alturaDo(formato)}`, maxWidth: `min(100%, calc((100vh - 330px) * ${1080 / alturaDo(formato)}))`, minWidth: "min(100%, 340px)" }}
            >
              {previa && <img id="previa-arte" src={previa} alt={`Prévia: ${LAYOUTS[layout]}, ${formato}`} className="absolute inset-0 h-full w-full" />}
              {(!previa || ocupado === "foto") && !erroPrevia && (
                <span className="absolute inset-0 grid place-items-center bg-superficie/50">
                  <Loader2 className="h-7 w-7 animate-spin text-tinta-3" />
                </span>
              )}
              {erroPrevia && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-erro">{erroPrevia}</p>}
            </div>
            <p className="num mt-3 text-center text-xs text-tinta-3">
              {LAYOUTS[layout]} · 1080 × {alturaDo(formato)} px
            </p>
          </section>

          {/* Edicao */}
          <aside className="caixa order-3 space-y-4 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-tinta">{convite ? "Editar convite" : "Editar oferta"}</h2>
              <button type="button" onClick={restaurar} className={`${link} inline-flex items-center gap-1`}>
                <RotateCcw className="h-3 w-3" /> Restaurar
              </button>
            </div>

            <div className="flex items-center gap-3">
              <img src={imagemEmUso} alt="Imagem em uso" className="h-[76px] w-[76px] shrink-0 rounded-[11px] bg-rebaixo object-contain" />
              <div className="flex-1 space-y-2">
                {!fundoPronto && (
                  <button type="button" onClick={() => setProdutosAberto(true)} className={`${acao} !border-transparent bg-fogo-suave`}>
                    <PackageSearch className="h-4 w-4 text-fogo" />
                    Usar um produto
                  </button>
                )}
                <button type="button" onClick={() => campoFoto.current?.click()} className={acao}>
                  <Upload className="h-4 w-4" />
                  {fundoPronto ? "Trocar fundo" : "Enviar foto"}
                </button>
              </div>
            </div>
            {(estado.img || foto) && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                {foto && !fundoPronto ? (
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-tinta-2">
                    <input type="checkbox" checked={foto.recortada} onChange={() => void alternarRecorte()} className="h-4 w-4" />
                    Tirar fundo branco
                  </label>
                ) : (
                  <span />
                )}
                <button type="button" onClick={voltarExemplo} className={link}>
                  Usar imagem original
                </button>
              </div>
            )}
            {oferta && (
              <div className="flex items-start gap-2 rounded-[11px] bg-rebaixo px-3 py-2.5 text-xs text-tinta-2">
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 font-semibold text-tinta">{oferta.titulo}</span>O link desta oferta vai junto na mensagem.
                </span>
                <button type="button" onClick={() => setOfertas((s) => ({ ...s, [chave]: null }))} aria-label="Desligar a arte desta oferta" className="shrink-0 rounded-md p-1 text-tinta-3 hover:text-tinta">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="space-y-3">
              {campo("title", convite ? "Título" : "Nome do produto", 50)}
              {campo("line", convite ? "Segunda linha" : "Chamada", 46)}
              {!convite && (
                <div className="grid grid-cols-2 gap-2.5">
                  {campo("old", "De (R$)", 16)}
                  {campo("price", "Por (R$)", 16)}
                </div>
              )}
              {(layout === 1 || layout === 2) && [campo("a", "Benefício 1", 32), campo("b", "Benefício 2", 32), campo("c", "Benefício 3", 32)]}
              {convite && campo("a", "Complemento", 75)}
              {convite && layout !== 5 && campo("b", "Detalhe", 50)}
              {campo("cta", "Texto do botão", 36)}
              {campo("note", "Rodapé", 94)}
            </div>
            {!convite && !oferta && (
              <p className="rounded-[11px] bg-alerta-suave px-3 py-2.5 text-xs font-medium text-alerta">
                A foto, o preço e os benefícios do modelo são exemplos. Troque pelos dados reais antes de publicar.
              </p>
            )}

            {!fundoPronto && (
              <details className={secao}>
                <summary>Enquadramento da imagem</summary>
                <div className="space-y-3 pt-3">
                  {AJUSTES.map(([k, nome, min, max]) => (
                    <label key={k} className="block text-xs font-semibold text-tinta-2">
                      <span className="flex justify-between">
                        {nome}
                        <output className="num">{estado[k]}</output>
                      </span>
                      <input type="range" min={min} max={max} value={estado[k]} onChange={(e) => editar({ [k]: Number(e.target.value) })} className="w-full accent-[var(--fogo)]" />
                    </label>
                  ))}
                  <button type="button" onClick={() => editar(ENQUADRE)} className={link}>
                    Centralizar
                  </button>
                </div>
              </details>
            )}
            <details className={secao}>
              <summary>Cores</summary>
              <div className="grid grid-cols-3 gap-2.5 pt-3">
                {(
                  [
                    ["accent", "Apoio"],
                    ["color", "Botão"],
                    ["ink", "Texto do botão"],
                  ] as const
                )
                  .filter(([k]) => k !== "accent" || !fundoPronto)
                  .map(([k, nome]) => (
                    <label key={k} className="flex flex-col justify-end text-xs font-semibold text-tinta-2">
                      <span className="mb-1.5">{nome}</span>
                      <input type="color" value={estado[k]} onChange={(e) => editar({ [k]: e.target.value })} className="h-9 w-full cursor-pointer rounded-[9px] border border-linha-forte bg-superficie p-1" />
                    </label>
                  ))}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-2 pt-3">
                <button type="button" onClick={() => editar({ color: CORES.coral, ink: CORES.escura })} className={link}>
                  Botão coral
                </button>
                <button type="button" onClick={() => editar({ color: CORES.laranja, ink: CORES.escura })} className={link}>
                  Botão laranja
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const { color, ink, accent } = estadoPadrao(categoria, layout);
                    editar({ color, ink, accent });
                  }}
                  className={link}
                >
                  Cores da categoria
                </button>
              </div>
            </details>
            <button
              type="button"
              className={link}
              onClick={() => comEspera("svg", async () => baixar(new Blob([await gerarSvg(arte)], { type: "image/svg+xml" }), `${nomeArquivo(arte, LAYOUTS[layout])}.svg`))}
            >
              Baixar em SVG
            </button>
          </aside>
        </div>
      )}

      {aba === "agenda" && <Agenda itens={agenda} aoMudar={setAgenda} aoCriar={() => setAba("criar")} avisar={setAviso} />}

      {aba === "artes" &&
        (artes && !artes.length ? (
          <div className="caixa p-12 text-center">
            <svg viewBox="0 0 260 98" className="mx-auto h-12 rounded-[10px] bg-[#fff7ee] px-3 py-1" aria-hidden dangerouslySetInnerHTML={{ __html: LOGO[0] }} />
            <p className="mt-4 text-[15px] font-semibold text-tinta">Nenhuma arte salva.</p>
            <p className="mt-1 text-sm text-tinta-3">Clique em Salvar na aba Criar para guardar uma arte e continuar depois.</p>
          </div>
        ) : (
          <ul className="grade-cards [--card-min:160px]">
            {(artes ?? []).map((a) => (
              <li key={a.id} className="caixa overflow-hidden">
                <button type="button" onClick={() => abrirArte(a.id)} disabled={Boolean(ocupado)} className="block w-full text-left">
                  <span className="block aspect-[4/5] bg-rebaixo">{a.capa && <img src={`/api/fotos/${a.capa}`} alt="" className="h-full w-full object-contain" />}</span>
                  <span className="block px-3 pt-3 text-xs font-bold text-tinta">
                    <span className="line-clamp-2">{a.nome}</span>
                  </span>
                </button>
                <div className="flex items-center justify-between px-3 pb-2 pt-1">
                  <span className="num text-[11px] text-tinta-3">{dataHora(a.atualizado_em)}</span>
                  <button type="button" onClick={() => apagarArte(a)} aria-label={`Apagar ${a.nome}`} className="grid h-8 w-8 place-items-center rounded-lg text-tinta-3 hover:text-erro">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ))}

      <GavetaProdutos aberta={produtosAberto} categoria={categoria} aoFechar={() => setProdutosAberto(false)} aoEscolher={usarOferta} />
      <GavetaAgendar
        arte={publicando}
        nome={nomeArte}
        oferta={oferta}
        aoFechar={() => setPublicando(null)}
        aoAgendar={(itens, texto) => {
          setAgenda(itens);
          setPublicando(null);
          setAba("agenda");
          setAviso(texto);
        }}
      />
      <div role="status" aria-live="polite">
        {aviso && <p className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-[12px] bg-acao px-5 py-3 text-sm font-semibold text-acao-texto shadow-[var(--sombra-alta)]">{aviso}</p>}
      </div>
    </div>
  );
}
