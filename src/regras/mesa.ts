import { type Aleatorio, type Carta, criarBaralho, embaralhar } from './cartas';
import { type NiveisBenzedura, type ResumoGloria, calcularGloria } from './gloria';
import { type Jogador, Mao, outro } from './mao';

/**
 * Uma mesa do Trucatro: o jogador (0) precisa juntar `metaGloria` antes que o
 * adversário (1) marque `alvoAdversario` tentos. Os tentos do jogador viram Glória;
 * os do adversário vão direto para o placar dele, sem multiplicador.
 */
export interface OpcoesMesa {
  metaGloria: number;
  /** Tentos que o adversário precisa para vencer a mesa. Padrão 12. */
  alvoAdversario?: number;
  niveis?: NiveisBenzedura;
  /** Quem é mão na primeira mão. Padrão: o jogador. */
  primeiroMao?: Jogador;
  aleatorio?: Aleatorio;
}

export type ResultadoMesa = 'vitoria' | 'derrota' | null;

export class Mesa {
  readonly metaGloria: number;
  readonly alvoAdversario: number;
  gloria = 0;
  tentosAdversario = 0;
  readonly historico: { mao: Mao; gloria: ResumoGloria }[] = [];
  niveis: NiveisBenzedura;

  private proximoMao: Jogador;
  private readonly aleatorio: Aleatorio;
  private _maoAtual: Mao | null = null;

  constructor(opcoes: OpcoesMesa) {
    this.metaGloria = opcoes.metaGloria;
    this.alvoAdversario = opcoes.alvoAdversario ?? 12;
    this.niveis = opcoes.niveis ?? {};
    this.proximoMao = opcoes.primeiroMao ?? 0;
    this.aleatorio = opcoes.aleatorio ?? Math.random;
  }

  get maoAtual(): Mao | null {
    return this._maoAtual;
  }

  get resultado(): ResultadoMesa {
    if (this.gloria >= this.metaGloria) return 'vitoria';
    if (this.tentosAdversario >= this.alvoAdversario) return 'derrota';
    return null;
  }

  /** Falta envido na mesa: o que falta para o adversário fechar o placar dele. */
  valorFalta(): number {
    return Math.max(1, this.alvoAdversario - this.tentosAdversario);
  }

  novaMao(cartas?: [Carta[], Carta[]]): Mao {
    if (this.resultado) throw new Error('A mesa já terminou.');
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
      deveEncerrar: (p) => this.tentosAdversario + p[1] >= this.alvoAdversario,
    });
    this._maoAtual = mao;
    this.proximoMao = outro(this.proximoMao);
    return mao;
  }

  /** Fecha a mão: converte os tentos do jogador em Glória e soma os do adversário. */
  encerrarMao(): ResumoGloria {
    const mao = this._maoAtual;
    if (!mao || !mao.terminada) throw new Error('Não há mão terminada para encerrar.');
    const resumo = calcularGloria(mao, 0, this.niveis);
    this.gloria += resumo.gloria;
    this.tentosAdversario += mao.pontos[1];
    this.historico.push({ mao, gloria: resumo });
    this._maoAtual = null;
    return resumo;
  }
}
