# Padrão de layout do painel

Vale para toda tela em `src/app/(painel)`, as atuais e as novas. Os valores ficam em `src/app/globals.css`.

## Regra principal

A largura é do painel, não da tela. O `<main>` do `layout.tsx` usa a classe `.pagina`, que ocupa a área ao lado do menu até `--pagina-max` (2000px), com margem lateral `--pagina-margem` (16px no celular, 44px em telas grandes).

Nenhuma tela põe `max-w-*` com `mx-auto` no elemento de fora. Para mudar a largura do sistema, mude só o token.

## Qual peça usar

| Conteúdo | Use | Como se comporta |
|---|---|---|
| Lista de cards iguais (ofertas, cupons, fontes) | `grade-cards` | As colunas saem do espaço: 3 em 1440px, 4 em 1920px, 6 em 2560px. Card nunca menor que 300px |
| Cards menores (capas de arte) | `grade-cards [--card-min:160px]` | Igual, com outro tamanho mínimo |
| Painéis largos (listas, agenda) | `grade-paineis` | Dividem a linha. Se houver um só, ocupa tudo. Ajuste com `[--painel-min:380px]` |
| Quantidade fixa e pequena (4 números, 6 lojas) | `grid` com colunas explícitas | Escolha colunas que dividam o total, para não sobrar card sozinho |
| Blocos diferentes empilhados | `largo:grid-cols-[...]` | Ficam lado a lado a partir de 1760px |
| Editor ou formulário com prévia | Área principal `minmax(0,1fr)` e lateral de largura fixa | A lateral cresce um pouco em `largo:` |

`largo:` é o ponto de quebra de tela larga (1760px). Use só para recompor blocos. Para número de cards, a grade já resolve.

## Limites de leitura

Usar a tela toda não é esticar tudo:

- Texto corrido: até 72 caracteres por linha (`max-w-[72ch]`).
- Formulário: campos em colunas, não um campo de ponta a ponta.
- Card com foto: cresce em quantidade, não em tamanho.
- Fora do padrão, de propósito: entrar, instalar e termos (leitura e foco) e a vitrine pública, que tem layout próprio.

## Antes de entregar uma tela

1. Confira em 390, 768, 1280, 1440, 1920 e 2560px, sem rolagem horizontal.
2. Confira com o menu aberto e recolhido.
3. Confira com a lista vazia, com 1 item e com muitos.
4. Confira nos temas claro e escuro.
