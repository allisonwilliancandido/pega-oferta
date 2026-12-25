let urlAtual = "";
let imagemAtual = "";
let precoDetectado = "";
let antigoDetectado = "";

/**
 * Roda dentro da pagina da loja. Preco: dado estruturado da loja (JSON-LD ou meta) primeiro;
 * depois o preco ao lado do titulo do produto. Nunca o primeiro "R$" da pagina (pode ser banner).
 */
function lerProduto() {
  const num = (t) => parseFloat(String(t).replace(/\./g, "").replace(",", ".")) || 0;
  const brl = (n) => (n > 0 ? n.toFixed(2).replace(".", ",") : "");
  const RE = /R\$\s*([\d.]+,\d{2})/;
  const meta = (q) => document.querySelector(q)?.getAttribute("content") || "";

  const ogImg =
    meta('meta[property="og:image"]') ||
    document.querySelector("img#landingImage")?.getAttribute("src") ||
    document.querySelector("img.ui-pdp-image")?.getAttribute("src") ||
    "";
  const ogTitle = meta('meta[property="og:title"]') || document.querySelector("h1")?.textContent?.trim() || document.title || "";

  // 1) JSON-LD: Product -> offers.price / lowPrice
  let preco = 0;
  const achar = (no) => {
    if (!no || preco) return;
    if (Array.isArray(no)) return no.forEach(achar);
    if (typeof no !== "object") return;
    const ofertas = no.offers ? [].concat(no.offers) : [];
    for (const o of ofertas) {
      const v = Number(o?.price ?? o?.lowPrice);
      if (v > 0) {
        preco = v;
        return;
      }
    }
    if (no["@graph"]) achar(no["@graph"]);
  };
  for (const sc of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      achar(JSON.parse(sc.textContent));
    } catch {}
  }
  // 2) meta tags de preco
  if (!preco) preco = num(meta('meta[property="product:price:amount"]') || meta('meta[property="og:price:amount"]') || meta('meta[itemprop="price"]'));

  const riscado = (el) => {
    for (let x = el; x && x !== document.body; x = x.parentElement) {
      if ((getComputedStyle(x).textDecorationLine || "").includes("line-through") || /^(DEL|S|STRIKE)$/.test(x.tagName)) return true;
    }
    return false;
  };
  // preco ao redor do titulo (h1): sobe ate achar um bloco com valores
  let antigo = 0;
  const h1 = document.querySelector("h1");
  let bloco = h1;
  for (let i = 0; i < 6 && bloco && !RE.test(bloco.innerText || ""); i++) bloco = bloco.parentElement;
  if (bloco) {
    for (const e of bloco.querySelectorAll("*")) {
      if (e.children.length) continue;
      const m = (e.textContent || "").match(RE);
      if (!m) continue;
      const v = num(m[1]);
      if (riscado(e)) {
        if (!antigo) antigo = v;
      } else if (!preco) preco = v;
    }
  }
  // 3) ultimo recurso (outras lojas): primeiro valor do texto da pagina
  let aproximado = false;
  if (!preco && !/(natura\.com|avon\.com\.br)/i.test(location.hostname)) {
    const m = document.body.innerText.match(RE);
    if (m) {
      preco = num(m[1]);
      aproximado = true;
    }
  }
  if (antigo <= preco) antigo = 0;
  return { titulo: ogTitle.trim(), imagem: ogImg, preco: brl(preco), antigo: brl(antigo), aproximado };
}

async function lerPagina() {
  const saved = await chrome.storage.local.get(["servidor", "token"]);
  if (saved.servidor) document.getElementById("servidor").value = saved.servidor;
  if (saved.token) document.getElementById("token").value = saved.token;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  urlAtual = tab.url || "";

  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: lerProduto,
  });

  if (result) {
    imagemAtual = result.imagem || "";
    precoDetectado = result.preco || "";
    antigoDetectado = result.antigo || "";
    document.getElementById("titulo").value = result.titulo || "";
    document.getElementById("preco").value = result.preco || "";
    document.getElementById("tituloPreview").textContent = result.titulo || urlAtual;
    document.getElementById("precoPreview").textContent = result.preco
      ? `R$ ${result.preco}${result.aproximado ? " (confira)" : ""}`
      : "Preco nao detectado: digite";
    if (imagemAtual) document.getElementById("foto").src = imagemAtual;
  }
}

/** Servidor fora desta maquina (VPS com dominio): pede permissao so para aquele endereco. */
async function pedirPermissaoServidor(servidor) {
  let origem;
  try {
    origem = new URL(servidor).origin;
  } catch {
    return Promise.resolve(false);
  }
  if (/^http:\/\/(localhost|127\.0\.0\.1):3000$/.test(origem)) return Promise.resolve(true);
  if (await chrome.permissions.contains({ origins: [`${origem}/*`] })) return true;
  return chrome.permissions.request({ origins: [`${origem}/*`] });
}

async function enviar(disparar) {
  const status = document.getElementById("status");
  const servidor = document.getElementById("servidor").value.trim().replace(/\/+$/, "");
  const token = document.getElementById("token").value.trim();
  // Precisa ser o primeiro passo do clique (o Chrome so mostra o pedido de permissao durante o clique)
  // Salva antes de tudo: o pedido de permissao do Chrome fecha o popup e o resto do codigo nao roda
  chrome.storage.local.set({ servidor, token });
  const permitido = await pedirPermissaoServidor(servidor);
  if (!permitido) {
    status.className = "status err";
    status.textContent = "Sem permissao para acessar esse servidor.";
    return;
  }
  if (!token) {
    status.className = "status err";
    status.textContent = "Cole o token de API do painel (Conexoes > Gerar token).";
    return;
  }

  const titulo = document.getElementById("titulo").value.trim();
  const preco = document.getElementById("preco").value.trim();
  const cupom = document.getElementById("cupom").value.trim().toUpperCase();

  const partes = [titulo];
  // "De X por Y" so se o preco nao foi editado a mao
  if (preco && antigoDetectado && preco === precoDetectado) partes.push(`De R$ ${antigoDetectado} por R$ ${preco}`);
  else if (preco) partes.push(`Por R$ ${preco}`);
  if (cupom) partes.push(`Cupom: ${cupom}`);
  partes.push(urlAtual);

  status.className = "status";
  status.textContent = "Enviando pro pega-oferta...";

  try {
    const res = await fetch(`${servidor}/api/v1/ofertas`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      // Natura: titulo, preco e foto ja foram lidos aqui; o servidor nao precisa abrir a loja
        body: JSON.stringify({
          texto: partes.join("\n"),
          disparar,
          imagem_url: imagemAtual,
          ...(/(natura\.com|avon\.com\.br)/i.test(urlAtual) ? { pagina_lida_no_navegador: true } : {}),
        }),
    });
    const data = await res.json();
    if (!res.ok) {
      status.className = "status err";
      status.textContent = data.erro || `Erro HTTP ${res.status}`;
      return;
    }
    status.className = "status ok";
    status.textContent = disparar ? "Salvo e disparado com sua tag!" : "Salvo no catalogo com sua tag!";
  } catch (e) {
    status.className = "status err";
    status.textContent = "Nao alcancou o servidor local. O pega-oferta esta rodando?";
  }
}

// Guarda servidor e token assim que forem digitados (o popup fecha ao clicar fora)
for (const id of ["servidor", "token"]) {
  document.getElementById(id).addEventListener("input", () => {
    chrome.storage.local.set({
      servidor: document.getElementById("servidor").value.trim().replace(/\/+$/, ""),
      token: document.getElementById("token").value.trim(),
    });
  });
}

document.getElementById("btnSalvar").addEventListener("click", () => enviar(false));
document.getElementById("btnDisparar").addEventListener("click", () => enviar(true));
lerPagina();