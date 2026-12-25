// Envia ofertas ao painel em nome da pagina (o content script nao pode chamar outro dominio por causa do CORS).
chrome.runtime.onMessage.addListener((msg, _sender, responder) => {
  if (msg?.tipo !== "enviar-oferta") return false;
  enviarOferta(msg.oferta).then(responder);
  return true; // resposta assincrona
});

async function enviarOferta(oferta) {
  const { servidor, token } = await chrome.storage.local.get(["servidor", "token"]);
  if (!servidor || !token) {
    return { ok: false, erro: "Abra o icone da extensao e salve o servidor e o token." };
  }
  const base = String(servidor).trim().replace(/\/+$/, "");
  let origem;
  try {
    origem = new URL(base).origin;
  } catch {
    return { ok: false, erro: "Endereco do servidor invalido. Ajuste no icone da extensao." };
  }
  const local = /^http:\/\/(localhost|127\.0\.0\.1):3000$/.test(origem);
  if (!local && !(await chrome.permissions.contains({ origins: [`${origem}/*`] }))) {
    return { ok: false, erro: "Sem permissao para o servidor. Abra o icone da extensao e salve uma vez." };
  }
  try {
    const res = await fetch(`${base}/api/v1/ofertas`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${String(token).trim()}` },
      body: JSON.stringify({
        texto: oferta.texto,
        imagem_url: oferta.imagem,
        disparar: false,
        origem_label: "Extensao · Vitrine",
        pagina_lida_no_navegador: true,
      }),
    });
    if (res.status === 409) return { ok: true, duplicada: true };
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, erro: data.erro || `Erro HTTP ${res.status}` };
    return { ok: true };
  } catch {
    return { ok: false, erro: "Nao alcancou o servidor." };
  }
}
