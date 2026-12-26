/**
 * Os naipes espanhóis em gravura. Cada um cabe numa caixa de ~120 de altura centrada em (0, 0).
 * Espadas e paus dividem a tinta escura, e copas e ouros o colorado: quem separa os pares é a
 * forma, para dar certo também em carta pequena e para quem não distingue bem as cores.
 */
import { B, C, G, K, L, P, T, V, goiva, vezes } from '../gravura/base';

export type Naipe = 'espadas' | 'paus' | 'copas' | 'ouros';

/** `claro`: em tinta clara, para os blocos escuros das manilhas. */
const DESENHO: Record<Naipe, (claro: boolean) => string> = {
  // Moeda clara com um sol: só o aro e o miolo pintados.
  ouros: (claro) =>
    C(0, 0, 54, claro ? B : T) +
    (claro ? C(0, 0, 49, K) : '') +
    C(0, 0, 45, B) +
    vezes(8, (i) => P('M-7,-21 L0,-39 L7,-21Z', K, `transform="rotate(${i * 45})"`)) +
    C(0, 0, 18, K) +
    C(0, 0, 8, B),
  // Taça cheia, larga na boca e fina no pé.
  copas: () =>
    P('M-46,-54 L46,-54 C46,-14 30,8 9,13 L9,30 C12,40 32,42 36,56 L-36,56 C-32,42 -12,40 -9,30 L-9,13 C-30,8 -46,-14 -46,-54Z', T) +
    P('M-38,-36 L38,-36 C35,-12 22,2 0,5 C-22,2 -35,-12 -38,-36Z', K) +
    P('M-39,-47 L39,-47 L38.5,-41 L-38.5,-41Z', B) +
    goiva(-26, -28, 24, 58, 5, B) +
    goiva(-22, 50, 44, 0, 2.6, B),
  // Lâmina larga com um lado na luz e cruzeta grande, sempre em pé.
  espadas: (claro) => {
    const [aco, corte] = claro ? [B, T] : [T, B];
    return (
      P('M0,-66 L17,-42 L14,16 L-14,16 L-17,-42Z M-42,8 C-34,18 34,18 42,8 L42,24 C34,32 -34,32 -42,24Z M-7,26 L7,26 L8,50 L-8,50Z', aco) +
      C(0, 54, 12, aco) +
      (claro ? P('M1,-55 L1,12 L9,12 L11.5,-40Z', corte) : P('M-1,-55 L-1,12 L-9,12 L-11.5,-40Z', corte)) +
      goiva(claro ? -5 : 5, -30, 34, 90, 2, corte) +
      goiva(-32, 20, 64, 0, 2.4, corte) +
      L('M-6,37 L6,34 M-6,44 L6,41', corte, 2) +
      C(0, 54, 5, corte)
    );
  },
  // Porrete gordo, inclinado e com folhas, para nunca lembrar a espada.
  paus: (claro) => {
    const [pau, veio] = claro ? [B, T] : [T, B];
    const folha = (d: string) => P(d, V, `stroke="${T}" stroke-width="5" stroke-linejoin="round"`);
    return G(
      'rotate(38)',
      folha('M-14,4 C-42,6 -50,-12 -48,-28 C-30,-28 -16,-18 -14,4Z') +
        folha('M14,22 C38,26 48,12 48,-4 C30,-6 16,2 14,22Z') +
        P('M-10,60 C-12,30 -26,-14 -25,-44 C-22,-66 22,-66 25,-44 C26,-14 12,30 10,60 C6,66 -6,66 -10,60Z', pau) +
        `<ellipse cx="0" cy="-49" rx="15" ry="6" fill="${veio}"/>` +
        `<ellipse cx="0" cy="-49" rx="7" ry="2.2" fill="${pau}"/>` +
        goiva(-12, -30, 52, 80, 3, veio) +
        goiva(11, -32, 60, 97, 3, veio) +
        C(1, -8, 5, veio),
    );
  },
};

export function naipe(n: Naipe, x: number, y: number, escala: number, opcoes: { claro?: boolean; giro?: number } = {}): string {
  return `<g transform="translate(${x} ${y}) rotate(${opcoes.giro ?? 0}) scale(${escala})">${DESENHO[n](opcoes.claro ?? false)}</g>`;
}
