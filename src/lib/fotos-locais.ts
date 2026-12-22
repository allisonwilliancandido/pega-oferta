import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * Foto que chegou junto com a mensagem de um grupo espelhado do WhatsApp. O arquivo do WhatsApp
 * vem criptografado e nao tem link publico: o pega guarda em dados/fotos e serve em /api/fotos,
 * para Telegram, Evolution e webhook baixarem pelo dominio do painel.
 */
const NOME = /^[a-f0-9]{32}\.(jpg|png|webp)$/;
const MAX_BYTES = 5 * 1024 * 1024;

function pasta() {
  return path.join(process.env.PEGA_DADOS_DIR?.trim() || path.join(process.cwd(), "dados"), "fotos");
}

function extensao(buf: Buffer): "jpg" | "png" | "webp" | "" {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length > 12 && buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") return "webp";
  return "";
}

/** Grava a foto (base64) e devolve o link dela no painel. "" se nao for imagem valida. */
export function salvarFotoRecebida(base64: string): string {
  const limpo = base64.trim().replace(/^data:image\/[\w.+-]+;base64,/, "");
  if (!limpo || limpo.length > Math.ceil((MAX_BYTES * 4) / 3) + 4) return "";
  const buf = Buffer.from(limpo, "base64");
  const ext = extensao(buf);
  if (!ext || buf.length > MAX_BYTES) return "";
  const nome = `${crypto.createHash("sha256").update(buf).digest("hex").slice(0, 32)}.${ext}`;
  fs.mkdirSync(pasta(), { recursive: true });
  const arquivo = path.join(pasta(), nome);
  if (!fs.existsSync(arquivo)) fs.writeFileSync(arquivo, buf);
  const base = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  return `${base}/api/fotos/${nome}`;
}

/** Nome do arquivo se o link for de uma foto guardada pelo pega. */
function nomeDaFotoLocal(url: string): string {
  const nome = url.match(/\/api\/fotos\/([^/?#]+)$/)?.[1] || "";
  return NOME.test(nome) ? nome : "";
}

/** Arquivo da foto guardada, para a rota /api/fotos. */
export function lerFotoPorNome(nome: string): { buf: Buffer; tipo: string } | null {
  const m = nome.match(NOME);
  if (!m) return null;
  try {
    const buf = fs.readFileSync(path.join(pasta(), nome));
    return { buf, tipo: m[1] === "jpg" ? "image/jpeg" : `image/${m[1]}` };
  } catch {
    return null;
  }
}

/** A foto guardada em base64, para mandar direto ao servico do WhatsApp. "" se o link nao for local. */
export function fotoLocalEmBase64(url: string): string {
  const nome = nomeDaFotoLocal(url || "");
  return (nome && lerFotoPorNome(nome)?.buf.toString("base64")) || "";
}

/**
 * Campo de foto para o /enviar do servico do WhatsApp: foto guardada pelo pega vai em base64
 * (o servico nao baixa de endereco local), a de loja vai pelo link.
 */
export function fotoParaWhatsapp(url: string | undefined | null): { imagem_base64?: string; imagem_url?: string } {
  const valor = (url || "").trim();
  if (!valor) return {};
  const base64 = fotoLocalEmBase64(valor);
  return base64 ? { imagem_base64: base64 } : { imagem_url: valor };
}
