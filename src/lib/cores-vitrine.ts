/** Cores da vitrine escolhidas no painel. Sem dependencias: roda no painel, na vitrine e nos testes. */

/** Laranja de marca/simbolo.svg e o escuro que acompanha. */
export const COR_VITRINE_PADRAO = "#f06526";
export const COR_ESCURA_PADRAO = "#16110d";

export const ehCorHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function contraste(a: string, b: string): number {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
  return (x! + 0.05) / (y! + 0.05);
}

/** Garante texto legivel: a cor escura so vale se ler bem sobre o destaque e se for mesmo escura. */
export function coresDaVitrine(destaque: string, escura: string) {
  const marca = ehCorHex(destaque) ? destaque : COR_VITRINE_PADRAO;
  const fundoEscuro = ehCorHex(escura) && contraste(escura, "#ffffff") >= 7 ? escura : COR_ESCURA_PADRAO;
  const texto = [fundoEscuro, COR_ESCURA_PADRAO, "#ffffff"].find((c) => contraste(c, marca) >= 4.5) || "#ffffff";
  return { marca, texto, escura: fundoEscuro };
}
