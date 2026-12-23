const LOGOS: Record<string, { src: string; largura: number; altura: number }> = {
  amazon: { src: "/logos/amazon.svg", largura: 603, altura: 182 },
  mercadolivre: { src: "/logos/mercadolivre-oficial.png", largura: 500, altura: 126 },
  shopee: { src: "/logos/shopee.svg", largura: 1000, altura: 320 },
  aliexpress: { src: "/logos/aliexpress.svg", largura: 2500, altura: 581 },
};

export const temLogo = (loja: string) => loja in LOGOS;

/** Logo real da loja; sem arquivo de logo (Natura, outras), sai o nome escrito. */
export function LogoLoja({ loja, nome }: { loja: string; nome: string }) {
  const logo = LOGOS[loja];
  if (!logo) return <span className="v-loja-nome">{nome}</span>;
  return (
    <img
      src={logo.src}
      alt={nome}
      width={logo.largura}
      height={logo.altura}
      className="v-loja-logo"
    />
  );
}
