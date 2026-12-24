"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

export function BotaoCopiar({ codigo, desativado }: { codigo: string; desativado?: boolean }) {
  const [estado, setEstado] = useState<"" | "copiado" | "erro">("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function copiar() {
    try {
      // Fora de HTTPS o navegador nao entrega a area de transferencia
      await navigator.clipboard.writeText(codigo);
      setEstado("copiado");
    } catch {
      setEstado("erro");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setEstado(""), 2000);
  }

  return (
    <button
      type="button"
      className="v-copiar"
      data-estado={estado || undefined}
      onClick={copiar}
      disabled={desativado}
      aria-label={`Copiar cupom ${codigo}`}
    >
      <span className="v-copiar-codigo">{codigo}</span>
      {/* As duas falas ocupam o mesmo lugar: a troca nao muda a largura do botao */}
      <span className="v-copiar-acao" aria-hidden="true">
        <span className="v-copiar-antes">
          <Copy />
          <span>{estado === "erro" ? "Copie à mão" : "Copiar"}</span>
        </span>
        <span className="v-copiar-depois">
          <Check />
          <span>Copiado</span>
        </span>
      </span>
      <span className="v-oculto" role="status">
        {estado === "copiado" ? "Cupom copiado" : estado === "erro" ? "Não deu para copiar, selecione o código" : ""}
      </span>
    </button>
  );
}
