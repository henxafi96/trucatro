/**
 * Monta a frente de cada carta (200 × 290) e o verso. Os números dos cantos, a força e o selo
 * da marca são desenhados pelo jogo por cima: por isso os cantos ficam limpos.
 */
import { B, C, G, K, L, P, R, T, V, folha, raios } from '../gravura/base';
import { figura } from './figuras';
import { type Naipe, naipe } from './naipes';

export const LARG = 200;
export const ALT = 290;

/** As 4 cartas mais fortes. */
export function ehManilha(n: number, s: Naipe): boolean {
  return (n === 1 && (s === 'espadas' || s === 'paus')) || (n === 7 && (s === 'espadas' || s === 'ouros'));
}

const POSICOES: Record<number, [number, number][]> = {
  2: [[0, -0.8], [0, 0.8]],
  3: [[0, -1], [0, 0], [0, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  7: [[-1, -1], [1, -1], [0, -0.5], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

const dentro = (id: string, x: number, y: number, w: number, h: number, c: string) =>
  `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id})">${c}</g>`;

function miolo(n: number, s: Naipe): string {
  const vermelho = s === 'copas' || s === 'ouros';
  if (n >= 10) {
    // Naipe vermelho: fundo de destaque e roupa clara; naipe preto: o contrário.
    const fundo = vermelho ? K : V;
    const cor = vermelho ? V : K;
    return (
      dentro('painel', 28, 44, 144, 202, R(28, 44, 144, 202, fundo) + raios(100, 140, 60, 170, 34, T, 5, 3.2) + G('translate(6 62) scale(.94)', figura(n, cor, fundo))) +
      L('M28,44 h144 v202 h-144Z', T, 5) +
      C(146, 210, 28, T) + C(146, 210, 24, B) + naipe(s, 146, 210, 0.36)
    );
  }
  if (n === 1) {
    const sol = ehManilha(1, s) ? dentro('sol', 8, 8, 184, 274, raios(100, 145, 62, 190, 44, T, 8, 3.4)) : '';
    return sol + naipe(s, 100, 145, ehManilha(1, s) ? 1.72 : 1.3);
  }
  // As manilhas de 7 ganham raios em volta do desenho.
  const sol = ehManilha(n, s) ? dentro('sol', 8, 8, 184, 274, raios(100, 145, 84, 200, 40, V, 11, 6)) : '';
  const [escala, dx, dy] = n > 5 ? [0.5, 36, 74] : n === 3 ? [0.62, 40, 82] : n === 2 ? [0.8, 40, 82] : [0.64, 38, 82];
  return sol + POSICOES[n]!.map(([x, y]) => naipe(s, 100 + x * dx!, 145 + y * dy!, escala!)).join('');
}

/** Papel limpo embaixo dos números, na largura que cada um precisa. */
function cantos(n: number): string {
  const w = n >= 10 ? 52 : 38;
  return R(6, 6, w, 48, B) + R(LARG - 6 - w, ALT - 54, w, 48, B);
}

const TINTA_EMBAIXO = R(4, 4, LARG - 8, ALT - 8, V);

/** SVG completo da frente da carta. */
export function svgCarta(n: number, s: Naipe): string {
  return folha(`0 0 ${LARG} ${ALT}`, R(2, 2, 196, 286, T) + R(7, 7, 186, 276, B) + miolo(n, s) + cantos(n), { falhas: true, fundo: TINTA_EMBAIXO });
}

/** Verso: a trama de losangos do poncho. */
export function svgVerso(): string {
  let s = R(2, 2, 196, 286, T) + R(7, 7, 186, 276, B) + R(15, 15, 170, 260, K);
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 4; x++) {
      const X = 36 + x * 42.6;
      const Y = 36.5 + y * 43.4;
      const losango = (r: number, f: string) => P(`M${X},${Y - r} L${X + r},${Y} L${X},${Y + r} L${X - r},${Y}Z`, f);
      s += losango(20, T) + losango(9, B);
    }
  }
  return folha(`0 0 ${LARG} ${ALT}`, s, { falhas: true, fundo: TINTA_EMBAIXO });
}
