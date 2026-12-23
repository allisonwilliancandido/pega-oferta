const LOGOS: Record<string, { src: string; largura: number; altura: number; soSimbolo?: boolean }> = {
  amazon: { src: "/logos/amazon.svg", largura: 603, altura: 182 },
  mercadolivre: { src: "/logos/mercadolivre-oficial.png", largura: 500, altura: 126 },
  shopee: { src: "/logos/shopee.svg", largura: 1000, altura: 320 },
  aliexpress: { src: "/logos/aliexpress.svg", largura: 2500, altura: 581 },
  natura: { src: "/logos/natura.png", largura: 279, altura: 197, soSimbolo: true },
};

export const temLogo = (loja: string) => loja in LOGOS;

/** Logo real da loja; sem arquivo de logo, sai o nome escrito. */
export function LogoLoja({ loja, nome }: { loja: string; nome: string }) {
  const logo = LOGOS[loja];
  if (!logo) return <span className="v-loja-nome">{nome}</span>;
  const imagem = (
    <img
      src={logo.src}
      alt={logo.soSimbolo ? "" : nome}
      width={logo.largura}
      height={logo.altura}
      className="v-loja-logo"
    />
  );
  // O arquivo tem so o desenho, sem o nome: escreve ao lado, como nas outras logos
  if (!logo.soSimbolo) return imagem;
  return (
    <span className="v-loja-simbolo">
      {imagem}
      <span className="v-loja-nome">{nome}</span>
    </span>
  );
}
