/**
 * A tela da conta Dois montes (em teste, só na corrida sozinho): os blocos de Lastro e Gana sempre
 * à vista, a contagem que sobe neles e a caderneta do fim da mão. Nas outras contas nada daqui é usado.
 */
import Phaser from 'phaser';
import {
  type Carta,
  type LeituraDaMao,
  type PassoPontuacao,
  type ResumoGloria,
  GLORIA_POR_TENTO,
  blefesDe,
  causaDoPasso,
  gloriaDosMontes,
  linhasDaCaderneta,
  parteDaParada,
} from '../regras';
import type { LayoutMesa } from './cena-mesa';
import {
  CORES,
  LARGURA,
  LARG_FUNDO,
  LETRA_MIN,
  PAISAGEM,
  TELA_A,
  TELA_L,
  abrirPainel,
  cabecalho,
  criarBotao,
  criarCarta,
  desenharBarra,
  entre,
  texto,
} from './desenho';
import { contorno, moeda, recorte, tento } from './gravura';
import { PALETA } from './paleta';

/** Número com vírgula e até duas casas. */
export const comVirgula = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');
const comSinal = (v: number) => (v < 0 ? `−${comVirgula(-v)}` : `+${comVirgula(v)}`);

/** Encolhe o texto que passaria da largura que tem. */
const caber = (t: Phaser.GameObjects.Text, larg: number) => t.setScale(Math.min(1, larg / t.width));

/** Em pé, as medidas do cabeçalho com a conta à vista. */
function cabecalhoEmPe() {
  const blocoY = entre(120, 144);
  const blocoA = entre(104, 166);
  const yNumero = blocoY + blocoA + entre(26, 36);
  const yBarra = yNumero + entre(20, 30);
  return { yTentos: entre(101, 121), blocoY, blocoA, yNumero, yBarra, altBarra: entre(14, 18), fim: entre(290, 404) };
}

/** A mesa da conta Dois montes: o cabeçalho cresce e o resto se ajeita embaixo (ou ao lado) dele. */
export function layoutDosMontes(base: LayoutMesa, deitada: boolean): LayoutMesa {
  if (deitada) {
    return {
      ...base,
      // As vazas se juntam para os atalhos caberem numa coluna à esquerda delas.
      xVaza: (i: number) => 540 + i * 140,
      atalho: (i: number, _n: number) => ({ x: 372, y: 210 + i * 84 }),
      amuleto: (i: number, n: number, _atalhos?: number) => {
        const r = n <= 6 ? 21 : 18;
        const passo = n <= 6 ? 47 : 41;
        return { x: 14 + r + (i % 7) * passo, y: 408 + Math.floor(i / 7) * 44, r };
      },
      ySubirAmuleto: 460,
      info: { x: 20, y: 442, origem: 0, larg: 276 },
      gloriaHud: { x: 74, y: 250 },
      barraHud: { x: 154, y: 273, l: 288 },
    };
  }
  const c = cabecalhoEmPe();
  // Na tela mais curta, a minha mão cede um pouco para as legendas dos atalhos ficarem livres das cartas dele.
  const altMao = base.em.altMao - Math.max(0, entre(16, 0));
  const em = { ...base.em, altMao, topoMao: base.em.baseMao - altMao, cab: { ...base.em.cab, fim: c.fim }, yFileira: c.fim + 44 };
  const largMinha = Math.round(altMao / 1.45);
  const yRet = c.fim + entre(186, 192);
  // As vazas ficam no meio do vão entre o adversário e as duas linhas de texto.
  const de = yRet + 58;
  const ate = em.topoMao - 82;
  const largVaza = Math.max(76, Math.min(96, Math.floor((ate - de - 26) / 2.9)));
  const meio = Math.round((de + ate) / 2);
  const dy = 13 + largVaza * 0.725;
  const tamRetrato = Math.min(116, entre(104, 116));
  return {
    ...base,
    em,
    yAviso: em.topoMao - 6,
    info: { ...base.info, y: em.topoMao - 6 },
    yMinha: em.baseMao - altMao / 2,
    largMinha,
    passoMinha: largMinha + 18,
    yDele: yRet,
    retrato: { x: 29 + tamRetrato / 2, y: yRet },
    tamRetrato,
    fama: { x: 45 + tamRetrato, y: yRet + 26 },
    avisoFama: { x: LARGURA / 2, y: em.yFileira },
    monte: { x: 650, y: meio },
    largVaza,
    yVazaDele: meio - dy,
    yVazaMinha: meio + dy,
    yRotuloVaza: meio,
    vale: { x: 103, y: meio },
    yBalao: [em.topoMao - 110, yRet + 108] as const,
    yFlutuar: [meio + dy + 40, meio - dy] as const,
    ySubir: meio,
    yGanaSubir: meio - 40,
    yAvisoMao: meio,
    total: { x: LARGURA / 2, y: meio },
    lua: { ...base.lua, y: meio - 50 },
    gloriaHud: { x: 92, y: c.yNumero },
    barraHud: { x: 179, y: c.yBarra + c.altBarra / 2, l: 300 },
    ySubirAmuleto: em.yFileira + 90,
    atalho: (i: number, n: number) => ({ x: base.atalho(i, n).x, y: em.yFileira }),
    amuleto: (i: number, n: number, atalhos = 3) => {
      const limite = LARGURA - 108 - (atalhos - 1) * 108;
      const r0 = Math.min(36, entre(33, 36));
      const passo = Math.min(2 * r0 + 6, (limite - 24 - 2 * r0) / Math.max(1, n - 1));
      const r = Math.min(r0, passo / 2 - 2);
      if (n < 2 || r >= 27) return { x: 24 + r0 + i * passo, y: em.yFileira, r: n < 2 ? r0 : r };
      const porLinha = Math.ceil(n / 2);
      const p = Math.min(60, (limite - 24 - 54) / Math.max(1, porLinha - 1));
      return { x: 51 + (i % porLinha) * p, y: c.fim + 34 + Math.floor(i / porLinha) * 58, r: Math.min(27, p / 2 - 2) };
    },
  };
}

/** O que o cabeçalho mostra agora. A contagem mexe nisto, e a tela escreve. */
export interface VistaDosMontes {
  lastro: number;
  gana: number;
  maoLastro: number;
  maoGana: number;
  gloria: number;
  /** A Gana de antes da parada, que aparece riscada. */
  riscada: number | null;
  /** A Glória de antes da mão, quando ela caiu. */
  era: number | null;
}

/** O que o cabeçalho precisa saber da mesa. */
export interface DadosDoPlacar {
  titulo: string;
  pila: number;
  meta: number;
  adversario: string;
  tentosAdv: number;
  alvo: number;
  /** Quanto se perde perdendo a mão agora (0: nada em risco), e se é só se quiser o truco dele. */
  risco: { perde: number; seQuiser: boolean };
}

interface Bloco {
  cont: Phaser.GameObjects.Container;
  numero: Phaser.GameObjects.Text;
  velho: Phaser.GameObjects.Text;
  traco: Phaser.GameObjects.Graphics;
  mao: Phaser.GameObjects.Text;
  larg: number;
  y: number;
}

/** O cabeçalho com a conta à vista. É refeito a cada desenho da mesa; `vista` guarda os números. */
export class PlacarDosMontes {
  vista: VistaDosMontes = { lastro: 0, gana: 1, maoLastro: 0, maoGana: 0, gloria: 0, riscada: null, era: null };
  private lastro: Bloco | null = null;
  private gana: Bloco | null = null;
  private meta: { numero: Phaser.GameObjects.Text; de: Phaser.GameObjects.Text; barra: Phaser.GameObjects.Graphics; era: Phaser.GameObjects.Text; total: number } | null = null;

  /** Onde as fichas chegam. */
  alvo(qual: 'lastro' | 'gana'): { x: number; y: number } {
    const b = qual === 'lastro' ? this.lastro! : this.gana!;
    return { x: b.cont.x, y: b.cont.y };
  }

  /** O bloco que cresce quando um canto aumenta a Gana. */
  get blocoDaGana(): Phaser.GameObjects.Container | null {
    return this.gana?.cont ?? null;
  }

  pulsar(cena: Phaser.Scene, qual: 'lastro' | 'gana') {
    const t = (qual === 'lastro' ? this.lastro : this.gana)?.cont;
    if (!t) return;
    t.setScale(1.08);
    cena.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Cubic.easeOut' });
  }

  desenhar(cena: Phaser.Scene, por: <T extends Phaser.GameObjects.GameObject>(o: T) => T, fundo: Phaser.GameObjects.Graphics, d: DadosDoPlacar) {
    const D = PAISAGEM;
    const c = cabecalhoEmPe();
    const tTitulo = por(texto(cena, D ? 20 : 29, D ? 30 : entre(44, 58), d.titulo, D ? 22 : 33, PALETA.papel, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    caber(tTitulo, D ? 276 : LARGURA - 336);
    const pila = D ? { x: 34, y: 74 } : { x: LARGURA - 266, y: entre(44, 58) };
    moeda(fundo, pila.x, pila.y, D ? 14 : 17);
    por(texto(cena, pila.x + (D ? 22 : 27), pila.y, String(d.pila), D ? 26 : 37, PALETA.papel, { fontStyle: 'bold' }).setOrigin(0, 0.5));

    // Os dois montes.
    const [larg, alt, y, xs] = D ? [132, 116, 112, [78, 232]] : [306, c.blocoA, c.blocoY, [182, LARGURA - 182]];
    const bloco = (x: number, nome: string, cor: number, letra: string): Bloco => {
      const cont = por(cena.add.container(x, y + alt / 2));
      const g = cena.add.graphics();
      recorte(g, cor, -larg / 2, -alt / 2, larg, alt);
      const faixa = D ? 30 : Math.round(entre(28, 38));
      g.fillStyle(CORES.tinta).fillRect(-larg / 2 + 6, alt / 2 - faixa - 6, larg - 12, faixa);
      const rotulo = texto(cena, 0, -alt / 2 + (D ? 15 : 17), nome, D ? 19 : LETRA_MIN, letra, { fontStyle: 'bold' });
      const meio = (-alt / 2 + (D ? 28 : 30) + (alt / 2 - faixa - 6)) / 2;
      const numero = texto(cena, 0, meio, '', D ? 42 : entre(46, 68), letra, { fontStyle: 'bold' });
      const velho = texto(cena, 0, meio, '', D ? 22 : 30, letra, { fontStyle: 'bold' });
      const traco = cena.add.graphics();
      const mao = texto(cena, 0, alt / 2 - faixa / 2 - 6, '', D ? 18 : LETRA_MIN, PALETA.papel, { fontStyle: 'bold' });
      cont.add([g, rotulo, numero, velho, traco, mao]);
      return { cont, numero, velho, traco, mao, larg, y: meio };
    };
    this.lastro = bloco(xs[0]!, 'Lastro', CORES.neutro, PALETA.tinta);
    this.gana = bloco(xs[1]!, 'Gana', CORES.colorado, PALETA.papel);
    por(texto(cena, D ? 155 : LARGURA / 2, y + alt / 2, '×', D ? 28 : 40, PALETA.papel, { fontStyle: 'bold' }));

    // A Glória da mesa e a barra da meta.
    const [x0, yN, yB, lb, ab] = D ? [12, 250, 265, 286, 16] : [29, c.yNumero, c.yBarra, 300, c.altBarra];
    const numero = por(texto(cena, x0, yN, '', D ? 30 : 42, PALETA.papel, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    const de = por(texto(cena, x0, yN + (D ? 2 : 4), `de ${d.meta}`, D ? 20 : 26, PALETA.papel).setOrigin(0, 0.5));
    const barra = por(cena.add.graphics());

    // A etiqueta do risco, ao lado (em pé) ou embaixo (deitada) da Glória.
    const caixa = D ? { x: 154, y: 307, l: 286, a: 46 } : { x: LARGURA - 191, y: Math.min((yN + yB + ab) / 2, c.fim - 31), l: 324, a: 56 };
    const era = por(texto(cena, caixa.x, caixa.y, '', D ? 18 : LETRA_MIN, PALETA.papel, { fontStyle: 'bold', align: 'center' }));
    const { perde, seQuiser } = d.risco;
    if (perde >= 0.005) {
      const frase = seQuiser ? `Se quiser e perder:${D ? ' ' : '\n'}−${comVirgula(perde)} de Gana` : `Se perder: −${comVirgula(perde)} de Gana`;
      const t = texto(cena, caixa.x, caixa.y, frase, D ? 19 : LETRA_MIN, PALETA.coloradoEscuro, { fontStyle: 'bold', align: 'center' });
      caber(t, caixa.l - 14);
      const g = por(cena.add.graphics());
      recorte(g, CORES.papel, caixa.x - caixa.l / 2, caixa.y - caixa.a / 2, caixa.l, caixa.a);
      por(t);
    }

    // Tentos do adversário.
    const yT = D ? 342 : c.yTentos;
    const tTentos = por(texto(cena, D ? 12 : 29, yT, `Tentos ${d.adversario}`, D ? 19 : 24, D ? PALETA.cinzaClaro : PALETA.papel).setOrigin(0, 0.5));
    const passo = D ? Math.min(22, 272 / d.alvo) : Math.min(28, 340 / d.alvo);
    if (!D) caber(tTentos, LARGURA - 58 - d.alvo * passo - 14);
    for (let i = 0; i < d.alvo; i++) {
      const x = D ? 21 + i * passo : LARGURA - 38 - (d.alvo - 1 - i) * passo;
      tento(fundo, x, D ? 366 : yT, D ? 9 : 11, i < d.tentosAdv);
    }
    this.meta = { numero, de, barra, era, total: d.meta };
    this.barraEm = { x: x0, y: yB, l: lb, a: ab };
    this.escrever();
  }

  private barraEm = { x: 0, y: 0, l: 0, a: 0 };

  /** Põe nos blocos o que a `vista` diz agora. */
  escrever() {
    const v = this.vista;
    const { lastro, gana, meta } = this;
    if (!lastro?.numero.active || !gana || !meta) return;
    const por = (b: Bloco, valor: string, mao: number, riscada: number | null) => {
      b.numero.setText(valor);
      b.velho.setVisible(riscada !== null);
      b.traco.clear();
      b.mao.setText(`nesta mão ${comSinal(mao)}`);
      caber(b.mao, b.larg - 20);
      if (riscada === null) {
        caber(b.numero, b.larg - 16);
        b.numero.setX(0);
        return;
      }
      b.velho.setText(comVirgula(riscada));
      const vago = 12;
      const k = Math.min(1, (b.larg - 16) / (b.velho.width + vago + b.numero.width));
      b.velho.setScale(k);
      b.numero.setScale(k);
      const total = (b.velho.width + vago + b.numero.width) * k;
      b.velho.setX(-total / 2 + (b.velho.width * k) / 2);
      b.numero.setX(total / 2 - (b.numero.width * k) / 2);
      const meia = (b.velho.width * k) / 2 + 4;
      b.traco.lineStyle(4, CORES.tinta).lineBetween(b.velho.x - meia, b.y + 8, b.velho.x + meia, b.y - 8);
    };
    por(lastro, String(Math.round(v.lastro)), v.maoLastro, null);
    por(gana, comVirgula(v.gana), v.maoGana, v.riscada);
    meta.numero.setText(String(Math.round(v.gloria)));
    meta.de.setX(meta.numero.x + meta.numero.width + 10);
    const b = this.barraEm;
    meta.barra.clear();
    desenharBarra(meta.barra, b.x, b.y, b.l, b.a, v.gloria / meta.total, CORES.colorado);
    meta.era.setText(v.era === null ? '' : `era ${v.era}\n−${v.era - Math.round(v.gloria)} de Glória`);
  }
}

// ---------- Contagem ----------

/** O que a contagem pede emprestado da mesa. */
export interface MesaDaContagem {
  cena: Phaser.Scene;
  layout(): LayoutMesa;
  placar: PlacarDosMontes;
  rapido(): boolean;
  /** Fichas voando de um lugar para outro; devolve em quantos ms a última chega. */
  fichas(de: { x: number; y: number }, para: { x: number; y: number }, n: number, cor: number): number;
  /** Os tiques de um número que sobe. */
  tiques(ms: number, quantos: number, atraso: number): void;
  esperar(ms: number): Promise<void>;
  velocidade(): number;
  /** Mostra de onde veio o ponto (a carta da vaza, o amuleto) e toca o efeito; devolve o lugar, se houver. */
  origem(p: PassoPontuacao): { x: number; y: number } | null;
  quebrar(p: PassoPontuacao): Promise<void> | null;
  afundar(c: Carta): void;
}

interface Destaque {
  titulo: string;
  grande: string;
  colorado: boolean;
}

/** O destaque da causa atual e a lista "Já contado", embaixo das vazas (em pé) ou à direita (deitada). */
class QuadroDaContagem {
  private readonly cont: Phaser.GameObjects.Container;
  private destaque: Destaque | null = null;
  private contados: PassoPontuacao[] = [];
  private readonly refazer = () => this.desenhar();

  constructor(private readonly m: MesaDaContagem, private readonly resumo: ResumoGloria) {
    this.cont = m.cena.add.container(0, 0).setDepth(80);
    m.cena.events.on('tela', this.refazer);
  }

  mostrar(destaque: Destaque | null, contados: PassoPontuacao[]) {
    this.destaque = destaque;
    this.contados = contados;
    this.desenhar();
    const caixa = this.cont.list[0] as Phaser.GameObjects.Container | undefined;
    if (destaque && caixa) {
      caixa.setScale(0.85);
      this.m.cena.tweens.add({ targets: caixa, scale: 1, duration: 180, ease: 'Back.easeOut' });
    }
  }

  private desenhar() {
    const { cena } = this.m;
    this.cont.removeAll(true);
    const D = PAISAGEM;
    const L = this.m.layout();
    const x = D ? 1141 : LARGURA / 2;
    const larg = D ? 262 : LARGURA - 88;
    let y = D ? 30 : Math.round(L.yVazaMinha + L.largVaza * 0.725 + 16);
    const altD = D ? 190 : Math.max(120, Math.min(160, entre(120, 160)));
    const d = this.destaque;
    if (d) {
      const caixa = cena.add.container(x, y + altD / 2);
      const g = cena.add.graphics();
      recorte(g, d.colorado ? CORES.colorado : CORES.tinta, -larg / 2, -altD / 2, larg, altD);
      contorno(g, 3, CORES.papel, -larg / 2, -altD / 2, larg, altD);
      const t = texto(cena, 0, 0, d.titulo, D ? 20 : 27, PALETA.papel, { fontStyle: 'bold', align: 'center', wordWrap: { width: larg - 24 } });
      const n = texto(cena, 0, 0, d.grande, D ? 30 : 46, PALETA.papel, { fontStyle: 'bold', align: 'center', wordWrap: { width: larg - 24 } });
      const k = Math.min(1, (altD - 20) / (t.height + n.height + 4));
      t.setScale(k).setY((-(n.height + 4) * k) / 2);
      n.setScale(k).setY(((t.height + 4) * k) / 2);
      caixa.add([g, t, n]);
      this.cont.add(caixa);
    }
    y += altD + 10;
    const linhas = linhasDaCaderneta({ passos: this.contados, montes: parcial(this.resumo, this.contados) });
    if (!linhas.length) return;
    const passo = D ? 46 : 32;
    const pe = D ? TELA_A - 16 : TELA_A - 14;
    const cabem = Math.max(1, Math.floor((pe - y - 30 - 16) / passo));
    const ultimas = linhas.slice(-cabem);
    const alt = ultimas.length * passo + 16;
    this.cont.add(texto(cena, x, y + 12, 'Já contado', D ? 19 : LETRA_MIN, PALETA.papel, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 5 }));
    y += 30;
    const g = cena.add.graphics();
    recorte(g, CORES.papel, x - larg / 2, y, larg, alt);
    this.cont.add(g);
    ultimas.forEach((l, i) => {
      const yl = y + 8 + i * passo + passo / 2;
      const cor = l.perda ? PALETA.coloradoEscuro : PALETA.tinta;
      const valor = [l.lastro ? `${comSinal(l.lastro)} de Lastro` : '', l.gana ? `${comSinal(l.gana)} de Gana` : ''].filter(Boolean).join(D ? ', ' : ' · ');
      const nome = texto(cena, x - larg / 2 + 12, D ? yl - 11 : yl, l.rotulo, D ? 18 : LETRA_MIN, cor).setOrigin(0, 0.5);
      const v = texto(cena, x + larg / 2 - 12, D ? yl + 11 : yl, valor, D ? 18 : LETRA_MIN, cor, { fontStyle: 'bold' }).setOrigin(1, 0.5);
      caber(v, larg - 24);
      caber(nome, D ? larg - 24 : larg - 36 - v.displayWidth);
      this.cont.add([nome, v]);
    });
  }

  destruir() {
    this.m.cena.events.off('tela', this.refazer);
    this.cont.destroy();
  }
}

/** Os montes como estavam depois de `passos`. */
function parcial(resumo: ResumoGloria, passos: PassoPontuacao[]): NonNullable<ResumoGloria['montes']> {
  const { antes } = resumo.montes!;
  const p = passos.at(-1);
  const depois = p ? { lastro: antes.lastro + p.lastro + GLORIA_POR_TENTO * p.tentos, gana: antes.gana + p.gana - 1 } : antes;
  return { antes, depois, perdida: 0 };
}

/** Quantos quintos da Gana a parada levou (0 se o piso de 1 cortou a conta). */
const niveisDaParada = (perdida: number, cheia: number) => [1, 2, 3].find((n) => Math.abs(parteDaParada(n + 1) - perdida / cheia) < 0.01) ?? 0;

/** Conta a mão subindo nos blocos do topo, passo a passo, e no fim a parada. Devolve quando terminar. */
export async function contarNosMontes(m: MesaDaContagem, resumo: ResumoGloria, tocarPasso: () => void): Promise<() => void> {
  const { cena, placar } = m;
  const montes = resumo.montes!;
  const quadro = new QuadroDaContagem(m, resumo);
  const vista = placar.vista;

  /** Leva os números do topo até os novos valores, quando as fichas chegam. */
  const rolar = (ate: { lastro: number; gana: number }, atraso: number) => {
    const de = { lastro: vista.lastro, gana: vista.gana };
    const dur = m.rapido() ? 80 : 320 * m.velocidade();
    const espera = m.rapido() ? 0 : atraso;
    m.tiques(dur, m.rapido() ? 1 : Math.min(5, Math.ceil(Math.max(Math.abs(ate.lastro - de.lastro), Math.abs(ate.gana - de.gana)))), espera);
    cena.tweens.addCounter({
      from: 0,
      to: 1,
      delay: espera,
      duration: dur,
      ease: 'Cubic.easeOut',
      onStart: () => {
        if (ate.lastro !== de.lastro) placar.pulsar(cena, 'lastro');
        if (ate.gana !== de.gana) placar.pulsar(cena, 'gana');
      },
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 1;
        vista.lastro = de.lastro + (ate.lastro - de.lastro) * t;
        vista.gana = Math.round((de.gana + (ate.gana - de.gana) * t) * (Number.isInteger(ate.gana) ? 10 : 100)) / (Number.isInteger(ate.gana) ? 10 : 100);
        placar.escrever();
      },
      onComplete: () => {
        Object.assign(vista, ate);
        placar.escrever();
      },
    });
  };

  const passos = resumo.passos ?? [];
  let antes = { lastro: 0, gana: 1 };
  for (const [i, p] of passos.entries()) {
    tocarPasso();
    const agora = { lastro: p.lastro + GLORIA_POR_TENTO * p.tentos, gana: p.gana };
    const dl = agora.lastro - antes.lastro;
    const dg = Math.round((agora.gana - antes.gana) * 100) / 100;
    antes = agora;
    const vezes = ['amuleto', 'marca', 'chefe', 'causo'].includes(p.origem) ? (p.texto.match(/×\d+(,\d+)?/g)?.join(' ') ?? '') : '';
    const grande = [dl ? `${comSinal(dl)} de Lastro` : '', dg ? `${comSinal(dg)} de Gana` : ''].filter(Boolean).join('\n') || p.texto;
    const titulo = `${causaDoPasso(p)}${vezes ? ` ${vezes}` : ''}`;
    quadro.mostrar({ titulo, grande, colorado: dg !== 0 || p.origem === 'chefe' }, passos.slice(0, i));
    const L = m.layout();
    const origem = m.origem(p) ?? { x: PAISAGEM ? 1141 : L.centro, y: PAISAGEM ? 120 : L.yVazaMinha + L.largVaza * 0.725 + 70 };
    const quebra = m.quebrar(p);
    if (p.afundou) m.afundar(p.afundou);
    let chegada = 0;
    if (dl) chegada = m.fichas(origem, placar.alvo('lastro'), Math.min(8, Math.max(1, Math.ceil(Math.abs(dl) / 4))), CORES.campo);
    if (dg) chegada = m.fichas(origem, placar.alvo('gana'), Math.min(8, Math.max(2, Math.round(Math.abs(dg) * 4))), CORES.colorado);
    if (dl || dg) {
      vista.maoLastro = agora.lastro;
      vista.maoGana = agora.gana - 1;
      rolar({ lastro: montes.antes.lastro + agora.lastro, gana: Math.round((montes.antes.gana + agora.gana - 1) * 100) / 100 }, chegada);
    }
    await (quebra ?? m.esperar(Math.max(p.afundou ? 1250 : 700, chegada / Math.max(0.5, m.velocidade()) + 350)));
  }

  if (montes.perdida > 0) {
    tocarPasso();
    const cheia = montes.depois.gana + montes.perdida;
    const nivel = niveisDaParada(montes.perdida, cheia);
    // Perto de 1, o monte não desce tudo o que a parada pediria: aí se diz o número.
    const grande = nivel ? `${nivel}/5 da Gana foi embora` : `−${comVirgula(montes.perdida)} de Gana`;
    quadro.mostrar({ titulo: 'Perdeu com truco querido', grande, colorado: true }, passos);
    vista.riscada = Math.round(cheia * 100) / 100;
    vista.gana = montes.depois.gana;
    vista.lastro = montes.depois.lastro;
    vista.maoGana = Math.round((montes.depois.gana - montes.antes.gana) * 100) / 100;
    const era = gloriaDosMontes(montes.antes);
    if (resumo.gloria < 0) {
      vista.era = era;
      vista.gloria = era + resumo.gloria;
    }
    placar.escrever();
    placar.pulsar(cena, 'gana');
    await m.esperar(1700);
  } else await m.esperar(250);
  // Os valores finais, mesmo que um toque tenha cortado alguma rolagem.
  vista.lastro = montes.depois.lastro;
  vista.gana = montes.depois.gana;
  placar.escrever();
  return () => quadro.destruir();
}

// ---------- Caderneta ----------

export interface DadosDaCaderneta {
  titulo: string;
  perdeu: boolean;
  /** Quem marcou tentos, uma linha por lado. */
  pontos: string;
  mao: LeituraDaMao;
  adversario: { do: string };
  meta: number;
  tentosAdv: number;
  alvo: number;
  trucoNormal: boolean;
  continuar: () => void;
}

/** O painel do fim da mão: de onde veio cada ponto dos dois montes. */
export function mostrarCaderneta(cena: Phaser.Scene, resumo: ResumoGloria, d: DadosDaCaderneta): Phaser.GameObjects.Container {
  const D = PAISAGEM;
  const montes = resumo.montes!;
  const { antes, depois } = montes;
  const gloria = gloriaDosMontes(depois);
  const era = gloria - resumo.gloria;
  const passo = D ? 34 : 33;
  const largTexto = 560;

  const tPontos = texto(cena, 0, 0, d.pontos, D ? 19 : LETRA_MIN, PALETA.cinza, { align: D ? 'left' : 'center', wordWrap: { width: largTexto } });
  const blefes = blefesDe(d.mao, 0);
  const sobreCartas = texto(
    cena, 0, 0,
    blefes.length ? `Blefe ${blefes.map((b) => `no ${b}`).join(' e ')}! Com estas cartas dava para ganhar de você` : `Cartas ${d.adversario.do}`,
    D ? 19 : LETRA_MIN, blefes.length ? PALETA.coloradoEscuro : PALETA.cinza,
    { fontStyle: 'bold', align: 'center', wordWrap: { width: D ? 440 : 580 } },
  );
  // Em pé, tudo numa coluna; deitada, a tabela à esquerda e a Glória à direita.
  const fixoTabela = (D ? 64 : 82) + tPontos.height + 34 + 40 + 56;
  const fixoGloria = 176 + 34 + sobreCartas.height + 112 + 108;
  const teto = TELA_A - 28;
  const cabem = Math.max(3, Math.floor((teto - fixoTabela - (D ? 20 : fixoGloria)) / passo));
  const linhas = linhasDaCaderneta(resumo, Math.min(cabem, D ? 11 : 14));
  const altTabela = fixoTabela + linhas.length * passo;
  const alt = D ? Math.max(altTabela + 20, fixoGloria + 40, 560) : altTabela + fixoGloria;
  const larg = D ? Math.min(1180, TELA_L - 80) : LARGURA - 80;
  const { cont, topo, esquerda } = abrirPainel(cena, alt, larg);

  // A tabela.
  const x0 = esquerda + 36;
  const x1 = D ? esquerda + Math.round(larg * 0.55) : esquerda + larg - 36;
  const xT = D ? x0 : LARGURA / 2;
  const ancora = D ? 0 : 0.5;
  let y = topo + (D ? 40 : 52);
  cont.add(cabecalho(cena, xT, y, d.titulo, D ? 40 : 46, d.perdeu ? PALETA.coloradoEscuro : PALETA.tinta).setOrigin(ancora, 0.5));
  y += D ? 26 : 34;
  cont.add(tPontos.setPosition(xT, y).setOrigin(ancora, 0));
  y += tPontos.height + 18;
  const xG = x1;
  const xL = x1 - 112;
  const celula = (x: number, valor: string, tam: number, cor: string, negrito = true) => {
    const t = texto(cena, x, y, valor, tam, cor, { fontStyle: negrito ? 'bold' : 'normal' }).setOrigin(1, 0.5);
    caber(t, 104);
    cont.add(t);
  };
  const linha = (rotulo: string, lastro: string, gana: string, tam: number, cor: string, forte = false) => {
    const t = texto(cena, x0, y, rotulo, tam, cor, { fontStyle: forte ? 'bold' : 'normal' }).setOrigin(0, 0.5);
    caber(t, xL - 112 - x0);
    cont.add(t);
    celula(xL, lastro, tam, cor);
    celula(xG, gana, tam, cor);
  };
  linha('', 'Lastro', 'Gana', D ? 19 : LETRA_MIN, PALETA.cinza);
  y += 34;
  linha('Antes', String(antes.lastro), comVirgula(antes.gana), D ? 24 : 27, PALETA.tinta);
  y += (D ? 38 : 40) - passo / 2;
  for (const l of linhas) {
    y += passo / 2;
    linha(l.rotulo, l.lastro ? comSinal(l.lastro) : '', l.gana ? comSinal(l.gana) : '', D ? 21 : LETRA_MIN + 1, l.perda ? PALETA.coloradoEscuro : PALETA.tinta, l.perda);
    y += passo / 2;
  }
  const g = cena.add.graphics();
  cont.add(g);
  g.fillStyle(CORES.tinta).fillRect(x0, y + 4, x1 - x0, 4);
  y += 34;
  linha('Agora', String(depois.lastro), comVirgula(depois.gana), D ? 28 : 32, PALETA.tinta, true);

  // A Glória.
  const cx = D ? esquerda + Math.round(larg * 0.775) : LARGURA / 2;
  const lg = D ? Math.round(larg * 0.37) : larg - 72;
  if (D) g.fillStyle(CORES.campo).fillRect(x1 + 32, topo + 24, 4, alt - 48);
  y = D ? topo + 46 : y + 56;
  const conta = cabecalho(cena, cx, y, `${depois.lastro} × ${comVirgula(depois.gana)} = ${gloria}`, D ? 44 : 54, PALETA.tinta);
  caber(conta, lg);
  cont.add(conta);
  y += D ? 36 : 40;
  cont.add(texto(cena, cx, y, `de Glória, meta ${d.meta}`, D ? 21 : 26, PALETA.tinta, { fontStyle: 'bold' }));
  y += 22;
  desenharBarra(g, cx - lg / 2, y, lg, 16, gloria / d.meta, CORES.colorado);
  y += 38;
  const mudou = resumo.gloria === 0 ? 'não mudou' : `${comSinal(resumo.gloria)} de Glória`;
  cont.add(texto(cena, cx, y, `Era ${era}: ${mudou}`, LETRA_MIN, resumo.gloria < 0 ? PALETA.coloradoEscuro : PALETA.tinta, { fontStyle: 'bold' }));
  y += 36;
  const tTentos = texto(cena, cx - lg / 2, y, `Tentos ${d.adversario.do}`, D ? 19 : LETRA_MIN, PALETA.cinza).setOrigin(0, 0.5);
  const marcas = Math.min(22, (D ? lg * 0.5 : 300) / d.alvo);
  caber(tTentos, lg - d.alvo * marcas - 12);
  cont.add(tTentos);
  for (let i = 0; i < d.alvo; i++) tento(g, cx + lg / 2 - 8 - (d.alvo - 1 - i) * marcas, y, 8, i < d.tentosAdv, false, CORES.tinta);
  y += 22;
  cont.add(sobreCartas.setPosition(cx, y).setOrigin(0.5, 0));
  y += sobreCartas.height + 58;
  d.mao.cartasIniciais[1].forEach((c, i) => cont.add(criarCarta(cena, c, cx + (i - 1) * 82, y, 68, { trucoNormal: d.trucoNormal })));
  cont.add(criarBotao(cena, cx, topo + alt - 64, 300, 82, 'Continuar', CORES.principal, d.continuar));
  return cont;
}

/** Cobre a tela para o toque acelerar a contagem. */
export const pegaToques = (cena: Phaser.Scene, aoTocar: () => void) => {
  const r = cena.add.rectangle(TELA_L / 2, TELA_A / 2, LARG_FUNDO, TELA_A, CORES.tinta, 0.001).setDepth(79).setInteractive();
  r.on('pointerup', aoTocar);
  return r;
};
