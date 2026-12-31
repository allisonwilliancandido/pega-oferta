/** So o que o Estudio usa: o pacote nao traz tipos. */
declare module "opentype.js" {
  interface Font {
    getAdvanceWidth(texto: string, tamanho: number): number;
  }
  const opentype: { parse(dados: ArrayBuffer): Font };
  namespace opentype {
    export type { Font };
  }
  export default opentype;
}
