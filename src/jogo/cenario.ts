import Phaser from 'phaser';
import { CORES, FONTE_TITULO, LARG_FUNDO, SOBRA_X, TELA_A, ZOOM, pesponto } from './desenho';

/**
 * Cenários desenhados com formas simples: o pampa ao entardecer, a madeira do bolicho,
 * o feltro da mesa e as faixas de couro. Tudo determinístico (mesma tela sempre igual).
 */

/**
 * Desenha um fundo uma vez só, guarda como imagem e reaproveita. Redesenhar milhares de
 * formas a cada quadro pesava no celular.
 */
export function fundoFixo(cena: Phaser.Scene, chave: string, desenhar: (g: Phaser.GameObjects.Graphics) => void): Phaser.GameObjects.Image {
  // Guardado já ampliado por ZOOM, para não borrar num monitor grande.
  const nome = `${chave}-${LARG_FUNDO}x${TELA_A}@${ZOOM}`;
  if (!cena.textures.exists(nome)) {
    const g = cena.make.graphics({ x: 0, y: 0 }, false);
    g.setScale(ZOOM);
    desenhar(g);
    g.generateTexture(nome, Math.ceil(LARG_FUNDO * ZOOM), Math.ceil(TELA_A * ZOOM));
    g.destroy();
  }
  return cena.add.image(-SOBRA_X, 0, nome).setOrigin(0, 0).setScale(1 / ZOOM);
}

/** Gerador simples e fixo, só para espalhar detalhes do desenho. */
function sorteio(semente: number) {
  let s = semente >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function misturar(a: number, b: number, t: number): number {
  const ca = Phaser.Display.Color.IntegerToColor(a);
  const cb = Phaser.Display.Color.IntegerToColor(b);
  const r = Math.round(ca.red + (cb.red - ca.red) * t);
  const g = Math.round(ca.green + (cb.green - ca.green) * t);
  const bl = Math.round(ca.blue + (cb.blue - ca.blue) * t);
  return (r << 16) | (g << 8) | bl;
}

/** Faixas de cor de cima para baixo, passando pelas paradas. */
function degrade(g: Phaser.GameObjects.Graphics, x: number, y: number, larg: number, alt: number, paradas: number[], faixas = 64) {
  const h = alt / faixas;
  for (let i = 0; i < faixas; i++) {
    const t = (i / (faixas - 1)) * (paradas.length - 1);
    const k = Math.min(paradas.length - 2, Math.floor(t));
    g.fillStyle(misturar(paradas[k]!, paradas[k + 1]!, t - k)).fillRect(x, y + i * h, larg, h + 1);
  }
}

/** Uma coxilha: linha ondulada preenchida até embaixo. */
function coxilha(g: Phaser.GameObjects.Graphics, base: number, amp: number, fase: number, cor: number, fundo: number) {
  const pts: { x: number; y: number }[] = [{ x: 0, y: fundo }];
  for (let x = 0; x <= LARG_FUNDO; x += 12) {
    pts.push({ x, y: base + Math.sin(x * 0.006 + fase) * amp + Math.sin(x * 0.017 + fase * 2) * amp * 0.35 });
  }
  pts.push({ x: LARG_FUNDO, y: fundo });
  g.fillStyle(cor).fillPoints(pts as Phaser.Math.Vector2[], true);
}

function alturaCoxilha(x: number, base: number, amp: number, fase: number) {
  return base + Math.sin(x * 0.006 + fase) * amp + Math.sin(x * 0.017 + fase * 2) * amp * 0.35;
}

/** Umbu: tronco largo e copa baixa e espalhada. */
function umbu(g: Phaser.GameObjects.Graphics, x: number, chao: number, t: number, cor: number) {
  g.fillStyle(cor);
  g.fillTriangle(x - t * 0.5, chao + 4, x + t * 0.5, chao + 4, x, chao - t * 1.2);
  g.fillRect(x - t * 0.22, chao - t * 1.3, t * 0.44, t * 1.3);
  g.fillTriangle(x - t * 0.1, chao - t * 1.1, x - t * 0.9, chao - t * 1.75, x - t * 0.6, chao - t * 1.9);
  g.fillTriangle(x + t * 0.1, chao - t * 1.1, x + t * 1.0, chao - t * 1.7, x + t * 0.7, chao - t * 1.95);
  const copa = [
    [-1.2, -1.95, 0.55], [-0.6, -2.25, 0.7], [0.1, -2.4, 0.75], [0.8, -2.2, 0.65], [1.3, -1.95, 0.5],
    [-0.2, -1.9, 0.6], [0.5, -1.85, 0.55],
  ];
  for (const [dx, dy, r] of copa) g.fillCircle(x + dx! * t, chao + dy! * t, r! * t);
}

/** Rancho de pau a pique ao longe. */
function rancho(g: Phaser.GameObjects.Graphics, x: number, chao: number, t: number, cor: number, janela: number) {
  g.fillStyle(cor);
  g.fillRect(x - t, chao - t * 0.9, t * 2, t * 0.9 + 4);
  g.fillTriangle(x - t * 1.25, chao - t * 0.85, x + t * 1.25, chao - t * 0.85, x, chao - t * 1.7);
  g.fillRect(x + t * 0.5, chao - t * 1.75, t * 0.22, t * 0.5);
  g.fillStyle(janela, 0.9).fillRect(x - t * 0.6, chao - t * 0.6, t * 0.35, t * 0.3);
}

/**
 * O pampa ao entardecer: céu, sol baixo, coxilhas, um umbu, um rancho e a cerca.
 * `horizonte` é onde o céu encontra o campo.
 */
export function desenharPampa(g: Phaser.GameObjects.Graphics, horizonte = 720): Phaser.GameObjects.Graphics {
  const r = sorteio(7);
  degrade(g, 0, 0, LARG_FUNDO, horizonte + 40, [0x141b33, 0x2b2f55, 0x6b3f5f, 0xc8644a, 0xf0a957, 0xf7d58a], 96);
  // Estrelas no alto.
  for (let i = 0; i < 40; i++) {
    const y = r() * horizonte * 0.4;
    g.fillStyle(0xfff4d6, 0.25 + r() * 0.6 * (1 - y / (horizonte * 0.4))).fillCircle(r() * LARG_FUNDO, y, r() < 0.15 ? 2.2 : 1.3);
  }
  // Sol se pondo, com halo.
  const sx = 520;
  const sy = horizonte - 30;
  for (let i = 6; i >= 1; i--) g.fillStyle(0xffd27a, 0.05).fillCircle(sx, sy, 60 + i * 34);
  g.fillStyle(0xffe3a0).fillCircle(sx, sy, 62);
  // Nuvens compridas de fim de tarde.
  const nuvens = [
    [120, horizonte - 250, 260, 0.32], [430, horizonte - 330, 320, 0.25], [600, horizonte - 170, 220, 0.3], [260, horizonte - 130, 300, 0.22],
  ];
  for (const [x, y, l, a] of nuvens) {
    g.fillStyle(0xf6b98a, a!).fillEllipse(x!, y!, l!, 16);
    g.fillStyle(0xf6b98a, a! * 0.8).fillEllipse(x! + l! * 0.15, y! - 9, l! * 0.6, 12);
  }
  // Coxilhas, da mais longe para a mais perto.
  coxilha(g, horizonte - 10, 18, 1.3, 0x6b4a63, TELA_A);
  rancho(g, 610, alturaCoxilha(610, horizonte - 10, 18, 1.3) + 2, 26, 0x4f3550, 0xffc75a);
  coxilha(g, horizonte + 40, 30, 4.1, 0x3f4a33, TELA_A);
  const chaoUmbu = alturaCoxilha(140, horizonte + 40, 30, 4.1) + 6;
  umbu(g, 140, chaoUmbu, 58, 0x1c2416);
  coxilha(g, horizonte + 120, 26, 2.2, 0x29331f, TELA_A);
  // Cerca de arame.
  const postes: { x: number; y: number }[] = [];
  for (let x = 360; x <= LARG_FUNDO + 40; x += 70) postes.push({ x, y: alturaCoxilha(x, horizonte + 120, 26, 2.2) + 8 });
  g.lineStyle(2, 0x151b10, 0.9);
  for (const fio of [26, 46]) {
    for (let i = 1; i < postes.length; i++) g.lineBetween(postes[i - 1]!.x, postes[i - 1]!.y - fio, postes[i]!.x, postes[i]!.y - fio);
  }
  g.fillStyle(0x151b10);
  for (const p of postes) g.fillRect(p.x - 4, p.y - 58, 8, 62);
  coxilha(g, horizonte + 230, 20, 5.3, 0x1c2416, TELA_A);
  // Capim alto no primeiro plano.
  g.lineStyle(3, 0x141a10);
  for (let i = 0; i < 90; i++) {
    const x = r() * LARG_FUNDO;
    const y = alturaCoxilha(x, horizonte + 230, 20, 5.3) + 6;
    const alt = 18 + r() * 30;
    g.lineBetween(x, y, x + (r() - 0.5) * 18, y - alt);
  }
  return g;
}

/** Tábuas de madeira com veios. `vertical` para paredes, horizontal para tampos. */
export function desenharMadeira(g: Phaser.GameObjects.Graphics, x: number, y: number, larg: number, alt: number, cor: number, vertical = false, tabua = 90) {
  const r = sorteio(Math.round(x * 7 + y * 13 + larg));
  g.fillStyle(cor).fillRect(x, y, larg, alt);
  const n = Math.ceil((vertical ? larg : alt) / tabua);
  for (let i = 0; i < n; i++) {
    const a = i * tabua;
    const tom = misturar(cor, i % 2 ? 0x000000 : 0xffffff, 0.04 + r() * 0.05);
    if (vertical) g.fillStyle(tom).fillRect(x + a, y, Math.min(tabua, larg - a), alt);
    else g.fillStyle(tom).fillRect(x, y + a, larg, Math.min(tabua, alt - a));
    // Veios.
    for (let v = 0; v < 7; v++) {
      g.lineStyle(1.5, 0x000000, 0.06 + r() * 0.08);
      const p = a + 6 + r() * (tabua - 12);
      const onda = 2 + r() * 5;
      const pts: { x: number; y: number }[] = [];
      const comp = vertical ? alt : larg;
      for (let s = 0; s <= comp; s += 24) {
        const d = Math.sin(s * 0.02 + v * 3 + i) * onda;
        pts.push(vertical ? { x: x + p + d, y: y + s } : { x: x + s, y: y + p + d });
      }
      g.strokePoints(pts as Phaser.Math.Vector2[]);
    }
    // Nó da madeira, de vez em quando.
    if (r() < 0.5) {
      const nx = vertical ? x + a + tabua / 2 : x + r() * larg;
      const ny = vertical ? y + r() * alt : y + a + tabua / 2;
      g.lineStyle(2, 0x000000, 0.14).strokeEllipse(nx, ny, vertical ? 14 : 30, vertical ? 30 : 14);
      g.fillStyle(0x000000, 0.12).fillEllipse(nx, ny, vertical ? 6 : 12, vertical ? 12 : 6);
    }
    // Junta entre tábuas, com pregos.
    g.lineStyle(3, 0x000000, 0.35);
    if (vertical) g.lineBetween(x + a, y, x + a, y + alt);
    else g.lineBetween(x, y + a, x + larg, y + a);
  }
}

/** Feltro da mesa: textura fina, bordas mais escuras e pesponto dourado. */
export function desenharFeltro(g: Phaser.GameObjects.Graphics, x: number, y: number, larg: number, alt: number, raio: number) {
  const r = sorteio(3);
  g.fillStyle(0x000000, 0.45).fillRoundedRect(x + 2, y + 8, larg, alt, raio);
  g.fillStyle(CORES.feltro).fillRoundedRect(x, y, larg, alt, raio);
  for (let i = 0; i < 1400; i++) {
    g.fillStyle(r() < 0.5 ? 0x000000 : 0xffffff, 0.035).fillRect(x + 10 + r() * (larg - 20), y + 10 + r() * (alt - 20), 2, 2);
  }
  // Borda escurecida para dar profundidade.
  for (let i = 0; i < 10; i++) {
    g.lineStyle(4, 0x000000, 0.05).strokeRoundedRect(x + i * 3, y + i * 3, larg - i * 6, alt - i * 6, Math.max(4, raio - i * 3));
  }
  pesponto(g, x + 14, y + 14, larg - 28, alt - 28, Math.max(6, raio - 12), CORES.ouro, 0.45);
}

/** Faixa de couro com costura (cabeçalho e rodapé das telas). */
export function desenharCouro(g: Phaser.GameObjects.Graphics, x: number, y: number, larg: number, alt: number, cima: boolean, baixo: boolean) {
  const r = sorteio(Math.round(y + alt));
  g.fillStyle(CORES.couroEscuro).fillRect(x, y, larg, alt);
  for (let i = 0; i < (larg * alt) / 220; i++) {
    g.fillStyle(r() < 0.5 ? 0x000000 : 0xffffff, 0.04).fillCircle(x + r() * larg, y + r() * alt, 1 + r() * 2);
  }
  g.lineStyle(2, 0xe8c9a0, 0.35);
  const costura = (yy: number) => {
    for (let xx = x + 10; xx < x + larg - 10; xx += 18) g.lineBetween(xx, yy, xx + 10, yy);
  };
  if (cima) costura(y + 10);
  if (baixo) costura(y + alt - 10);
  if (baixo) g.fillStyle(0x000000, 0.35).fillRect(x, y + alt, larg, 5);
  if (cima) g.fillStyle(0x000000, 0.35).fillRect(x, y - 5, larg, 5);
}

/** O nome do jogo com letras de madeira dourada e a faixa vermelha embaixo. */
export function criarLogo(cena: Phaser.Scene, x: number, y: number, escala = 1): Phaser.GameObjects.Container {
  const cont = cena.add.container(x, y);
  const nome = cena.add
    .text(0, 0, 'Trucatro', { fontFamily: FONTE_TITULO, fontSize: `${Math.round(96 * escala)}px`, color: '#ffd76a', resolution: Math.min(3, window.devicePixelRatio || 1) })
    .setOrigin(0.5);
  nome.setStroke('#2b1608', Math.round(14 * escala));
  nome.setShadow(0, Math.round(8 * escala), '#000000', Math.round(10 * escala), true, false);
  const grad = nome.context.createLinearGradient(0, 0, 0, nome.height);
  grad.addColorStop(0.15, '#fff2b8');
  grad.addColorStop(0.5, '#f0c246');
  grad.addColorStop(0.85, '#b97a17');
  nome.setFill(grad);
  // Faixa (fita) com as pontas cortadas.
  const fy = 78 * escala;
  const fl = 380 * escala;
  const fa = 46 * escala;
  const g = cena.add.graphics();
  g.fillStyle(0x6b1a1a);
  g.fillPoints([{ x: -fl / 2 - 40 * escala, y: fy - fa / 2 + 10 * escala }, { x: -fl / 2 + 10 * escala, y: fy - fa / 2 + 10 * escala }, { x: -fl / 2 + 10 * escala, y: fy + fa / 2 + 10 * escala }, { x: -fl / 2 - 40 * escala, y: fy + fa / 2 + 10 * escala }, { x: -fl / 2 - 24 * escala, y: fy + 10 * escala }] as Phaser.Math.Vector2[], true);
  g.fillPoints([{ x: fl / 2 + 40 * escala, y: fy - fa / 2 + 10 * escala }, { x: fl / 2 - 10 * escala, y: fy - fa / 2 + 10 * escala }, { x: fl / 2 - 10 * escala, y: fy + fa / 2 + 10 * escala }, { x: fl / 2 + 40 * escala, y: fy + fa / 2 + 10 * escala }, { x: fl / 2 + 24 * escala, y: fy + 10 * escala }] as Phaser.Math.Vector2[], true);
  g.fillStyle(0x000000, 0.35).fillRect(-fl / 2, fy - fa / 2 + 5 * escala, fl, fa);
  g.fillStyle(CORES.vermelho).fillRect(-fl / 2, fy - fa / 2, fl, fa);
  g.lineStyle(2, 0xffd76a, 0.6);
  for (let xx = -fl / 2 + 8 * escala; xx < fl / 2 - 8 * escala; xx += 16 * escala) {
    g.lineBetween(xx, fy - fa / 2 + 6 * escala, xx + 8 * escala, fy - fa / 2 + 6 * escala);
    g.lineBetween(xx, fy + fa / 2 - 6 * escala, xx + 8 * escala, fy + fa / 2 - 6 * escala);
  }
  const faixa = cena.add
    .text(0, fy, 'truco gaudério', { fontFamily: FONTE_TITULO, fontSize: `${Math.round(28 * escala)}px`, color: '#f4ead2', resolution: Math.min(3, window.devicePixelRatio || 1) })
    .setOrigin(0.5);
  cont.add([g, nome, faixa]);
  return cont;
}

/** Pontos de uma curva caída (fio de bandeirinhas) entre dois pontos. */
function fioCaido(x1: number, y1: number, x2: number, y2: number, queda: number, n: number) {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t + Math.sin(Math.PI * t) * queda });
  }
  return pts;
}

/** Onde fica o fogo de chão na cena de festa (para animar as chamas por cima). */
export const FOGO_FESTA = { x: 200, y: 584 };

/**
 * Rancho em festa: começo de noite, rancho de santa-fé com as janelas acesas,
 * bandeirinhas e o fogo de chão na frente. O fogo em si é animado à parte.
 */
export function desenharFesta(g: Phaser.GameObjects.Graphics, horizonte = 520): Phaser.GameObjects.Graphics {
  const r = sorteio(21);
  degrade(g, 0, 0, LARG_FUNDO, horizonte + 40, [0x0e1430, 0x1f2550, 0x47306a, 0x9a4a5a, 0xe08a4a], 96);
  for (let i = 0; i < 70; i++) {
    const y = r() * horizonte * 0.6;
    g.fillStyle(0xfff4d6, 0.2 + r() * 0.7 * (1 - y / (horizonte * 0.6))).fillCircle(r() * LARG_FUNDO, y, r() < 0.12 ? 2.2 : 1.2);
  }
  // Brilho do sol que acabou de se pôr.
  for (let i = 6; i >= 1; i--) g.fillStyle(0xffb066, 0.06).fillEllipse(560, horizonte + 10, 260 + i * 70, 90 + i * 30);
  coxilha(g, horizonte - 6, 14, 0.7, 0x4a3050, TELA_A);
  coxilha(g, horizonte + 30, 22, 3.3, 0x2b3322, TELA_A);
  umbu(g, 640, alturaCoxilha(640, horizonte + 30, 22, 3.3) + 6, 40, 0x161d12);

  // O rancho, grande e aceso.
  const rx = 440;
  const chao = alturaCoxilha(rx, horizonte + 30, 22, 3.3) + 26;
  const lar = 120;
  // Luz que vaza para o chão.
  g.fillStyle(0xffc060, 0.12).fillEllipse(rx, chao + 6, lar * 3.2, 46);
  g.fillStyle(0x6b4a30).fillRect(rx - lar, chao - 92, lar * 2, 92);
  g.lineStyle(2, 0x4a3220, 0.8);
  for (let x = rx - lar + 12; x < rx + lar; x += 16) g.lineBetween(x, chao - 90, x, chao);
  // Telhado de santa-fé.
  g.fillStyle(0xa8823a).fillTriangle(rx - lar - 26, chao - 88, rx + lar + 26, chao - 88, rx, chao - 168);
  g.lineStyle(2, 0x7a5a24, 0.8);
  for (let i = 1; i < 12; i++) {
    const t = i / 12;
    g.lineBetween(rx, chao - 168, rx - lar - 26 + (lar * 2 + 52) * t, chao - 88);
  }
  g.fillStyle(0x5a4020).fillRect(rx - lar - 26, chao - 92, lar * 2 + 52, 6);
  // Porta e janelas acesas.
  g.fillStyle(0xffd27a).fillRect(rx - 18, chao - 62, 36, 62);
  g.fillStyle(0xffe6a8, 0.6).fillRect(rx - 12, chao - 56, 24, 56);
  for (const jx of [rx - 76, rx + 50]) {
    g.fillStyle(0xffc860).fillRect(jx, chao - 70, 28, 26);
    g.fillStyle(0x4a3220).fillRect(jx + 12, chao - 70, 4, 26).fillRect(jx, chao - 59, 28, 3);
  }
  // Palanque com o cavalo encilhado, em silhueta.
  g.fillStyle(0x161d12).fillRect(rx + lar + 40, chao - 50, 6, 52).fillRect(rx + lar + 90, chao - 50, 6, 52).fillRect(rx + lar + 36, chao - 46, 64, 5);

  // Bandeirinhas do rancho até um poste à esquerda.
  const poste = { x: 40, y: chao - 120 };
  g.fillStyle(0x2a1d12).fillRect(poste.x - 4, poste.y, 8, chao - poste.y + 30);
  const cores = [0xc0392b, 0xe8b923, 0x2c6e9b, 0x3f7a3a, 0xf2e6c8];
  for (const [y1, y2, queda] of [[poste.y + 4, chao - 150, 44], [poste.y + 34, chao - 118, 36]] as [number, number, number][]) {
    const pts = fioCaido(poste.x, y1, rx - 30, y2, queda, 16);
    g.lineStyle(1.5, 0x1a120c, 0.9);
    for (let i = 1; i < pts.length; i++) g.lineBetween(pts[i - 1]!.x, pts[i - 1]!.y, pts[i]!.x, pts[i]!.y);
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i]!;
      g.fillStyle(cores[i % cores.length]!, 0.95).fillTriangle(p.x - 9, p.y, p.x + 9, p.y, p.x, p.y + 20);
    }
  }

  // Chão do terreiro e o fogo de chão (as brasas; as chamas são animadas).
  coxilha(g, horizonte + 92, 14, 5.1, 0x1c2416, TELA_A);
  const f = FOGO_FESTA;
  for (let i = 5; i >= 1; i--) g.fillStyle(0xff9a40, 0.05).fillEllipse(f.x, f.y, 140 + i * 40, 40 + i * 12);
  g.fillStyle(0x3a2414).fillRoundedRect(f.x - 46, f.y - 6, 92, 12, 5);
  g.fillStyle(0x2a1a0e).fillRoundedRect(f.x - 30, f.y - 2, 70, 10, 4);
  for (let i = 0; i < 9; i++) g.fillStyle(0xff7a30, 0.8).fillCircle(f.x - 30 + i * 8, f.y + 2 + (i % 2) * 2, 3);
  // Chaleira e cuia ao lado do fogo.
  g.fillStyle(0x15100a).fillEllipse(f.x + 74, f.y + 2, 34, 22).fillRect(f.x + 64, f.y - 20, 20, 12);
  g.fillStyle(0x15100a).fillCircle(f.x - 70, f.y + 2, 10).fillRect(f.x - 72, f.y - 14, 4, 12);
  // Capim do primeiro plano.
  g.lineStyle(3, 0x101408);
  for (let i = 0; i < 70; i++) {
    const x = r() * LARG_FUNDO;
    const y = alturaCoxilha(x, horizonte + 92, 14, 5.1) + 40 + r() * 30;
    g.lineBetween(x, y, x + (r() - 0.5) * 16, y - 14 - r() * 22);
  }
  return g;
}

/** O pampa à noite: lua cheia, estrelas, o umbu e o rancho apagado ao longe. */
export function desenharNoite(g: Phaser.GameObjects.Graphics, horizonte = 520): Phaser.GameObjects.Graphics {
  const r = sorteio(33);
  degrade(g, 0, 0, LARG_FUNDO, horizonte + 40, [0x05070f, 0x0b1124, 0x16213c, 0x24324a], 96);
  for (let i = 0; i < 160; i++) {
    const y = r() * horizonte;
    g.fillStyle(0xe8eeff, 0.15 + r() * 0.6 * (1 - y / horizonte)).fillCircle(r() * LARG_FUNDO, y, r() < 0.08 ? 1.9 : 1.1);
  }
  // Caminho de São Tiago (via láctea), bem de leve.
  for (let i = 0; i < 14; i++) g.fillStyle(0xc8d4ff, 0.025).fillEllipse(80 + i * 46, 60 + i * 22, 220, 60);
  // Lua com halo.
  const lx = 612;
  const ly = 250;
  for (let i = 6; i >= 1; i--) g.fillStyle(0xd8e2ff, 0.035).fillCircle(lx, ly, 52 + i * 26);
  g.fillStyle(0xeef0e4).fillCircle(lx, ly, 50);
  g.fillStyle(0xcfd2c4, 0.8).fillCircle(lx - 14, ly - 10, 10).fillCircle(lx + 16, ly + 12, 7).fillCircle(lx + 6, ly - 22, 5).fillCircle(lx - 20, ly + 18, 6);
  coxilha(g, horizonte - 8, 16, 2.1, 0x1a2234, TELA_A);
  rancho(g, 600, alturaCoxilha(600, horizonte - 8, 16, 2.1) + 2, 24, 0x10172a, 0x10172a);
  coxilha(g, horizonte + 36, 26, 0.4, 0x121a1c, TELA_A);
  umbu(g, 150, alturaCoxilha(150, horizonte + 36, 26, 0.4) + 6, 62, 0x070a0c);
  // Cerca caída.
  const postes: { x: number; y: number }[] = [];
  for (let x = 300; x <= LARG_FUNDO + 40; x += 76) postes.push({ x, y: alturaCoxilha(x, horizonte + 96, 18, 4.4) + 8 });
  coxilha(g, horizonte + 96, 18, 4.4, 0x0b1012, TELA_A);
  g.lineStyle(2, 0x05080a, 0.9);
  for (let i = 1; i < postes.length; i++) g.lineBetween(postes[i - 1]!.x, postes[i - 1]!.y - 30, postes[i]!.x, postes[i]!.y - 30);
  g.fillStyle(0x05080a);
  postes.forEach((p, i) => g.fillRect(p.x - 4, p.y - 54 + (i === 2 ? 10 : 0), 8, 58));
  // Brilho frio da lua nos capins.
  g.lineStyle(2, 0x2a3a48, 0.7);
  for (let i = 0; i < 80; i++) {
    const x = r() * LARG_FUNDO;
    const y = alturaCoxilha(x, horizonte + 96, 18, 4.4) + 30 + r() * 40;
    g.lineBetween(x, y, x + (r() - 0.5) * 16, y - 12 - r() * 22);
  }
  return g;
}
