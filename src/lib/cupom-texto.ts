/**
 * Leitura do codigo de cupom escrito na mensagem. Sem dependencias para poder ser testado
 * direto com `npm test` (tests/cupom-texto.test.mjs).
 */

/** Palavras que aparecem depois de "cupom"/"codigo" e nunca sao o codigo. */
const NAO_E_CUPOM = new Set([
  "DE", "DO", "DA", "POR", "PARA", "COM", "LINK", "LOJA", "OFERTA", "GRATIS", "ABAIXO", "ACIMA", "AQUI",
  "AGORA", "HOJE", "NO", "NA", "EXCLUSIVO", "EXCLUSIVA", "PROMOCIONAL", "DESCONTO", "DISPONIVEL", "VALIDO",
  "ATIVO", "APLICADO", "AUTOMATICO", "CARRINHO", "SITE", "APP", "PAGINA", "PRODUTO", "FRETE", "CUPOM",
  "CUPONS", "CODIGO", "NOVO", "NOVA", "SECRETO", "SECRETA", "ESPECIAL", "MELI", "SHOPEE", "AMAZON",
  "ATIVE", "ATIVAR", "RESGATE", "RESGATAR", "LIBERADO", "ESGOTADO", "EXPIRADO", "LIMITADO", "MERCADO",
  "LIVRE", "ALIEXPRESS", "MAGALU", "KABUM", "NATURA", "WHATSAPP", "PROMOCAO", "HTTPS", "HTTP",
]);

/** Ficha tecnica escrita como codigo: IP67, UV400, FPS70, USB3, PS5... */
const FICHA_TECNICA = /^(?:IPX?|UV[AB]?|FPS|SPF|USB|HDMI|DDR|RTX|GTX|RX|SSD|HDD?|RAM|LED|PS|BT|WIFI|CR|AAA?)-?\d{1,4}[A-Z]?$/;

const FALA_DE_CUPOM = /\b(?:cupom|cupons|c[oó]digo|off|desconto)\b/i;
/** "Por R$ 44": a mensagem anuncia um produto, nao so um cupom. */
const TEM_PRECO_DE_PRODUTO = /\bpor\s*:?\s*[*~]?\s*R\$/i;

const semLinks = (texto: string) => texto.replace(/https?:\/\/\S+/gi, " ");

/**
 * O texto capturado tem cara de codigo de cupom? Codigo de verdade e escrito em maiusculas ou tem
 * numero (MELI20, VALE10). "use o cupom abaixo" nao vira o cupom ABAIXO.
 */
export function pareceCodigoCupom(bruto: string): boolean {
  const c = (bruto || "").trim();
  if (c.length < 4 || c.length > 22) return false;
  if (!/^[A-Za-z0-9_-]+$/.test(c)) return false;
  if (NAO_E_CUPOM.has(c.toUpperCase()) || FICHA_TECNICA.test(c.toUpperCase())) return false;
  return /\d/.test(c) || c === c.toUpperCase();
}

/** Primeiro "MELI20" do trecho: maiusculas com numero. */
function codigoComNumero(trecho: string): string {
  for (const m of trecho.matchAll(/(?<![A-Za-zÀ-ÿ0-9])([A-Z]{2,}\d+[A-Z0-9]*)(?![A-Za-zÀ-ÿ0-9])/g)) {
    if (pareceCodigoCupom(m[1])) return m[1];
  }
  return "";
}

/** Codigo de cupom de uma mensagem de oferta. So vale o que esta ligado a palavra "cupom"/"codigo". */
export function extrairCupom(texto: string): string {
  const limpo = semLinks(texto);
  const explicito =
    /\b(?:cupom|c[oó]digo|aplicar)\s*[:-]?\s*[`"'*]?([A-Za-z0-9_-]{4,22})(?![A-Za-zÀ-ÿ0-9])/gi;
  for (const m of limpo.matchAll(explicito)) {
    if (pareceCodigoCupom(m[1])) return m[1].toUpperCase();
  }
  // "Use MELI20" e "🏷️ MELI20" sem a palavra cupom: so com numero, senao "USE HOJE" viraria codigo
  for (const m of limpo.matchAll(/(?:\b(?:use|aplique)\s+|🏷️?\s*)[`"'*]?([A-Z0-9]{4,22})(?![A-Za-zÀ-ÿ0-9])/giu)) {
    if (/[A-Z]/.test(m[1]) && /\d/.test(m[1]) && pareceCodigoCupom(m[1])) return m[1];
  }
  // "codigo promocional VALE10" ou "use o cupom abaixo:\nVALE10": depois da palavra, na mesma linha
  // ou na seguinte. Antes dela costuma ser modelo do produto (Relogio MO203LG).
  for (const m of limpo.matchAll(/\b(?:cupom|c[oó]digo)\b([^\n]*(?:\n+[^\n]*)?)/gi)) {
    const codigo = codigoComNumero(m[1]);
    if (codigo) return codigo;
  }
  return "";
}

/**
 * Codigo numa mensagem que pode ser so de cupom ("🔥 MELI20 com R$ 20 OFF"). Se ela anuncia um
 * produto com preco, vale so a regra de cima: TAB10, UV400 e *CORREEE* sao do produto ou da chamada.
 */
export function extrairCupomDeAviso(texto: string): string {
  const direto = extrairCupom(texto);
  if (direto) return direto;
  const limpo = semLinks(texto);
  if (TEM_PRECO_DE_PRODUTO.test(limpo) || !FALA_DE_CUPOM.test(limpo)) return "";
  const comNumero = codigoComNumero(limpo);
  if (comNumero) return comNumero;
  const entreCrases = limpo.match(/`([A-Z0-9_-]{4,22})`/)?.[1] || "";
  return pareceCodigoCupom(entreCrases) ? entreCrases : "";
}

/**
 * Cupom ja salvo pode ser mostrado ao publico? Barra o que foi lido errado antes: palavra comum,
 * ficha tecnica ou pedaco do nome do produto (MO203LG em "Relogio Mormaii MO203LG").
 */
export function cupomConfiavel(codigo: string, texto: string): boolean {
  const c = (codigo || "").trim().toUpperCase();
  if (!pareceCodigoCupom(c)) return false;
  const noTexto = new RegExp(`(?<![A-Z0-9])${c}(?![A-Z0-9])`, "i").test(texto || "");
  return !noTexto || FALA_DE_CUPOM.test(texto);
}

/** Texto do cupom para o publico: sem emoji, sem marcacao e sem o preco do produto colado no fim. */
export function descricaoPublicaCupom(descricao: string): string {
  const texto = (descricao || "")
    .replace(/[\uFE0F\u200D\uFFFD]/g, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/[*_~`|]/g, "")
    // "De" maiusculo abre o preco; "acima de R$ 799" e regra do cupom e fica
    .replace(/\s+(?:De|DE|[Pp]or|POR)\s*:?\s*R\$[\s\S]*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  // Titulo de enchimento do grupo: nao diz nada sobre o cupom
  return /^achado aleat[oó]rio\W*$/i.test(texto) ? "" : texto;
}
