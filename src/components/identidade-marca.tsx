"use client";

import { useEffect, useState } from "react";
import { COR_ESCURA_PADRAO, COR_VITRINE_PADRAO } from "@/lib/cores-vitrine";
import { Check, ImagePlus, Save, Trash2 } from "lucide-react";

type CampoIdentidade =
  | "arroba_marca"
  | "logo_data_url"
  | "nome_vitrine"
  | "logo_vitrine_data_url"
  | "icone_vitrine_data_url"
  | "cor_vitrine"
  | "cor_escura_vitrine";

export function IdentidadeMarcaCard() {
  const [arroba, setArroba] = useState("@pegaoferta");
  const [logoUrl, setLogoUrl] = useState("");
  const [nome, setNome] = useState("");
  const [logoVitrine, setLogoVitrine] = useState("");
  const [icone, setIcone] = useState("");
  const [cor, setCor] = useState(COR_VITRINE_PADRAO);
  const [corEscura, setCorEscura] = useState(COR_ESCURA_PADRAO);
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((d: { config?: Partial<Record<CampoIdentidade, string>> }) => {
        if (d.config?.arroba_marca) setArroba(d.config.arroba_marca);
        if (d.config?.logo_data_url) setLogoUrl(d.config.logo_data_url);
        if (d.config?.nome_vitrine) setNome(d.config.nome_vitrine);
        if (d.config?.logo_vitrine_data_url) setLogoVitrine(d.config.logo_vitrine_data_url);
        if (d.config?.icone_vitrine_data_url) setIcone(d.config.icone_vitrine_data_url);
        if (d.config?.cor_vitrine) setCor(d.config.cor_vitrine);
        if (d.config?.cor_escura_vitrine) setCorEscura(d.config.cor_escura_vitrine);
      })
      .catch(() => {});
  }, []);

  function aoEscolherArquivo(e: React.ChangeEvent<HTMLInputElement>, guardar: (url: string) => void) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 800_000) {
      alert("Escolha uma imagem menor que 800KB (PNG, JPG ou SVG).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") guardar(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function salvar() {
    setSalvando(true);
    setSalvo(false);
    try {
      const res = await fetch("/api/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          arroba_marca: arroba.trim() || "@pegaoferta",
          logo_data_url: logoUrl,
          logo_vitrine_data_url: logoVitrine,
          icone_vitrine_data_url: icone,
          cor_vitrine: cor,
          cor_escura_vitrine: corEscura,
          // Vazio mantem o nome atual
          ...(nome.trim() ? { nome_vitrine: nome.trim() } : {}),
        }),
      });
      if (res.ok) {
        setSalvo(true);
        setTimeout(() => setSalvo(false), 2500);
      }
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section className="caixa hachura mb-6 p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt="Logo da marca"
              className="h-16 w-16 shrink-0 rounded-[14px] border border-linha bg-superficie object-cover"
            />
          ) : (
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-[14px] border border-dashed border-linha-forte bg-rebaixo text-tinta-3">
              <ImagePlus className="h-6 w-6" />
            </div>
          )}
          <div>
            <p className="text-[15px] font-semibold text-tinta">
              Sua Logo e seu @ (Vitrine + Cards 9:16 + Painel)
            </p>
            <p className="text-xs text-tinta-3">
              Suba sua logo (PNG, JPG ou SVG) e informe o seu @ para sair automaticamente nos criativos e na vitrine.
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-linha-forte bg-superficie px-3 text-xs font-semibold text-tinta hover:border-tinta-3">
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Subir logo</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={(e) => aoEscolherArquivo(e, setLogoUrl)}
                  className="hidden"
                />
              </label>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl("")}
                  className="inline-flex h-9 items-center gap-1 rounded-[10px] border border-linha-forte px-2.5 text-xs font-semibold text-tinta-3 hover:text-erro"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remover</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:w-72">
          <input
            type="text"
            value={arroba}
            onChange={(e) => setArroba(e.target.value)}
            placeholder="@seugrupo"
            className="campo font-mono text-sm"
          />
          <button
            type="button"
            onClick={salvar}
            disabled={salvando}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] bg-acao px-4 text-xs font-semibold text-acao-texto hover:bg-acao-forte disabled:opacity-60"
          >
            {salvo ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
            <span>{salvo ? "Identidade salva!" : salvando ? "Salvando..." : "Salvar identidade"}</span>
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-5 border-t border-linha pt-5 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-tinta-2">
          Nome da vitrine
          <input
            type="text"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            maxLength={60}
            className="campo mt-1 text-sm font-normal"
          />
        </label>

        <div className="flex gap-5">
          <label className="block text-xs font-semibold text-tinta-2">
            Cor de destaque
            <input
              type="color"
              value={cor}
              onChange={(e) => setCor(e.target.value)}
              className="mt-1 block h-11 w-20 cursor-pointer rounded-[10px] border border-linha-forte bg-superficie p-1"
            />
          </label>
          <label className="block text-xs font-semibold text-tinta-2">
            Cor escura
            <input
              type="color"
              value={corEscura}
              onChange={(e) => setCorEscura(e.target.value)}
              className="mt-1 block h-11 w-20 cursor-pointer rounded-[10px] border border-linha-forte bg-superficie p-1"
            />
          </label>
        </div>

        <div className="sm:col-span-2">
          <p className="text-xs font-semibold text-tinta-2">Logo horizontal (topo da vitrine)</p>
          <p className="text-xs text-tinta-3">
            Com fundo transparente e o nome escrito. Sem ela, a vitrine usa a logo quadrada e o nome.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            {logoVitrine && (
              <img
                src={logoVitrine}
                alt="Logo horizontal da vitrine"
                className="h-12 max-w-[240px] rounded-[10px] border border-linha bg-white object-contain p-2"
              />
            )}
            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-linha-forte bg-superficie px-3 text-xs font-semibold text-tinta hover:border-tinta-3">
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Subir logo horizontal</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={(e) => aoEscolherArquivo(e, setLogoVitrine)}
                className="hidden"
              />
            </label>
            {logoVitrine && (
              <button
                type="button"
                onClick={() => setLogoVitrine("")}
                className="inline-flex h-9 items-center gap-1 rounded-[10px] border border-linha-forte px-2.5 text-xs font-semibold text-tinta-3 hover:text-erro"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remover</span>
              </button>
            )}
          </div>
        </div>

        <div className="sm:col-span-2">
          <p className="text-xs font-semibold text-tinta-2">Ícone da aba do navegador</p>
          <p className="text-xs text-tinta-3">
            Quadrado e só com o símbolo: na aba ele fica do tamanho de uma letra. Sem ele, aparece o ícone do app.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            {icone && (
              <img
                src={icone}
                alt="Ícone da aba da vitrine"
                className="h-12 w-12 rounded-[10px] border border-linha object-contain"
              />
            )}
            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-linha-forte bg-superficie px-3 text-xs font-semibold text-tinta hover:border-tinta-3">
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Subir ícone</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={(e) => aoEscolherArquivo(e, setIcone)}
                className="hidden"
              />
            </label>
            {icone && (
              <button
                type="button"
                onClick={() => setIcone("")}
                className="inline-flex h-9 items-center gap-1 rounded-[10px] border border-linha-forte px-2.5 text-xs font-semibold text-tinta-3 hover:text-erro"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remover</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}