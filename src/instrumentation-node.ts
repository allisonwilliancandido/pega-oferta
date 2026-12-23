import { tickPilotoAutomatico } from "./lib/automacao";
import { vigiarConexaoInterrompida } from "./lib/erros-benignos";
import { getDbGrupos, rodadaDeEnvios } from "./lib/grupos";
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
};

// Busca de ofertas: no ritmo que a pessoa configurou
if (!g.__pilotoTimer) {
  g.__pilotoTimer = setInterval(() => {
    tickPilotoAutomatico().catch(() => {});
  }, 30_000);
}

// Envio: relogio proprio, cada grupo no ritmo dele (nao espera a busca terminar)
if (!g.__enviosTimer) {
  g.__enviosTimer = setInterval(() => {
    rodadaDeEnvios()
      .then((r) => {
        if (r.postadas) console.log(`[envios] ${r.notas.join(" | ")}`);
      })
      .catch(() => {});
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
