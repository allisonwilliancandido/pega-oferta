# Extensao Chrome — pega-oferta (1 clique)

Capture qualquer oferta direto da pagina da Amazon, Mercado Livre, Shopee, AliExpress ou Magalu sem copiar link nem trocar tag manualmente.

## Como instalar em 30 segundos
1. Abra `chrome://extensions` (ou `edge://extensions` / `brave://extensions`).
2. Ligue o **Modo do desenvolvedor** no canto superior direito.
3. Clique em **Carregar sem compactacao** e selecione esta pasta (`extensao-chrome`).
4. No painel, va em **Conexoes → Gerar token de API** e copie o token (`po_live_...`).
5. Abra qualquer produto em uma loja, clique no icone da extensao, cole o token no campo **Token de API** (fica salvo) e escolha **Salvar no catalogo** ou **Salvar e Disparar**.

Painel numa VPS com dominio? Troque o **Servidor** para `https://seu-dominio` e aceite o pedido de permissao do Chrome (a extensao so pede acesso a esse endereco).

## Natura: botao em cada produto (v1.2)
Com a vitrine do `minhaloja.natura.com` aberta (logada como consultora), cada produto ganha o botao **Enviar p/ Pega-Oferta** acima de "adicionar a sacola". Um painel no canto da tela tem **Enviar todos** e o modo **Automatico** (desligado por padrao: envia sozinho so produtos com 20% ou mais de desconto).
- Antes, salve o servidor e o token uma vez no icone da extensao.
- A extensao le so a pagina que voce abriu; nao faz nenhuma requisicao para a Natura. O servidor tambem nao abre a pagina da Natura nesse fluxo.
- As ofertas entram como "nova" no catalogo (nao disparam sozinhas).
