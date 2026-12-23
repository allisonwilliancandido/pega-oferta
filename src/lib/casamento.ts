/**
 * Casamento entre o que a pessoa pediu ("air fryer ate 300") e o titulo da oferta.
 * Sem acesso a banco: so texto, para poder testar.
 */

const STOPWORDS = new Set(["de", "da", "do", "das", "dos", "um", "uma", "uns", "umas", "o", "a", "os", "as", "e", "para", "pra", "com", "no", "na", "em"]);

/** Minusculo, sem acento, so letras e numeros separados por espaco. */
export function normalizarTexto(texto: string): string {
  return (texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokens(texto: string): string[] {
  return normalizarTexto(texto)
    .split(" ")
    .filter(Boolean);
}

/** Plural simples: "fones" bate com "fone". Nao mexe em palavra curta nem em numero. */
function singular(t: string): string {
  if (t.length > 3 && /[a-z]s$/.test(t) && !/\d/.test(t)) return t.slice(0, -1);
  return t;
}

/** Distancia de edicao ate 1 (troca, falta ou sobra uma letra). */
function distanciaAte1(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let difs = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++difs > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return difs + (a.length - i) + (b.length - j) <= 1;
}

/**
 * O produto pedido aparece no titulo?
 * - todas as palavras do pedido precisam estar no titulo (palavra inteira, nao pedaco);
 * - "air fryer" bate com "airfryer" e "128 gb" com "128gb" (junta palavras vizinhas);
 * - sem acento, sem maiuscula, plural/singular;
 * - erro de digitacao de 1 letra so em palavra longa (6+) e sem numero, para nao errar o modelo.
 */
export function tituloBateComPedido(titulo: string, pedido: string): boolean {
  const palavras = tokens(pedido).filter((t) => !STOPWORDS.has(t));
  if (palavras.length === 0) return false;
  const doTitulo = tokens(titulo);
  if (doTitulo.length === 0) return false;

  const conjunto = new Set<string>();
  for (let i = 0; i < doTitulo.length; i++) {
    conjunto.add(singular(doTitulo[i]));
    if (i + 1 < doTitulo.length) conjunto.add(singular(doTitulo[i] + doTitulo[i + 1]));
  }
  const unicas = [...conjunto];

  const achou = (p: string): boolean => {
    const s = singular(p);
    if (conjunto.has(s)) return true;
    if (s.length >= 6 && !/\d/.test(s)) return unicas.some((t) => !/\d/.test(t) && distanciaAte1(s, t));
    return false;
  };

  let i = 0;
  while (i < palavras.length) {
    if (achou(palavras[i])) {
      i += 1;
    } else if (i + 1 < palavras.length && achou(palavras[i] + palavras[i + 1])) {
      i += 2;
    } else {
      return false;
    }
  }
  return true;
}

/** A oferta serve para o pedido? Produto no titulo e preco dentro do maximo (0 = sem maximo). */
export function ofertaServeAoPedido(
  oferta: { titulo: string; preco: number },
  desejo: { produto: string; precoMax: number }
): boolean {
  if (!desejo.produto.trim()) return false;
  if (!tituloBateComPedido(oferta.titulo, desejo.produto)) return false;
  return desejo.precoMax <= 0 || (oferta.preco > 0 && oferta.preco <= desejo.precoMax);
}

const NAO_E_PRODUTO = /^(saber|falar|conversar|perguntar|ajuda|ajudar|entrar|sair|participar|tirar|conhecer|ver|entender|mais|informa|info|um\s+(?:pouco|minuto)|te|voce)\b/i;

/**
 * Le "quero air fryer ate 300", "me avisa quando tiver iphone 15 abaixo de R$ 3.500,00 reais".
 * Devolve null quando a mensagem nao e um pedido de produto.
 */
export function extrairDesejo(texto: string): { produto: string; precoMax: number } | null {
  const limpo = (texto || "").trim().replace(/[\s.!?,;:]+$/g, "");
  const m = limpo.match(
    /(?:quero|procurando|me\s*avisa|avisa\s*quando|alerta\s*de|buscando)\s+(?:uma|um|de)?\s*([^.,!?\n]{3,60}?)(?:\s+(?:at[eé]|abaixo\s+de|menos\s+de|por\s+at[eé]|<=?)\s*(?:R\$\s*)?(\d[\d.,]*)(?:\s*(?:reais|real|conto|contos))?)?$/i
  );
  if (!m) return null;
  const produto = (m[1] || "")
    .replace(/^quando\s+(?:tiver|aparecer|chegar|baixar)\s+(?:um|uma|o|a|de)?\s*/i, "")
    .replace(/^quando\s+(?:o|a|os|as|um|uma)\s+/i, "")
    .replace(/^(?:tiver|aparecer)\s+(?:um|uma|o|a|de)?\s*/i, "")
    .replace(/\s+(?:baixar|cair|ficar|chegar|tiver|aparecer|baixa|cai)\b.*$/i, "")
    .trim();
  if (produto.length < 3 || NAO_E_PRODUTO.test(produto)) return null;

  let precoMax = 0;
  if (m[2]) {
    const bruto = m[2].replace(/[.,]+$/, "");
    // 1.299,90 -> 1299.90 | 1299,90 -> 1299.90 | 1.299 -> 1299 | 300 -> 300
    const normal = /,\d{1,2}$/.test(bruto) ? bruto.replace(/\./g, "").replace(",", ".") : bruto.replace(/[.,]/g, "");
    const n = Number(normal);
    if (Number.isFinite(n) && n > 0) precoMax = n;
  }
  return { produto, precoMax };
}
