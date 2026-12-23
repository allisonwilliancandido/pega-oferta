import { gerarId, getDb, getConfigOperacao, type Marca, type Oferta } from "./db";
import { getDbV3, type CrmContato } from "./db-v3";
import type { MonitorPreco } from "./db-v4";
import { emModoTeste, motivoBloqueioLink, motivoTravaVip } from "./disparador";
import { fotoParaWhatsapp } from "./fotos-locais";
import { normalizarIntervaloVip } from "./intervalo-vip";
import { ofertaServeAoPedido } from "./casamento";
import { cabecalhosWhatsapp } from "./segredo-interno";

/**
 * Pedidos VIP no automatico: confirma o pedido ("anotado") e avisa quando a oferta aparece.
 * Tudo sai no privado pelo WhatsApp e entra nas mesmas travas anti-ban dos grupos
 * (limite do dia e janela de horario; o intervalo entre mensagens e proprio do VIP). Um aviso por pedido.
 */

const WA_URL = (process.env.WHATSAPP_URL || "http://127.0.0.1:4320").replace(/\/+$/, "");

export interface ConfigVip {
  /** Avisa o contato sozinho quando aparece oferta do pedido (e quando o monitor dele bate o alvo). */
  aviso_auto: boolean;
  /** Responde "anotado" quando o pedido chega pelo WhatsApp. */
  confirmacao_auto: boolean;
  /** Segundos entre uma mensagem VIP e a proxima (so no privado; nao usa o intervalo global). */
  intervalo_segundos: number;
}

function lerCfg(chave: string, padrao: string): string {
  const row = getDbV3().prepare("SELECT valor FROM configuracoes WHERE chave = ?").get(chave) as { valor: string } | undefined;
  return row?.valor ?? padrao;
}

export function getConfigVip(): ConfigVip {
  return {
    aviso_auto: lerCfg("vip_aviso_auto", "true") !== "false",
    confirmacao_auto: lerCfg("vip_confirmacao_auto", "true") !== "false",
    intervalo_segundos: normalizarIntervaloVip(lerCfg("vip_intervalo_segundos", "")),
  };
}

export function salvarConfigVip(parcial: Partial<ConfigVip>): ConfigVip {
  const db = getDbV3();
  const grava = db.prepare(
    "INSERT INTO configuracoes (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor"
  );
  if (parcial.aviso_auto !== undefined) grava.run("vip_aviso_auto", String(Boolean(parcial.aviso_auto)));
  if (parcial.confirmacao_auto !== undefined) grava.run("vip_confirmacao_auto", String(Boolean(parcial.confirmacao_auto)));
  if (parcial.intervalo_segundos !== undefined) {
    grava.run("vip_intervalo_segundos", String(normalizarIntervaloVip(parcial.intervalo_segundos)));
  }
  return getConfigVip();
}

/** Numero brasileiro sem o 55 (11999998888) vira 5511999998888. JID de grupo/contato passa direto. */
export function normalizarTelefone(telefone: string): string {
  const t = (telefone || "").trim();
  if (!t || t.includes("@")) return t;
  const digitos = t.replace(/\D/g, "");
  return digitos.length === 10 || digitos.length === 11 ? `55${digitos}` : digitos;
}

function reais(n: number): string {
  return `R$ ${n.toFixed(2).replace(".", ",")}`;
}

function primeiroNome(nome: string): string {
  const n = (nome || "").trim().split(/\s+/)[0] || "";
  // "Lead 1234" e nome inventado quando o WhatsApp nao informa
  return /^lead$/i.test(n) ? "" : n;
}

export function textoAvisoVip(contato: Pick<CrmContato, "nome">, oferta: Oferta): string {
  const nome = primeiroNome(contato.nome);
  return [
    `Oi${nome ? `, ${nome}` : ""}! Apareceu o que você pediu:`,
    "",
    `*${oferta.titulo}*`,
    oferta.preco > 0 ? `💰 ${reais(oferta.preco)}` : null,
    oferta.cupom ? `🎟️ Cupom: ${oferta.cupom}` : null,
    "",
    `🛒 ${oferta.url_afiliado}`,
  ]
    .filter((l): l is string => l !== null)
    .join("\n");
}

export function textoConfirmacaoVip(contato: Pick<CrmContato, "nome" | "desejo_produto" | "desejo_preco_max">): string {
  const nome = primeiroNome(contato.nome);
  const ate = contato.desejo_preco_max > 0 ? ` por até ${reais(contato.desejo_preco_max)}` : "";
  return [
    `Anotado${nome ? `, ${nome}` : ""}! ✅`,
    `Vou ficar de olho em *${contato.desejo_produto}*${ate} e te aviso por aqui assim que aparecer.`,
    "",
    "Eu aviso uma vez só por pedido. Para trocar o pedido, é só mandar outro.",
  ].join("\n");
}

export interface ResultadoPrivado {
  ok: boolean;
  /** Bloqueado pelas travas ou modo teste: nao e erro, tenta de novo depois. */
  adiado?: boolean;
  detalhe: string;
}

/**
 * Envia 1 mensagem no privado respeitando modo teste e travas anti-ban, e registra em "envios".
 * Nao grava nada quando as travas seguram (a rodada tenta de novo sozinha).
 */
export async function enviarPrivado(opts: {
  telefone: string;
  texto: string;
  imagemUrl?: string;
  /** Oferta do aviso, ou um rotulo (ex.: "vip-confirmacao") quando nao ha oferta. */
  referencia: string;
}): Promise<ResultadoPrivado> {
  if (emModoTeste()) return { ok: false, adiado: true, detalhe: "Modo teste ativo: aviso VIP automatico fica parado." };
  const telefone = normalizarTelefone(opts.telefone);
  if (!telefone) return { ok: false, detalhe: "Contato sem telefone." };
  const trava = motivoTravaVip(getConfigVip().intervalo_segundos);
  if (trava) return { ok: false, adiado: true, detalhe: trava };

  const db = getDb();
  const registrar = (status: "enviado" | "erro", detalhe: string) =>
    db
      .prepare(
        "INSERT INTO envios (id, oferta_id, conexao_id, canal, destino, status, detalhe, mensagem, criado_em) VALUES (?, ?, NULL, 'vip', ?, ?, ?, ?, ?)"
      )
      .run(gerarId("env"), opts.referencia, telefone, status, detalhe, opts.texto, new Date().toISOString());

  try {
    const res = await fetch(`${WA_URL}/enviar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...cabecalhosWhatsapp() },
      body: JSON.stringify({ destino: telefone, texto: opts.texto, ...fotoParaWhatsapp(opts.imagemUrl || "") }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; erro?: string };
    if (!res.ok || !data.ok) {
      const erro = data.erro || `WhatsApp respondeu HTTP ${res.status}.`;
      // WhatsApp caido nao e culpa do pedido: nao enche o historico, so tenta depois
      if (res.status === 503) return { ok: false, adiado: true, detalhe: erro };
      registrar("erro", erro);
      return { ok: false, detalhe: erro };
    }
    registrar("enviado", "Aviso VIP no privado.");
    return { ok: true, detalhe: "Enviado." };
  } catch {
    return { ok: false, adiado: true, detalhe: "Servico do WhatsApp fora do ar." };
  }
}

/** Responde "anotado" no privado. Uma vez por pedido: marca confirmado_em quando sai. */
export async function confirmarPedido(contatoId: string): Promise<ResultadoPrivado> {
  const db = getDbV3();
  const c = db.prepare("SELECT * FROM crm_contatos WHERE id = ?").get(contatoId) as unknown as CrmContato | undefined;
  if (!c || !c.desejo_produto.trim()) return { ok: false, detalhe: "Pedido nao encontrado." };
  if (c.confirmado_em) return { ok: false, detalhe: "Pedido ja confirmado." };
  if (!getConfigVip().confirmacao_auto) return { ok: false, adiado: true, detalhe: "Confirmacao automatica desligada." };
  const r = await enviarPrivado({
    telefone: c.telefone,
    texto: textoConfirmacaoVip(c),
    referencia: `vip-confirmacao:${c.id}`,
  });
  if (r.ok) db.prepare("UPDATE crm_contatos SET confirmado_em = ? WHERE id = ?").run(new Date().toISOString(), c.id);
  return r;
}

/** Melhor oferta (a mais barata) para o pedido, so link de loja oficial com a sua tag. */
export function acharOfertaDoPedido(c: Pick<CrmContato, "desejo_produto" | "desejo_preco_max">): Oferta | null {
  const db = getDb();
  const horas = Math.max(1, getConfigOperacao().expirar_ofertas_horas || 24);
  const desde = new Date(Date.now() - horas * 3600_000).toISOString();
  const ofertas = db
    .prepare(
      "SELECT * FROM ofertas WHERE status IN ('nova', 'aprovada', 'enviada') AND exemplo = 0 AND criado_em >= ? ORDER BY criado_em DESC LIMIT 400"
    )
    .all(desde) as unknown as Oferta[];
  const marcas = new Map<string, Marca | undefined>();
  const candidatas = ofertas
    .filter((o) => ofertaServeAoPedido(o, { produto: c.desejo_produto, precoMax: c.desejo_preco_max }))
    .sort((a, b) => a.preco - b.preco);
  for (const o of candidatas) {
    if (!marcas.has(o.marca_id)) {
      marcas.set(o.marca_id, db.prepare("SELECT * FROM marcas WHERE id = ?").get(o.marca_id) as unknown as Marca | undefined);
    }
    if (!o.url_afiliado) continue;
    if (motivoBloqueioLink(o, marcas.get(o.marca_id))) continue;
    return o;
  }
  return null;
}

// Depois de uma falha real, espera um pouco antes de tentar o mesmo pedido de novo
const falhouEm = new Map<string, number>();
const ESPERA_APOS_FALHA_MS = 5 * 60_000;
function podeTentar(chave: string): boolean {
  const t = falhouEm.get(chave);
  return !t || Date.now() - t > ESPERA_APOS_FALHA_MS;
}

let rodando = false;

/**
 * Uma rodada: no maximo 1 mensagem privada. Ordem: aviso de oferta > aviso do monitor > confirmacao pendente.
 * Chamada a cada 30s pelo relogio do servidor.
 */
export async function rodadaVip(): Promise<{ enviado: boolean; nota: string }> {
  if (rodando) return { enviado: false, nota: "rodada em andamento" };
  rodando = true;
  try {
    if (emModoTeste()) return { enviado: false, nota: "modo teste" };
    const cfg = getConfigVip();
    if (!cfg.aviso_auto && !cfg.confirmacao_auto) return { enviado: false, nota: "desligado" };
    if (motivoTravaVip(cfg.intervalo_segundos)) return { enviado: false, nota: "travas" };

    const db = getDbV3();

    if (cfg.aviso_auto) {
      // 1) pedido VIP com oferta que combina
      const pedidos = db
        .prepare(
          "SELECT * FROM crm_contatos WHERE status = 'ativo' AND telefone != '' AND desejo_produto != '' AND avisado_em = '' ORDER BY criado_em ASC LIMIT 100"
        )
        .all() as unknown as CrmContato[];
      for (const c of pedidos) {
        if (!podeTentar(`c:${c.id}`)) continue;
        const oferta = acharOfertaDoPedido(c);
        if (!oferta) continue;
        const r = await enviarPrivado({
          telefone: c.telefone,
          texto: textoAvisoVip(c, oferta),
          imagemUrl: oferta.imagem_url,
          referencia: oferta.id,
        });
        if (r.ok) {
          db.prepare("UPDATE crm_contatos SET status = 'avisado', avisado_em = ?, avisado_oferta_id = ? WHERE id = ?").run(
            new Date().toISOString(),
            oferta.id,
            c.id
          );
          return { enviado: true, nota: `aviso VIP para ${c.nome}` };
        }
        if (r.adiado) return { enviado: false, nota: r.detalhe };
        falhouEm.set(`c:${c.id}`, Date.now());
      }

      // 2) monitor de preco ligado a um contato que bateu o alvo
      const monitores = db
        .prepare(
          "SELECT * FROM monitores_preco WHERE ativo = 1 AND status = 'alvo_atingido' AND contato_id != '' AND avisado_em = '' LIMIT 50"
        )
        .all() as unknown as MonitorPreco[];
      for (const m of monitores) {
        if (!podeTentar(`m:${m.id}`)) continue;
        const contato = db.prepare("SELECT * FROM crm_contatos WHERE id = ?").get(m.contato_id || "") as unknown as CrmContato | undefined;
        if (!contato || !contato.telefone.trim()) continue;
        const oferta = db
          .prepare("SELECT * FROM ofertas WHERE url_original = ? AND preco > 0 AND preco <= ? ORDER BY criado_em DESC LIMIT 1")
          .get(m.url, m.preco_alvo) as unknown as Oferta | undefined;
        if (!oferta) continue;
        const marca = db.prepare("SELECT * FROM marcas WHERE id = ?").get(oferta.marca_id) as unknown as Marca | undefined;
        if (motivoBloqueioLink(oferta, marca)) continue;
        const r = await enviarPrivado({
          telefone: contato.telefone,
          texto: textoAvisoVip(contato, oferta).replace("Apareceu o que você pediu:", "O preço que você queria chegou:"),
          imagemUrl: oferta.imagem_url,
          referencia: oferta.id,
        });
        if (r.ok) {
          db.prepare("UPDATE monitores_preco SET avisado_em = ? WHERE id = ?").run(new Date().toISOString(), m.id);
          return { enviado: true, nota: `aviso do monitor para ${contato.nome}` };
        }
        if (r.adiado) return { enviado: false, nota: r.detalhe };
        falhouEm.set(`m:${m.id}`, Date.now());
      }
    }

    // 3) confirmacoes que nao puderam sair na hora (travas, WhatsApp fora)
    if (cfg.confirmacao_auto) {
      const pendentes = db
        .prepare(
          "SELECT id FROM crm_contatos WHERE status = 'ativo' AND telefone != '' AND desejo_produto != '' AND confirmado_em = '' AND avisado_em = '' AND tags LIKE '%auto%' ORDER BY criado_em ASC LIMIT 20"
        )
        .all() as unknown as Array<{ id: string }>;
      for (const p of pendentes) {
        if (!podeTentar(`k:${p.id}`)) continue;
        const r = await confirmarPedido(p.id);
        if (r.ok) return { enviado: true, nota: "confirmacao de pedido" };
        if (r.adiado) return { enviado: false, nota: r.detalhe };
        falhouEm.set(`k:${p.id}`, Date.now());
      }
    }
    return { enviado: false, nota: "nada a avisar" };
  } finally {
    rodando = false;
  }
}
