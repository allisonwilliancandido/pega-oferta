import { NextResponse } from "next/server";
import { getConfigOperacao } from "@/lib/db";
import { mascararChave } from "@/lib/buffer";
import { postDoCodigo } from "@/lib/direct/codigos";
import { dbDirect, rodadaDirect, type EventoDirect } from "@/lib/direct/fila";
import { conviteValido, normalizarCodigo, whatsappValido, type Mensagem } from "@/lib/direct/regras";
import { convites, montarResposta } from "@/lib/direct/respostas";
import { atualizarDoWhatsapp, lerDadosWhatsapp } from "@/lib/direct/whatsapp";
import {
  conferirZernio, contasInstagram, desligarConta, directAtivo, enderecoPublico, gravarZernio, lerZernio, ligarConta, linkParaConectar, testarWebhook,
  type ContaZernio,
} from "@/lib/direct/zernio";

export const dynamic = "force-dynamic";

function numeros() {
  const db = dbDirect();
  const desde = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const e = db
    .prepare(
      `SELECT COUNT(*) AS recebidas, SUM(status = 'respondido') AS respondidas, SUM(status = 'erro') AS erros,
              COUNT(DISTINCT CASE WHEN status = 'respondido' THEN conversa END) AS pessoas FROM direct_eventos WHERE criado_em >= ?`
    )
    .get(desde) as Record<string, number | null>;
  const v = db.prepare("SELECT SUM(visitas) AS visitas FROM story_codigos WHERE publicado_em >= ?").get(desde) as { visitas: number | null };
  return { recebidas: e.recebidas || 0, respondidas: e.respondidas || 0, erros: e.erros || 0, pessoas: e.pessoas || 0, visitas: v.visitas || 0 };
}

function historico() {
  return (dbDirect().prepare("SELECT * FROM direct_eventos ORDER BY rowid DESC LIMIT 20").all() as unknown as EventoDirect[]).map((e) => ({
    id: e.id, tipo: e.tipo, usuario: e.usuario, texto: e.texto, no_story: e.no_story === 1, status: e.status, resumo: e.resumo, codigo: e.codigo, criado_em: e.criado_em,
  }));
}

function retrato(contas?: ContaZernio[]) {
  const c = lerZernio();
  const { grupos, geral } = convites(c);
  const lidos = lerDadosWhatsapp();
  const ultimo = dbDirect().prepare("SELECT codigo FROM story_codigos WHERE publicado_em != '' AND tipo = 'story' ORDER BY publicado_em DESC LIMIT 1").get() as { codigo: string } | undefined;
  return {
    chave: mascararChave(c.chave),
    conta_id: c.conta_id,
    conta_nome: c.conta_nome,
    ligado: c.ligado,
    ativo: directAtivo(c),
    comentarios: c.comentarios,
    whatsapp: c.whatsapp,
    grupo_geral: c.grupo_geral,
    grupo_geral_padrao: c.grupo_geral ? "" : geral,
    grupos: grupos.map((g) => ({ jid: g.jid, nome: g.nome_grupo, digitado: g.digitado, pronto: Boolean(g.link) })),
    numero_lido: lidos.numero,
    convites_em: lidos.convites_em,
    botao_avisar: c.botao_avisar,
    botao_grupo: c.botao_grupo,
    erro: c.erro,
    conferido_em: c.conferido_em,
    teste_em: c.teste_em,
    endereco: enderecoPublico(),
    modo_teste: getConfigOperacao().modo_teste,
    ultimo_codigo: ultimo?.codigo || "",
    numeros: numeros(),
    historico: historico(),
    ...(contas ? { contas } : {}),
  };
}

export async function GET() {
  return NextResponse.json(retrato());
}

type Corpo = {
  acao?: string; chave?: string; conta_id?: string; ligado?: boolean; comentarios?: boolean; whatsapp?: string; grupo_geral?: string;
  convites?: Record<string, unknown>; texto?: string; no_story?: boolean;
  botao_avisar?: boolean; botao_grupo?: boolean;
};

const erro = (mensagem: string, status = 400) => NextResponse.json({ erro: mensagem }, { status });

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Corpo;
  try {
    switch (b.acao) {
      case "salvar_chave": {
        const chave = String(b.chave || "").trim();
        if (!/^[\x21-\x7e]{16,300}$/.test(chave)) return erro("Chave do Zernio inválida. Copie de novo, sem espaços.");
        const contas = await contasInstagram(chave);
        const antes = lerZernio();
        gravarZernio({ chave, erro: "" });
        // Chave nova da mesma conta: continua como estava
        if (antes.conta_id && contas.some((c) => c.id === antes.conta_id)) await conferirZernio();
        else if (antes.conta_id) gravarZernio({ conta_id: "", conta_nome: "", webhook_id: "", segredo: "", ligado: false });
        else if (contas.length === 1 && contas[0].ok) await ligarConta(contas[0].id);
        rodadaDirect().catch(() => {});
        return NextResponse.json(retrato(contas));
      }
      case "contas":
        return NextResponse.json(retrato(await contasInstagram()));
      case "conectar_instagram":
        return NextResponse.json({ url: await linkParaConectar() });
      case "escolher_conta":
        await ligarConta(String(b.conta_id || ""));
        return NextResponse.json(retrato());
      case "testar":
        await conferirZernio();
        await testarWebhook();
        return NextResponse.json(retrato());
      case "ligar": {
        if (b.ligado && !lerZernio().webhook_id) return erro("Escolha a conta do Instagram antes de ligar.");
        if (b.ligado) {
          const c = await conferirZernio();
          if (c.erro) return erro(c.erro);
        }
        gravarZernio({ ligado: Boolean(b.ligado) });
        return NextResponse.json(retrato());
      }
      case "salvar_ajustes": {
        const whatsapp = whatsappValido(b.whatsapp);
        if (String(b.whatsapp || "").trim() && !whatsapp) return erro("WhatsApp inválido. Use DDD e número, só os dígitos.");
        const geral = conviteValido(b.grupo_geral);
        if (String(b.grupo_geral || "").trim() && !geral) return erro("O convite do grupo geral deve começar com https://chat.whatsapp.com/.");
        const links: Record<string, string> = {};
        for (const g of convites().grupos) {
          const bruto = String(b.convites?.[g.jid] ?? "").trim();
          if (!bruto) continue;
          const link = conviteValido(bruto);
          if (!link) return erro(`O convite de "${g.nome_grupo}" deve começar com https://chat.whatsapp.com/.`);
          links[g.jid] = link;
        }
        gravarZernio({ whatsapp, grupo_geral: geral, convites: links, comentarios: b.comentarios !== false, botao_avisar: b.botao_avisar !== false, botao_grupo: b.botao_grupo !== false });
        return NextResponse.json(retrato());
      }
      case "ler_whatsapp":
        try {
          await atualizarDoWhatsapp();
        } catch (e) {
          return erro(e instanceof Error && e.message.startsWith("O WhatsApp") ? e.message : "O serviço do WhatsApp não respondeu. Tente de novo em um minuto.", 503);
        }
        return NextResponse.json(retrato());
      case "simular": {
        // Mostra o que seria respondido, sem enviar nada. Funciona antes de criar a conta
        const texto = String(b.texto || "").slice(0, 500);
        const codigo = (dbDirect().prepare("SELECT codigo FROM story_codigos WHERE publicado_em != '' AND tipo = 'story' ORDER BY publicado_em DESC LIMIT 1").get() as { codigo: string } | undefined)?.codigo;
        const r = montarResposta({ texto, no_story: b.no_story === true, post: b.no_story ? postDoCodigo(normalizarCodigo(codigo)) : null, primeira_vez: false });
        return NextResponse.json({ resumo: r.resumo, mensagens: r.mensagens satisfies Mensagem[] });
      }
      case "remover":
        await desligarConta();
        return NextResponse.json(retrato());
      default:
        return erro("Ação desconhecida.");
    }
  } catch (e) {
    return erro(e instanceof Error ? e.message : "Falha ao falar com o Zernio.", 502);
  }
}
