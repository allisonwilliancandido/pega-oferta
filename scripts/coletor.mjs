// Coletor das fontes a cada 20s, para quando o painel roda em container separado.
const appUrl = (process.env.APP_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");
const segredo = (process.env.PEGA_SEGREDO_INTERNO || "").trim();
if (!segredo) throw new Error("Defina PEGA_SEGREDO_INTERNO");

async function coletar() {
  try {
    const res = await fetch(`${appUrl}/api/fontes/coletar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-pega-segredo": segredo },
      body: JSON.stringify({ automatico: true }),
    });
    if (!res.ok) return console.log(`[coletor] o painel respondeu ${res.status}`);
    const out = await res.json();
    if (out?.novas > 0) console.log(`[coletor] +${out.novas} novas ofertas`);
  } catch (e) {
    console.log(`[coletor] painel indisponivel: ${e.message}`);
  }
  // So agenda a proxima depois que esta terminou.
}

for (;;) {
  await new Promise((r) => setTimeout(r, 20_000));
  await coletar();
}
