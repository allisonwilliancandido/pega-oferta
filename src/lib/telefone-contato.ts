/**
 * Quem escreve no privado pode vir como numero de telefone ou como LID (identificador interno do
 * WhatsApp, 15 digitos, que nao e telefone). O telefone vira so digitos; o LID fica como JID
 * ("<digitos>@lid"), porque sem o sufixo o envio iria para "<lid>@s.whatsapp.net" e nao chegaria.
 */
export function telefoneDoContato(bruto: string): string {
  const t = (bruto || "").trim();
  if (/@lid$/i.test(t)) {
    const digitos = t.split("@")[0].split(":")[0].replace(/\D/g, "");
    return digitos ? `${digitos}@lid` : "";
  }
  return t.replace(/\D/g, "");
}
