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
      onClick={copiar}
      disabled={desativado}
      aria-label={`Copiar cupom ${codigo}`}
    >
      <span className="v-copiar-codigo">{codigo}</span>
      <span className="v-copiar-acao" aria-live="polite">
        {estado === "copiado" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {estado === "copiado" ? "Copiado" : estado === "erro" ? "Copie à mão" : "Copiar"}
      </span>
    </button>
  );
}
