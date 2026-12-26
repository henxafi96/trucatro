/**
 * As quatro manilhas têm cena própria, aberta em claro num bloco cheio: a força delas se vê de
 * longe, sem ler o número. Caixa da carta inteira (200 × 290).
 */
import { B, C, G, K, L, P, R, T, V, goiva, vezes } from '../gravura/base';
import { coxilha, figueira, pasto, vento } from '../gravura/paisagem';
import { type Naipe, naipe } from './naipes';

const X0 = 17;
const Y0 = 17;
const L0 = 166;
const A0 = 256;

const bloco = (cor: string, cena: string) =>
  `<clipPath id="bloco"><rect x="${X0}" y="${Y0}" width="${L0}" height="${A0}"/></clipPath>` + R(X0, Y0, L0, A0, cor) + `<g clip-path="url(#bloco)">${cena}</g>`;

/** A espada clara com um contorno escuro, para se soltar da lua e do campo. */
const espada = (x: number, y: number, escala: number, giro = 0) =>
  G(
    `translate(${x} ${y}) rotate(${giro}) scale(${escala})`,
    P('M0,-66 L17,-42 L14,16 L-14,16 L-17,-42Z M-42,8 C-34,18 34,18 42,8 L42,24 C34,32 -34,32 -42,24Z M-7,26 L7,26 L8,50 L-8,50Z', T, `stroke="${T}" stroke-width="${8 / escala}"`) + C(0, 54, 12 + 4 / escala, T),
  ) + naipe('espadas', x, y, escala, { claro: true, giro });

const CENAS: Record<string, () => string> = {
  // Espadão: a espada na frente da lua cheia.
  'espadas-1': () => {
    const chao = coxilha(0, 200, 236, 7, 40, 30, 290, V, T, 5, 18);
    return bloco(T, vento(10, 30, 180, 190, 26, V, 8, 60, 1.8) + C(104, 104, 76, V) + vento(30, 40, 130, 120, 16, T, 11, 46, 1.8) + chao.s + pasto(chao.f, 10, 190, 14, V, 4, 30) + espada(100, 146, 1.5));
  },
  // Pauzão: o porrete e os raios do temporal.
  'paus-1': () => {
    const chao = coxilha(0, 200, 244, 7, 44, 90, 290, V, T, 9, 16);
    const raio = (x: number, y: number, e: number, giro: number) => G(`translate(${x} ${y}) rotate(${giro}) scale(${e})`, P('M8,-50 L-14,6 L0,4 L-10,52 L18,-10 L4,-8 L20,-50Z', K, `stroke="${B}" stroke-width="3"`));
    return bloco(T, vento(10, 24, 180, 70, 22, V, 3, 80, 2.4) + raio(48, 92, 0.95, 8) + raio(158, 192, 0.8, -6) + chao.s + pasto(chao.f, 10, 190, 14, V, 7, 30) + naipe('paus', 100, 142, 1.5, { claro: true }));
  },
  // 7 de espadas: sete espadas cravadas na coxilha, feito cruzes de campo-santo.
  'espadas-7': () => {
    const chao = coxilha(0, 200, 100, 6, 36, 10, 290, V, T, 6, 26);
    const cova = (x: number, y: number, e: number) => `<ellipse cx="${x}" cy="${y + 60 * e}" rx="${30 * e}" ry="${9 * e}" fill="${T}"/>`;
    const espadas: [number, number, number][] = [[76, 88, 0.46], [118, 82, 0.46], [160, 90, 0.46], [46, 146, 0.52], [100, 142, 0.52], [154, 148, 0.52], [94, 222, 0.6]];
    return bloco(T, vento(10, 24, 180, 60, 16, V, 5, 60, 1.8) + chao.s + espadas.map(([x, y, e]) => cova(x, y, e) + espada(x, y, e, 180)).join(''));
  },
  // 7 de ouros: a panela de dinheiro enterrada, com as sete moedas saltando.
  'ouros-7': () => {
    const moedas: [number, number][] = [[100, 48], [58, 80], [142, 80], [100, 104], [46, 134], [154, 134], [100, 160]];
    const chao = coxilha(0, 200, 246, 5, 40, 20, 290, T, B, 3, 10);
    const panela = P('M52,190 H148 L144,202 C158,226 146,256 128,262 H72 C54,256 42,226 56,202Z', T) + goiva(66, 212, 40, 82, 3, B) + goiva(60, 196, 80, 0, 2.6, B) + L('M52,208 C34,208 34,232 50,232 M148,208 C166,208 166,232 150,232', T, 6);
    return bloco(K, vezes(12, (i) => goiva(100 + Math.cos((-165 + i * 13.6) * Math.PI / 180) * 62, 186 + Math.sin((-165 + i * 13.6) * Math.PI / 180) * 62, 90, -165 + i * 13.6, 2.6, T)) + chao.s + panela + moedas.map(([x, y]) => naipe('ouros', x, y, 0.47, { claro: true })).join(''));
  },
};

/** A cena da manilha, ou `null` se a carta não é uma. */
export const manilha = (n: number, s: Naipe): string | null => CENAS[`${s}-${n}`]?.() ?? null;
