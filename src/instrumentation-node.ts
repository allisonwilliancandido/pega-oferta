import { tickPilotoAutomatico } from "./lib/automacao";
import { vigiarConexaoInterrompida } from "./lib/erros-benignos";
import { getDbGrupos, rodadaDeEnvios } from "./lib/grupos";
import { cuidarDoDirect } from "./lib/direct/fila";
import { rodadaEstudio } from "./lib/estudio/agenda";
import { religarLinksSemLoja } from "./lib/religar-links";
import { rodadaVip } from "./lib/vip";

// Servico do WhatsApp parado no meio de um pedido nao deve parecer queda do painel no log
vigiarConexaoInterrompida();

// Prepara grupos/nichos e liga as fontes por nicho na primeira vez
try {
  getDbGrupos();
} catch {
  /* banco ainda nao pronto: tenta no proximo uso */
}

const g = globalThis as typeof globalThis & {
  __pilotoTimer?: ReturnType<typeof setInterval>;
  __enviosTimer?: ReturnType<typeof setInterval>;
  __linksTimer?: ReturnType<typeof setInterval>;
  __vipTimer?: ReturnType<typeof setInterval>;
  __directTimer?: ReturnType<typeof setInterval>;
};

// Busca de ofertas: no ritmo que a pessoa configurou
if (!g.__pilotoTimer) {
  g.__pilotoTimer = setInterval(() => {
    tickPilotoAutomatico().catch(() => {});
  }, 30_000);
}

// Envio: relogio proprio, cada grupo no ritmo dele (nao espera a busca terminar).
// O Estudio vai antes na mesma rodada: post com hora marcada nao perde a vez para a esteira,
// e os dois nunca mandam ao mesmo tempo (o intervalo entre envios e um so).
if (!g.__enviosTimer) {
  let ocupado = false;
  g.__enviosTimer = setInterval(async () => {
    if (ocupado) return;
    ocupado = true;
    try {
      const e = await rodadaEstudio().catch((erro) => {
        console.error("[estudio] Falha na rodada:", erro);
        return { enviados: 0 };
      });
      if (e.enviados) console.log(`[estudio] ${e.enviados} post(s) enviados`);
      const r = await rodadaDeEnvios();
      if (r.postadas) console.log(`[envios] ${r.notas.join(" | ")}`);
    } catch {
      /* tenta de novo na proxima rodada */
    } finally {
      ocupado = false;
    }
  }, 20_000);
}

// Ofertas que cairam por link (encurtador novo, vitrine do ML): tenta de novo e devolve pra esteira
if (!g.__linksTimer) {
  g.__linksTimer = setInterval(() => {
    religarLinksSemLoja().catch(() => {});
  }, 60_000);
}

// Pedidos VIP: confirma o pedido e avisa no privado quando a oferta aparece (1 mensagem por rodada, com as travas anti-ban)
if (!g.__vipTimer) {
  g.__vipTimer = setInterval(() => {
    rodadaVip()
      .then((r) => {
        if (r.enviado) console.log(`[vip] ${r.nota}`);
      })
      .catch(() => {});
  }, 30_000);
}

// Direct do Instagram: a resposta sai na hora em que a mensagem chega; aqui so retoma o que ficou para tras
if (!g.__directTimer) {
  g.__directTimer = setInterval(() => {
    cuidarDoDirect().catch(() => {});
  }, 30_000);
}
