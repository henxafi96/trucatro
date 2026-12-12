import {
  AMULETOS,
  type AmuletoNaCorrida,
  type IdAmuleto,
  IDS_AMULETOS,
  MAX_AMULETOS,
  aplicarAmuletos,
  comparadorComAmuletos,
  definicao,
} from './amuletos';
import { type Aleatorio, type Carta, criarBaralho } from './cartas';
import { BENZIVEIS, type Benzivel, type NiveisBenzedura } from './gloria';
import type { Mao } from './mao';
import { Mesa } from './mesa';

/** Metas de Glória por pago (linhas) e mesa (Peão, Capataz, Patrão). Valores iniciais para testar. */
export const METAS: readonly (readonly [number, number, number])[] = [
  [150, 250, 400],
  [400, 600, 900],
  [800, 1200, 1800],
  [1500, 2200, 3300],
  [2500, 3800, 5500],
  [4000, 6000, 9000],
  [6500, 9500, 14000],
  [10000, 15000, 22000],
];
export const TOTAL_PAGOS = METAS.length;

export type TipoMesa = 'peao' | 'capataz' | 'patrao';
export const TIPOS_MESA: readonly TipoMesa[] = ['peao', 'capataz', 'patrao'];
export const NOME_ADVERSARIO: Record<TipoMesa, string> = { peao: 'Peão', capataz: 'Capataz', patrao: 'Patrão' };

const PREMIO_MESA: Record<TipoMesa, number> = { peao: 3, capataz: 4, patrao: 5 };
export const PILA_INICIAL = 4;
export const PRECO_BENZEDURA = 3;
export const CUSTO_TROCA_BASE = 5;

export type FaseCorrida = 'mesa' | 'recompensa' | 'bolicho' | 'vitoria' | 'derrota';

export type ItemBolicho =
  | { tipo: 'amuleto'; id: IdAmuleto; preco: number; vendido?: boolean }
  | { tipo: 'benzedura'; alvo: Benzivel; preco: number; vendido?: boolean };

export interface Recompensa {
  mesa: number;
  mates: number;
  folga: number;
  juros: number;
  amuletos: number;
  total: number;
}

/** Estado salvo da corrida: só dados simples. */
export interface DadosCorrida {
  versao: 1;
  pago: number;
  mesaIndice: number;
  pila: number;
  amuletos: AmuletoNaCorrida[];
  niveis: NiveisBenzedura;
  baralho: Carta[];
  fase: FaseCorrida;
  oferta: ItemBolicho[];
  trocasNoBolicho: number;
  ultimaRecompensa: Recompensa | null;
  gloriaTotal: number;
  mesasVencidas: number;
}

export class Corrida {
  pago = 1;
  /** 0 = Peão, 1 = Capataz, 2 = Patrão. */
  mesaIndice = 0;
  pila = PILA_INICIAL;
  amuletos: AmuletoNaCorrida[] = [];
  niveis: NiveisBenzedura = {};
  baralho: Carta[] = criarBaralho();
  fase: FaseCorrida = 'mesa';
  oferta: ItemBolicho[] = [];
  trocasNoBolicho = 0;
  ultimaRecompensa: Recompensa | null = null;
  gloriaTotal = 0;
  mesasVencidas = 0;

  private _mesa: Mesa | null = null;
  /** Pila ganho por amuletos durante a mesa atual. */
  private pilaDeAmuletos = 0;

  constructor(private readonly aleatorio: Aleatorio = Math.random) {}

  // ---------- Informações ----------

  get tipoMesa(): TipoMesa {
    return TIPOS_MESA[this.mesaIndice]!;
  }
  get nomeAdversario(): string {
    return NOME_ADVERSARIO[this.tipoMesa];
  }
  get meta(): number {
    return METAS[this.pago - 1]![this.mesaIndice]!;
  }
  get mesa(): Mesa | null {
    return this._mesa;
  }
  get matesPorMesa(): number {
    return 3 + this.amuletos.reduce((s, a) => s + (definicao(a.id).matesExtras ?? 0), 0);
  }
  get revelaCarta(): boolean {
    return this.amuletos.some((a) => definicao(a.id).revelaCarta);
  }
  get custoTroca(): number {
    return CUSTO_TROCA_BASE + this.trocasNoBolicho;
  }

  // ---------- Mesa ----------

  /** Começa (ou recomeça) a mesa atual com os amuletos e benzeduras da corrida. */
  iniciarMesa(): Mesa {
    if (this.fase !== 'mesa') throw new Error('Não é hora de mesa.');
    this.pilaDeAmuletos = 0;
    const amuletos = this.amuletos;
    const tentosAdv = amuletos.map((a) => definicao(a.id).tentosAdversario).filter((f) => !!f);
    this._mesa = new Mesa({
      metaGloria: this.meta,
      niveis: this.niveis,
      baralhoJogador: this.baralho,
      mates: this.matesPorMesa,
      aleatorio: this.aleatorio,
      comparar: comparadorComAmuletos(amuletos),
      tentosAdversarioDaMao: (mao: Mao) => tentosAdv.reduce((t, f) => f!(mao, t), mao.pontos[1]),
      pontuar: (base, ctx) => {
        for (const a of amuletos) this.pilaDeAmuletos += definicao(a.id).pilaPorMao?.(ctx.mao) ?? 0;
        return aplicarAmuletos(base, { ...ctx, amuletos });
      },
    });
    return this._mesa;
  }

  /** Chamar quando a mesa tiver resultado. Paga a recompensa ou encerra a corrida. */
  concluirMesa(): void {
    const mesa = this._mesa;
    if (!mesa || !mesa.resultado) throw new Error('A mesa não terminou.');
    this.gloriaTotal += mesa.gloria;
    this._mesa = null;
    if (mesa.resultado === 'derrota') {
      this.fase = 'derrota';
      return;
    }
    this.mesasVencidas++;
    const r: Recompensa = {
      mesa: PREMIO_MESA[this.tipoMesa],
      mates: mesa.mates,
      folga: Math.floor(Math.max(0, mesa.alvoAdversario - mesa.tentosAdversario) / 3),
      juros: Math.min(5, Math.floor(this.pila / 5)),
      amuletos: this.pilaDeAmuletos,
      total: 0,
    };
    r.total = r.mesa + r.mates + r.folga + r.juros + r.amuletos;
    this.pila += r.total;
    this.ultimaRecompensa = r;
    const ultima = this.pago === TOTAL_PAGOS && this.mesaIndice === TIPOS_MESA.length - 1;
    this.fase = ultima ? 'vitoria' : 'recompensa';
  }

  // ---------- Bolicho ----------

  irAoBolicho(): void {
    if (this.fase !== 'recompensa') throw new Error('Não é hora do Bolicho.');
    this.fase = 'bolicho';
    this.trocasNoBolicho = 0;
    this.gerarOferta();
  }

  private sortear<T>(itens: readonly T[]): T {
    return itens[Math.floor(this.aleatorio() * itens.length)]!;
  }

  private sortearAmuleto(excluir: Set<IdAmuleto>): IdAmuleto | null {
    const r = this.aleatorio();
    const raridade = r < 0.6 ? 'comum' : r < 0.9 ? 'incomum' : 'raro';
    const livres = IDS_AMULETOS.filter((id) => !excluir.has(id));
    if (livres.length === 0) return null;
    const daRaridade = livres.filter((id) => AMULETOS[id].raridade === raridade);
    return this.sortear(daRaridade.length ? daRaridade : livres);
  }

  private gerarOferta(): void {
    const excluir = new Set<IdAmuleto>(this.amuletos.map((a) => a.id));
    const oferta: ItemBolicho[] = [];
    for (let i = 0; i < 2; i++) {
      const id = this.sortearAmuleto(excluir);
      if (!id) break;
      excluir.add(id);
      oferta.push({ tipo: 'amuleto', id, preco: AMULETOS[id].preco });
    }
    const benzidas = new Set<Benzivel>();
    for (let i = 0; i < 2; i++) {
      let alvo = this.sortear(BENZIVEIS);
      for (let t = 0; t < 10 && benzidas.has(alvo); t++) alvo = this.sortear(BENZIVEIS);
      benzidas.add(alvo);
      oferta.push({ tipo: 'benzedura', alvo, preco: PRECO_BENZEDURA });
    }
    this.oferta = oferta;
  }

  podeComprar(i: number): boolean {
    const item = this.oferta[i];
    if (!item || item.vendido || this.fase !== 'bolicho' || this.pila < item.preco) return false;
    if (item.tipo === 'amuleto' && this.amuletos.length >= MAX_AMULETOS) return false;
    return true;
  }

  comprar(i: number): void {
    if (!this.podeComprar(i)) throw new Error('Não dá para comprar isso.');
    const item = this.oferta[i]!;
    this.pila -= item.preco;
    item.vendido = true;
    if (item.tipo === 'amuleto') this.amuletos.push({ id: item.id });
    else this.niveis[item.alvo] = (this.niveis[item.alvo] ?? 1) + 1;
  }

  precoVenda(i: number): number {
    const a = this.amuletos[i];
    return a ? Math.floor(AMULETOS[a.id].preco / 2) : 0;
  }

  vender(i: number): void {
    if (this.fase !== 'bolicho' || !this.amuletos[i]) throw new Error('Não dá para vender isso.');
    this.pila += this.precoVenda(i);
    this.amuletos.splice(i, 1);
  }

  /** Muda a ordem dos amuletos (a ordem importa: são aplicados da esquerda para a direita). */
  moverAmuleto(de: number, para: number): void {
    if (!this.amuletos[de] || para < 0 || para >= this.amuletos.length) return;
    const [a] = this.amuletos.splice(de, 1);
    this.amuletos.splice(para, 0, a!);
  }

  trocarMercadoria(): void {
    if (this.fase !== 'bolicho' || this.pila < this.custoTroca) throw new Error('Pila insuficiente.');
    this.pila -= this.custoTroca;
    this.trocasNoBolicho++;
    this.gerarOferta();
  }

  /** Sai do Bolicho e vai para a próxima mesa. */
  seguir(): void {
    if (this.fase !== 'bolicho') throw new Error('Não está no Bolicho.');
    this.mesaIndice++;
    if (this.mesaIndice >= TIPOS_MESA.length) {
      this.mesaIndice = 0;
      this.pago++;
    }
    this.oferta = [];
    this.fase = 'mesa';
  }

  // ---------- Salvar ----------

  paraDados(): DadosCorrida {
    return structuredClone({
      versao: 1 as const,
      pago: this.pago,
      mesaIndice: this.mesaIndice,
      pila: this.pila,
      amuletos: this.amuletos,
      niveis: this.niveis,
      baralho: this.baralho,
      fase: this.fase,
      oferta: this.oferta,
      trocasNoBolicho: this.trocasNoBolicho,
      ultimaRecompensa: this.ultimaRecompensa,
      gloriaTotal: this.gloriaTotal,
      mesasVencidas: this.mesasVencidas,
    });
  }

  static deDados(d: DadosCorrida, aleatorio: Aleatorio = Math.random): Corrida {
    if (d.versao !== 1) throw new Error('Versão de save desconhecida.');
    const c = new Corrida(aleatorio);
    const dados = structuredClone(d);
    c.pago = dados.pago;
    c.mesaIndice = dados.mesaIndice;
    c.pila = dados.pila;
    c.amuletos = dados.amuletos.filter((a) => a.id in AMULETOS);
    c.niveis = dados.niveis;
    c.baralho = dados.baralho;
    c.fase = dados.fase;
    c.oferta = dados.oferta;
    c.trocasNoBolicho = dados.trocasNoBolicho;
    c.ultimaRecompensa = dados.ultimaRecompensa;
    c.gloriaTotal = dados.gloriaTotal;
    c.mesasVencidas = dados.mesasVencidas;
    return c;
  }
}
