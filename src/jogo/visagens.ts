/**
 * As animações das assombrações na mesa (a do Boitatá está em `carta-em-chamas.ts`). Cada uma
 * mostra o que a regra do chefe fez: aqui só se desenha, e a cena decide quando.
 */
import Phaser from 'phaser';
import type { Carta } from '../regras';
import { criarCarta, criarVerso } from './desenho';
import { CORES, vetores } from './gravura';

type Ponto = { x: number; y: number };
type Grafico = Phaser.GameObjects.Graphics;
/** Lugar de uma carta na mesa: a escala é a de uma carta de 120 de largura. */
export type LugarDaCarta = Ponto & { escala: number };

const PROPORCAO = 1.45;

const { Clamp, Linear } = Phaser.Math;
/** Quanto do trecho [de, ate] já passou, de 0 a 1. */
const trecho = (p: number, de: number, ate: number) => Clamp((p - de) / (ate - de), 0, 1);
const freia = Phaser.Math.Easing.Cubic.Out;
const suave = Phaser.Math.Easing.Sine.InOut;

/** Corte de goiva: lente fina que sai de (x, y) no ângulo dado (radianos). */
function goiva(g: Grafico, cor: number, x: number, y: number, comp: number, ang: number, larg: number) {
  const [c, s] = [Math.cos(ang), Math.sin(ang)];
  const em = (a: number, b: number) => ({ x: x + a * c - b * s, y: y + a * s + b * c });
  g.fillStyle(cor).fillPoints(vetores([em(0, 0), em(comp * 0.3, larg / 2), em(comp * 0.65, larg * 0.36), em(comp, 0), em(comp * 0.65, -larg * 0.36), em(comp * 0.3, -larg / 2)]), true);
}

/** As animações em andamento numa cena: todas acabam na hora se a tela girar. */
export class Visagens {
  private readonly ativas = new Set<() => void>();
  constructor(private readonly cena: Phaser.Scene) {}

  /** A cena recomeçou: o Phaser já apagou tudo. */
  esquecer() {
    this.ativas.clear();
  }
  encerrar() {
    for (const acabar of [...this.ativas]) acabar();
  }

  /** Chama `passo` de 0 a 1 e, no fim, apaga `coisas` e chama `fim`. */
  correr(duracao: number, coisas: Phaser.GameObjects.GameObject[], passo: (p: number) => void, fim?: () => void) {
    const acabar = () => {
      if (!this.ativas.delete(acabar)) return;
      tween.remove();
      for (const c of coisas) c.destroy();
      fim?.();
    };
    const tween = this.cena.tweens.addCounter({ from: 0, to: 1, duration: duracao, onUpdate: (t) => passo(t.getValue() ?? 0), onComplete: acabar });
    this.ativas.add(acabar);
    passo(0);
  }

  /** Lobisomem: a lua cheia nasce atrás das cartas com ele na frente, e as garras riscam a mesa. */
  luaCheia({ x, y, raio, horizonte }: Ponto & { raio: number; horizonte: number }, duracao: number) {
    if (!this.cena.textures.exists('visagem-lua')) return;
    const lua = this.cena.add.image(x, y, 'visagem-lua').setDisplaySize(raio * 2, raio * 2).setDepth(-9);
    const garras = this.cena.add.graphics().setDepth(210); // rasgam até o aviso da mão
    this.correr(duracao, [lua, garras], (p) => {
      const altura = freia(trecho(p, 0, 0.42)) - Phaser.Math.Easing.Cubic.In(trecho(p, 0.84, 1));
      lua.y = Linear(horizonte + raio, y, altura);
      // Some atrás do campo.
      const aVista = Clamp((horizonte - lua.y + raio) / (raio * 2), 0, 1);
      lua.setVisible(aVista > 0).setCrop(0, 0, lua.frame.width, lua.frame.height * aVista);
      garras.clear();
      const risco = trecho(p, 0.5, 0.62);
      const some = trecho(p, 0.76, 0.86);
      if (risco <= 0 || some >= 1) return;
      for (let i = 0; i < 4; i++) {
        const de = { x: x + raio * (0.62 + i * 0.36 - 0.5), y: y - raio * (1.05 - i * 0.07) };
        const comp = raio * (2.25 - Math.abs(i - 1.4) * 0.22);
        const ang = 2.02 + i * 0.035;
        const [c, s] = [Math.cos(ang), Math.sin(ang)];
        const [ini, ate] = [comp * some, comp * Clamp(risco * 1.3 - i * 0.1, 0, 1)];
        if (ate <= ini) continue;
        const larg = raio * 0.13 * (1 - some * 0.5);
        goiva(garras, CORES.papel, de.x + c * (ini - 8), de.y + s * (ini - 8), ate - ini + 16, ang, larg + 12);
        goiva(garras, CORES.tinta, de.x + c * (ini - 3), de.y + s * (ini - 3), ate - ini + 6, ang, larg + 6);
        goiva(garras, CORES.colorado, de.x + c * ini, de.y + s * ini, ate - ini, ang, larg);
      }
    });
  }

  /**
   * Mãe-d'Água: a água sobe até cobrir a carta e desce sem ela. `carta` devolve a carta como ela
   * está na tela agora, porque a mesa é redesenhada no meio.
   */
  afundar(lugar: Ponto, larg: number, duracao: number, carta: () => Phaser.GameObjects.Container | undefined, sumiu: () => void) {
    const g = this.cena.add.graphics().setDepth(70);
    const alt = larg * PROPORCAO;
    const [w, pe] = [larg * 0.66, alt / 2 + larg * 0.12];
    let coberta = false;
    const cobrir = () => {
      if (coberta) return;
      coberta = true;
      sumiu();
      carta()?.setVisible(false);
    };
    this.correr(
      duracao,
      [g],
      (p) => {
        const nivel = suave(trecho(p, 0, 0.5)) * (1 - Phaser.Math.Easing.Cubic.In(trecho(p, 0.66, 1)));
        if (p >= 0.52) cobrir();
        else carta()?.setAngle(Math.sin(p * 30) * 5 * trecho(p, 0.05, 0.25));
        g.clear();
        if (nivel <= 0.01) return;
        const topo = pe - nivel * (alt + larg * 0.34);
        const onda = (folga: number, atraso: number, desce: number): Ponto[] => {
          const pts: Ponto[] = [];
          for (let i = 0; i <= 16; i++) {
            const u = i / 16;
            pts.push({ x: lugar.x + (u * 2 - 1) * (w + folga), y: Math.min(lugar.y + pe, lugar.y + topo + desce + Math.sin(u * 12 + p * 22 + atraso) * larg * 0.045) - folga });
          }
          // Os lados balançam e se abrem embaixo, numa poça: reta, a água parecia um copo.
          const lado = (v: number) => w * (1 + 0.24 * v * v * v + 0.05 * Math.sin(v * 8 + p * 24)) + folga;
          const direita: Ponto[] = [];
          for (let i = 1; i <= 7; i++) direita.push({ x: lado(i / 7), y: lugar.y + Linear(topo + desce, pe, i / 7) });
          const poca: Ponto[] = [];
          for (let i = 1; i < 10; i++) poca.push({ x: lugar.x + Math.cos((i / 10) * Math.PI) * lado(1), y: lugar.y + pe + Math.sin((i / 10) * Math.PI) * larg * 0.13 + folga });
          return [...pts, ...direita.map((q) => ({ x: lugar.x + q.x, y: q.y })), ...poca, ...direita.reverse().map((q) => ({ x: lugar.x - q.x, y: q.y }))];
        };
        g.fillStyle(CORES.tinta).fillPoints(vetores(onda(5, 0, 0)), true);
        g.fillStyle(CORES.campo).fillPoints(vetores(onda(0, 0, 0)), true);
        // Cortes de goiva na água e as bolhas da carta que desceu.
        const fundura = pe - topo;
        for (let i = 0; i < 9; i++) {
          const y = topo + larg * 0.2 + i * larg * 0.17;
          if (y > pe - 6) break;
          const x = Math.sin(i * 2.4 + p * 7) * larg * 0.22 - larg * 0.2;
          goiva(g, i % 3 === 1 ? CORES.papel : CORES.tinta, lugar.x + x, lugar.y + y, larg * (0.34 + (i % 2) * 0.12), 0, larg * 0.035);
        }
        if (p > 0.42) {
          for (let i = 0; i < 5; i++) {
            const v = (trecho(p, 0.42, 1) * 2.2 + i * 0.23) % 1;
            const y = pe - v * fundura;
            if (y < topo + larg * 0.1) continue;
            const x = lugar.x + (i - 2) * larg * 0.2 + Math.sin(v * 9 + i) * 5;
            const r = larg * (0.03 + (i % 3) * 0.013);
            g.fillStyle(CORES.tinta).fillCircle(x, lugar.y + y, r + 2.5);
            g.fillStyle(CORES.papel).fillCircle(x, lugar.y + y, r);
          }
        }
      },
      cobrir,
    );
  }

  /** Baile dos Enforcados: a carta dada e a recebida giram como um par e trocam de lugar. */
  dancar(dada: Carta, recebida: Carta, meu: LugarDaCarta, dele: LugarDaCarta, duracao: number, fim: () => void) {
    const larg = meu.escala * 120;
    const { cena } = this;
    const novo = (c: Carta) => {
      const frente = criarCarta(cena, c, 0, 0, larg).setDepth(61);
      const verso = criarVerso(cena, 0, 0, larg).setDepth(61);
      return { frente, verso };
    };
    const [minha, outra] = [novo(dada), novo(recebida)];
    const chao = cena.add.graphics().setDepth(60);
    const centro = { x: (meu.x + dele.x) / 2, y: (meu.y + dele.y) / 2 };
    const longe = Math.hypot(meu.x - dele.x, meu.y - dele.y) / 2;
    const perto = Math.min(longe, larg * 0.62);
    const comeco = Math.atan2(meu.y - centro.y, meu.x - centro.x);
    const VOLTA = Math.PI * 3;
    const por = (par: typeof minha, ang: number, raio: number, escala: number, virada: number, gingado: number) => {
      const lado = Math.cos(virada * Math.PI);
      const { frente, verso } = par;
      frente.setVisible(lado > 0);
      verso.setVisible(lado <= 0);
      for (const c of [frente, verso]) {
        c.setPosition(centro.x + Math.cos(ang) * raio, centro.y + Math.sin(ang) * raio)
          .setScale(Math.max(0.02, Math.abs(lado)) * escala, escala)
          .setAngle(gingado);
      }
    };
    this.correr(
      duracao,
      [minha.frente, minha.verso, outra.frente, outra.verso, chao],
      (p) => {
        const t = suave(p);
        const juntos = suave(trecho(p, 0, 0.3)) * (1 - suave(trecho(p, 0.7, 1)));
        const raio = Linear(longe, perto, juntos);
        const giro = comeco + t * VOLTA;
        const vira = suave(trecho(p, 0.36, 0.64));
        const pequena = dele.escala / meu.escala;
        const gingado = Math.sin(p * Math.PI * 6) * 11 * juntos;
        por(minha, giro, raio, Linear(1, pequena, t), vira, gingado);
        por(outra, giro + Math.PI, raio, Linear(pequena, 1, t), 1 - vira, -gingado);
        // Rodada de saia no chão: riscos curvos em volta do par.
        chao.clear();
        if (juntos < 0.35) return;
        for (let i = 0; i < 6; i++) {
          const a = giro + (i * Math.PI) / 3;
          const r = larg * (1.42 + (i % 2) * 0.16) * juntos;
          goiva(chao, i % 2 ? CORES.colorado : CORES.papel, centro.x + Math.cos(a) * r, centro.y + Math.sin(a) * r, larg * 0.5, a - Math.PI / 2, larg * 0.07);
        }
      },
      fim,
    );
  }

  /** Noiva da Serra: a carta ficou livre, e o véu é puxado para cima. */
  puxarVeu(lugar: Ponto, larg: number, duracao: number) {
    const g = this.cena.add.graphics({ x: lugar.x, y: lugar.y }).setDepth(5);
    this.correr(duracao, [g], (p) => {
      desenharVeu(g, larg, 1, 1 - trecho(p, 0, 0.7));
      g.y = lugar.y - Phaser.Math.Easing.Cubic.In(p) * larg * 1.7;
      g.x = lugar.x + Math.sin(p * 5) * larg * 0.12;
    });
  }

  /** Fantasma Tropeiro: a cerração passa por cima da carta. */
  neblina({ x, y }: Ponto, larg: number, duracao: number) {
    const g = this.cena.add.graphics().setDepth(12);
    this.correr(duracao, [g], (p) => {
      g.clear();
      const forca = Math.sin(Math.PI * p);
      for (let i = 0; i < 9; i++) {
        const v = p * 1.5 + ((i * 0.37) % 1) * 0.6 - 0.45;
        const comp = larg * (0.75 + (i % 3) * 0.28) * forca;
        const px = x + (v * 2.1 - 1.05) * larg - comp / 2;
        const py = y + (i / 8 - 0.5) * larg * 1.55 + Math.sin(p * 6 + i) * 5;
        const grosso = larg * (0.1 + (i % 2) * 0.05) * forca;
        goiva(g, CORES.tinta, px - 4, py + 2, comp + 8, 0, grosso + 6);
        goiva(g, i % 3 ? CORES.campo : CORES.papel, px, py, comp, 0, grosso);
      }
    });
  }

  /** Teiniaguá: o carbúnculo se acende. `atraso` é a parte do tempo que ele espera, de 0 a 1. */
  pedra({ x, y }: Ponto, tamanho: number, duracao: number, atraso = 0) {
    const g = this.cena.add.graphics().setDepth(46);
    this.correr(duracao, [g], (q) => {
      g.clear();
      const p = trecho(q, atraso, 1);
      if (p <= 0 || p >= 1) return;
      const brilho = Math.sin(Math.PI * Math.min(1, p * 1.05));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + 0.13;
        const de = tamanho * (0.55 + freia(p) * 0.75);
        const comp = tamanho * (i % 2 ? 0.5 : 0.95) * brilho;
        goiva(g, CORES.tinta, x + Math.cos(a) * (de - 3), y + Math.sin(a) * (de - 3), comp + 6, a, tamanho * 0.15 + 5);
        goiva(g, i % 2 ? CORES.papel : CORES.colorado, x + Math.cos(a) * de, y + Math.sin(a) * de, comp, a, tamanho * 0.15);
      }
      const losango = (cor: number, k: number) => {
        const t = tamanho * k * brilho;
        g.fillStyle(cor).fillPoints(vetores([{ x, y: y - t * 1.25 }, { x: x + t, y }, { x, y: y + t * 1.25 }, { x: x - t, y }]), true);
      };
      losango(CORES.tinta, 0.56);
      losango(CORES.papel, 0.5);
      losango(CORES.colorado, 0.38);
      losango(CORES.papel, 0.14);
    });
  }

  /** Teiniaguá: a carta sai da mão escondida e vira no caminho até a vaza. */
  revelar(c: Carta, de: LugarDaCarta, ate: Ponto, larg: number, duracao: number, fim: () => void) {
    const frente = criarCarta(this.cena, c, de.x, de.y, larg).setDepth(12);
    const escondida = criarCarta(this.cena, c, de.x, de.y, larg, { escondida: true }).setDepth(12);
    const escalaNaMao = (de.escala * 120) / larg;
    this.correr(
      duracao,
      [frente, escondida],
      (p) => {
        const t = suave(p);
        const lado = Math.cos(suave(trecho(p, 0.2, 0.85)) * Math.PI);
        const escala = Linear(escalaNaMao, 1, t) * (1 + Math.sin(Math.PI * p) * 0.12);
        for (const carta of [frente, escondida]) carta.setPosition(Linear(de.x, ate.x, t), Linear(de.y, ate.y, t)).setScale(Math.max(0.02, Math.abs(lado)) * escala, escala).setAngle(8 * (1 - t));
        escondida.setVisible(lado > 0);
        frente.setVisible(lado <= 0);
      },
      fim,
    );
  }

  /** Um bicho atravessa a mesa na altura `y`, de `de` até `ate`, aos pulos. Com duas texturas, troca o passo. */
  atravessar(figuras: string[], { y, de, ate, alt, pulos }: { y: number; de: number; ate: number; alt: number; pulos: number }, duracao: number, atraso = 0) {
    const chaves = figuras.map((f) => `visagem-${f}`);
    if (!chaves.every((c) => this.cena.textures.exists(c))) return;
    const bicho = this.cena.add.image(de, y, chaves[0]!).setOrigin(0.5, 1).setDepth(48).setVisible(false);
    const po = this.cena.add.graphics().setDepth(47);
    const escala = alt / bicho.height;
    const rumo = Math.sign(ate - de);
    this.correr(duracao * (1 + atraso), [bicho, po], (q) => {
      const p = trecho(q, atraso / (1 + atraso), 1);
      const passada = p * pulos;
      const salto = Math.abs(Math.sin(passada * Math.PI));
      bicho.setVisible(p > 0).setTexture(chaves[Math.floor(passada * 2) % chaves.length]!).setScale(escala);
      bicho.setPosition(Linear(de, ate, p), y - salto * alt * 0.16).setAngle(Math.sin(passada * Math.PI * 2) * 5);
      // Poeira que fica para trás.
      po.clear();
      if (p <= 0) return;
      for (let i = 0; i < 4; i++) {
        const v = (passada + i * 0.25) % 1;
        goiva(po, i % 2 ? CORES.campo : CORES.papel, bicho.x - rumo * (bicho.displayWidth * 0.45 + v * alt * 0.7), y - v * alt * 0.14 - i * 3, alt * 0.34 * (1 - v), rumo > 0 ? Math.PI : 0, alt * 0.06 * (1 - v));
      }
    });
  }
}

/**
 * O véu da Noiva em cima de uma carta centrada em (0, 0). `p` de 0 a 1: ele cai sobre a carta
 * inteira e depois se abre, ficando só a grinalda e as duas pontas do lado. `pontas` encurta as pontas.
 */
export function desenharVeu(g: Grafico, larg: number, p: number, pontas = 1) {
  g.clear();
  if (p <= 0) return;
  const alt = larg * PROPORCAO;
  const cai = freia(trecho(p, 0, 0.42));
  const abre = suave(trecho(p, 0.6, 1));
  const topo = -alt / 2 - larg * 0.03;
  const meia = larg * 0.57;
  const barra = topo + cai * Linear(alt + larg * 0.18, alt * 0.74 * pontas, abre);
  for (const lado of [-1, 1]) {
    // Cada metade vai da borda de fora até o meio da carta e, quando o véu se abre, recua para a borda.
    const noTopo = Linear(meia, larg * 0.11, abre);
    const noPe = Linear(meia + larg * 0.03, larg * 0.12, abre);
    const pano = (folga: number): Ponto[] => {
      const dentro = abre > 0 ? folga : 0;
      const pts: Ponto[] = [{ x: meia + folga, y: topo - folga }, { x: meia + larg * 0.05 + folga, y: (topo + barra) / 2 }];
      for (let i = 0; i <= 6; i++) pts.push({ x: meia + larg * 0.03 + folga - (i / 6) * (noPe + folga + dentro), y: barra + folga + (i % 2 ? larg * 0.045 : 0) });
      pts.push({ x: meia - Linear(noTopo, noPe, 0.6) * Linear(1, 0.72, abre) - dentro, y: (topo + barra) / 2 }, { x: meia - noTopo - dentro, y: topo - folga });
      return pts.map((q) => ({ x: q.x * lado, y: q.y }));
    };
    g.fillStyle(CORES.tinta).fillPoints(vetores(pano(larg * 0.022)), true);
    g.fillStyle(CORES.papel).fillPoints(vetores(pano(0)), true);
  }
  // Dobras do pano, da grinalda para baixo.
  const comprido = barra - topo;
  for (let i = 0; i < 8; i++) {
    const u = (i / 7) * 2 - 1;
    const x = Math.sign(u) * Linear(Math.abs(u) * meia * 0.9, meia * (0.9 + Math.abs(u) * 0.06), abre);
    if (abre > 0.5 && Math.abs(u) < 0.6) continue;
    goiva(g, CORES.campo, x, topo + comprido * 0.12, comprido * (0.6 + (i % 3) * 0.08), Math.PI / 2 - u * 0.05, larg * 0.03);
  }
  // Grinalda de flor do campo.
  for (let i = 0; i < 7; i++) {
    const u = i / 3 - 1;
    const [x, y] = [u * larg * 0.52, topo - (1 - u * u) * larg * 0.05 + larg * 0.02];
    const r = larg * (i % 2 ? 0.062 : 0.076);
    g.fillStyle(CORES.tinta).fillCircle(x, y, r + larg * 0.018);
    g.fillStyle(i % 2 ? CORES.campo : CORES.papel).fillCircle(x, y, r);
    g.fillStyle(CORES.colorado).fillCircle(x, y, r * 0.42);
  }
}
