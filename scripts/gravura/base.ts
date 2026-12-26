/**
 * Ferramentas da gravura: cortes de goiva, raios entalhados, a borda áspera do linóleo
 * e a passagem de SVG para WebP. As cores vêm de `src/jogo/paleta.ts`.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { PALETA } from '../../src/jogo/paleta';

export const T = PALETA.tinta;
/** Tinta clara: cortes na noite. */
export const T2 = PALETA.tintaClara;
export const V = PALETA.campo;
export const V2 = PALETA.campoEscuro;
export const B = PALETA.papel;
export const K = PALETA.colorado;
export const CZ = PALETA.cinza;

export const R = (x: number, y: number, w: number, h: number, f: string, e = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${e}/>`;
export const C = (x: number, y: number, r: number, f: string, e = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`;
export const P = (d: string, f: string, e = '') => `<path d="${d}" fill="${f}" ${e}/>`;
export const L = (d: string, s: string, w: number, e = '') => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" ${e}/>`;
export const G = (t: string, c: string) => `<g transform="${t}">${c}</g>`;
/** Repete um desenho `n` vezes. */
export const vezes = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');

/** Sorteio com semente: o mesmo desenho sai sempre igual. */
export function sorteio(semente: number): () => number {
  let s = semente;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Corte de goiva: uma lente fina que sai de (x, y) no ângulo dado (graus). */
export function goiva(x: number, y: number, comp: number, ang: number, larg: number, cor: string): string {
  const m = (comp * 0.35).toFixed(1);
  return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)})" d="M0,0 Q${m},${larg} ${comp.toFixed(1)},0 Q${m},${-larg} 0,0Z" fill="${cor}"/>`;
}

/** Raios entalhados em volta de um ponto. */
export function raios(cx: number, cy: number, r0: number, r1: number, n: number, cor: string, semente = 3, larg = 5): string {
  const r = sorteio(semente);
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 360 + r() * 2;
    let p = r0 + r() * 30;
    const pedacos = 2 + Math.floor(r() * 2);
    for (let k = 0; k < pedacos && p < r1; k++) {
      const comp = (r1 - r0) * (0.25 + r() * 0.4);
      const rad = (a * Math.PI) / 180;
      s += goiva(cx + Math.cos(rad) * p, cy + Math.sin(rad) * p, Math.min(comp, r1 - p), a + (r() - 0.5) * 2, larg * (0.5 + r() * 0.6) * (1 + k * 0.5), cor);
      p += comp + 10 + r() * 20;
    }
  }
  return s;
}

/** Tufos de capim numa linha, de `x0` a `x1`. */
export function capim(y: number, h: number, cor: string, semente: number, x0: number, x1: number, n: number): string {
  const r = sorteio(semente);
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / n + r() * 6;
    const l = h * (0.4 + r() * 0.8);
    s += `<path d="M${x.toFixed(1)},${y} q${(r() * 10 - 5).toFixed(1)},${(-l * 0.6).toFixed(1)} ${(r() * 26 - 13).toFixed(1)},${(-l).toFixed(1)} q${(r() * 4).toFixed(1)},${(l * 0.6).toFixed(1)} ${(6 + r() * 4).toFixed(1)},${l.toFixed(1)}Z" fill="${cor}"/>`;
  }
  return s;
}

const TREMIDO = `<feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" result="d"/>`;
const FALHAS = `<feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -9 7.1"/><feComposite in="d" operator="in"/>`;

/** SVG com a borda tremida da goiva e, se pedir, as falhas de tinta. `sangra`: o desenho passa da borda da imagem (fundos). */
export function folha(caixa: string, conteudo: string, opcoes: { falhas?: boolean; fundo?: string; sangra?: boolean } = {}): string {
  const m = opcoes.sangra ? 4 : 0;
  const [x, y, w, h] = caixa.split(' ').map((v, i) => Number(v) + (i < 2 ? -m : 2 * m));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${caixa}"><defs><filter id="aspero" filterUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}" color-interpolation-filters="sRGB">${TREMIDO}${opcoes.falhas ? FALHAS : ''}</filter></defs>${opcoes.fundo ?? ''}<g filter="url(#aspero)">${conteudo}</g></svg>`;
}

/** Pasta dentro de `public/`, criada se não existir. */
export function pasta(nome: string): string {
  const p = join(dirname(fileURLToPath(import.meta.url)), '../../public', nome);
  mkdirSync(p, { recursive: true });
  return p;
}

/** Grava o SVG como imagem na largura pedida (WebP, ou PNG para os ícones do app). */
export async function gravar(svg: string, arquivo: string, larg: number): Promise<void> {
  const caixa = /viewBox="([^"]+)"/.exec(svg)![1]!.split(' ').map(Number);
  const alt = Math.round((larg * caixa[3]!) / caixa[2]!);
  const com = svg.replace('<svg ', `<svg width="${larg}" height="${alt}" `);
  const img = sharp(Buffer.from(com));
  await (arquivo.endsWith('.png') ? img.png() : img.webp({ quality: 88, alphaQuality: 90, effort: 4 })).toFile(arquivo);
}

/** Faz uma lista de trabalhos, três de cada vez (o tremido da goiva é pesado). */
export async function emLotes(trabalhos: (() => Promise<void>)[]): Promise<void> {
  const fila = [...trabalhos];
  await Promise.all([1, 2, 3].map(async () => {
    for (let t = fila.shift(); t; t = fila.shift()) await t();
  }));
}
