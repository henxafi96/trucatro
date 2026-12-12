import { type Aleatorio, type Carta, criarBaralho, embaralhar } from './cartas';
import { type Jogador, Mao, outro } from './mao';

export interface OpcoesPartida {
  /** Tentos para vencer. O Trucatro usa 12 no 1 contra 1. */
  alvo?: number;
  /** Quem é mão na primeira mão. */
  primeiroMao?: Jogador;
  aleatorio?: Aleatorio;
}

/** Partida clássica de truco: mãos sucessivas até alguém chegar ao alvo de tentos. */
export class Partida {
  readonly alvo: number;
  readonly placar: [number, number] = [0, 0];
  private proximoMao: Jogador;
  private readonly aleatorio: Aleatorio;
  private _maoAtual: Mao | null = null;
  readonly historico: Mao[] = [];

  constructor(opcoes: OpcoesPartida = {}) {
    this.alvo = opcoes.alvo ?? 12;
    this.proximoMao = opcoes.primeiroMao ?? 0;
    this.aleatorio = opcoes.aleatorio ?? Math.random;
  }

  get maoAtual(): Mao | null {
    return this._maoAtual;
  }

  get vencedor(): Jogador | null {
    if (this.placar[0] >= this.alvo) return 0;
    if (this.placar[1] >= this.alvo) return 1;
    return null;
  }

  get terminada(): boolean {
    return this.vencedor !== null;
  }

  /** Quanto vale a falta envido agora: o que falta para o líder fechar. */
  valorFalta(): number {
    return Math.max(1, this.alvo - Math.max(...this.placar));
  }

  /** Dá as cartas e começa uma nova mão. `cartas` permite forçar a distribuição (testes). */
  novaMao(cartas?: [Carta[], Carta[]]): Mao {
    if (this.terminada) throw new Error('A partida já terminou.');
    if (this._maoAtual && !this._maoAtual.terminada) throw new Error('A mão atual não terminou.');
    let distribuicao = cartas;
    if (!distribuicao) {
      const baralho = embaralhar(criarBaralho(), this.aleatorio);
      distribuicao = [baralho.slice(0, 3), baralho.slice(3, 6)];
    }
    const mao = new Mao({
      cartas: distribuicao,
      mao: this.proximoMao,
      valorFalta: () => this.valorFalta(),
      deveEncerrar: (p) => this.placar[0] + p[0] >= this.alvo || this.placar[1] + p[1] >= this.alvo,
    });
    this._maoAtual = mao;
    this.proximoMao = outro(this.proximoMao);
    return mao;
  }

  /** Soma os pontos da mão terminada ao placar. */
  encerrarMao(): void {
    const mao = this._maoAtual;
    if (!mao || !mao.terminada) throw new Error('Não há mão terminada para encerrar.');
    this.placar[0] += mao.pontos[0];
    this.placar[1] += mao.pontos[1];
    this.historico.push(mao);
    this._maoAtual = null;
  }
}
