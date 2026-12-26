import { aleatorioComSemente } from './cartas';
import { type Acao, type Jogador, type Mao } from './mao';
import { Partida } from './partida';

/** Tudo o que define uma luta: com a mesma semente e os mesmos lances, dá sempre a mesma partida. */
export interface DadosLuta {
  semente: number;
  alvo: number;
  lances: Acao[];
}

/**
 * Uma luta do modo versus: uma partida de truco normal, sem amuletos nem Glória, que pode ser
 * salva, refeita e jogada em dois aparelhos ao mesmo tempo, trocando só os lances.
 * As cartas das próximas mãos já saem decididas da semente.
 */
export class Luta {
  readonly semente: number;
  readonly partida: Partida;
  private readonly _lances: Acao[] = [];
  private _mao: Mao;

  constructor(semente: number, alvo = 12) {
    this.semente = semente >>> 0;
    this.partida = new Partida({
      alvo,
      primeiroMao: (this.semente & 1) as Jogador,
      aleatorio: aleatorioComSemente(this.semente),
    });
    this._mao = this.partida.novaMao();
  }

  static deDados(d: DadosLuta): Luta {
    const l = new Luta(d.semente, d.alvo);
    for (const a of d.lances) l.aplicar(a);
    return l;
  }

  paraDados(): DadosLuta {
    return { semente: this.semente, alvo: this.partida.alvo, lances: [...this._lances] };
  }

  get lances(): readonly Acao[] {
    return this._lances;
  }
  /** A mão em jogo ou, entre uma mão e outra, a que acabou de terminar. */
  get mao(): Mao {
    return this._mao;
  }
  /** Tentos de cada um, contando a mão em jogo. */
  get placar(): [number, number] {
    const p = this.partida.placar;
    if (this.partida.maoAtual !== this._mao) return [p[0], p[1]];
    return [p[0] + this._mao.pontos[0], p[1] + this._mao.pontos[1]];
  }
  get vencedor(): Jogador | null {
    return this.partida.vencedor;
  }

  /** Dá as cartas da próxima mão. Só entre uma mão e outra, com a luta em aberto. */
  proximaMao(): Mao {
    if (!this._mao.terminada) throw new Error('A mão ainda não terminou.');
    return (this._mao = this.partida.novaMao());
  }

  /** Joga por quem está na vez. Se a mão anterior terminou, dá as cartas antes. */
  aplicar(acao: Acao): void {
    if (this.vencedor !== null) throw new Error('A luta já terminou.');
    if (this._mao.terminada) this.proximaMao();
    this._mao.aplicar(acao);
    this._lances.push(acao);
    if (this._mao.terminada) this.partida.encerrarMao();
  }
}
