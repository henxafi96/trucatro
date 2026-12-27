/**
 * O foguinho da Glória: quando a mão sozinha passa de metade da meta, as caixas do placar da conta
 * pegam fogo, e o fogo cresce até ela valer a meta inteira. No total, a marca atrás do número grande sai em chamas.
 */
import Phaser from 'phaser';
import { CORES, vetores } from './gravura';
import { acaso, curva, topoDasLinguas } from './labaredas';
import { PALETA } from './paleta';
import { tocar } from './som';

type Ponto = { x: number; y: number };
type Grafico = Phaser.GameObjects.Graphics;
/** Uma caixa do placar: o meio e o alto dela. */
type Caixa = { x: number; y: number; larg: number; alt: number };

/** Fração da meta em que o fogo pega. */
const LIMIAR = 0.5;
/** Quadros por segundo: poucos, para parecer gravura e não vídeo. */
const PASSOS = 12;

/** De 0 (mal pegou) a 1 (a mão vale a meta); negativo é sem fogo. */
const nivelDe = (gloria: number, meta: number) => {
  const f = gloria / meta;
  return f > LIMIAR ? Math.min(1, (f - LIMIAR) / (1 - LIMIAR)) : -1;
};

/** Redesenha `g` em poucos quadros por segundo, até ele ser destruído. */
function animar(cena: Phaser.Scene, g: Grafico, desenho: (quadro: number) => void) {
  let quadro = 0;
  const passo = () => {
    g.clear();
    desenho(++quadro);
  };
  const relogio = cena.time.addEvent({ delay: 1000 / PASSOS, loop: true, callback: passo });
  g.once('destroy', () => relogio.remove());
  passo();
}

/** As três camadas, de fora para dentro: tinta, colorado e o miolo claro. */
const CAMADAS = [
  { cor: CORES.tinta, altura: 1.16, folga: 5, miolo: 0 },
  { cor: CORES.colorado, altura: 1, folga: 0, miolo: 0 },
  { cor: CORES.papel, altura: 0.46, folga: -7, miolo: 1 },
];

/** Lascas de brasa que sobem de uma faixa de largura `larg` com a base em `y`. */
function fagulhas(g: Grafico, quadro: number, semente: number, x: number, y: number, larg: number, sobe: number, n: number) {
  for (let i = 0; i < n; i++) {
    const t = quadro / 9 + acaso(i, semente);
    const vida = t % 1;
    const volta = Math.floor(t);
    const px = x + (acaso(i + volta * 13, semente + 1) - 0.5) * larg + Math.sin(quadro + i) * 4;
    const py = y - sobe * (0.5 + vida * 0.9);
    const r = 4.5 * (1 - vida) + 1;
    const losango = (k: number) => vetores([{ x: px, y: py - k * 1.5 }, { x: px + k, y: py }, { x: px, y: py + k * 1.5 }, { x: px - k, y: py }]);
    g.fillStyle(CORES.tinta).fillPoints(losango(r + 2), true);
    g.fillStyle(i % 3 ? CORES.colorado : CORES.papel).fillPoints(losango(r), true);
  }
}

/** Fogo por trás de uma caixa: línguas no alto e duas pequenas de cada lado. */
function fogoDaCaixa(g: Grafico, { x, y, larg, alt }: Caixa, nivel: number, quadro: number, semente: number) {
  const sobe = 30 + 46 * nivel;
  const q = quadro + semente * 31;
  for (const { cor, altura, folga, miolo } of CAMADAS) {
    const meia = larg / 2 + folga;
    const topo = topoDasLinguas({
      n: 6,
      quadro: q,
      x: (u) => x + (u - 0.5) * 2 * meia,
      y: () => y - 2,
      escala: sobe * 2,
      altura,
      folga,
      miolo,
      curvas: true,
    });
    const lado = (s: -1 | 1): Ponto[] => {
      const pontos: Ponto[] = [{ x: x + s * meia, y: y + alt + folga }];
      for (const [i, k] of [0.68, 0.3].entries()) {
        const fora = (5 + 7 * nivel) * (0.5 + acaso(i + (s + 1) * 5, q)) * altura;
        pontos.push({ x: x + s * (meia + fora), y: y + alt * k - fora * 1.4 });
        pontos.push({ x: x + s * (meia + 1), y: y + alt * (k - 0.2) });
      }
      return pontos;
    };
    g.fillStyle(cor).fillPoints(vetores([...lado(-1), ...topo, ...lado(1).reverse()]), true);
  }
  // Um fio de tinta separa a caixa clara do fogo claro.
  g.fillStyle(CORES.tinta).fillRect(x - larg / 2 - 5, y - 5, larg + 10, alt + 10);
  if (nivel > 0.45) fagulhas(g, quadro, semente + 3, x, y, larg, sobe, Math.round(2 + 4 * nivel));
}

/** O fogo das caixas do placar. Começa apagado; quem chama põe `g` atrás das caixas. */
export class FogoDoPlacar {
  readonly g: Grafico;
  private alvo = -1;
  private nivel = 0;
  private aceso = false;

  constructor(
    private readonly cena: Phaser.Scene,
    private readonly meta: number,
    private readonly caixas: Caixa[],
    /** Letras soltas que o fogo alcança: ganham contorno de tinta quando ele pega. */
    private readonly letras: Phaser.GameObjects.Text[],
  ) {
    this.g = cena.add.graphics();
  }

  /** A Glória da mão até aqui. */
  mostrar(gloria: number) {
    // Toque que acelera: o número pode rolar depois de o placar já ter saído.
    if (!this.g.active) return;
    this.alvo = nivelDe(gloria, this.meta);
    if (this.alvo < 0 || this.aceso) return;
    this.aceso = true;
    tocar('fogo');
    for (const t of this.letras) t.setStroke(PALETA.tinta, 8);
    animar(this.cena, this.g, (quadro) => {
      if (this.alvo < 0) return;
      this.nivel += (this.alvo - this.nivel) * 0.3;
      this.caixas.forEach((c, i) => fogoDaCaixa(this.g, c, this.nivel, quadro, i));
    });
  }
}

/**
 * Chamas em volta da marca de fogo, atrás do número grande do total: a roda inteira pega, com as
 * línguas mais altas em cima. Acompanha o tamanho da marca. Nulo se a mão não dá fogo.
 */
export function fogoNoTotal(cena: Phaser.Scene, marca: Grafico, raio: number, gloria: number, meta: number): Grafico | null {
  const nivel = nivelDe(gloria, meta);
  if (nivel < 0) return null;
  const g = cena.add.graphics();
  const N = 17;
  animar(cena, g, (quadro) => {
    if (!marca.active) return;
    const e = marca.scaleX;
    g.setPosition(marca.x, marca.y).setScale(e);
    for (const { cor, altura, folga } of CAMADAS) {
      const pontos: Ponto[] = [];
      for (let i = 0; i < N; i++) {
        const volta = (k: number) => ((i + k) / N) * Math.PI * 2 - Math.PI / 2;
        const no = (a: number, d: number) => ({ x: Math.cos(a) * d, y: Math.sin(a) * d });
        const meio = volta(0.5);
        // 1 no alto da roda, 0 embaixo.
        const cima = (1 - Math.sin(meio)) / 2;
        const alta = (14 + (60 + 70 * nivel) * cima * cima) * (0.55 + 0.75 * acaso(i, quadro)) * altura;
        const de = no(volta(0), raio + 6 + folga * 2);
        const ate = no(volta(1), raio + 6 + folga * 2);
        const fora = no(meio, raio + folga * 2 + alta * 0.45);
        const lado = acaso(i + 120, quadro) - 0.5;
        const ponta = { x: fora.x + lado * 34, y: fora.y - alta * (0.3 + 0.9 * cima) };
        const corpo = no(meio, raio + folga + alta * 0.3);
        pontos.push(de, ...curva(de, { x: (de.x + corpo.x) / 2, y: corpo.y }, ponta), ...curva(ponta, corpo, ate));
      }
      g.fillStyle(cor).fillPoints(vetores(pontos), true);
    }
    fagulhas(g, quadro, 11, 0, -raio * 0.75, raio * 1.8, 70 + 60 * nivel, Math.round(6 + 8 * nivel));
  });
  return g;
}
