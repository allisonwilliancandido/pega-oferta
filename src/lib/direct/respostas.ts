/** Decide o que responder: le a mensagem, acha a oferta e monta as mensagens. Nao envia nada. */
import { getDb, type Marca } from "../db";
import { getDbV3 } from "../db-v3";
import { ofertaServeAoPedido } from "../casamento";
import { motivoBloqueioLink } from "../disparador";
import { tituloCurto } from "../estudio/regras";
import { listarGrupos } from "../grupos";
import { NICHOS_POR_ID } from "../nichos";
import { limparTituloOferta } from "../parser";
import { ofertaPublica, postDoCodigo, type OfertaComNichos as Oferta, type PostComCodigo } from "./codigos";
import {
  botaoUrl, conviteValido, cortar, grupoDaOferta, lerPedido, linhaDePreco, linkDoAviso, reais,
  type Botao, type Cartao, type Mensagem, type Pedido,
} from "./regras";
import { lerDadosWhatsapp } from "./whatsapp";
import { enderecoPublico, lerZernio } from "./zernio";

const DIA = 86_400_000;
/** Depois disso o preco provavelmente mudou: a resposta avisa e mostra parecidos. */
const DIAS_VALENDO = 3;

export interface Resposta {
  pedido: Pedido["tipo"];
  mensagens: Mensagem[];
  oferta_id: string;
  codigo: string;
  /** Post que trouxe a pessoa, para contar respostas por story. */
  post_id: number;
  resumo: string;
}

/** Ofertas que da para mandar: recentes, com preco e com o link de afiliado certo. */
function ofertasValendo(): Oferta[] {
  const db = getDb();
  const desde = new Date(Date.now() - DIAS_VALENDO * DIA).toISOString();
  const marcas = new Map(
    (db.prepare("SELECT * FROM marcas").all() as unknown as Marca[]).map((m) => [m.id, m])
  );
  return (
    db
      .prepare("SELECT * FROM ofertas WHERE status = 'enviada' AND exemplo = 0 AND preco > 0 AND COALESCE(NULLIF(enviada_em, ''), criado_em) >= ? ORDER BY COALESCE(NULLIF(enviada_em, ''), criado_em) DESC LIMIT 600")
      .all(desde) as unknown as Oferta[]
  ).filter((o) => o.url_afiliado && !motivoBloqueioLink(o, marcas.get(o.marca_id)));
}

function semRepetir(ofertas: Oferta[], fora = ""): Oferta[] {
  const vistos = new Set([fora]);
  return ofertas.filter((o) => !vistos.has(o.hash_dedup) && vistos.add(o.hash_dedup));
}

export function buscarOfertas(produto: string, precoMax: number, max = 3): Oferta[] {
  return semRepetir(ofertasValendo().filter((o) => ofertaServeAoPedido(o, { produto, precoMax })).sort((a, b) => a.preco - b.preco)).slice(0, max);
}

/** Mesmo nicho e preco parecido. */
function parecidas(oferta: Oferta, max = 3): Oferta[] {
  const nichos = (oferta.nichos || "").split(",").filter(Boolean);
  if (!nichos.length) return [];
  const longe = (o: Oferta) => Math.abs(Math.log(o.preco / Math.max(1, oferta.preco || o.preco)));
  return semRepetir(
    ofertasValendo().filter((o) => o.id !== oferta.id && (o.nichos || "").split(",").includes(nichos[0])).sort((a, b) => longe(a) - longe(b)),
    oferta.hash_dedup
  ).slice(0, max);
}

/** Sempre a pagina propria, nunca a loja: conta a visita e a Amazon nao aceita link de afiliado em mensagem privada. */
function linkDaOferta(oferta: Oferta, codigo = ""): string {
  return codigo ? `${enderecoPublico()}/${codigo}?d=1` : `${enderecoPublico()}/bio?p=${encodeURIComponent(oferta.id)}&d=1`;
}

const titulo = (o: Oferta) => limparTituloOferta(o.titulo) || o.titulo;

/** Numero que recebe o "Avisar se baixar": o digitado na tela ou o ligado ao pega. Vazio = sem botao. */
function numeroDoAviso(c = lerZernio()): string {
  return c.botao_avisar ? c.whatsapp || lerDadosWhatsapp().numero : "";
}

/** Convites em uso: o digitado na tela vale mais que o lido do WhatsApp. */
export function convites(c = lerZernio()) {
  const lidos = lerDadosWhatsapp();
  const grupos = listarGrupos()
    .filter((g) => g.jid.endsWith("@g.us"))
    .map((g) => ({
      jid: g.jid,
      nome_grupo: g.nome || g.jid,
      nichos: g.nichos,
      nome: (NICHOS_POR_ID.get(g.nichos[0])?.nome || "").split(/ (?:&|e) /)[0],
      digitado: conviteValido(c.convites[g.jid]),
      link: conviteValido(c.convites[g.jid]) || conviteValido(lidos.convites[g.jid]),
    }));
  const cascata = getDbV3().prepare("SELECT link_convite FROM grupos_cascata WHERE ativo = 1 ORDER BY ordem LIMIT 1").get() as { link_convite: string } | undefined;
  // Grupo sem nicho recebe de tudo: e o geral quando ninguem cadastrou outro
  const semNicho = grupos.find((g) => !g.nichos.length && g.link)?.link || "";
  return { grupos, geral: conviteValido(c.grupo_geral) || conviteValido(cascata?.link_convite) || semNicho };
}

function cartao(oferta: Oferta, codigo: string, completo: boolean): Cartao {
  const c = lerZernio();
  const buttons: Botao[] = [botaoUrl("Ver oferta", linkDaOferta(oferta, codigo))];
  const aviso = completo && oferta.preco > 1 ? linkDoAviso(numeroDoAviso(c), tituloCurto(titulo(oferta)), oferta.preco - 0.01) : "";
  if (aviso) buttons.push(botaoUrl("Avisar se baixar", aviso));
  if (completo && c.botao_grupo) {
    const { grupos, geral } = convites(c);
    const g = grupoDaOferta(oferta.nichos, grupos, geral);
    if (g) buttons.push(botaoUrl(g.titulo, g.link));
  }
  return {
    title: cortar(titulo(oferta), 80),
    subtitle: linhaDePreco(oferta),
    // Foto pelo nosso endereco: vira JPEG (o Instagram nao aceita WebP) e nao depende da loja liberar
    ...(oferta.imagem_url ? { imageUrl: `${enderecoPublico()}/bio/foto/${encodeURIComponent(oferta.id)}` } : {}),
    buttons,
  };
}

const cartoes = (elements: Cartao[]): Mensagem => ({ template: { type: "generic", elements } });

function apresentacao(oferta: Oferta | null, codigo: string): string {
  const conta = lerZernio().conta_nome;
  return [
    `Oi! Aqui é o atendimento automático${conta ? ` do @${conta}` : ""} 🤖`,
    oferta ? `Sua oferta: ${cortar(titulo(oferta), 120)}${oferta.preco > 0 ? `, ${reais(oferta.preco)}` : ""}.\nSe o cartão não abrir, o link é este: ${linkDaOferta(oferta, codigo)}` : "",
    "Para falar com uma pessoa, é só escrever aqui. Para eu parar de responder, mande PARAR.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export interface Entrada {
  texto: string;
  /** Veio como resposta a um story. */
  no_story: boolean;
  /** Post de origem, quando ja se sabe qual e. */
  post: PostComCodigo | null;
  primeira_vez: boolean;
}

export function montarResposta(e: Entrada): Resposta {
  const pedido = lerPedido(e.texto, e.no_story);
  const r: Resposta = { pedido: pedido.tipo, mensagens: [], oferta_id: "", codigo: "", post_id: 0, resumo: "" };
  const abrir = (oferta: Oferta | null, codigo = "") => {
    if (e.primeira_vez) r.mensagens.push({ message: apresentacao(oferta, codigo) });
  };
  if (pedido.tipo === "nada") return { ...r, resumo: "Não é pedido de oferta: fica para você responder." };
  if (pedido.tipo === "parar") {
    return { ...r, mensagens: [{ message: "Combinado, não respondo mais no automático. Para voltar, mande QUERO." }], resumo: "Pediu para parar." };
  }

  if (pedido.tipo === "busca") {
    const achadas = buscarOfertas(pedido.produto, pedido.precoMax);
    const oque = `${cortar(pedido.produto, 60)}${pedido.precoMax > 0 ? ` até ${reais(pedido.precoMax)}` : ""}`;
    if (achadas.length) {
      abrir(null);
      r.mensagens.push({ message: achadas.length === 1 ? `Achei 1 oferta de ${oque}:` : `Achei ${achadas.length} ofertas de ${oque}, da mais barata para a mais cara:` });
      r.mensagens.push(cartoes(achadas.map((o) => cartao(o, "", achadas.length === 1))));
      return { ...r, oferta_id: achadas[0].id, resumo: `Buscou ${oque}: ${achadas.length} oferta(s).` };
    }
    if (!pedido.certeza) return { ...r, pedido: "nada", resumo: `Perguntou por ${oque}, sem oferta agora: fica para você responder.` };
    abrir(null);
    const aviso = linkDoAviso(numeroDoAviso(), pedido.produto, pedido.precoMax);
    r.mensagens.push(
      aviso
        ? { message: `Ainda não tenho oferta de ${oque}. Quer que eu avise no WhatsApp quando aparecer? Toque no botão e envie a mensagem que já vai escrita.`, buttons: [botaoUrl("Me avise", aviso)] }
        : { message: `Ainda não tenho oferta de ${oque}. As de hoje estão aqui: ${enderecoPublico()}/bio?d=1` }
    );
    return { ...r, resumo: `Buscou ${oque}: nada agora.` };
  }

  const post = pedido.tipo === "codigo" ? postDoCodigo(pedido.codigo) : e.post;
  const oferta = post ? ofertaPublica(post.oferta_id) : null;
  if (!post || !oferta) {
    // Sem certeza de qual produto e: mostra os ultimos em vez de chutar
    const ultimas = semRepetir(ofertasDosUltimosStories()).slice(0, 3);
    abrir(null);
    if (pedido.tipo === "codigo") r.mensagens.push({ message: `Não achei o código ${pedido.codigo}. Confira na arte do story. Estas são as últimas ofertas:` });
    else r.mensagens.push({ message: ultimas.length ? "De qual oferta você quer o link? Estas são as últimas. Se for outra, me mande o código que aparece na arte (ex.: K47)." : `As ofertas de hoje estão aqui: ${enderecoPublico()}/bio?d=1` });
    if (ultimas.length) r.mensagens.push(cartoes(ultimas.map((o) => cartao(o, "", false))));
    return { ...r, resumo: pedido.tipo === "codigo" ? `Código ${pedido.codigo} não existe.` : "Não deu para saber de qual story: mandou as últimas." };
  }

  r.oferta_id = oferta.id;
  r.codigo = post.codigo;
  r.post_id = post.id;
  abrir(oferta, post.codigo);
  const passou = Date.now() - Date.parse(post.publicado_em || post.criado_em) > DIAS_VALENDO * DIA;
  if (oferta.status === "descartada" || passou) {
    const outras = parecidas(oferta);
    r.mensagens.push({
      message: `Essa oferta já tem alguns dias e pode ter acabado.${outras.length ? " Separei outras parecidas que estão valendo:" : ""}`,
    });
    r.mensagens.push(cartoes([cartao(oferta, post.codigo, !outras.length), ...outras.map((o) => cartao(o, "", false))]));
    return { ...r, resumo: `Oferta antiga e ${outras.length} parecida(s).` };
  }
  r.mensagens.push(cartoes([cartao(oferta, post.codigo, true)]));
  return { ...r, resumo: "Mandou a oferta." };
}

function ofertasDosUltimosStories(): Oferta[] {
  return getDb()
    .prepare(
      `SELECT o.* FROM ofertas o JOIN (SELECT oferta_id, MAX(publicado_em) AS quando FROM story_codigos WHERE publicado_em >= ? GROUP BY oferta_id) s
       ON s.oferta_id = o.id WHERE o.exemplo = 0 AND o.url_afiliado != '' ORDER BY s.quando DESC LIMIT 6`
    )
    .all(new Date(Date.now() - 2 * DIA).toISOString()) as unknown as Oferta[];
}

/**
 * Resposta a um comentario. So texto com link: o Instagram pode recusar botoes para quem nao
 * segue a conta, e a recusa gasta a unica mensagem que o comentario da direito.
 */
export function montarRespostaDeComentario(texto: string, post: PostComCodigo | null): Resposta {
  const pedido = lerPedido(texto, true);
  const r: Resposta = { pedido: pedido.tipo, mensagens: [], oferta_id: "", codigo: "", post_id: 0, resumo: "Comentário comum: fica para você responder." };
  if (pedido.tipo !== "quero" && pedido.tipo !== "codigo") return { ...r, pedido: "nada" };
  const alvo = pedido.tipo === "codigo" ? postDoCodigo(pedido.codigo) : post;
  const oferta = alvo ? ofertaPublica(alvo.oferta_id) : null;
  const conta = lerZernio().conta_nome;
  const oi = `Oi! Aqui é o atendimento automático${conta ? ` do @${conta}` : ""} 🤖`;
  if (!alvo || !oferta) {
    return { ...r, mensagens: [{ message: `${oi}\n\nAs ofertas estão todas aqui: ${enderecoPublico()}/bio?d=1` }], resumo: "Post sem oferta ligada: mandou a página das ofertas." };
  }
  return {
    ...r,
    oferta_id: oferta.id,
    codigo: alvo.codigo,
    post_id: alvo.id,
    mensagens: [{ message: `${oi}\n\nVocê pediu: ${cortar(titulo(oferta), 120)}\n${linhaDePreco(oferta)}\n\n${linkDaOferta(oferta, alvo.codigo)}` }],
    resumo: "Mandou a oferta no direct.",
  };
}
