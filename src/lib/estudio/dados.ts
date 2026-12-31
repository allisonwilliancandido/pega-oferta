/**
 * Categorias, icones e logo do Estudio (portados do Estudio LDB 4.0). As imagens e fontes ficam
 * em public/estudio e so sao baixadas quando a arte precisa delas.
 */
export interface CategoriaEstudio {
  n: string;
  title: string;
  line: string;
  a: string;
  b: string;
  c: string;
  old: string;
  price: string;
  desc: string;
  col: string;
  icon: string;
}

export const CATEGORIAS: CategoriaEstudio[] = [
  {
    n: "Geral",
    title: "Mala de bordo",
    line: "Viagem leve",
    a: "Rodinhas 360°",
    b: "Casco rígido",
    c: "Alça retrátil",
    old: "299,90",
    price: "209,90",
    desc: "Cupons e achados de várias categorias",
    col: "#351641",
    icon: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"100%\" height=\"100%\" viewBox=\"0 0 640 640\"><rect width=\"100%\" height=\"100%\" fill=\"#351641\"/><g fill=\"#351641\"><g transform=\"translate(121.6 133.2705882352941) scale(3.8901960784313725)\"><path fill=\"#FF705C\" fill-rule=\"evenodd\" d=\"M0 17 Q0 0 17 0 H51 Q58 0 63 5 L96 38 Q106 48 96 58 L63 91 Q58 96 51 96 H17 Q0 96 0 79 Z M12 19 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0\"/><path d=\"M24 50 L41 67 L74 34\" stroke=\"#351641\" fill=\"none\" stroke-width=\"12\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></g></svg>",
  },
  {
    n: "Beleza",
    title: "Perfume floral",
    line: "Flor de íris",
    a: "Notas florais",
    b: "Toque amadeirado",
    c: "Frasco de 75 ml",
    old: "159,90",
    price: "119,90",
    desc: "Perfumes, maquiagem e cuidados diários",
    col: "#D8B9FC",
    icon: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"100%\" height=\"100%\" viewBox=\"0 0 640 640\"><rect width=\"100%\" height=\"100%\" fill=\"#D8B9FC\"/><g fill=\"#351641\"><path d=\"M153 344 Q153 276 207 239 Q227 225 257 225 H353 Q405 225 435 269 Q457 297 457 344 V502 Q457 559 400 559 H210 Q153 559 153 502 Z\"/><rect x=\"232\" y=\"158\" width=\"141\" height=\"68\" rx=\"18\"/><rect x=\"273\" y=\"101\" width=\"60\" height=\"69\" rx=\"4\"/><path fill=\"none\" stroke=\"#351641\" stroke-width=\"39\" stroke-linejoin=\"round\" stroke-linecap=\"round\" d=\"M261 102 Q342 98 405 110\"/><path d=\"M475 112 Q479 102 483 112 Q497 161 546 173 Q554 177 546 181 Q497 193 483 242 Q479 252 475 242 Q462 194 413 181 Q405 177 413 173 Q461 160 475 112Z\"/><g transform=\"translate(219.0 289.6470588235294) scale(1.8823529411764706)\"><path fill=\"#FF705C\" fill-rule=\"evenodd\" d=\"M0 17 Q0 0 17 0 H51 Q58 0 63 5 L96 38 Q106 48 96 58 L63 91 Q58 96 51 96 H17 Q0 96 0 79 Z M12 19 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0\"/><path d=\"M24 50 L41 67 L74 34\" stroke=\"#351641\" fill=\"none\" stroke-width=\"12\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></g></svg>",
  },
  {
    n: "Infantil",
    title: "Urso de pelúcia",
    line: "Abraço macio",
    a: "Pelúcia macia",
    b: "Laço de cetim",
    c: "Altura de 30 cm",
    old: "89,90",
    price: "59,90",
    desc: "Brinquedos, roupinhas e itens para bebês",
    col: "#FFCB0C",
    icon: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"100%\" height=\"100%\" viewBox=\"0 0 640 640\"><rect width=\"100%\" height=\"100%\" fill=\"#FFCB0C\"/><g fill=\"#351641\"><path d=\"M235 98 Q243 97 244 105 C261 181 379 181 397 105 Q398 97 406 98 Q449 102 477 124 L557 189 Q577 205 561 225 L521 277 Q510 292 491 280 L465 262 Q488 389 486 420 Q485 441 465 450 Q424 470 390 532 Q376 559 343 559 H297 Q264 559 250 532 Q216 470 175 450 Q155 441 154 420 Q152 389 175 262 L149 280 Q130 292 119 277 L79 225 Q63 205 83 189 L163 124 Q191 102 235 98Z\"/><g fill=\"#FFCB0C\"><ellipse cx=\"283\" cy=\"513\" rx=\"13\" ry=\"13\" transform=\"rotate(0 283 513)\"/><ellipse cx=\"357\" cy=\"513\" rx=\"13\" ry=\"13\" transform=\"rotate(0 357 513)\"/></g><g transform=\"translate(235.0 226.47058823529412) scale(1.8235294117647058)\"><path fill=\"#FF705C\" fill-rule=\"evenodd\" d=\"M0 17 Q0 0 17 0 H51 Q58 0 63 5 L96 38 Q106 48 96 58 L63 91 Q58 96 51 96 H17 Q0 96 0 79 Z M12 19 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0\"/><path d=\"M24 50 L41 67 L74 34\" stroke=\"#351641\" fill=\"none\" stroke-width=\"12\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></g></svg>",
  },
  {
    n: "Casa",
    title: "Air fryer",
    line: "Cozinha fácil",
    a: "Cesto de 4 L",
    b: "Painel digital",
    c: "Antiaderente",
    old: "499,90",
    price: "349,90",
    desc: "Achados para cozinha, decoração e organização",
    col: "#8DF4C9",
    icon: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"100%\" height=\"100%\" viewBox=\"0 0 640 640\"><rect width=\"100%\" height=\"100%\" fill=\"#8DF4C9\"/><g fill=\"#351641\"><g transform=\"translate(32 32) scale(0.9)\"><path fill=\"none\" stroke=\"#351641\" stroke-width=\"64\" stroke-linejoin=\"round\" stroke-linecap=\"round\" d=\"M92 313 L320 113 L548 313\"/><rect x=\"405\" y=\"109\" width=\"81\" height=\"145\" rx=\"19\"/><path d=\"M125 309 L320 136 L515 309 V500 Q515 550 465 550 H175 Q125 550 125 500Z\"/><g transform=\"translate(213.0 262.29411764705884) scale(2.0980392156862746)\"><path fill=\"#FF705C\" fill-rule=\"evenodd\" d=\"M0 17 Q0 0 17 0 H51 Q58 0 63 5 L96 38 Q106 48 96 58 L63 91 Q58 96 51 96 H17 Q0 96 0 79 Z M12 19 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0\"/><path d=\"M24 50 L41 67 L74 34\" stroke=\"#351641\" fill=\"none\" stroke-width=\"12\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></g></g></svg>",
  },
  {
    n: "Tecnologia",
    title: "Fone sem fio",
    line: "Som imersivo",
    a: "Bluetooth 5.3",
    b: "Até 40 h de som",
    c: "Modo ambiente",
    old: "399,90",
    price: "259,90",
    desc: "Celulares, áudio e acessórios em oferta",
    col: "#80D4FC",
    icon: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"100%\" height=\"100%\" viewBox=\"0 0 640 640\"><rect width=\"100%\" height=\"100%\" fill=\"#80D4FC\"/><g fill=\"#351641\"><g transform=\"translate(32 32) scale(0.9)\"><path fill=\"none\" stroke=\"#351641\" stroke-width=\"50\" stroke-linejoin=\"round\" stroke-linecap=\"round\" d=\"M112 352 C112 46 528 46 528 352\"/><rect x=\"48\" y=\"337\" width=\"97\" height=\"169\" rx=\"48\"/><rect x=\"91\" y=\"304\" width=\"92\" height=\"229\" rx=\"45\"/><rect x=\"495\" y=\"337\" width=\"97\" height=\"169\" rx=\"48\"/><rect x=\"457\" y=\"304\" width=\"92\" height=\"229\" rx=\"45\"/><g transform=\"translate(215.5 276.6470588235294) scale(2.049019607843137)\"><path fill=\"#FF705C\" fill-rule=\"evenodd\" d=\"M0 17 Q0 0 17 0 H51 Q58 0 63 5 L96 38 Q106 48 96 58 L63 91 Q58 96 51 96 H17 Q0 96 0 79 Z M12 19 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0\"/><path d=\"M24 50 L41 67 L74 34\" stroke=\"#351641\" fill=\"none\" stroke-width=\"12\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></g></g></svg>",
  },
  {
    n: "Moda",
    title: "Bolsa de mão",
    line: "Toque de cor",
    a: "Alça dupla",
    b: "Bolso interno",
    c: "Fecho metálico",
    old: "199,90",
    price: "139,90",
    desc: "Roupas, calçados e acessórios em oferta",
    col: "#FF9ACC",
    icon: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"100%\" height=\"100%\" viewBox=\"0 0 640 640\"><rect width=\"100%\" height=\"100%\" fill=\"#FF9ACC\"/><g fill=\"#351641\"><g transform=\"translate(32 32) scale(0.9)\"><path fill=\"none\" stroke=\"#351641\" stroke-width=\"39\" stroke-linejoin=\"round\" stroke-linecap=\"round\" d=\"M199 267 V215 A121 121 0 0 1 441 215 V267\"/><rect x=\"157\" y=\"206\" width=\"84\" height=\"90\" rx=\"42\"/><rect x=\"399\" y=\"206\" width=\"84\" height=\"90\" rx=\"42\"/><path d=\"M199 244 H441 Q493 244 508 303 L554 470 Q574 552 486 552 H154 Q66 552 86 470 L132 303 Q147 244 199 244Z\"/><g transform=\"translate(212.0 296.3529411764706) scale(2.1176470588235294)\"><path fill=\"#FF705C\" fill-rule=\"evenodd\" d=\"M0 17 Q0 0 17 0 H51 Q58 0 63 5 L96 38 Q106 48 96 58 L63 91 Q58 96 51 96 H17 Q0 96 0 79 Z M12 19 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0\"/><path d=\"M24 50 L41 67 L74 34\" stroke=\"#351641\" fill=\"none\" stroke-width=\"12\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></g></g></svg>",
  },
  {
    n: "Pet",
    title: "Cama para pet",
    line: "Hora da soneca",
    a: "Borda elevada",
    b: "Forro macio",
    c: "Base aderente",
    old: "129,90",
    price: "89,90",
    desc: "Ração, brinquedos e mimos para seu pet",
    col: "#FAC078",
    icon: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"100%\" height=\"100%\" viewBox=\"0 0 640 640\"><rect width=\"100%\" height=\"100%\" fill=\"#FAC078\"/><g fill=\"#351641\"><g transform=\"translate(32 32) scale(0.9)\"><ellipse cx=\"236\" cy=\"155\" rx=\"65\" ry=\"82\" transform=\"rotate(-8 236 155)\"/><ellipse cx=\"404\" cy=\"155\" rx=\"65\" ry=\"82\" transform=\"rotate(8 404 155)\"/><ellipse cx=\"118\" cy=\"275\" rx=\"61\" ry=\"77\" transform=\"rotate(-24 118 275)\"/><ellipse cx=\"522\" cy=\"275\" rx=\"61\" ry=\"77\" transform=\"rotate(24 522 275)\"/><path d=\"M320 257 C398 257 423 314 484 377 C561 457 507 564 433 560 Q320 542 207 560 C133 564 79 457 156 377 C217 314 242 257 320 257Z\"/><g transform=\"translate(223.5 324.1764705882353) scale(1.892156862745098)\"><path fill=\"#FF705C\" fill-rule=\"evenodd\" d=\"M0 17 Q0 0 17 0 H51 Q58 0 63 5 L96 38 Q106 48 96 58 L63 91 Q58 96 51 96 H17 Q0 96 0 79 Z M12 19 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0\"/><path d=\"M24 50 L41 67 L74 34\" stroke=\"#351641\" fill=\"none\" stroke-width=\"12\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></g></g></svg>",
  },
  {
    n: "Automotivo",
    title: "Aspirador portátil",
    line: "Carro limpo",
    a: "Sem fio",
    b: "Filtro lavável",
    c: "Bico alongado",
    old: "169,90",
    price: "109,90",
    desc: "Acessórios e cuidados para o seu carro",
    col: "#BDC7D9",
    icon: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"100%\" height=\"100%\" viewBox=\"0 0 488 488\">\n<rect width=\"488\" height=\"488\" fill=\"#BDC7D9\"/>\n<g transform=\"translate(22 40)\" fill=\"#351641\">\n<path fill-rule=\"evenodd\" d=\"M142 86 Q125 94 116 113 L93 162 Q88 155 76 155 H64 A21 21 0 0 0 64 197 H73 Q42 230 42 257 V310 Q42 331 62 337 V358 Q62 379 84 379 H107 Q129 379 129 358 V342 H315 V358 Q315 379 337 379 H360 Q382 379 382 358 V337 Q402 331 402 310 V257 Q402 230 371 197 H380 A21 21 0 0 0 380 155 H368 Q356 155 351 162 L328 113 Q319 94 302 86 L282 81 H162 Z M118 175 H326 L302 124 Q295 108 277 108 H167 Q149 108 142 124Z\"/>\n<g fill=\"#BDC7D9\"><circle cx=\"96\" cy=\"251\" r=\"22\"/><circle cx=\"348\" cy=\"251\" r=\"22\"/></g>\n<path d=\"M142 84 Q140 84 142 80 L161 39 Q164 31 173 31 H271 Q280 31 283 39 L302 80 Q304 84 302 84Z\" stroke=\"#351641\" stroke-width=\"6\" stroke-linejoin=\"round\" fill=\"#FF705C\"/>\n<circle cx=\"207\" cy=\"46\" r=\"3.7\"/><path d=\"M210 62 L219 71 L235 55\" fill=\"none\" stroke=\"#351641\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"7\"/>\n</g></svg>",
  },
  {
    n: "Mercado",
    title: "Cesta da semana",
    line: "Feira em casa",
    a: "Frutas da época",
    b: "Pães e leite",
    c: "Legumes frescos",
    old: "99,90",
    price: "74,90",
    desc: "Alimentos, bebidas e itens de limpeza",
    col: "#A3F58B",
    icon: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"100%\" height=\"100%\" viewBox=\"0 0 640 640\"><rect width=\"100%\" height=\"100%\" fill=\"#A3F58B\"/><g fill=\"#351641\"><g transform=\"translate(32 32) scale(0.9)\"><path d=\"M79 265 H561 L507 509 Q501 542 459 542 H181 Q139 542 133 509Z\"/><rect x=\"59\" y=\"225\" width=\"522\" height=\"81\" rx=\"39\"/><g fill=\"#A3F58B\"><ellipse cx=\"194\" cy=\"233\" rx=\"48\" ry=\"48\" transform=\"rotate(0 194 233)\"/><ellipse cx=\"446\" cy=\"233\" rx=\"48\" ry=\"48\" transform=\"rotate(0 446 233)\"/></g><path fill=\"none\" stroke=\"#351641\" stroke-width=\"57\" stroke-linejoin=\"round\" stroke-linecap=\"round\" d=\"M194 233 L273 106 M446 233 L367 106\"/><g transform=\"translate(227.0 307.47058823529414) scale(1.8235294117647058)\"><path fill=\"#FF705C\" fill-rule=\"evenodd\" d=\"M0 17 Q0 0 17 0 H51 Q58 0 63 5 L96 38 Q106 48 96 58 L63 91 Q58 96 51 96 H17 Q0 96 0 79 Z M12 19 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0\"/><path d=\"M24 50 L41 67 L74 34\" stroke=\"#351641\" fill=\"none\" stroke-width=\"12\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></g></g></svg>",
  },
  {
    n: "Fitness",
    title: "Tênis de corrida",
    line: "Ritmo leve",
    a: "Malha respirável",
    b: "Solado flexível",
    c: "Ajuste por cadarço",
    old: "349,90",
    price: "244,90",
    desc: "Tênis e acessórios para o seu treino",
    col: "#FF9A38",
    icon: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"100%\" height=\"100%\" viewBox=\"0 0 640 640\"><rect width=\"100%\" height=\"100%\" fill=\"#FF9A38\"/><g fill=\"#351641\"><g transform=\"translate(32 32) scale(0.9)\"><path fill=\"none\" stroke=\"#351641\" stroke-width=\"66\" stroke-linejoin=\"round\" stroke-linecap=\"round\" d=\"M205 284 C103 183 178 99 240 99 H400 C462 99 537 183 435 284\"/><path d=\"M320 220 C121 220 46 438 181 548 Q194 562 218 562 H422 Q446 562 459 548 C594 438 519 220 320 220Z\"/><g transform=\"translate(213.0 298.29411764705884) scale(2.0980392156862746)\"><path fill=\"#FF705C\" fill-rule=\"evenodd\" d=\"M0 17 Q0 0 17 0 H51 Q58 0 63 5 L96 38 Q106 48 96 58 L63 91 Q58 96 51 96 H17 Q0 96 0 79 Z M12 19 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0\"/><path d=\"M24 50 L41 67 L74 34\" stroke=\"#351641\" fill=\"none\" stroke-width=\"12\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></g></g></svg>",
  },
];

/** Miolo do SVG da marca (260x98): [0] para fundo claro, [1] para fundo escuro. */
export const LOGO: [string, string] = [
  "<path fill=\"#FF705C\" fill-rule=\"evenodd\" d=\"M0 17 Q0 0 17 0 H51 Q58 0 63 5 L96 38 Q106 48 96 58 L63 91 Q58 96 51 96 H17 Q0 96 0 79 Z M12 19 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0\"/><path d=\"M24 50 L41 67 L74 34\" stroke=\"#351641\" fill=\"none\" stroke-width=\"12\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><g transform=\"translate(117 0) scale(1)\"><path fill=\"#351641\" transform=\"translate(0 29) scale(0.04 -0.04)\" d=\"M392 -12Q290 -12 212.0 34.0Q134 80 90.0 161.5Q46 243 46 350Q46 457 90.0 538.5Q134 620 212.0 666.0Q290 712 392 712Q495 712 573.0 666.0Q651 620 694.5 538.5Q738 457 738 350Q738 243 694.5 161.5Q651 80 573.0 34.0Q495 -12 392 -12ZM392 109Q456 109 502.5 138.5Q549 168 575.0 222.0Q601 276 601 350Q601 425 575.0 478.5Q549 532 502.5 561.0Q456 590 392 590Q329 590 282.0 561.0Q235 532 209.0 478.5Q183 425 183 350Q183 276 209.0 222.0Q235 168 282.0 138.5Q329 109 392 109Z\"/><path fill=\"#351641\" transform=\"translate(29.96 29) scale(0.04 -0.04)\" d=\"M89 0V549Q89 612 110.0 649.0Q131 686 170.5 703.0Q210 720 263 720H325V605H283Q251 605 237.5 592.5Q224 580 224 549V0ZM20 391V504H333V391Z\"/><path fill=\"#351641\" transform=\"translate(43.4 29) scale(0.04 -0.04)\" d=\"M308 -12Q232 -12 173.5 20.5Q115 53 82.5 111.5Q50 170 50 247Q50 326 82.5 386.5Q115 447 173.0 481.5Q231 516 308 516Q383 516 439.0 483.0Q495 450 526.0 394.0Q557 338 557 267Q557 257 557.0 244.5Q557 232 555 219H146V301H421Q418 350 386.5 378.0Q355 406 308 406Q274 406 245.0 390.5Q216 375 199.5 343.0Q183 311 183 262V233Q183 192 198.5 161.5Q214 131 242.0 114.5Q270 98 307 98Q344 98 368.5 114.0Q393 130 405 155H543Q529 108 496.0 70.0Q463 32 415.0 10.0Q367 -12 308 -12Z\"/><path fill=\"#351641\" transform=\"translate(66.08 29) scale(0.04 -0.04)\" d=\"M66 0V504H186L199 411Q217 444 244.5 467.0Q272 490 307.5 503.0Q343 516 386 516V373H340Q310 373 284.5 366.0Q259 359 240.0 343.5Q221 328 211.0 301.0Q201 274 201 233V0Z\"/><path fill=\"#351641\" transform=\"translate(81.03999999999999 29) scale(0.04 -0.04)\" d=\"M293 0Q240 0 200.5 16.5Q161 33 139.0 71.5Q117 110 117 177V391H31V504H117L132 641H252V504H385V391H252V175Q252 141 267.0 128.0Q282 115 318 115H384V0Z\"/><path fill=\"#351641\" transform=\"translate(96.96 29) scale(0.04 -0.04)\" d=\"M236 -12Q173 -12 132.0 8.5Q91 29 71.5 63.5Q52 98 52 140Q52 186 75.5 221.0Q99 256 146.5 276.0Q194 296 266 296H391Q391 333 381.0 357.5Q371 382 350.0 394.0Q329 406 294 406Q256 406 229.5 389.5Q203 373 197 339H66Q71 393 101.5 432.5Q132 472 182.5 494.0Q233 516 295 516Q366 516 418.0 492.0Q470 468 498.0 423.0Q526 378 526 312V0H412L397 77Q386 57 371.0 41.0Q356 25 336.0 13.0Q316 1 291.0 -5.5Q266 -12 236 -12ZM268 92Q294 92 314.5 101.5Q335 111 350.0 127.5Q365 144 373.5 165.5Q382 187 385 212V213H282Q251 213 231.5 205.5Q212 198 203.0 184.0Q194 170 194 152Q194 132 203.0 119.0Q212 106 229.0 99.0Q246 92 268 92Z\"/><path fill=\"#351641\" transform=\"translate(119.0 29) scale(0.04 -0.04)\" d=\"M272 -12Q203 -12 152.0 10.0Q101 32 72.0 71.0Q43 110 39 159H173Q178 140 190.0 124.5Q202 109 222.0 100.0Q242 91 270 91Q297 91 314.0 98.5Q331 106 339.5 119.0Q348 132 348 146Q348 167 336.0 178.5Q324 190 301.0 197.0Q278 204 245 211Q209 218 174.5 228.5Q140 239 113.0 255.0Q86 271 70.0 296.0Q54 321 54 358Q54 403 78.0 438.5Q102 474 148.0 495.0Q194 516 259 516Q350 516 403.0 475.0Q456 434 466 362H339Q333 385 312.5 398.5Q292 412 258 412Q222 412 203.0 399.0Q184 386 184 365Q184 351 196.5 340.0Q209 329 232.0 321.5Q255 314 288 307Q346 295 390.0 279.5Q434 264 459.0 235.5Q484 207 484 153Q484 105 458.0 67.5Q432 30 384.5 9.0Q337 -12 272 -12Z\"/><g transform=\"translate(0 0) scale(1)\"><path fill=\"#351641\" transform=\"translate(-3 95) scale(0.081 -0.081)\" d=\"M69 0V700H204V105H511V0Z\"/><path fill=\"#351641\" transform=\"translate(37.743 95) scale(0.081 -0.081)\" d=\"M69 0V700H303Q425 700 504.5 656.5Q584 613 622.5 534.5Q661 456 661 350Q661 244 622.5 165.5Q584 87 505.0 43.5Q426 0 303 0ZM204 116H296Q382 116 431.5 144.0Q481 172 502.0 224.5Q523 277 523 350Q523 424 502.0 476.5Q481 529 431.5 557.0Q382 585 296 585H204Z\"/><path fill=\"#351641\" transform=\"translate(90.555 95) scale(0.081 -0.081)\" d=\"M69 0V700H356Q429 700 479.0 677.0Q529 654 554.5 613.5Q580 573 580 520Q580 467 557.0 431.0Q534 395 496.5 375.5Q459 356 414 353L430 364Q478 362 515.5 338.5Q553 315 574.5 276.0Q596 237 596 191Q596 135 569.0 92.0Q542 49 491.0 24.5Q440 0 366 0ZM204 110H344Q399 110 429.0 135.0Q459 160 459 207Q459 254 428.0 280.5Q397 307 342 307H204ZM204 408H334Q387 408 414.5 432.0Q442 456 442 500Q442 543 414.5 567.5Q387 592 333 592H204Z\"/></g></g>",
  "<path fill=\"#FF705C\" fill-rule=\"evenodd\" d=\"M0 17 Q0 0 17 0 H51 Q58 0 63 5 L96 38 Q106 48 96 58 L63 91 Q58 96 51 96 H17 Q0 96 0 79 Z M12 19 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0\"/><path d=\"M24 50 L41 67 L74 34\" stroke=\"#351641\" fill=\"none\" stroke-width=\"12\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><g transform=\"translate(117 0) scale(1)\"><path fill=\"#FFF7EE\" transform=\"translate(0 29) scale(0.04 -0.04)\" d=\"M392 -12Q290 -12 212.0 34.0Q134 80 90.0 161.5Q46 243 46 350Q46 457 90.0 538.5Q134 620 212.0 666.0Q290 712 392 712Q495 712 573.0 666.0Q651 620 694.5 538.5Q738 457 738 350Q738 243 694.5 161.5Q651 80 573.0 34.0Q495 -12 392 -12ZM392 109Q456 109 502.5 138.5Q549 168 575.0 222.0Q601 276 601 350Q601 425 575.0 478.5Q549 532 502.5 561.0Q456 590 392 590Q329 590 282.0 561.0Q235 532 209.0 478.5Q183 425 183 350Q183 276 209.0 222.0Q235 168 282.0 138.5Q329 109 392 109Z\"/><path fill=\"#FFF7EE\" transform=\"translate(29.96 29) scale(0.04 -0.04)\" d=\"M89 0V549Q89 612 110.0 649.0Q131 686 170.5 703.0Q210 720 263 720H325V605H283Q251 605 237.5 592.5Q224 580 224 549V0ZM20 391V504H333V391Z\"/><path fill=\"#FFF7EE\" transform=\"translate(43.4 29) scale(0.04 -0.04)\" d=\"M308 -12Q232 -12 173.5 20.5Q115 53 82.5 111.5Q50 170 50 247Q50 326 82.5 386.5Q115 447 173.0 481.5Q231 516 308 516Q383 516 439.0 483.0Q495 450 526.0 394.0Q557 338 557 267Q557 257 557.0 244.5Q557 232 555 219H146V301H421Q418 350 386.5 378.0Q355 406 308 406Q274 406 245.0 390.5Q216 375 199.5 343.0Q183 311 183 262V233Q183 192 198.5 161.5Q214 131 242.0 114.5Q270 98 307 98Q344 98 368.5 114.0Q393 130 405 155H543Q529 108 496.0 70.0Q463 32 415.0 10.0Q367 -12 308 -12Z\"/><path fill=\"#FFF7EE\" transform=\"translate(66.08 29) scale(0.04 -0.04)\" d=\"M66 0V504H186L199 411Q217 444 244.5 467.0Q272 490 307.5 503.0Q343 516 386 516V373H340Q310 373 284.5 366.0Q259 359 240.0 343.5Q221 328 211.0 301.0Q201 274 201 233V0Z\"/><path fill=\"#FFF7EE\" transform=\"translate(81.03999999999999 29) scale(0.04 -0.04)\" d=\"M293 0Q240 0 200.5 16.5Q161 33 139.0 71.5Q117 110 117 177V391H31V504H117L132 641H252V504H385V391H252V175Q252 141 267.0 128.0Q282 115 318 115H384V0Z\"/><path fill=\"#FFF7EE\" transform=\"translate(96.96 29) scale(0.04 -0.04)\" d=\"M236 -12Q173 -12 132.0 8.5Q91 29 71.5 63.5Q52 98 52 140Q52 186 75.5 221.0Q99 256 146.5 276.0Q194 296 266 296H391Q391 333 381.0 357.5Q371 382 350.0 394.0Q329 406 294 406Q256 406 229.5 389.5Q203 373 197 339H66Q71 393 101.5 432.5Q132 472 182.5 494.0Q233 516 295 516Q366 516 418.0 492.0Q470 468 498.0 423.0Q526 378 526 312V0H412L397 77Q386 57 371.0 41.0Q356 25 336.0 13.0Q316 1 291.0 -5.5Q266 -12 236 -12ZM268 92Q294 92 314.5 101.5Q335 111 350.0 127.5Q365 144 373.5 165.5Q382 187 385 212V213H282Q251 213 231.5 205.5Q212 198 203.0 184.0Q194 170 194 152Q194 132 203.0 119.0Q212 106 229.0 99.0Q246 92 268 92Z\"/><path fill=\"#FFF7EE\" transform=\"translate(119.0 29) scale(0.04 -0.04)\" d=\"M272 -12Q203 -12 152.0 10.0Q101 32 72.0 71.0Q43 110 39 159H173Q178 140 190.0 124.5Q202 109 222.0 100.0Q242 91 270 91Q297 91 314.0 98.5Q331 106 339.5 119.0Q348 132 348 146Q348 167 336.0 178.5Q324 190 301.0 197.0Q278 204 245 211Q209 218 174.5 228.5Q140 239 113.0 255.0Q86 271 70.0 296.0Q54 321 54 358Q54 403 78.0 438.5Q102 474 148.0 495.0Q194 516 259 516Q350 516 403.0 475.0Q456 434 466 362H339Q333 385 312.5 398.5Q292 412 258 412Q222 412 203.0 399.0Q184 386 184 365Q184 351 196.5 340.0Q209 329 232.0 321.5Q255 314 288 307Q346 295 390.0 279.5Q434 264 459.0 235.5Q484 207 484 153Q484 105 458.0 67.5Q432 30 384.5 9.0Q337 -12 272 -12Z\"/><g transform=\"translate(0 0) scale(1)\"><path fill=\"#FFF7EE\" transform=\"translate(-3 95) scale(0.081 -0.081)\" d=\"M69 0V700H204V105H511V0Z\"/><path fill=\"#FFF7EE\" transform=\"translate(37.743 95) scale(0.081 -0.081)\" d=\"M69 0V700H303Q425 700 504.5 656.5Q584 613 622.5 534.5Q661 456 661 350Q661 244 622.5 165.5Q584 87 505.0 43.5Q426 0 303 0ZM204 116H296Q382 116 431.5 144.0Q481 172 502.0 224.5Q523 277 523 350Q523 424 502.0 476.5Q481 529 431.5 557.0Q382 585 296 585H204Z\"/><path fill=\"#FFF7EE\" transform=\"translate(90.555 95) scale(0.081 -0.081)\" d=\"M69 0V700H356Q429 700 479.0 677.0Q529 654 554.5 613.5Q580 573 580 520Q580 467 557.0 431.0Q534 395 496.5 375.5Q459 356 414 353L430 364Q478 362 515.5 338.5Q553 315 574.5 276.0Q596 237 596 191Q596 135 569.0 92.0Q542 49 491.0 24.5Q440 0 366 0ZM204 110H344Q399 110 429.0 135.0Q459 160 459 207Q459 254 428.0 280.5Q397 307 342 307H204ZM204 408H334Q387 408 414.5 432.0Q442 456 442 500Q442 543 414.5 567.5Q387 592 333 592H204Z\"/></g></g>",
];
