"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";

interface AvisoTrava {
  id: string;
  titulo: string;
  detalhe: string;
}

/** Faixa de aviso quando o limite do dia (ou o "posts por dia" de uma rede) parou os envios. */
export function AvisoTravas() {
  const [avisos, setAvisos] = useState<AvisoTrava[]>([]);

  useEffect(() => {
    let ativo = true;
    const buscar = () =>
      fetch("/api/travas", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { avisos?: AvisoTrava[] } | null) => {
          if (ativo && d?.avisos) setAvisos(d.avisos);
        })
        .catch(() => {});
    buscar();
    const timer = window.setInterval(buscar, 60_000);
    return () => {
      ativo = false;
      window.clearInterval(timer);
    };
  }, []);

  if (avisos.length === 0) return null;
  return (
    <div className="space-y-2" role="status">
      {avisos.map((a) => (
        <div
          key={a.id}
          className="flex items-start gap-3 rounded-[12px] border border-alerta/40 bg-alerta-suave px-4 py-3 text-sm text-tinta"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-alerta" />
          <div>
            <p className="font-semibold text-alerta">{a.titulo}</p>
            <p className="mt-0.5 text-tinta-2">{a.detalhe}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
