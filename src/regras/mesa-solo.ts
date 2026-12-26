import { type Aleatorio, type Carta, aleatorioComSemente } from './cartas';
import { Corrida, type DadosCorrida, siglaCarta } from './corrida';
import type { ResumoGloria } from './gloria';
import { type Acao, type Mao, indiceDaCarta } from './mao';
import type { Mesa } from './mesa';

/**
 * Tudo o que acontece numa mesa. As cartas vão pela posição na mão: com cartas repetidas, o
 * número e o naipe não dizem qual delas foi (as marcas podem ser diferentes).
 */
export type LanceDaMesa =
  | { tipo: 'dar' }
  | { tipo: 'jogar'; k: number }
  | { tipo: 'falar'; acao: Exclude<Acao, { tipo: 'jogar' }> }
  | { tipo: 'trocar'; ks: number[] }
  | { tipo: 'causo'; i: number; ks: number[] }
  | { tipo: 'descartar'; i: number }
  | { tipo: 'encerrar' }
  /** Ferramenta de teste. */
  | { tipo: 'pila'; valor: number };

/** A mesa em andamento, salva junto com a corrida como ela estava ao sentar. */
export interface DadosMesaSolo {
  semente: number;
  lances: LanceDaMesa[];
  /** Como a mesa estava ao salvar, para saber se refazer os lances deu no mesmo lugar. */
  conferencia: string;
}

/**
 * A mesa de 1 contra 1 contra a máquina, que pode ser fechada no meio e continuar de onde parou.
 * Guarda a corrida como estava ao sentar, a semente dos sorteios e os lances: refazer os mesmos
 * lances dá sempre a mesma mesa. Tudo o que mexe na mesa tem que passar por aqui.
 */
export class MesaSolo {
  readonly mesa: Mesa;
  private readonly inicio: DadosCorrida;
  private readonly lances: LanceDaMesa[] = [];

  constructor(
    readonly corrida: Corrida,
    readonly semente: number,
  ) {
    this.inicio = corrida.paraDados();
    this.mesa = corrida.iniciarMesa(semente);
  }

  /** Refaz a mesa salva. `null` se não há mesa ou se as regras mudaram desde então (aí a mesa recomeça). */
  static deDados(d: DadosCorrida): MesaSolo | null {
    if (!d.mesa) return null;
    try {
      const m = new MesaSolo(Corrida.deDados(d), d.mesa.semente);
      for (const l of d.mesa.lances) m.fazer(l);
      return m.conferencia() === d.mesa.conferencia ? m : null;
    } catch {
      return null;
    }
  }

  paraDados(): DadosCorrida {
    return { ...this.inicio, mesa: { semente: this.semente, lances: [...this.lances], conferencia: this.conferencia() } };
  }

  /** Sorteio do adversário para o próximo lance: fechar e abrir o jogo não faz ele mudar de ideia. */
  sorteioDoBot(): Aleatorio {
    return aleatorioComSemente(this.semente ^ Math.imul(this.lances.length + 1, 0x9e3779b1));
  }

  darCartas(): Mao {
    this.fazer({ tipo: 'dar' });
    return this.mao;
  }

  /** Joga por quem está na vez. */
  aplicar(acao: Acao): void {
    if (acao.tipo !== 'jogar') return void this.fazer({ tipo: 'falar', acao });
    this.fazer({ tipo: 'jogar', k: indiceDaCarta(this.mao.cartasNaMao(this.mao.quemDecide), acao.carta) });
  }

  trocarCartas(sai: readonly Carta[]): void {
    const minhas = this.mao.cartasNaMao(0);
    this.fazer({ tipo: 'trocar', ks: sai.map((c) => indiceDaCarta(minhas, c)) });
  }

  usarCauso(i: number, ks: readonly number[]): string {
    return this.fazer({ tipo: 'causo', i, ks: [...ks] }) as string;
  }

  descartarCauso(i: number): string {
    return this.fazer({ tipo: 'descartar', i }) as string;
  }

  encerrarMao(): ResumoGloria {
    this.fazer({ tipo: 'encerrar' });
    return this.mesa.historico.at(-1)!.gloria;
  }

  ganharPila(valor: number): void {
    this.fazer({ tipo: 'pila', valor });
  }

  /** A mão em andamento, com tudo o que quem joga precisa (e não só o que a tela lê). */
  get mao(): Mao {
    const m = this.mesa.maoAtual;
    if (!m) throw new Error('Não há mão em andamento.');
    return m as Mao;
  }

  private fazer(l: LanceDaMesa): string | void {
    const saida = this.executar(l);
    this.lances.push(l);
    return saida;
  }

  private executar(l: LanceDaMesa): string | void {
    const cartas = (ks: readonly number[], j: 0 | 1 = 0) =>
      ks.map((k) => {
        const c = this.mao.cartasNaMao(j)[k];
        if (!c) throw new Error('Carta que não está na mão.');
        return c;
      });
    switch (l.tipo) {
      case 'dar':
        this.mesa.novaMao();
        return;
      case 'jogar':
        return this.mao.aplicar({ tipo: 'jogar', carta: cartas([l.k], this.mao.quemDecide)[0]! });
      case 'falar':
        return this.mao.aplicar(l.acao);
      case 'trocar':
        this.mesa.trocarCartas(cartas(l.ks));
        return;
      case 'causo':
        return this.corrida.usarCauso(l.i, l.ks);
      case 'descartar':
        return this.corrida.descartarCauso(l.i);
      case 'encerrar':
        this.mesa.encerrarMao();
        return;
      case 'pila':
        this.corrida.pila += l.valor;
        return;
    }
  }

  private conferencia(): string {
    const { mesa, corrida } = this;
    const m = mesa.maoAtual;
    const mao = m ? [m.cartasIniciais.flat().map(siglaCarta).join(' '), m.eventos.length, m.pontos.join('x'), m.terminada] : [];
    return [mesa.gloria, mesa.metaGloria, mesa.tentosAdversario, mesa.alvoAdversario, mesa.mates, corrida.pila, corrida.baralho.length, ...mao].join('|');
  }
}
