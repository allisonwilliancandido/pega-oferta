import { getDb, type Oferta } from "@/lib/db";
import { lerModeloArte } from "@/lib/arte-story";
import { limparTituloOferta } from "@/lib/parser";
import { codigosDasOfertas, ofertaPublica, postDoCodigo } from "@/lib/direct/codigos";
import { normalizarCodigo } from "@/lib/direct/regras";
import { CODIGO_BIO, JID_BIO, JID_DIRECT, codigoPara, lerLinkProprio, linkProprioAtivo, registrarClique } from "@/lib/link-proprio";
import { linkDoDestino } from "@/lib/rastreio";
import { aparelhoDoUa, ehRobo, lojaDoLink } from "@/lib/rastreio-link";

export const dynamic = "force-dynamic";

const NOME_LOJA: Record<string, string> = { amazon: "Amazon", mercadolivre: "Mercado Livre", shopee: "Shopee", aliexpress: "AliExpress", natura: "Natura", avon: "Avon", magalu: "Magalu" };

function esc(v: string) {
  return v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}
const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** As ofertas que foram para o Instagram nos ultimos 7 dias, mais recentes primeiro. */
function ofertasDosStories(): Oferta[] {
  const desde = new Date(Date.now() - 7 * 86_400_000).toISOString();
  return getDb()
    .prepare(
      `SELECT o.* FROM ofertas o
       JOIN (SELECT e.oferta_id, MAX(e.criado_em) AS quando FROM envios e
             JOIN grupos_auto g ON g.jid = e.destino AND g.instancia = 'instagram'
             WHERE e.status IN ('enviado', 'simulado') AND e.criado_em >= ? GROUP BY e.oferta_id) s ON s.oferta_id = o.id
       WHERE o.url_afiliado != '' ORDER BY s.quando DESC LIMIT 40`
    )
    .all(desde) as unknown as Oferta[];
}

/** Link de cada oferta na bio: o guardado, ou um novo com a identificacao da bio (no maximo 8 novos por visita). */
async function linksDaBio(ofertas: Oferta[], canal: string): Promise<Map<string, string>> {
  const db = getDb();
  const cfg = lerLinkProprio();
  const ativo = linkProprioAtivo(cfg);
  const mapa = new Map<string, string>();
  const novas: Oferta[] = [];
  for (const o of ofertas) {
    const salvo = db.prepare("SELECT codigo, url FROM links_curtos WHERE oferta_id = ? AND jid = ?").get(o.id, canal) as { codigo: string; url: string } | undefined;
    if (salvo) mapa.set(o.id, salvo.url + "\u0000" + salvo.codigo);
    else novas.push(o);
  }
  await Promise.all(
    novas.slice(0, 8).map(async (o) => {
      const url = await linkDoDestino(o, canal, canal === JID_BIO ? "Link na bio" : "Direct do Instagram", "instagram");
      mapa.set(o.id, url + "\u0000" + codigoPara(o.id, canal, url));
    })
  );
  const final = new Map<string, string>();
  for (const o of ofertas) {
    const [url, codigo] = (mapa.get(o.id) || o.url_afiliado).split("\u0000");
    const loja = lojaDoLink(url);
    final.set(o.id, ativo && codigo && loja && loja !== "amazon" && cfg.lojas.includes(loja) ? `${cfg.url}/l/${codigo}` : url);
  }
  return final;
}

export async function GET(req: Request) {
  const ua = req.headers.get("user-agent") || "";
  if (!ehRobo(ua)) {
    const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",").pop()?.trim() || "";
    try {
      registrarClique(CODIGO_BIO, ip, ua, aparelhoDoUa(ua));
    } catch {
      /* visita sem contar nao quebra a pagina */
    }
  }
  const modelo = lerModeloArte();
  const marca = (getDb().prepare("SELECT nome FROM marcas ORDER BY criado_em ASC LIMIT 1").get() as { nome: string } | undefined)?.nome || "Ofertas";
  const nome = modelo.arroba ? modelo.arroba.replace(/^@?/, "@") : marca;
  const busca = new URL(req.url).searchParams;
  const pedido = (busca.get("c") || "").trim().slice(0, 40);
  const codigo = normalizarCodigo(pedido);
  // Quem digitou um produto no lugar do codigo cai na busca por nome
  const procura = pedido && !codigo ? pedido : "";
  const post = postDoCodigo(codigo);
  const pedida = ofertaPublica(post?.oferta_id || busca.get("p") || "");
  const dosStories = ofertasDosStories();
  const ofertas = pedida ? [pedida, ...dosStories.filter((o) => o.id !== pedida.id)] : dosStories;
  const links = await linksDaBio(ofertas, busca.has("d") ? JID_DIRECT : JID_BIO);
  const codigos = codigosDasOfertas(ofertas.map((o) => o.id));
  if (pedida && post) codigos.set(pedida.id, post.codigo);
  const destaque = pedida ? "A oferta que você pediu" : "Último story";
  const cor = /^#[0-9a-f]{6}$/i.test(modelo.cor) ? modelo.cor : "#b45309";
  const logo = /^data:image\/(png|jpeg|webp|svg\+xml);base64,/i.test(modelo.logo) ? modelo.logo : "";

  const linkSeguro = (u: string) => (/^https?:\/\//i.test(u) ? u : "#");
  const cards = ofertas
    .map((o, i) => {
      const titulo = limparTituloOferta(o.titulo) || o.titulo;
      const temAntigo = Boolean(o.preco_antigo && o.preco_antigo > o.preco);
      const loja = NOME_LOJA[o.loja] || "loja";
      const cod = codigos.get(o.id) || "";
      return `<li class="card${i === 0 ? " destaque" : ""}" data-busca="${esc(`${cod} ${titulo} ${loja}`)}">
  <a class="foto" href="${esc(linkSeguro(links.get(o.id) || o.url_afiliado))}" rel="sponsored noopener" tabindex="-1" aria-hidden="true">
    ${o.imagem_url && /^https:/.test(o.imagem_url) ? `<img src="${esc(o.imagem_url)}" alt="" ${i > 3 ? 'loading="lazy"' : ""}>` : `<span class="sem-foto">${esc(loja)}</span>`}
    ${o.desconto_pct ? `<span class="selo">-${o.desconto_pct}%</span>` : ""}
  </a>
  <div class="info">
    ${i === 0 ? `<span class="etiqueta">${destaque}</span>` : ""}
    <span class="loja">${esc(loja)}${cod ? `<b class="cod">${esc(cod)}</b>` : ""}</span>
    <h2>${esc(titulo)}</h2>
    <p class="preco">${o.preco > 0 ? `<strong>${reais(o.preco)}</strong>` : ""}${temAntigo ? ` <s>${reais(o.preco_antigo as number)}</s>` : ""}</p>
    ${o.cupom ? `<button class="cupom" type="button" data-cupom="${esc(o.cupom)}">Cupom <b>${esc(o.cupom)}</b><span>copiar</span></button>` : ""}
    <a class="ir" href="${esc(linkSeguro(links.get(o.id) || o.url_afiliado))}" rel="sponsored noopener">Ver ${/^(Mercado Livre|AliExpress|Magalu)$/.test(loja) ? "no" : "na"} ${esc(loja)}</a>
  </div>
</li>`;
    })
    .join("\n");

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(nome)} · ofertas dos stories</title>
<meta name="description" content="As ofertas que passaram nos stories de ${esc(nome)}.">
<meta name="theme-color" content="${cor}">
<style>
  :root { --cor: ${cor}; --fundo: #f6f3ee; --tinta: #1c1917; --tinta-2: #57534e; --linha: #e7e1d8; }
  @media (prefers-color-scheme: dark) { :root { --fundo: #141210; --tinta: #f5f1ea; --tinta-2: #a8a29e; --linha: #2a2622; } .card { background: #1d1a17 !important; } }
  * { box-sizing: border-box; margin: 0; }
  body { font: 15px/1.45 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background: var(--fundo); color: var(--tinta); -webkit-tap-highlight-color: transparent; }
  header { padding: max(28px, env(safe-area-inset-top)) 20px 18px; text-align: center; }
  header img { height: 56px; max-width: 70%; object-fit: contain; display: block; margin: 0 auto 12px; }
  .avatar { width: 64px; height: 64px; border-radius: 50%; background: var(--cor); color: #fff; display: grid; place-items: center; margin: 0 auto 12px; font-weight: 800; font-size: 26px; }
  h1 { font-size: 22px; letter-spacing: -0.02em; }
  header p { color: var(--tinta-2); margin-top: 4px; font-size: 14px; }
  ul { list-style: none; padding: 0 14px 28px; max-width: 760px; margin: 0 auto; display: grid; grid-template-columns: 1fr; gap: 12px; }
  @media (min-width: 560px) { ul { grid-template-columns: 1fr 1fr; } }
  .card { background: #fff; border-radius: 18px; overflow: hidden; display: grid; grid-template-columns: 118px 1fr; box-shadow: 0 1px 0 var(--linha); }
  @media (min-width: 560px) { .card { grid-template-columns: 1fr; } .foto { aspect-ratio: 1 / 1; height: auto !important; } }
  .foto { position: relative; display: block; background: #fff; height: 100%; min-height: 132px; }
  .foto img { position: absolute; inset: 10px; width: calc(100% - 20px); height: calc(100% - 20px); object-fit: contain; }
  .sem-foto { position: absolute; inset: 0; display: grid; place-items: center; color: #a8a29e; font-weight: 700; }
  .selo { position: absolute; top: 8px; left: 8px; background: var(--cor); color: #fff; font-weight: 800; font-size: 13px; padding: 3px 8px; border-radius: 999px; font-variant-numeric: tabular-nums; }
  .cupom { margin-bottom: 4px; }
  .info { padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .loja { font-size: 12px; font-weight: 700; color: var(--cor); }
  h2 { font-size: 14px; font-weight: 600; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .preco { margin-top: 2px; font-variant-numeric: tabular-nums; }
  .preco strong { font-size: 20px; letter-spacing: -0.02em; }
  .preco s { color: var(--tinta-2); font-size: 13px; }
  .cupom { align-self: flex-start; font: inherit; font-size: 12px; border: 1.5px dashed var(--cor); color: var(--tinta); background: transparent; border-radius: 9px; padding: 4px 9px; cursor: pointer; display: inline-flex; gap: 6px; align-items: center; }
  .cupom span { color: var(--cor); font-weight: 700; }
  .ir { display: flex; align-items: center; justify-content: center; min-height: 44px; margin-top: auto; border-radius: 12px; background: var(--cor); color: #fff; font-weight: 700; text-decoration: none; font-size: 14px; }
  .ir:active { transform: scale(.98); }
  .busca { max-width: 760px; margin: 0 auto; padding: 0 14px 14px; }
  .busca input { width: 100%; min-height: 48px; font: inherit; font-size: 16px; color: var(--tinta); background: transparent; border: 1.5px solid var(--linha); border-radius: 14px; padding: 0 16px; }
  .busca input:focus { outline: none; border-color: var(--cor); }
  .aviso { max-width: 760px; margin: 0 auto; padding: 0 20px 14px; color: var(--tinta-2); font-size: 14px; }
  .etiqueta { font-size: 12px; font-weight: 700; color: var(--tinta-2); }
  .cod { float: right; color: var(--tinta-2); font-variant-numeric: tabular-nums; }
  .destaque { box-shadow: 0 0 0 2px var(--cor); }
  @media (min-width: 560px) { .destaque { grid-column: 1 / -1; grid-template-columns: 240px 1fr; } .destaque h2 { font-size: 18px; } .destaque .preco strong { font-size: 28px; } }
  [hidden] { display: none !important; }
  .vazio { text-align: center; color: var(--tinta-2); padding: 48px 24px; }
  footer { text-align: center; color: var(--tinta-2); font-size: 12px; padding: 0 20px max(28px, env(safe-area-inset-bottom)); }
</style>
</head>
<body>
<header>
  ${logo ? `<img src="${logo}" alt="${esc(nome)}">` : `<div class="avatar" aria-hidden="true">${esc(nome.replace(/^@/, "").slice(0, 1).toUpperCase())}</div>`}
  <h1>${esc(nome)}</h1>
  <p>${ofertas.length ? `As ${ofertas.length} ofertas que passaram nos stories` : "Ofertas dos stories"}</p>
</header>
${ofertas.length ? `<form class="busca" action="/bio" role="search"><input type="search" name="c" value="${esc(procura)}" placeholder="Código da arte (ex.: K47) ou produto" aria-label="Buscar por código ou produto" autocomplete="off" maxlength="40">${busca.has("d") ? '<input type="hidden" name="d" value="1">' : ""}</form>` : ""}
${codigo && !pedida ? `<p class="aviso">Não achei o código ${esc(codigo)}. Confira na arte do story ou procure pelo nome do produto.</p>` : ""}
<p class="aviso" id="nada" role="status" hidden>Nenhuma oferta da lista com essa busca. Se for um código, toque em buscar no teclado.</p>
${ofertas.length ? `<ul>${cards}</ul>` : `<p class="vazio">Nenhuma oferta nos stories desta semana. Volte mais tarde.</p>`}
<footer>Preços e estoque podem mudar a qualquer momento. Contém links de afiliado.</footer>
<script>
(function () {
  var campo = document.querySelector(".busca input"); if (!campo) return;
  var cards = [].slice.call(document.querySelectorAll(".card"));
  var limpar = function (t) { return t.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().trim(); };
  var textos = cards.map(function (c) { return limpar(c.dataset.busca); });
  function filtrar() {
    var partes = limpar(campo.value).split(/\\s+/).filter(Boolean), achou = 0;
    cards.forEach(function (c, i) { var ok = partes.every(function (p) { return textos[i].indexOf(p) >= 0; }); c.hidden = !ok; if (ok) achou++; });
    document.getElementById("nada").hidden = achou > 0;
  }
  campo.addEventListener("input", filtrar); if (campo.value) filtrar();
})();
document.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest(".cupom");
  if (!b) return;
  navigator.clipboard && navigator.clipboard.writeText(b.dataset.cupom).then(function () {
    var s = b.querySelector("span"); s.textContent = "copiado"; setTimeout(function () { s.textContent = "copiar"; }, 1600);
  });
});
</script>
</body>
</html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
