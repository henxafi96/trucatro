import { type Aleatorio, type Carta, aleatorioComSemente, criarBaralho, embaralhar } from './cartas';
import { type Acao, type Evento, type Jogador, Mao } from './mao';
import { type Assento, MaoDupla, type PorAssento, type Roda, assentosDe, equipeDe, proximoAssento, rodaDesde, testaDe } from './mao-dupla';
import { FALTA_NA_TESTA, Testa } from './testa';

/** Até quantos tentos vai a luta (decisão do dono): 24 em duplas, 36 em trios, com testa até os 18. */
export const ALVO_DAS_EQUIPES: Record<Roda, number> = { 4: 24, 6: 36 };

export interface LanceDeEquipe {
  lugar: Assento;
  acao: Acao;
}

/** Com a mesma semente e os mesmos lances, na mesma ordem, dá sempre a mesma luta. */
export interface DadosLutaEquipes {
  semente: number;
  n: Roda;
  alvo: number;
  lances: LanceDeEquipe[];
}

/**
 * Uma luta do versus entre duas equipes de pessoas: truco normal, sem Glória nem amuletos, com um
 * baralho só para todos. Os lugares pares são a equipe 0 e os ímpares a equipe 1.
 *
 * Com quatro lugares, toda mão é a de todos. Com seis, a luta abre com a testa (três duelos ao mesmo
 * tempo) e alterna com a mão de seis até uma das equipes chegar à metade do placar. Na testa os
 * duelos não esperam um pelo outro, então a ordem dos lances precisa ser a mesma em todos os aparelhos.
 */
export class LutaEquipes {
  readonly semente: number;
  /** Tentos das mãos já fechadas. */
  readonly placar: [number, number] = [0, 0];
  readonly historico: (MaoDupla | Testa)[] = [];
  private readonly aleatorio: Aleatorio;
  private readonly _lances: LanceDeEquipe[] = [];
  private proximoMao: Assento;
  private _mao: MaoDupla | Testa;

  constructor(
    semente: number,
    readonly n: Roda,
    readonly alvo = ALVO_DAS_EQUIPES[n],
  ) {
    this.semente = semente >>> 0;
    this.aleatorio = aleatorioComSemente(this.semente);
    this.proximoMao = (this.semente % n) as Assento;
    this._mao = this.dar();
  }

  static deDados(d: DadosLutaEquipes): LutaEquipes {
    const l = new LutaEquipes(d.semente, d.n, d.alvo);
    for (const { lugar, acao } of d.lances) l.aplicar(lugar, acao);
    return l;
  }
  paraDados(): DadosLutaEquipes {
    return { semente: this.semente, n: this.n, alvo: this.alvo, lances: [...this._lances] };
  }

  get lances(): readonly LanceDeEquipe[] {
    return this._lances;
  }
  /** A mão (ou a testa) em jogo ou, entre uma e outra, a que acabou de terminar. */
  get mao(): MaoDupla | Testa {
    return this._mao;
  }
  private get fechada(): boolean {
    return this.historico[this.historico.length - 1] === this._mao;
  }
  /** Tentos de cada equipe, contando a mão em jogo. */
  get placarAoVivo(): [number, number] {
    if (this.fechada) return [...this.placar];
    const [a, b] = this._mao.pontos;
    return [this.placar[0] + a, this.placar[1] + b];
  }
  get vencedor(): Jogador | null {
    return this.placar[0] >= this.alvo ? 0 : this.placar[1] >= this.alvo ? 1 : null;
  }

  /** Quem pode agir agora. Vazio entre as mãos. */
  get decidem(): Assento[] {
    return this._mao.terminada ? [] : this._mao.decidem;
  }
  acoesValidas(a: Assento): Acao[] {
    return this._mao.acoesValidas(a);
  }
  ehValida(a: Assento, acao: Acao): boolean {
    const m = this._mao;
    if (!this.decidem.includes(a)) return false;
    return m instanceof Testa ? m.dueloDe(a).ehValida(acao) : m.ehValida(a, acao);
  }
  /** O que já aconteceu onde o lugar `a` joga: a mão de todos ou só o duelo dele. */
  eventosDe(a: Assento): readonly Evento[] {
    const m = this._mao;
    return m instanceof Testa ? m.dueloDe(a).eventos : m.eventos;
  }
  /**
   * Em que ponto da luta o lugar `a` está. Muda a cada lance que mexe com ele, e não com os lances
   * dos outros duelos da testa. Entre duas mãos já é o começo da próxima.
   */
  momentoDe(a: Assento): string {
    return `${this.historico.length}:${this.fechada ? 0 : this.eventosDe(a).length}`;
  }

  /** Dá as cartas da próxima mão. Só entre uma mão e outra, com a luta em aberto. */
  proximaMao(): MaoDupla | Testa {
    if (!this.fechada) throw new Error('A mão ainda não terminou.');
    if (this.vencedor !== null) throw new Error('A luta já terminou.');
    return (this._mao = this.dar());
  }

  /** O lugar `a` age. Se a mão anterior terminou, dá as cartas antes. */
  aplicar(lugar: Assento, acao: Acao): void {
    if (this.vencedor !== null) throw new Error('A luta já terminou.');
    if (this.fechada) this.proximaMao();
    this._mao.aplicar(lugar, acao);
    this._lances.push({ lugar, acao });
    if (!this._mao.terminada) return;
    const [a, b] = this._mao.pontos;
    this.placar[0] += a;
    this.placar[1] += b;
    this.historico.push(this._mao);
  }

  // ---------- Por dentro ----------

  private get vezDaTesta(): boolean {
    const ultima = this.historico[this.historico.length - 1];
    return this.faseDaTesta && !(ultima instanceof Testa);
  }
  /** Em trio, enquanto nenhuma equipe chegou à metade do placar. */
  private get faseDaTesta(): boolean {
    return this.n === 6 && Math.max(...this.placar) < this.alvo / 2;
  }
  /**
   * A falta fora da testa: o que falta para quem está na frente fechar a luta. Em trio, enquanto
   * ainda há testa, o que falta para fechar os 18 (decisão do dono).
   */
  private get falta(): number {
    return (this.faseDaTesta ? this.alvo / 2 : this.alvo) - Math.max(...this.placar);
  }

  private dar(): MaoDupla | Testa {
    const baralho = embaralhar(criarBaralho(), this.aleatorio);
    const cartas = assentosDe(this.n).map((a) => baralho.slice(a * 3, a * 3 + 3)) as PorAssento<Carta[]>;
    const mao = this.proximoMao;
    this.proximoMao = proximoAssento(mao, this.n);
    return this.vezDaTesta ? this.darTesta(cartas, mao) : this.darMao(cartas, mao);
  }

  private chegouAoAlvo([a, b]: readonly [number, number]): boolean {
    return this.placar[0] + a >= this.alvo || this.placar[1] + b >= this.alvo;
  }

  private darMao(cartas: PorAssento<Carta[]>, mao: Assento): MaoDupla {
    return new MaoDupla({
      cartas,
      mao,
      valorFalta: () => Math.max(1, this.falta),
      deveEncerrar: (m) => this.chegouAoAlvo(m.pontos),
    });
  }

  /** Em cada duelo é mão quem vem antes na roda, a partir do mão da vez. */
  private darTesta(cartas: PorAssento<Carta[]>, mao: Assento): Testa {
    const roda = rodaDesde(mao, this.n);
    // Os tentos dos três duelos somam: quem fecha o placar acaba com a testa inteira.
    const acabou = () => this.chegouAoAlvo(testa.pontos);
    const testa: Testa = new Testa(
      assentosDe(this.n)
        .filter((a) => equipeDe(a) === 0)
        .map(
          (a) =>
            new Mao({
              cartas: [cartas[a], cartas[testaDe(a)]],
              mao: roda.indexOf(a) < roda.indexOf(testaDe(a)) ? 0 : 1,
              valorFalta: () => FALTA_NA_TESTA,
              valorResto: () => FALTA_NA_TESTA,
              deveEncerrar: acabou,
            }),
        ),
      acabou,
    );
    return testa;
  }
}
