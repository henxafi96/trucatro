/** Os naipes espanhóis em gravura. Cada um cabe numa caixa de ~110 de altura centrada em (0, 0). */
import { B, C, K, L, P, T, V, goiva, vezes } from '../gravura/base';

export type Naipe = 'espadas' | 'paus' | 'copas' | 'ouros';

/** Copas e ouros saem na tinta de destaque; espadas e paus, na tinta escura. */
export const COR_NAIPE: Record<Naipe, string> = { ouros: K, copas: K, espadas: T, paus: T };

const DESENHO: Record<Naipe, () => string> = {
  ouros: () =>
    C(0, 0, 47, T) +
    C(0, 0, 41, K) +
    vezes(16, (i) => goiva(Math.cos((i * Math.PI) / 8) * 17, Math.sin((i * Math.PI) / 8) * 17, 22, i * 22.5, 3.6, B)) +
    C(0, 0, 13, T) +
    C(0, 0, 6, B),
  copas: () =>
    P('M-38,-46 L38,-46 C38,-10 22,8 6,11 L6,28 C10,36 22,38 28,48 L-28,48 C-22,38 -10,36 -6,28 L-6,11 C-22,8 -38,-10 -38,-46Z', T) +
    P('M-32,-39 L32,-39 C32,-33 31,-22 27,-14 L-27,-14 C-31,-22 -32,-33 -32,-39Z', K) +
    goiva(-22, -8, 20, 50, 3, B) +
    goiva(-12, -9, 18, 56, 2.6, B) +
    goiva(-16, 43, 32, 0, 2.4, B),
  espadas: () =>
    P('M0,-62 L11,-44 L10,20 L-10,20 L-11,-44Z M-32,19 L32,19 L36,30 L-36,30Z M-6,30 L6,30 L7,50 L-7,50Z', T) +
    C(0, 54, 9, T) +
    goiva(-4, -46, 58, 90, 2.6, B) +
    vezes(6, (i) => goiva(2, -36 + i * 9, 7, -35, 1.4, B)) +
    goiva(-26, 24.5, 52, 0, 2, B) +
    L('M-6,36 L6,33 M-6,43 L6,40', B, 1.8) +
    C(0, 54, 4, K),
  paus: () =>
    P('M-9,56 C-12,20 -18,-20 -20,-46 C-14,-58 14,-58 20,-46 C18,-20 12,20 9,56Z M-16,-4 L-30,-16 L-24,-24 L-12,-14Z M12,14 L28,4 L32,12 L12,26Z', T) +
    P('M-16,-46 C-26,-64 -40,-60 -44,-48 C-34,-42 -24,-42 -16,-46Z M16,-46 C26,-64 40,-60 44,-48 C34,-42 24,-42 16,-46Z', V, `stroke="${T}" stroke-width="3"`) +
    goiva(-10, -40, 60, 84, 2.4, B) +
    goiva(0, -44, 40, 90, 2.2, B) +
    goiva(9, -36, 50, 98, 2.2, B) +
    goiva(1, 8, 36, 91, 2, B) +
    `<ellipse cx="0" cy="-49" rx="13" ry="4" fill="${B}"/>`,
};

export function naipe(n: Naipe, x: number, y: number, escala: number, giro = 0): string {
  return `<g transform="translate(${x} ${y}) rotate(${giro}) scale(${escala})">${DESENHO[n]()}</g>`;
}
