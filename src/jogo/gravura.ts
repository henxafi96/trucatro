/**
 * O traço da gravura nas telas: blocos de cor chapada com a borda cortada à goiva, sombra dura
 * e nenhum canto redondo. O corte sai da posição do bloco, então não treme a cada desenho.
 */
import Phaser from 'phaser';
import { PALETA } from './paleta';

const num = (cor: string) => parseInt(cor.slice(1), 16);

/** As tintas da paleta em número, com nome de uso, para preencher e riscar. */
export const CORES = {
  tinta: num(PALETA.tinta),
  tintaClara: num(PALETA.tintaClara),
  campo: num(PALETA.campo),
  campoEscuro: num(PALETA.campoEscuro),
  papel: num(PALETA.papel),
  papelSombra: num(PALETA.papelSombra),
  colorado: num(PALETA.colorado),
  cinza: num(PALETA.cinza),
  cinzaClaro: num(PALETA.cinzaClaro),
  /** Botões: a ação mais forte da tela, as comuns, a de apoio e a que não dá para usar agora. */
  principal: num(PALETA.colorado),
  neutro: num(PALETA.papel),
  apoio: num(PALETA.campo),
  apagado: num(PALETA.apagado),
};

type Grafico = Phaser.GameObjects.Graphics;
type Ponto = { x: number; y: number };

/** O Phaser só lê `x` e `y` dos pontos, mas o tipo dele pede o vetor inteiro. */
export const vetores = (lista: Ponto[]) => lista as Phaser.Math.Vector2[];

/** Tinta que se lê em cima desta cor. */
export function corDaLetra(fundo: number): string {
  const luz = 0.3 * ((fundo >> 16) & 255) + 0.59 * ((fundo >> 8) & 255) + 0.11 * (fundo & 255);
  return luz > 125 ? PALETA.tinta : PALETA.papel;
}

/** Contorno de um retângulo com a borda irregular. */
function borda(x: number, y: number, larg: number, alt: number): Ponto[] {
  let s = (Math.round(x * 7 + larg * 13) * 73856093) ^ (Math.round(y * 5 + alt * 11) * 19349663);
  const solavanco = () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return (((s >>> 8) & 1023) / 1023 - 0.5) * Math.min(3, Math.min(larg, alt) * 0.07);
  };
  const pts: Ponto[] = [];
  const lado = (x0: number, y0: number, x1: number, y1: number) => {
    const comp = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.min(24, Math.max(2, Math.round(comp / 28)));
    for (let i = 0; i < n; i++) pts.push({ x: x0 + ((x1 - x0) * i) / n + solavanco(), y: y0 + ((y1 - y0) * i) / n + solavanco() });
  };
  lado(x, y, x + larg, y);
  lado(x + larg, y, x + larg, y + alt);
  lado(x + larg, y + alt, x, y + alt);
  lado(x, y + alt, x, y);
  return pts;
}

/** Bloco de cor chapada. */
export function recorte(g: Grafico, cor: number, x: number, y: number, larg: number, alt: number): Grafico {
  return g.fillStyle(cor).fillPoints(vetores(borda(x, y, larg, alt)), true);
}

/** Só o contorno do bloco. */
export function contorno(g: Grafico, espessura: number, cor: number, x: number, y: number, larg: number, alt: number): Grafico {
  return g.lineStyle(espessura, cor).strokePoints(vetores(borda(x, y, larg, alt)), true, true);
}

/** Placa: bloco com contorno de tinta e sombra dura (`sombra` = deslocamento; 0 tira). */
export function placa(g: Grafico, cor: number, x: number, y: number, larg: number, alt: number, sombra = 6): Grafico {
  if (sombra) recorte(g, CORES.tinta, x + sombra, y + sombra, larg, alt);
  recorte(g, CORES.tinta, x, y, larg, alt);
  return recorte(g, cor, x + 4, y + 4, larg - 8, alt - 8);
}

/** Lugar vazio: contorno tracejado. */
export function tracejado(g: Grafico, cor: number, x: number, y: number, larg: number, alt: number, espessura = 3): Grafico {
  g.lineStyle(espessura, cor);
  const linha = (x0: number, y0: number, x1: number, y1: number) => {
    const comp = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.round(comp / 18));
    for (let i = 0; i < n; i++) g.lineBetween(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, x0 + ((x1 - x0) * (i + 0.6)) / n, y0 + ((y1 - y0) * (i + 0.6)) / n);
  };
  linha(x, y, x + larg, y);
  linha(x + larg, y, x + larg, y + alt);
  linha(x + larg, y + alt, x, y + alt);
  linha(x, y + alt, x, y);
  return g;
}

/** Disco tracejado: vaga de amuleto. */
export function discoTracejado(g: Grafico, cor: number, x: number, y: number, raio: number, espessura = 3): Grafico {
  g.lineStyle(espessura, cor);
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    g.beginPath();
    g.arc(x, y, raio, a, a + (Math.PI * 1.2) / n);
    g.strokePath();
  }
  return g;
}

/** Cortes de goiva deitados no pé de um bloco. */
export function cortes(g: Grafico, cor: number, x: number, y: number, larg: number): Grafico {
  g.fillStyle(cor);
  for (const [dx, dy, l] of [[0, 0, 0.3], [0.24, 4, 0.34], [0.55, 1, 0.22], [0.7, 5, 0.3]] as const) {
    const x0 = x + dx * larg;
    const c = l * larg;
    g.fillPoints(vetores([{ x: x0, y: y + dy }, { x: x0 + c * 0.35, y: y + dy - 1.1 }, { x: x0 + c, y: y + dy }, { x: x0 + c * 0.35, y: y + dy + 1.1 }]), true);
  }
  return g;
}

/** Pila: a moeda do jogo, cheia de colorado para aparecer pequena (não é a do naipe de ouros). */
export function moeda(g: Grafico, x: number, y: number, r: number): Grafico {
  g.fillStyle(CORES.papel).fillCircle(x, y, r * 1.12);
  g.fillStyle(CORES.tinta).fillCircle(x, y, r);
  g.fillStyle(CORES.colorado).fillCircle(x, y, r * 0.87);
  g.lineStyle(Math.max(1.2, r * 0.09), CORES.papel);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    g.lineBetween(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
  }
  g.fillStyle(CORES.tinta).fillCircle(x, y, r * 0.52);
  return g.fillStyle(CORES.papel).fillCircle(x, y, r * 0.38);
}

/** Tento: um grão de milho. Cheio quando já foi marcado. */
export function tento(g: Grafico, x: number, y: number, r: number, cheio: boolean, sobreTinta = true, cor: number = CORES.colorado): Grafico {
  const k = r / 12;
  const pts = ([[-7, 9], [-10, 3], [-9, -5], [-4, -12], [2, -12], [8, -6], [10, 2], [8, 9], [3, 12], [-3, 12]] as const).map(([dx, dy]) => ({ x: x + dx * k, y: y + dy * k }));
  if (cheio) g.fillStyle(cor).fillPoints(vetores(pts), true);
  return g.lineStyle(cheio ? 2 : 2.4, cheio ? (sobreTinta ? CORES.papel : CORES.tinta) : CORES.cinza).strokePoints(vetores(pts), true, true);
}

/** Marca de fogo redonda (a Gana e outros números que mandam na mesa). */
export function marcaDeFogo(g: Grafico, x: number, y: number, raio: number, cor: number): Grafico {
  g.fillStyle(CORES.papel).fillCircle(x, y, raio + 3);
  g.fillStyle(cor).fillCircle(x, y, raio - 2);
  return g.lineStyle(3, CORES.papel).strokeCircle(x, y, raio - 9);
}
