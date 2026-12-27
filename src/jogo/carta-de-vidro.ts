/**
 * A carta de Vidro que quebra: os riscos correm a partir de uma pancada, a carta estoura em cacos
 * recortados dela mesma, que caem e somem. A carta vira uma imagem só e cada caco é uma malha de
 * triângulos com o seu pedaço dela: sem máscara, que não funciona igual em todos os celulares.
 */
import Phaser from 'phaser';
import type { Carta } from '../regras';
import { criarCarta, res } from './desenho';
import { CORES, vetores } from './gravura';
import { acaso } from './labaredas';
import { tocar, vibrar } from './som';

type Ponto = { x: number; y: number };

/** Riscos que saem da pancada. */
const RAIOS = 9;
/** Em que ponto da animação os riscos começam e a carta estoura (0 a 1). */
const TRINCA = 0.2;
const ESTOURO = 0.52;
let quantas = 0;

interface Caco {
  cont: Phaser.GameObjects.Container;
  de: Ponto;
  vx: number;
  vy: number;
  giro: number;
}

export class CartaDeVidro {
  private readonly cont: Phaser.GameObjects.Container;
  private readonly inteira: Phaser.GameObjects.Container;
  private readonly riscos: Phaser.GameObjects.Graphics;
  private readonly cacos: Caco[] = [];
  private readonly chave = `carta-de-vidro-${++quantas}`;
  private readonly larg: number;
  private readonly alt: number;
  /** A pancada, os meios dos riscos e onde eles chegam na beira. */
  private readonly centro: Ponto;
  private readonly meios: Ponto[] = [];
  private readonly pontas: Ponto[] = [];
  private p = 0;
  private acabou = false;
  private fim: (() => void) | null = null;
  private passo: ((t: number, dt: number) => void) | null = null;

  constructor(
    private readonly cena: Phaser.Scene,
    carta: Carta,
    lugar: { x: number; y: number; larg: number; angulo: number },
    /** A carta não estava na mesa: entra crescendo, para dar tempo de ver qual é. */
    private readonly surge: boolean,
  ) {
    const larg = (this.larg = lugar.larg);
    const alt = (this.alt = larg * 1.45);
    const semente = carta.numero * 7 + carta.naipe.length;

    // Os riscos: da pancada até pontos espalhados pela beira, com um joelho no meio de cada um.
    this.centro = { x: (acaso(semente, 1) - 0.5) * larg * 0.25, y: (acaso(semente, 2) - 0.6) * alt * 0.25 };
    const volta = 2 * (larg + alt);
    const cantos = [0, larg, larg + alt, 2 * larg + alt];
    const naBeira = (s: number): Ponto => {
      s %= volta;
      if (s < larg) return { x: s - larg / 2, y: -alt / 2 };
      if (s < larg + alt) return { x: larg / 2, y: s - larg - alt / 2 };
      if (s < 2 * larg + alt) return { x: larg / 2 - (s - larg - alt), y: alt / 2 };
      return { x: -larg / 2, y: alt / 2 - (s - 2 * larg - alt) };
    };
    const onde = Array.from({ length: RAIOS }, (_, i) => ((i + 0.2 + acaso(semente, 10 + i) * 0.6) / RAIOS) * volta);
    for (const [i, s] of onde.entries()) {
      const e = naBeira(s);
      this.pontas.push(e);
      const f = 0.34 + acaso(semente, 30 + i) * 0.3;
      const torto = (acaso(semente, 50 + i) - 0.5) * 0.14;
      const [dx, dy] = [e.x - this.centro.x, e.y - this.centro.y];
      this.meios.push({ x: this.centro.x + dx * f - dy * torto, y: this.centro.y + dy * f + dx * torto });
    }

    // A foto da carta, de onde os cacos são cortados.
    const r = res();
    const foto = cena.textures.addDynamicTexture(this.chave, Math.ceil(larg * r), Math.ceil(alt * r))!;
    const modelo = criarCarta(cena, carta, (larg * r) / 2, (alt * r) / 2, larg).setScale(r);
    foto.draw(modelo).render();
    modelo.destroy();

    // Os pedaços: um triângulo na pancada e uma lasca de beira entre cada par de riscos.
    const pedacos: Ponto[][] = [];
    for (let i = 0; i < RAIOS; i++) {
      const j = (i + 1) % RAIOS;
      const ate = onde[j]! + (j === 0 ? volta : 0);
      const dobras = [0, volta].flatMap((v) => cantos.map((c) => c + v)).filter((c) => c > onde[i]! && c < ate);
      pedacos.push([this.centro, this.meios[i]!, this.meios[j]!]);
      pedacos.push([this.meios[i]!, this.pontas[i]!, ...dobras.map(naBeira), this.pontas[j]!, this.meios[j]!]);
    }
    for (const [i, pedaco] of pedacos.entries()) this.cacos.push(this.cortar(pedaco, foto, r, acaso(semente, 70 + i), acaso(semente, 90 + i)));
    // Farpas miúdas, só de vidro.
    for (let i = 0; i < 10; i++) {
      const a = acaso(semente, 110 + i) * Math.PI * 2;
      const t = larg * (0.04 + acaso(semente, 130 + i) * 0.05);
      const g = cena.add.graphics();
      const farpa = vetores([{ x: 0, y: -t }, { x: t * 0.55, y: t * 0.5 }, { x: -t * 0.5, y: t * 0.4 }]);
      g.fillStyle(CORES.papel).fillPoints(farpa, true).lineStyle(2, CORES.tinta).strokePoints(farpa, true, true);
      const v = larg * (1.4 + acaso(semente, 150 + i) * 1.6);
      this.cacos.push({ cont: cena.add.container(this.centro.x, this.centro.y, [g]), de: this.centro, vx: Math.cos(a) * v, vy: Math.sin(a) * v - larg, giro: (acaso(semente, 170 + i) - 0.5) * 18 });
    }

    this.inteira = criarCarta(cena, carta, 0, 0, larg);
    this.riscos = cena.add.graphics();
    for (const c of this.cacos) c.cont.setVisible(false);
    this.cont = cena.add.container(lugar.x, lugar.y, [this.inteira, this.riscos, ...this.cacos.map((c) => c.cont)]).setAngle(lugar.angulo).setDepth(84);
    cena.events.once(Phaser.Scenes.Events.SHUTDOWN, this.largar, this);
    this.mostrar();
  }

  /** Toca a quebra em `duracao` ms (um toque na tela apressa) e resolve quando os cacos somem. */
  quebrar(duracao: number, apressado: () => boolean): Promise<void> {
    return new Promise((ok) => {
      this.fim = ok;
      this.passo = (_t, dt) => {
        const antes = this.p;
        this.p = Math.min(1, this.p + (dt * (apressado() ? 4 : 1)) / Math.max(1, duracao));
        if (antes < TRINCA && this.p >= TRINCA) tocar('carta');
        if (antes < ESTOURO && this.p >= ESTOURO) {
          tocar('compra');
          vibrar([25, 30, 45]);
          this.cena.cameras.main.shake(130, 0.005);
        }
        if (this.p >= 1) this.destruir();
        else this.mostrar();
      };
      this.cena.events.on(Phaser.Scenes.Events.UPDATE, this.passo);
    });
  }

  /** A cena fechou no meio da quebra: a contagem não segue, senão continuaria na próxima mesa. */
  private largar() {
    this.fim = null;
    this.destruir();
  }

  /** Tira tudo da tela (fim da animação ou tela que girou) e deixa a contagem seguir. */
  destruir() {
    if (this.acabou) return;
    this.acabou = true;
    if (this.passo) this.cena.events.off(Phaser.Scenes.Events.UPDATE, this.passo);
    this.cena.events.off(Phaser.Scenes.Events.SHUTDOWN, this.largar, this);
    this.passo = null;
    this.cont.destroy();
    if (this.cena.textures.exists(this.chave)) this.cena.textures.remove(this.chave);
    this.fim?.();
    this.fim = null;
  }

  /** Um caco: o recorte da foto, com a sombra dura embaixo e o fio do vidro em volta. */
  private cortar(pedaco: Ponto[], foto: Phaser.Textures.DynamicTexture, r: number, a: number, b: number): Caco {
    const { cena, larg, alt } = this;
    const meio = { x: 0, y: 0 };
    for (const q of pedaco) {
      meio.x += q.x / pedaco.length;
      meio.y += q.y / pedaco.length;
    }
    const pts = vetores(pedaco.map((q) => ({ x: q.x - meio.x, y: q.y - meio.y })));
    const sombra = cena.add.graphics();
    sombra.fillStyle(CORES.tinta).fillPoints(pts, true).setPosition(larg * 0.035, larg * 0.035);
    const partes: Phaser.GameObjects.GameObject[] = [sombra];
    if (cena.renderer.type === Phaser.WEBGL) {
      // Cada vértice: onde fica no caco e de onde sai na foto (que o WebGL lê de baixo para cima).
      const vertices = [meio, ...pedaco].flatMap((q) => [
        q.x - meio.x,
        q.y - meio.y,
        ((q.x + larg / 2) * r) / foto.width,
        1 - ((q.y + alt / 2) * r) / foto.height,
      ]);
      const indices = pedaco.flatMap((_, i) => [0, i + 1, ((i + 1) % pedaco.length) + 1, 0]);
      partes.push(cena.add.mesh2d(0, 0, this.chave, vertices, indices));
    } else {
      // Sem WebGL não há malha: o caco sai liso, de papel.
      partes.push(cena.add.graphics().fillStyle(CORES.papel).fillPoints(pts, true));
    }
    const fio = cena.add.graphics();
    fio.lineStyle(4, CORES.tinta).strokePoints(pts, true, true);
    fio.lineStyle(1.5, CORES.papel).strokePoints(pts, true, true);
    partes.push(fio);
    // Para longe da pancada, um pouco para cima, e depois o peso puxa.
    const [dx, dy] = [meio.x - this.centro.x, meio.y - this.centro.y];
    const d = Math.hypot(dx, dy) || 1;
    const v = larg * (0.7 + a * 0.9);
    return {
      cont: cena.add.container(meio.x, meio.y, partes),
      de: meio,
      vx: (dx / d) * v,
      vy: (dy / d) * v - larg * (0.5 + b * 0.8),
      giro: (b - 0.5) * 7 + (dx / larg) * 3,
    };
  }

  private mostrar() {
    const { p, larg, riscos } = this;
    // Entrada da carta que não estava na mesa: cresce e passa um pouco do tamanho.
    const entra = this.surge ? Phaser.Math.Easing.Back.Out(Math.min(1, p / 0.12)) : 1;
    const trinca = Phaser.Math.Clamp((p - TRINCA) / (ESTOURO - TRINCA), 0, 1);
    const inteira = p < ESTOURO;
    // Os riscos saem em três golpes, e a carta treme em cada um.
    const golpe = Math.min(3, Math.floor(trinca * 4));
    const tremor = inteira && golpe > 0 && (trinca * 4) % 1 < 0.35 ? larg * 0.02 * (Math.floor(p * 90) % 2 ? 1 : -1) : 0;
    this.inteira.setVisible(inteira).setScale(entra).setX(tremor);
    riscos.clear().setVisible(inteira).setScale(entra).setX(tremor);
    if (inteira) {
      if (trinca > 0) this.riscar(golpe);
      return;
    }

    const t = ((p - ESTOURO) / (1 - ESTOURO)) * 0.75; // segundos de queda
    const some = Phaser.Math.Clamp((p - 0.8) / 0.2, 0, 1);
    for (const c of this.cacos) {
      c.cont
        .setVisible(true)
        .setPosition(c.de.x + c.vx * t, c.de.y + c.vy * t + larg * 4.5 * t * t)
        .setRotation(c.giro * t)
        .setScale(1 - some * some);
    }
  }

  private riscar(golpe: number) {
    const { riscos: g, centro, larg } = this;
    const linhas: Ponto[][] = [];
    for (let i = 0; i < RAIOS; i++) {
      // Primeiro os riscos até o meio, depois até a beira, por fim os que ligam um no outro.
      const m = this.meios[i]!;
      if (golpe === 0) linhas.push([centro, { x: (centro.x + m.x) / 2, y: (centro.y + m.y) / 2 }]);
      else linhas.push(golpe === 1 ? [centro, m] : [centro, m, this.pontas[i]!]);
      if (golpe >= 3) linhas.push([m, this.meios[(i + 1) % RAIOS]!]);
    }
    const fino = Math.max(1.5, larg * 0.012);
    for (const [cor, grosso] of [
      [CORES.tinta, fino * 2.8],
      [CORES.papel, fino],
    ] as const) {
      g.lineStyle(grosso, cor);
      for (const l of linhas) g.strokePoints(vetores(l), false, false);
    }
    // A marca da pancada.
    const estrela = Array.from({ length: 12 }, (_, i) => {
      const r = larg * (i % 2 ? 0.025 : 0.08 + (i % 4 ? 0.03 : 0));
      return { x: centro.x + Math.cos((i * Math.PI) / 6) * r, y: centro.y + Math.sin((i * Math.PI) / 6) * r };
    });
    g.fillStyle(CORES.papel).fillPoints(vetores(estrela), true);
    g.lineStyle(fino, CORES.tinta).strokePoints(vetores(estrela), true, true);
  }
}
