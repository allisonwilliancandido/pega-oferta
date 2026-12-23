/**
 * Avisos das travas que param os envios sem erro nenhum: o limite do dia (vale para WhatsApp e
 * redes juntos) e o "posts por dia" de cada rede. Sem eles, o painel parece quebrado.
 * So texto e regra: quem le o banco e o grupos.ts.
 */
export interface AvisoTrava {
  /** Estavel durante o dia: serve para avisar no log uma vez so. */
  id: string;
  tipo: "limite_dia" | "rede_limite";
  titulo: string;
  detalhe: string;
}

/** Limite do dia atingido (conta WhatsApp e redes juntos). null se ainda cabe. */
export function avisoLimiteDiario(enviosHoje: number, limite: number, horarioInicio: string): AvisoTrava | null {
  if (enviosHoje < limite) return null;
  return {
    id: "limite_dia",
    tipo: "limite_dia",
    titulo: `Limite do dia atingido: ${enviosHoje} de ${limite} envios.`,
    detalhe:
      `Grupos do WhatsApp e stories contam juntos, então tudo fica parado até amanhã às ${horarioInicio}. ` +
      `Para liberar hoje, aumente o limite diário em "Travas de segurança" (Esteira & Fila).`,
  };
}

/** "Posts por dia" de uma rede atingido. null se a rede nao tem limite ou ainda cabe. */
export function avisoRede(jid: string, nome: string, postadasHoje: number, limiteDia: number): AvisoTrava | null {
  if (limiteDia <= 0 || postadasHoje < limiteDia) return null;
  return {
    id: `rede_limite:${jid}`,
    tipo: "rede_limite",
    titulo: `${nome || "Rede"}: limite de ${limiteDia} posts por dia atingido.`,
    detalhe: `Já saíram ${postadasHoje} hoje e esta rede não recebe mais até amanhã. Para mudar, ajuste "Posts por dia" em Fila › Redes (0 = sem limite).`,
  };
}
