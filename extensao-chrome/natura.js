// Pega-Oferta na loja da Natura e da Avon: poe um botao em cada produto da vitrine e envia ao painel com um clique.
// Le apenas o que ja esta na pagina aberta; nao faz nenhuma requisicao para a Natura.
(() => {
  const RE_CODIGO = /\/p\/[^/?#]+\/((?:NAT|AVN)BRA-\d+)/i;
  const RE_PRECO = /R\$\s*([\d.]+,\d{2})/;
  const DESCONTO_AUTO_MIN = 20; // modo automatico so envia produto com pelo menos esse desconto
  const MAX_AUTO_POR_PAGINA = 40;
  const PAUSA_MS = 900;
  const TTL_ENVIADO_MS = 24 * 60 * 60 * 1000;

  const produtos = new Map(); // codigo -> { card, botao, dados }
  let enviados = {}; // codigo -> timestamp
  let auto = false;
  let autoEnviados = 0;
  let fila = Promise.resolve();
  let painel, painelTexto, painelBtn, painelAuto;

  const num = (t) => parseFloat(t.replace(/\./g, "").replace(",", "."));
  const brl = (n) => n.toFixed(2).replace(".", ",");

  function codigosEm(el) {
    const s = new Set();
    for (const a of el.querySelectorAll('a[href*="/p/"]')) {
      const m = a.getAttribute("href")?.match(RE_CODIGO);
      if (m) s.add(m[1].toUpperCase());
    }
    return s;
  }

  function acharCard(link) {
    let el = link;
    for (let i = 0; i < 8; i++) {
      const pai = el.parentElement;
      if (!pai || pai === document.body || codigosEm(pai).size !== 1) break;
      el = pai;
    }
    return el;
  }

  function riscado(el, card) {
    for (let x = el; x && x !== card.parentElement; x = x.parentElement) {
      if ((getComputedStyle(x).textDecorationLine || "").includes("line-through")) return true;
      if (/^(DEL|S|STRIKE)$/.test(x.tagName)) return true;
    }
    return false;
  }

  function lerCard(card, link, codigo) {
    // Titulo: texto de destaque do card, senao alt da foto, senao o link
    let titulo = "";
    for (const h of card.querySelectorAll("h1,h2,h3,h4,h5,[class*='title' i],[class*='name' i]")) {
      const t = h.textContent.trim().replace(/\s+/g, " ");
      if (t.length >= 6 && !RE_PRECO.test(t) && t.length > titulo.length) titulo = t;
    }
    if (!titulo) titulo = (link.getAttribute("aria-label") || link.getAttribute("title") || "").trim();
    if (!titulo) titulo = link.textContent.trim().replace(/\s+/g, " ");
    if (!titulo || RE_PRECO.test(titulo)) titulo = card.querySelector("img[alt]")?.getAttribute("alt")?.trim() || "";

    // Precos: o riscado e o antigo; o primeiro sem risco e o atual
    let atual = 0;
    let antigo = 0;
    const folhas = [...card.querySelectorAll("*")].filter(
      (e) => e.children.length === 0 || /^(SPAN|P|DEL|S|STRONG|B|DIV)$/.test(e.tagName)
    );
    for (const e of folhas) {
      const proprio = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ");
      const m = (proprio || (e.children.length === 0 ? e.textContent : "")).match(RE_PRECO);
      if (!m) continue;
      const v = num(m[1]);
      if (!(v > 0)) continue;
      if (riscado(e, card)) {
        if (!antigo) antigo = v;
      } else if (!atual) atual = v;
    }
    if (!atual) {
      const todos = [...card.textContent.matchAll(new RegExp(RE_PRECO.source, "g"))].map((m) => num(m[1]));
      if (todos.length) {
        atual = Math.min(...todos);
        if (todos.length > 1 && Math.max(...todos) > atual) antigo = Math.max(...todos);
      }
    }
    if (antigo && antigo <= atual) antigo = 0;

    let imagem = "";
    for (const img of card.querySelectorAll("img")) {
      const src = img.currentSrc || img.getAttribute("src") || img.getAttribute("data-src") || "";
      if (src && !src.startsWith("data:") && !/icon|logo|sprite|badge|star/i.test(src)) {
        try {
          imagem = new URL(src, location.href).href;
          break;
        } catch {}
      }
    }

    const u = new URL(link.getAttribute("href"), location.href);
    const url = `${u.origin}${u.pathname}`;
    const desconto = antigo ? Math.round(((antigo - atual) / antigo) * 100) : 0;
    return { codigo, titulo, atual, antigo, desconto, imagem, url };
  }

  function montarTexto(d) {
    const linhas = [d.titulo];
    linhas.push(d.antigo ? `De R$ ${brl(d.antigo)} por R$ ${brl(d.atual)}` : `Por R$ ${brl(d.atual)}`);
    linhas.push(d.url);
    return linhas.join("\n");
  }

  function estado(botao, texto, cor, titulo) {
    botao.textContent = texto;
    botao.style.color = cor || "#f95c1f";
    botao.style.borderColor = cor || "#f95c1f";
    botao.title = titulo || "";
  }

  function enviar(codigo) {
    const p = produtos.get(codigo);
    if (!p) return Promise.resolve();
    const d = p.dados;
    if (!d.titulo || !(d.atual > 0)) {
      estado(p.botao, "Sem titulo/preco", "#b91c1c", "Nao consegui ler o produto nesse card.");
      return Promise.resolve();
    }
    estado(p.botao, "Enviando...", "#6b7280");
    p.botao.disabled = true;
    // um de cada vez, com pausa, para nao encher o servidor
    fila = fila.then(
      () =>
        new Promise((fim) => {
          chrome.runtime.sendMessage({ tipo: "enviar-oferta", oferta: { texto: montarTexto(d), imagem: d.imagem } }, (r) => {
            p.botao.disabled = false;
            if (chrome.runtime.lastError || !r) {
              estado(p.botao, "Falhou — tentar de novo", "#b91c1c", chrome.runtime.lastError?.message || "Sem resposta");
            } else if (!r.ok) {
              estado(p.botao, "Falhou — tentar de novo", "#b91c1c", r.erro);
            } else {
              enviados[codigo] = Date.now();
              chrome.storage.local.set({ enviadosNatura: enviados });
              estado(p.botao, r.duplicada ? "✓ Ja estava no painel" : "✓ Enviado", "#15803d");
            }
            atualizarPainel();
            setTimeout(fim, PAUSA_MS);
          });
        })
    );
    return fila;
  }

  function criarBotao(codigo) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.pegaOferta = codigo;
    b.textContent = "Enviar p/ Pega-Oferta";
    Object.assign(b.style, {
      display: "block",
      width: "100%",
      boxSizing: "border-box",
      margin: "0 0 8px",
      padding: "9px 12px",
      font: "600 13px/1.2 system-ui, sans-serif",
      color: "#f95c1f",
      background: "#fff",
      border: "1px solid #f95c1f",
      borderRadius: "999px",
      cursor: "pointer",
    });
    b.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      enviar(codigo);
    });
    return b;
  }

  function pendentes() {
    return [...produtos.values()].filter((p) => !p.enviado && !(enviados[p.dados.codigo] > Date.now() - TTL_ENVIADO_MS));
  }

  function escanear() {
    for (const link of document.querySelectorAll('a[href*="/p/"]')) {
      const m = link.getAttribute("href")?.match(RE_CODIGO);
      if (!m) continue;
      const codigo = m[1].toUpperCase();
      const existente = produtos.get(codigo);
      if (existente?.card.isConnected) continue;
      const card = acharCard(link);
      // Pagina de um unico produto (detalhe): o card seria a pagina toda; ai use o icone da extensao
      if (codigosEm(document.body).size < 2) return;
      const dados = lerCard(card, link, codigo);
      const botao = criarBotao(codigo);
      const sacola = [...card.querySelectorAll("button,a")].find((e) => /adicionar\s+\S{1,3}\s+sacola/i.test(e.textContent));
      if (sacola?.parentElement) sacola.parentElement.insertBefore(botao, sacola);
      else card.appendChild(botao);
      produtos.set(codigo, { card, botao, dados, enviado: false });
      if (enviados[codigo] > Date.now() - TTL_ENVIADO_MS) estado(botao, "✓ Enviado", "#15803d", "Enviado nas ultimas 24 h");
    }
    atualizarPainel();
    if (auto) enviarAutomaticos();
  }

  function enviarAutomaticos() {
    for (const p of pendentes()) {
      if (autoEnviados >= MAX_AUTO_POR_PAGINA) break;
      if (p.dados.desconto < DESCONTO_AUTO_MIN || p.botao.disabled || p.botao.textContent.startsWith("Falhou")) continue;
      autoEnviados++;
      enviar(p.dados.codigo);
    }
  }

  function criarPainel() {
    painel = document.createElement("div");
    Object.assign(painel.style, {
      position: "fixed",
      right: "16px",
      bottom: "16px",
      zIndex: "2147483647",
      background: "#1c1a17",
      color: "#f5f4f1",
      font: "13px/1.4 system-ui, sans-serif",
      padding: "12px 14px",
      borderRadius: "12px",
      boxShadow: "0 6px 24px rgba(0,0,0,.35)",
      maxWidth: "260px",
    });
    const marca = document.createElement("div");
    marca.textContent = "pega-oferta.";
    marca.style.cssText = "font-weight:700;margin-bottom:4px";
    painelTexto = document.createElement("div");
    painelBtn = document.createElement("button");
    painelBtn.type = "button";
    painelBtn.textContent = "Enviar todos";
    painelBtn.style.cssText =
      "margin-top:8px;width:100%;padding:8px;border:0;border-radius:8px;background:#f95c1f;color:#fff;font:600 13px system-ui;cursor:pointer";
    painelBtn.addEventListener("click", () => {
      for (const p of pendentes()) if (!p.botao.disabled) enviar(p.dados.codigo);
    });
    const rotulo = document.createElement("label");
    rotulo.style.cssText = "display:flex;gap:6px;align-items:flex-start;margin-top:8px;font-size:12px;cursor:pointer";
    painelAuto = document.createElement("input");
    painelAuto.type = "checkbox";
    painelAuto.addEventListener("change", () => {
      auto = painelAuto.checked;
      chrome.storage.local.set({ autoNatura: auto });
      if (auto) enviarAutomaticos();
    });
    rotulo.append(painelAuto, `Automatico: enviar sozinho o que tiver ${DESCONTO_AUTO_MIN}% ou mais de desconto`);
    painel.append(marca, painelTexto, painelBtn, rotulo);
    document.body.appendChild(painel);
  }

  function atualizarPainel() {
    if (!painel) return;
    const total = produtos.size;
    const falta = pendentes().length;
    painel.style.display = total ? "block" : "none";
    painelTexto.textContent = `${total} produtos na pagina, ${falta} ainda nao enviados.`;
    painelBtn.textContent = falta ? `Enviar todos (${falta})` : "Tudo enviado";
    painelBtn.disabled = !falta;
    painelBtn.style.opacity = falta ? "1" : ".5";
  }

  let adiar;
  const observador = new MutationObserver((registros) => {
    // ignora o que a propria extensao mexe (painel e botoes), senao entra em loop
    const so_nosso = registros.every(
      (r) => painel?.contains(r.target) || [...r.addedNodes, ...r.removedNodes].every((n) => n === painel || n.dataset?.pegaOferta)
    );
    if (so_nosso) return;
    clearTimeout(adiar);
    adiar = setTimeout(escanear, 700);
  });

  chrome.storage.local.get(["enviadosNatura", "autoNatura"], (s) => {
    enviados = s.enviadosNatura || {};
    auto = !!s.autoNatura;
    criarPainel();
    painelAuto.checked = auto;
    escanear();
    observador.observe(document.body, { childList: true, subtree: true });
  });
})();
