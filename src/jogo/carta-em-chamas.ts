/**
 * A carta que o Boitatá leva: o fogo sobe por ela e o que já queimou some, deixando à vista a
 * carta que está desenhada embaixo. A carta vira uma imagem só, cortada em tiras, porque máscara
 * não funciona igual em todos os celulares.
 */
import Phaser from 'phaser';
import type { Carta } from '../regras';
import { criarCarta, res } from './desenho';
import { CORES, vetores } from './gravura';

type Ponto = { x: number; y: number };

const TIRAS = 28;
const LINGUAS = 7;
/** Quadros por segundo das labaredas: poucos, para parecer gravura e não vídeo. */
const PASSOS = 14;
let quantas = 0;

/** Número de 0 a 1 que só depende das entradas. */
const acaso = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export class CartaEmChamas {
  private readonly cont: Phaser.GameObjects.Container;
  private readonly tiras: Phaser.GameObjects.Image[];
  private readonly fogo: Phaser.GameObjects.Graphics;
  private readonly alt: number;
  /** Sobra da imagem em volta da carta, para a sombra dura caber. */
  private readonly sobra: number;

  constructor(
    private readonly cena: Phaser.Scene,
    carta: Carta,
    private readonly larg: number,
  ) {
    this.alt = larg * 1.45;
    this.sobra = Math.ceil(larg * 0.04);
    const r = res();
    const [l, a] = [larg + this.sobra * 2, this.alt + this.sobra * 2];
    const chave = `carta-em-chamas-${++quantas}`;
    const foto = cena.textures.addDynamicTexture(chave, Math.ceil(l * r), Math.ceil(a * r))!;
    const modelo = criarCarta(cena, carta, (l * r) / 2, (a * r) / 2, larg).setScale(r);
    foto.draw(modelo).render();
    modelo.destroy();
    this.tiras = Array.from({ length: TIRAS }, () => cena.add.image(-l / 2, -a / 2, chave).setOrigin(0).setScale(1 / r));
    this.fogo = cena.add.graphics();
    this.cont = cena.add.container(0, 0, [...this.tiras, this.fogo]).setDepth(5);
    this.cont.once('destroy', () => cena.textures.remove(chave));
    this.mostrar(0);
  }

  /** Segue a carta de baixo: a tela pode girar no meio do fogo. */
  por(x: number, y: number, larg: number) {
    this.cont.setPosition(x, y).setScale(larg / this.larg);
  }

  queimar(duracao: number, aoFim: () => void) {
    this.cena.tweens.addCounter({
      from: 0,
      to: 1,
      duration: duracao,
      onUpdate: (t) => this.mostrar(t.getValue() ?? 0),
      onComplete: () => {
        this.cont.destroy();
        aoFim();
      },
    });
  }

  /** Altura da beira queimada em `x` (de 0 a 1 na largura da carta). */
  private beira(x: number, p: number): number {
    const onda = Math.sin(x * 7 + 1) * 0.045 + Math.sin(x * 17 + 4) * 0.022;
    return this.alt * (0.58 - p * 1.16 + onda);
  }

  private mostrar(p: number) {
    const { larg, alt, sobra, fogo } = this;
    const foto = this.tiras[0]!.frame;
    const r = foto.width / (larg + sobra * 2);
    const passo = foto.width / TIRAS;
    this.tiras.forEach((tira, i) => {
      const resta = Math.min(foto.height, (this.beira((i + 0.5) / TIRAS, p) + alt / 2 + sobra) * r);
      tira.setVisible(resta > 0);
      if (resta > 0) tira.setCrop(i * passo, 0, passo, resta);
    });

    fogo.clear();
    const quadro = Math.floor(p * PASSOS * 1.25);
    // Pega baixo, cresce e se apaga quando chega ao alto da carta.
    const forca = Math.min(1, p / 0.18) * Math.min(1, (1 - p) / 0.16);
    if (forca <= 0) return;
    this.labareda(CORES.tinta, p, quadro, forca, 1.16, larg * 0.05, 0);
    this.labareda(CORES.colorado, p, quadro, forca, 1, 0, 0);
    this.labareda(CORES.papel, p, quadro, forca, 0.46, -larg * 0.035, 1);
    this.fagulhas(p, quadro, forca);
  }

  /** Uma camada de línguas de fogo em cima da beira. `folga` engorda (contorno) ou afina a camada. */
  private labareda(cor: number, p: number, quadro: number, forca: number, altura: number, folga: number, miolo: number) {
    const { larg, fogo } = this;
    const n = LINGUAS;
    // O miolo claro para antes da beira: o carvão em volta separa o fogo da carta de baixo.
    const pe = (larg * 0.04 + folga * 1.2 - larg * 0.045 * miolo * 2) * forca;
    const lado = larg / 2 + folga;
    const x = (u: number) => (u - 0.5) * 2 * lado;
    const beira = (u: number) => this.beira(Phaser.Math.Clamp(u, 0, 1), p);
    const topo: Ponto[] = [{ x: x(0), y: beira(0) }];
    for (let i = 0; i < n; i++) {
      const [u0, u1] = [i / n, (i + 1) / n];
      const alta = larg * (0.2 + 0.3 * acaso(i, quadro)) * altura * forca;
      const meio = u0 + (u1 - u0) * (0.3 + 0.4 * acaso(i + 40, quadro));
      const vento = (acaso(i + 80, quadro) - 0.5) * larg * 0.06;
      topo.push({ x: x(u0 + (u1 - u0) * 0.12), y: beira(u0) - alta * 0.45 });
      topo.push({ x: x(meio) + vento, y: beira(meio) - alta - folga });
      topo.push({ x: x(u1 - (u1 - u0) * 0.16), y: beira(u1) - alta * 0.4 });
      if (i < n - 1) topo.push({ x: x(u1), y: beira(u1) - larg * 0.03 * (1 - miolo) - folga });
    }
    topo.push({ x: x(1), y: beira(1) });
    const base: Ponto[] = [];
    for (let i = n * 2; i >= 0; i--) base.push({ x: x(i / (n * 2)), y: beira(i / (n * 2)) + pe * (i % 2 ? 1 : 0.45) });
    fogo.fillStyle(cor).fillPoints(vetores([...topo, ...base]), true);
  }

  /** Lascas de brasa e de cinza que sobem do fogo. */
  private fagulhas(p: number, quadro: number, forca: number) {
    const { larg, fogo } = this;
    for (let i = 0; i < 9; i++) {
      const vida = (p * 2.6 + acaso(i, 7)) % 1;
      const u = acaso(i, 3 + Math.floor(p * 2.6 + acaso(i, 7)));
      const x = (u - 0.5) * larg * 1.1 + Math.sin(quadro + i) * larg * 0.03;
      const y = this.beira(u, p) - larg * (0.2 + vida * 0.75);
      const t = larg * 0.026 * (1 - vida) * forca + 0.8;
      const losango = (k: number) => vetores([{ x, y: y - k * 1.5 }, { x: x + k, y }, { x, y: y + k * 1.5 }, { x: x - k, y }]);
      fogo.fillStyle(CORES.tinta).fillPoints(losango(t + 1.6), true);
      fogo.fillStyle(i % 3 ? CORES.colorado : CORES.papel).fillPoints(losango(t), true);
    }
  }
}
