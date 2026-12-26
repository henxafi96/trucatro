import { aleatorioComSemente, type AleatorioSalvavel, aleatorioSalvavel } from './cartas';
import type { IdBaralho } from './baralhos';
import { Corrida, type DadosCorrida, type FaseCorrida } from './corrida';
import type { ResumoGloria } from './gloria';
import type { Acao } from './mao';
import { type Assento, type AssentoJogador, testaDe } from './mao-dupla';
import type { OpcoesMesa } from './mesa';
import { MesaDupla, type UmPorJogador } from './mesa-dupla';

/**
 * Corrida em dupla ou em trio: duas ou três corridas que andam juntas. Cada jogador tem a sua
 * (`Corrida`, com baralho, amuletos, pila e Bolicho próprios) e todos sentam na mesma `MesaDupla`.
 *
 * Feita para um aparelho por jogador, sem servidor: cada um roda este mesmo código. O que acontece na mesa
 * entra só por `lance`, na mesma ordem em todos, e todo sorteio vem da semente; então as
 * cópias ficam iguais trocando só os lances. No Bolicho cada um mexe na própria corrida e, ao
 * terminar, manda o estado dela aos outros (`dadosDe` / `receberCorrida`).
 */
export type LanceDupla =
  | { tipo: 'sentar' }
  /** Todos pulam a mesa (Peão ou Capataz) e cada um escolhe a sua prenda. */
  | { tipo: 'pular' }
  | { tipo: 'dar' }
  /** Joga a carta `k` da mão. Vai o índice, e não a carta, porque o baralho pode ter cartas repetidas. */
  | { tipo: 'jogar'; lugar: Assento; k: number }
  | { tipo: 'falar'; lugar: Assento; acao: Exclude<Acao, { tipo: 'jogar' }> }
  | { tipo: 'mate'; lugar: AssentoJogador; cartas: number[] }
  | { tipo: 'causo'; lugar: AssentoJogador; i: number; cartas: number[] }
  /** Joga fora um causo sem usar. */
  | { tipo: 'descartar'; lugar: AssentoJogador; i: number }
  | { tipo: 'encerrar' }
  | { tipo: 'concluir' };

/** O que um lance devolve para a tela mostrar. */
export type RespostaDoLance = { texto?: string; resumos?: UmPorJogador<ResumoGloria> };

export interface DadosDeUm {
  corrida: DadosCorrida;
  sorteio: number;
}
export interface DadosDupla {
  versao: 1;
  semente: number;
  /** Quantas mesas já começaram, acabaram ou foram puladas antes dos lances abaixo. */
  etapa: number;
  /** As corridas de cada um como estavam antes de sentar à mesa. */
  jogadores: UmPorJogador<DadosDeUm>;
  /** Lances da mesa em andamento, para refazê-la. */
  lances: LanceDupla[];
}

const indiceDe = (lugar: AssentoJogador) => lugar / 2;
/** Separa o sorteio de cada jogador: a loja de um não muda a do outro. */
const SAL_DO_JOGADOR = [0x1f83d9ab, 0x5be0cd19, 0x3c6ef372];

export class CorridaDupla {
  readonly corridas: UmPorJogador<Corrida>;
  private sorteios: AleatorioSalvavel[];
  private _mesa: MesaDupla | null = null;
  /** Estado das corridas ao sentar à mesa atual e os lances desde então. */
  private antesDaMesa: UmPorJogador<DadosDeUm> | null = null;
  private lances: LanceDupla[] = [];
  private _etapa = 0;

  constructor(
    readonly semente: number,
    baralhos: UmPorJogador<IdBaralho> = ['normal', 'normal'],
  ) {
    this.sorteios = baralhos.map((_, i) => aleatorioSalvavel(semente ^ SAL_DO_JOGADOR[i]!));
    this.corridas = baralhos.map((b, i) => new Corrida(this.sorteios[i]!, b)) as UmPorJogador<Corrida>;
    for (const c of this.corridas) {
      c.chefes = [...this.corridas[0].chefes];
      c.pessoas = this.pessoas;
    }
  }

  get pessoas(): 2 | 3 {
    return this.corridas.length;
  }
  /** Os lugares dos jogadores na roda. */
  get lugares(): AssentoJogador[] {
    return this.corridas.map((_, i) => (i * 2) as AssentoJogador);
  }
  get mesa(): MesaDupla | null {
    return this._mesa;
  }
  /** A corrida de um jogador. Ao sentar à mesa ela é refeita: não guarde a referência. */
  corridaDe(lugar: AssentoJogador): Corrida {
    const c = this.corridas[indiceDe(lugar)];
    if (!c) throw new Error(`Não há jogador no lugar ${lugar}.`);
    return c;
  }
  /** Sobe a cada mesa que começa, acaba ou é pulada: diz se os aparelhos estão no mesmo ponto. */
  get etapa(): number {
    return this._etapa;
  }
  /** Quantos lances a mesa em andamento já teve. */
  get quantosLances(): number {
    return this.lances.length;
  }
  /**
   * Quantos lances já mexeram com o lugar `a` nesta mesa. Na testa, os dos outros duelos não
   * contam: um pedido continua valendo se só eles andaram.
   */
  lancesDe(a: Assento): number {
    if (!this._mesa?.testaAtual) return this.lances.length;
    return this.lances.filter((l) => !('lugar' in l) || l.lugar === a || l.lugar === testaDe(a)).length;
  }
  /** Todos estão no mesmo ponto do caminho e prontos para sentar. */
  get prontos(): boolean {
    const a = this.corridas[0];
    return !this._mesa && this.corridas.every((c) => c.fase === 'mesa' && c.pago === a.pago && c.mesaIndice === a.mesaIndice);
  }
  /** Fim da corrida, igual para todos. */
  get fim(): Extract<FaseCorrida, 'vitoria' | 'derrota'> | null {
    const f = this.corridas[0].fase;
    return f === 'vitoria' || f === 'derrota' ? f : null;
  }

  /** Executa um lance. Lance fora de hora ou do lugar errado dá erro e não muda nada. */
  lance(l: LanceDupla): RespostaDoLance {
    const resposta = this.executar(l);
    if (this._mesa) this.lances.push(l);
    if (l.tipo === 'sentar' || l.tipo === 'pular' || l.tipo === 'concluir') this._etapa++;
    return resposta;
  }

  private executar(l: LanceDupla): RespostaDoLance {
    if (l.tipo === 'sentar') {
      if (!this.prontos) throw new Error('A dupla ainda não está pronta para a mesa.');
      const antes = this.dadosDeTodos();
      // Refaz as corridas a partir dos dados: num aparelho a corrida é a original e no outro
      // é uma cópia recebida, e as cartas precisam ser as mesmas peças, na mesma ordem.
      const copia = JSON.parse(JSON.stringify(antes)) as DadosDeUm[];
      for (const [i, l] of this.lugares.entries()) this.receberCorrida(l, copia[i]!);
      this.antesDaMesa = antes;
      this.lances = [];
      const a = this.corridas[0];
      const sorteio = aleatorioComSemente(this.semente + Math.imul(a.pago * 3 + a.mesaIndice, 0x9e3779b1));
      this._mesa = new MesaDupla({ jogadores: this.corridas.map((c) => c.opcoesDaMesa()) as UmPorJogador<OpcoesMesa>, aleatorio: sorteio });
      for (const [i, c] of this.corridas.entries()) c.sentar(this._mesa.lugares[i]!);
      return {};
    }
    if (l.tipo === 'pular') {
      if (!this.prontos || !this.corridas.every((c) => c.podePular)) throw new Error('A dupla não pode pular esta mesa agora.');
      for (const c of this.corridas) c.pularMesa();
      return {};
    }
    if ((l.tipo === 'mate' || l.tipo === 'causo' || l.tipo === 'descartar') && !this.lugares.includes(l.lugar)) throw new Error('Só os jogadores usam mates e causos.');
    const mesa = this._mesa;
    if (!mesa) throw new Error('A dupla não está na mesa.');
    switch (l.tipo) {
      case 'dar':
        mesa.dar();
        return {};
      case 'jogar': {
        const carta = mesa.cartasNaMao(l.lugar)[l.k];
        if (!carta) throw new Error('Essa carta não está na mão.');
        mesa.aplicar(l.lugar, { tipo: 'jogar', carta });
        return {};
      }
      case 'falar':
        mesa.aplicar(l.lugar, l.acao);
        return {};
      case 'mate': {
        const lugar = mesa.lugares[indiceDe(l.lugar)]!;
        const cartas = l.cartas.map((k) => lugar.maoAtual?.cartasNaMao(0)[k]);
        if (cartas.some((c) => !c) || new Set(l.cartas).size !== l.cartas.length) throw new Error('Carta para trocar não está na mão.');
        lugar.trocarCartas(cartas.map((c) => c!));
        return {};
      }
      case 'causo':
        return { texto: this.corridaDe(l.lugar).usarCauso(l.i, l.cartas) };
      case 'descartar':
        return { texto: this.corridaDe(l.lugar).descartarCauso(l.i) };
      case 'encerrar':
        return { resumos: mesa.encerrarMao() };
      case 'concluir':
        if (!mesa.resultado) throw new Error('A mesa não terminou.');
        for (const c of this.corridas) c.concluirMesa();
        this._mesa = null;
        this.antesDaMesa = null;
        this.lances = [];
        return {};
    }
  }

  // ---------- Troca de estado e save ----------

  /** A corrida de um jogador, para mandar aos outros aparelhos (fora da mesa). */
  dadosDe(lugar: AssentoJogador): DadosDeUm {
    const i = indiceDe(lugar);
    return { corrida: this.corridas[i]!.paraDados(), sorteio: this.sorteios[i]!.estado };
  }
  private dadosDeTodos(): UmPorJogador<DadosDeUm> {
    return this.lugares.map((l) => this.dadosDe(l)) as UmPorJogador<DadosDeUm>;
  }
  /** Recebe a corrida de um parceiro, como ele a deixou ao sair do Bolicho. */
  receberCorrida(lugar: AssentoJogador, d: DadosDeUm): void {
    if (this._mesa) throw new Error('Com a mesa em andamento, a corrida só muda por lances.');
    const i = indiceDe(lugar);
    this.sorteios[i] = aleatorioSalvavel(d.sorteio);
    const c = Corrida.deDados(d.corrida, this.sorteios[i]);
    c.pessoas = this.pessoas;
    this.corridas[i] = c;
  }

  paraDados(): DadosDupla {
    return structuredClone({
      versao: 1 as const,
      semente: this.semente,
      etapa: this._mesa ? this._etapa - 1 : this._etapa,
      jogadores: this.antesDaMesa ?? this.dadosDeTodos(),
      lances: this.lances,
    });
  }
  static deDados(d: DadosDupla): CorridaDupla {
    if (d.versao !== 1) throw new Error('Versão de save desconhecida.');
    const c = new CorridaDupla(d.semente, d.jogadores.map(() => 'normal') as UmPorJogador<IdBaralho>);
    for (const [i, l] of c.lugares.entries()) c.receberCorrida(l, d.jogadores[i]!);
    c._etapa = d.etapa;
    for (const l of d.lances) c.lance(l);
    return c;
  }
}
