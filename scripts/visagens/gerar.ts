/** Gera as figuras que atravessam a mesa nas assombrações, em public/visagens/ (npm run arte gera também). */
import { join } from 'node:path';
import { lingua, loboSilhueta, porca, porco } from '../gravura/assombracoes';
import { B, C, G, K, L, P, T, V, emLotes, folha, goiva, gravar, pasta, vezes } from '../gravura/base';

/** Contorno grosso em volta da figura, para ela se destacar de qualquer fundo. */
const contornada = (figura: string, cor: string, w: number) => `<g stroke="${cor}" stroke-width="${w}" stroke-linejoin="round">${figura.replaceAll(/ stroke="[^"]+" stroke-width="[^"]+"/g, '')}</g>${figura}`;

const leitao = () => contornada(porco(B), T, 9) + C(-44, -29, 3, T) + P('M-59,-28 L-61,-21 L-55,-19 L-53,-26Z', K) + vezes(4, (i) => goiva(-14 + i * 11, -38 + (i % 2) * 5, 14, 80, 1.8, T));

/** Corpo de mula a galope para a direita; as pernas têm dois passos. */
const CORPO = 'M-58,-14 C-40,-26 10,-20 28,-27 C36,-36 40,-48 43,-60 L68,-47 C61,-35 61,-26 58,-16 C54,-4 50,6 42,13 C20,20 -30,17 -50,13 C-64,8 -68,-6 -58,-14Z';
const RABO = 'M-56,-13 C-74,-28 -96,-14 -118,-20 C-106,-5 -82,-1 -57,1Z';
const PERNAS = [
  'M-50,-4 C-60,10 -78,16 -86,32 L-100,36 L-98,43 L-78,41 C-70,28 -52,24 -36,12Z M-44,6 C-46,22 -60,30 -62,46 L-72,54 L-54,54 C-50,36 -32,28 -24,14Z M36,-4 C54,4 70,6 84,0 L98,11 L90,17 L80,10 C66,18 48,20 30,14Z M28,6 C44,18 56,26 62,42 L68,52 L54,50 C46,34 32,28 16,14Z',
  'M-54,0 C-50,18 -34,24 -22,30 L-20,44 L-8,46 L-10,36 L-10,24 C-22,18 -28,14 -28,8Z M-58,0 C-62,18 -46,30 -36,38 L-38,52 L-26,54 L-26,34 C-38,26 -42,18 -38,8Z M40,2 C44,18 34,26 22,32 L16,44 L6,42 L12,26 C22,20 24,14 20,8Z M50,-2 C58,14 50,26 38,34 L34,48 L24,48 L28,30 C36,22 38,14 30,6Z',
];
const mula = (passo: number) => {
  const corpo = [PERNAS[passo]!, RABO, CORPO].map((d) => P(d, T)).join('');
  return (
    [[40, -52, 0.86, -44], [50, -58, 1.15, -28], [60, -52, 0.95, -8]].map(([x, y, s, a]) => G(`translate(${x} ${y}) rotate(${a! - passo * 9}) scale(${s})`, P('M-15,8 C-22,-14 -4,-26 -8,-54 C10,-42 8,-28 7,-20 C14,-26 16,-32 15,-38 C28,-20 24,-2 15,8Z', K, `stroke="${T}" stroke-width="5"`))).join('') +
    G(`translate(52 -53) rotate(${-24 + passo * 8})`, lingua(0, 0, 0.72)) +
    contornada(corpo, B, 7) +
    P('M40,-58 L70,-44 L66,-37 L37,-50Z', K, `stroke="${T}" stroke-width="2.5"`) +
    vezes(6, (i) => goiva(-44 + i * 15, -12 + (i % 2) * 5, 20, 72, 2, V)) +
    vezes(4, (i) => goiva(46 + i * 3, -40 + i * 8, 14, 100, 1.8, B))
  );
};
/** O Lobisomem contra a lua cheia. */
const lua = () =>
  `<clipPath id="lua"><circle cx="0" cy="0" r="100"/></clipPath>${C(0, 0, 104, T)}${C(0, 0, 100, B)}` +
  [[-52, -46, 13], [54, 18, 16], [-62, 22, 9], [40, -62, 8]].map(([x, y, r]) => P(`M${x! - r!},${y} a${r},${r} 0 1 0 ${r! * 2},0 a${r},${r! * 0.72} 0 1 1 ${-r! * 2},0Z`, V)).join('') +
  vezes(7, (i) => goiva(i % 2 ? 92 : -92, -34 + i * 12, i % 2 ? -30 : 30, 0, 2, V)) +
  `<g clip-path="url(#lua)">${G('translate(0 118) scale(.56)', loboSilhueta())}${P('M-110,84 Q-40,66 10,74 T110,70 V110 H-110Z', T)}</g>`;

/** A porca em bloco colorado, com contorno claro por fora. */
const mulherPorca = () =>
  `<g stroke="${B}" stroke-width="9" stroke-linejoin="round">${porca(B, B).replaceAll(/ stroke="[^"]+" stroke-width="[^"]+"/g, '')}</g>` +
  porca(K, T) + P('M-26,-152 L-14,-156 L-17,-147Z', B) + vezes(5, (i) => goiva(-30 + i * 13, -58 + (i % 2) * 6, 26, 88, 2.2, T)) + L('M-12,-84 Q4,-78 20,-84', T, 3);

const FIGURAS: Record<string, [caixa: string, desenho: () => string, larg: number]> = {
  leitao: ['-70 -62 130 72', leitao, 260],
  porca: ['-76 -212 140 222', mulherPorca, 300],
  mula_0: ['-128 -132 240 196', () => mula(0), 480],
  mula_1: ['-128 -132 240 196', () => mula(1), 480],
  lua: ['-108 -108 216 216', lua, 640],
};
const destino = pasta('visagens');
await emLotes(Object.entries(FIGURAS).map(([id, [caixa, desenho, larg]]) => () => gravar(folha(caixa, desenho(), { falhas: false }), join(destino, `${id}.webp`), larg)));
console.log(`${Object.keys(FIGURAS).length} figuras em ${destino}`);
