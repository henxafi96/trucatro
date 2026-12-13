import Phaser from 'phaser';
import { ALTURA, CORES, FONTE_TITULO, LARGURA, pesponto } from './desenho';

/**
 * Cenários desenhados com formas simples: o pampa ao entardecer, a madeira do bolicho,
 * o feltro da mesa e as faixas de couro. Tudo determinístico (mesma tela sempre igual).
 */

/**
 * Desenha um fundo uma vez só, guarda como imagem e reaproveita. Redesenhar milhares de
 * formas a cada quadro pesava no celular.
 */
export function fundoFixo(cena: Phaser.Scene, chave: string, desenhar: (g: Phaser.GameObjects.Graphics) => void): Phaser.GameObjects.Image {
  if (!cena.textures.exists(chave)) {
    const g = cena.make.graphics({ x: 0, y: 0 }, false);
    desenhar(g);
    g.generateTexture(chave, LARGURA, ALTURA);
    g.destroy();
  }
  return cena.add.image(0, 0, chave).setOrigin(0, 0);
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
  for (let x = 0; x <= LARGURA; x += 12) {
    pts.push({ x, y: base + Math.sin(x * 0.006 + fase) * amp + Math.sin(x * 0.017 + fase * 2) * amp * 0.35 });
  }
  pts.push({ x: LARGURA, y: fundo });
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
  degrade(g, 0, 0, LARGURA, horizonte + 40, [0x141b33, 0x2b2f55, 0x6b3f5f, 0xc8644a, 0xf0a957, 0xf7d58a], 96);
  // Estrelas no alto.
  for (let i = 0; i < 40; i++) {
    const y = r() * horizonte * 0.4;
    g.fillStyle(0xfff4d6, 0.25 + r() * 0.6 * (1 - y / (horizonte * 0.4))).fillCircle(r() * LARGURA, y, r() < 0.15 ? 2.2 : 1.3);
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
  coxilha(g, horizonte - 10, 18, 1.3, 0x6b4a63, ALTURA);
  rancho(g, 610, alturaCoxilha(610, horizonte - 10, 18, 1.3) + 2, 26, 0x4f3550, 0xffc75a);
  coxilha(g, horizonte + 40, 30, 4.1, 0x3f4a33, ALTURA);
  const chaoUmbu = alturaCoxilha(140, horizonte + 40, 30, 4.1) + 6;
  umbu(g, 140, chaoUmbu, 58, 0x1c2416);
  coxilha(g, horizonte + 120, 26, 2.2, 0x29331f, ALTURA);
  // Cerca de arame.
  const postes: { x: number; y: number }[] = [];
  for (let x = 360; x <= LARGURA + 40; x += 70) postes.push({ x, y: alturaCoxilha(x, horizonte + 120, 26, 2.2) + 8 });
  g.lineStyle(2, 0x151b10, 0.9);
  for (const fio of [26, 46]) {
    for (let i = 1; i < postes.length; i++) g.lineBetween(postes[i - 1]!.x, postes[i - 1]!.y - fio, postes[i]!.x, postes[i]!.y - fio);
  }
  g.fillStyle(0x151b10);
  for (const p of postes) g.fillRect(p.x - 4, p.y - 58, 8, 62);
  coxilha(g, horizonte + 230, 20, 5.3, 0x1c2416, ALTURA);
  // Capim alto no primeiro plano.
  g.lineStyle(3, 0x141a10);
  for (let i = 0; i < 90; i++) {
    const x = r() * LARGURA;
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
