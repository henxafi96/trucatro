/** Paisagem do pampa em gravura: vento, coxilha, capim, cerca, figueira e as tábuas do Bolicho. */
import { C, G, L, P, R, goiva, sorteio, vezes } from '../gravura/base';

export type Curva = (x: number) => number;

/** Cortes deitados, como o vento no campo. */
export const vento = (x: number, y: number, w: number, h: number, q: number, f: string, seed: number, len = 120, gw = 2.6) => {
  const r = sorteio(seed);
  let s = '';
  for (let i = 0; i < q; i++) {
    const l = len * (0.35 + r());
    s += goiva(x + r() * (w + len * 0.4) - len * 0.2, y + r() * h, l, (r() - 0.5) * 3, gw * (0.4 + r() * 0.8), f);
  }
  return s;
};
/** Coxilha: a curva do horizonte e os cortes que acompanham a lomba. Devolve o desenho (`s`) e a curva (`f`). */
export const coxilha = (
  x0: number,
  x1: number,
  y: number,
  amp: number,
  per: number,
  fase: number,
  fundo: number,
  cor: string,
  corte: string | null,
  seed: number,
  q = 60,
) => {
  const f: Curva = (x) => y - amp * Math.sin((x - fase) / per) - amp * 0.35 * Math.sin(((x - fase) / per) * 2.3);
  let d = `M${x0},${fundo}`;
  for (let x = x0; x <= x1; x += 12) d += ` L${x},${f(x).toFixed(1)}`;
  d += ` L${x1},${fundo}Z`;
  const r = sorteio(seed);
  let s = P(d, cor);
  if (corte)
    for (let i = 0; i < q; i++) {
      const x = x0 + r() * (x1 - x0),
        k = r(),
        yy = f(x) + 10 + k * (fundo - y);
      const a = ((Math.atan2(f(x + 20) - f(x), 20) * 180) / Math.PI) * (1 - k * 0.6);
      s += goiva(x, yy, (40 + r() * 70) * (0.5 + k), a, 1.4 + k * 2.4, corte);
    }
  return { s, f };
};
/** Tufos de capim em cima de uma curva ou de uma linha reta. */
export const pasto = (f: Curva | number, x0: number, x1: number, h: number, cor: string, seed: number, q: number) => {
  const r = sorteio(seed);
  let s = '';
  for (let i = 0; i < q; i++) {
    const x = x0 + ((x1 - x0) * i) / q + r() * 5,
      l = h * (0.35 + r() * 0.8),
      y = (typeof f == 'function' ? f(x) : f) + 4;
    s += `<path d="M${x.toFixed(1)},${y.toFixed(1)} q1,${-l * 0.6} ${(4 + r() * 9).toFixed(1)},${(-l).toFixed(1)} q-3,${l * 0.6} -1,${l}Z" fill="${cor}"/>`;
  }
  return s;
};
/** Cerca de arame. */
export const cerca = (f: Curva, x0: number, x1: number, passo: number, h: number, cor: string) => {
  let s = '',
    pt: [number, number][] = [];
  for (let x = x0, i = 0; x <= x1; x += passo, i++) {
    const y = f(x);
    const a = i % 3 == 0;
    pt.push([x, y]);
    s += P(
      `M${x - (a ? 5 : 2.5)},${y + 6} L${x - (a ? 4 : 2)},${y - h * (a ? 1.12 : 0.95)} L${x + (a ? 5 : 2)},${y - h * (a ? 1.08 : 0.95)} L${x + (a ? 5 : 2.5)},${y + 6}Z`,
      cor,
    );
  }
  for (const k of [0.3, 0.58, 0.86]) s += L('M' + pt.map(([x, y]) => `${x},${(y - h * k).toFixed(1)}`).join(' L'), cor, 2);
  return s;
};
/** Figueira velha: copa larga e baixa, com barba-de-pau. O pé fica em (x, y). */
export const figueira = (x: number, y: number, s: number, cor: string, luz: string) =>
  G(
    `translate(${x} ${y}) scale(${s})`,
    P('M-16,6 C-8,-20 -14,-46 -34,-66 L-24,-70 C-10,-56 -6,-48 -2,-44 C0,-60 8,-72 24,-84 L32,-76 C16,-60 10,-44 12,-24 C12,-8 18,2 28,8 L10,4 L0,8 L-8,4 L-28,8Z', cor) +
      P(
        'M-118,-78 C-128,-96 -104,-112 -90,-108 C-84,-130 -52,-136 -40,-126 C-24,-146 18,-146 32,-128 C52,-138 82,-128 86,-110 C108,-112 124,-92 112,-76 C96,-66 70,-72 54,-66 C34,-58 10,-70 -8,-66 C-34,-58 -56,-66 -74,-68 C-92,-62 -112,-66 -118,-78Z',
        cor,
      ) +
      vezes(15, (i) => goiva(-98 + i * 14, -84 - 22 * Math.sin((i / 14) * 3.14), 20, -18 + (i % 3) * 8, 2.4, luz)) +
      vezes(9, (i) => L(`M${-90 + i * 23},-70 q2,${10 + (i % 3) * 6} -1,${16 + (i % 4) * 6}`, cor, 3)),
  );
/** Tábuas do balcão e do galpão. */
export const tabuas = (x0: number, x1: number, y0: number, y1: number, h: number, cor: string, corte: string, seed: number) => {
  const r = sorteio(seed);
  let s = '';
  for (let y = y0, i = 0; y < y1; y += h, i++) {
    s += R(x0, y - 1.5, x1 - x0, 3.4, corte);
    for (let v = x0 + 120 + ((i * 283) % 480); v < x1; v += 610) s += R(v, y, 3.5, h, corte) + C(v - 10, y + 12, 2.4, corte) + C(v + 13, y + 12, 2.4, corte);
    s += vento(x0, y + 10, x1 - x0, h - 18, Math.round((x1 - x0) / 100), cor, seed + i, 130, 2.6);
  }
  return s;
};
/** Céu riscado de vento e uma coxilha embaixo: o fundo dos retratos e das figuras. Caixa de 200 × 200. */
export const cenario = (ceu: string, campo: string, corte: string, seed: number, risco: string = corte) =>
  R(0, 0, 200, 200, ceu) + vento(0, 6, 200, 112, 24, risco, seed, 64, 2) + coxilha(-10, 210, 128, 9, 38, seed * 9, 210, campo, corte, seed, 16).s;
