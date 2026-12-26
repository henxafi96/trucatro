/**
 * As caretas do gaúcho nas falas prontas. Aparecem com pouco mais de 50 de lado no celular: traço
 * grosso, e só os olhos, a boca e o bigode mudam de uma para a outra.
 */
import type { FALAS } from '../../src/versus/falas';
import { B, C, K, L, P, T, V, folha } from '../gravura/base';

type Careta = (typeof FALAS)[number]['careta'];

const olhos = P('M-19,-4 l9,-1 1,10 -9,1Z', T) + P('M10,-5 l9,1 -1,10 -9,-1Z', T);
const olhosRindo = L('M-22,2 L-14,-5 L-7,2 M7,2 L14,-5 L22,2', T, 5);
const bigode = P('M-20,17 C-14,9 -5,9 0,13 C5,9 14,9 20,17 C12,20 5,20 0,17 C-5,20 -12,20 -20,17Z', T);
const arregalado = (x: number) => C(x, 0, 8, B, `stroke="${T}" stroke-width="4"`) + C(x, 0, 2.8, T);
const gota = (d: string) => P(d, V, `stroke="${T}" stroke-width="3"`);

const CARETAS: Record<Careta, string> = {
  contente: olhosRindo + bigode + L('M-9,24 L0,28 L9,24', T, 4),
  piscando: P('M-20,-5 h10 v11 h-10Z', T) + L('M7,2 L22,1', T, 5) + L('M6,-9 L22,-14', T, 5) + bigode + L('M-3,26 L12,23 L16,19', T, 4),
  rindo: olhosRindo + P('M-18,14 L18,14 L11,32 L-10,32Z', T) + P('M-13,15 L13,15 L12,20 L-12,20Z', B) + gota('M-30,6 l6,10 -8,4 -4,-6Z') + gota('M30,6 l-6,10 8,4 4,-6Z'),
  espantado: arregalado(-13) + arregalado(13) + P('M-7,17 L6,16 L9,26 L4,34 L-6,33 L-9,25Z', T),
  brabo: L('M-25,-10 L-6,-2 M25,-10 L6,-2', T, 7) + P('M-18,0 l9,2 -1,7 -8,-1Z M18,0 l-9,2 1,7 8,-1Z', K) + bigode + P('M-12,24 L12,24 L14,32 L-14,32Z', T) + L('M-5,25 v6 M4,25 v6', B, 3),
  suando: olhos + L('M-22,-9 L-9,-14 M22,-9 L9,-14', T, 4) + L('M-14,24 L-7,19 L0,24 L7,19 L14,24', T, 5) + gota('M31,-8 L38,6 L34,13 L27,11 L25,5Z'),
  dormindo: L('M-22,1 L-14,5 L-7,1 M7,1 L14,5 L22,1', T, 5) + P('M-5,20 L5,19 L7,28 L-6,28Z', T) + L('M41,-9 h12 l-12,15 h12', T, 5),
  triste: olhos + L('M-24,-8 L-10,-15 M24,-8 L10,-15', T, 4) + gota('M-19,8 l5,14 -6,5 -6,-6Z') + L('M-13,28 L0,20 L13,28', T, 5),
};

/** Chapéu de aba curta e lenço, iguais em todas. */
export const svgCareta = (qual: Careta): string =>
  folha(
    '-60 -66 120 124',
    P('M-29,36 L-40,54 L42,54 L30,36Z', K, `stroke="${T}" stroke-width="4"`) +
      P('M-36,-24 L36,-26 L35,16 L24,36 L4,44 L-20,38 L-34,18Z', B, `stroke="${T}" stroke-width="5"`) +
      CARETAS[qual] +
      P('M-29,-26 L-26,-56 L-12,-61 L2,-56 L18,-61 L28,-54 L31,-26Z', T) +
      P('M-29,-34 L30,-35 L31,-26 L-30,-25Z', K) +
      P('M-52,-24 L-30,-29 L30,-30 L53,-27 L46,-18 L-44,-16Z', T),
  );
