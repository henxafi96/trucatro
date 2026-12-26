import { aleatorioComSemente, type AleatorioSalvavel, aleatorioSalvavel } from './cartas';
import type { IdBaralho } from './baralhos';
import { Corrida, type DadosCorrida, type FaseCorrida } from './corrida';
import type { ResumoGloria } from './gloria';
import type { Acao } from './mao';
import type { Assento, AssentoJogador } from './mao-dupla';
import { MesaDupla } from './mesa-dupla';

/**
 * Corrida em dupla: duas corridas que andam juntas. Cada jogador tem a sua (`Corrida`, com
 * baralho, amuletos, pila e Bolicho próprios) e os dois sentam na mesma `MesaDupla`.
 *
 * Feita para dois aparelhos sem servidor: cada um roda este mesmo código. O que acontece na mesa
 * entra só por `lance`, na mesma ordem nos dois, e todo sorteio vem da semente; então as duas
 * cópias ficam iguais trocando só os lances. No Bolicho cada um mexe na própria corrida e, ao
 * terminar, manda o estado dela (`dadosDe` / `receberCorrida`).
 */
export type LanceDupla =
  | { tipo: 'sentar' }
  /** Os dois pulam a mesa (Peão ou Capataz) e cada um escolhe a sua prenda. */
  | { tipo: 'pular' }
  | { tipo: 'dar' }
  /** Joga a carta `k` da mão. Vai o índice, e não a carta, porque o baralho pode ter cartas repetidas. */
  | { tipo: 'jogar'; lugar: Assento; k: number }
  | { tipo: 'falar'; lugar: Assento; acao: Exclude<Acao, { tipo: 'jogar' }> }
  | { tipo: 'mate'; lugar: AssentoJogador; cartas: number[] }
  | { tipo: 'causo'; lugar: AssentoJogador; i: number; cartas: number[] }
  | { tipo: 'encerrar' }
  | { tipo: 'concluir' };

/** O que um lance devolve para a tela mostrar. */
export type RespostaDoLance = { texto?: string; resumos?: [ResumoGloria, ResumoGloria] };

export interface DadosDeUm {
  corrida: DadosCorrida;
  sorteio: number;
}
export interface DadosDupla {
  versao: 1;
  semente: number;
  /** Quantas mesas já começaram, acabaram ou foram puladas antes dos lances abaixo. */
  etapa: number;
  /** As duas corridas como estavam antes de sentar à mesa. */
  jogadores: [DadosDeUm, DadosDeUm];
  /** Lances da mesa em andamento, para refazê-la. */
  lances: LanceDupla[];
}

const indiceDe = (lugar: AssentoJogador) => (lugar === 0 ? 0 : 1);

export class CorridaDupla {
  readonly corridas: [Corrida, Corrida];
  private sorteios: [AleatorioSalvavel, AleatorioSalvavel];
  private _mesa: MesaDupla | null = null;
  /** Estado das corridas ao sentar à mesa atual e os lances desde então. */
  private antesDaMesa: [DadosDeUm, DadosDeUm] | null = null;
  private lances: LanceDupla[] = [];
  private _etapa = 0;

  constructor(
    readonly semente: number,
    baralhos: [IdBaralho, IdBaralho] = ['normal', 'normal'],
  ) {
    // Cada jogador tem o seu sorteio: a loja de um não muda a do outro.
    this.sorteios = [aleatorioSalvavel(semente ^ 0x1f83d9ab), aleatorioSalvavel(semente ^ 0x5be0cd19)];
    this.corridas = [new Corrida(this.sorteios[0], baralhos[0]), new Corrida(this.sorteios[1], baralhos[1])];
    this.corridas[1].chefes = [...this.corridas[0].chefes];
    for (const c of this.corridas) c.emDupla = true;
  }

  get mesa(): MesaDupla | null {
    return this._mesa;
  }
  /** A corrida de um jogador. Ao sentar à mesa ela é refeita: não guarde a referência. */
  corridaDe(lugar: AssentoJogador): Corrida {
    return this.corridas[indiceDe(lugar)];
  }
  /** Sobe a cada mesa que começa, acaba ou é pulada: diz se os dois aparelhos estão no mesmo ponto. */
  get etapa(): number {
    return this._etapa;
  }
  /** Quantos lances a mesa em andamento já teve. */
  get quantosLances(): number {
    return this.lances.length;
  }
  /** Os dois estão no mesmo ponto do caminho e prontos para sentar. */
  get prontos(): boolean {
    const [a, b] = this.corridas;
    return !this._mesa && a.fase === 'mesa' && b.fase === 'mesa' && a.pago === b.pago && a.mesaIndice === b.mesaIndice;
  }
  /** Fim da corrida, igual para os dois. */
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
      const antes: [DadosDeUm, DadosDeUm] = [this.dadosDe(0), this.dadosDe(2)];
      // Refaz as duas corridas a partir dos dados: num aparelho a corrida é a original e no outro
      // é uma cópia recebida, e as cartas precisam ser as mesmas peças, na mesma ordem.
      const copia = JSON.parse(JSON.stringify(antes)) as [DadosDeUm, DadosDeUm];
      this.receberCorrida(0, copia[0]);
      this.receberCorrida(2, copia[1]);
      this.antesDaMesa = antes;
      this.lances = [];
      const [a, b] = this.corridas;
      const sorteio = aleatorioComSemente(this.semente + Math.imul(a.pago * 3 + a.mesaIndice, 0x9e3779b1));
      this._mesa = new MesaDupla({ jogadores: [a.opcoesDaMesa(), b.opcoesDaMesa()], aleatorio: sorteio });
      a.sentar(this._mesa.lugares[0]);
      b.sentar(this._mesa.lugares[1]);
      return {};
    }
    if (l.tipo === 'pular') {
      if (!this.prontos || !this.corridas.every((c) => c.podePular)) throw new Error('A dupla não pode pular esta mesa agora.');
      for (const c of this.corridas) c.pularMesa();
      return {};
    }
    if ((l.tipo === 'mate' || l.tipo === 'causo') && l.lugar !== 0 && l.lugar !== 2) throw new Error('Só os dois jogadores usam mates e causos.');
    const mesa = this._mesa;
    if (!mesa) throw new Error('A dupla não está na mesa.');
    switch (l.tipo) {
      case 'dar':
        mesa.novaMao();
        return {};
      case 'jogar': {
        const carta = mesa.maoAtual?.cartasNaMao(l.lugar)[l.k];
        if (!carta) throw new Error('Essa carta não está na mão.');
        mesa.maoAtual!.aplicar(l.lugar, { tipo: 'jogar', carta });
        return {};
      }
      case 'falar':
        if (!mesa.maoAtual) throw new Error('Não há mão em andamento.');
        mesa.maoAtual.aplicar(l.lugar, l.acao);
        return {};
      case 'mate': {
        const lugar = mesa.lugares[indiceDe(l.lugar)];
        const cartas = l.cartas.map((k) => lugar.maoAtual?.cartasNaMao(0)[k]);
        if (cartas.some((c) => !c) || new Set(l.cartas).size !== l.cartas.length) throw new Error('Carta para trocar não está na mão.');
        lugar.trocarCartas(cartas.map((c) => c!));
        return {};
      }
      case 'causo':
        return { texto: this.corridaDe(l.lugar).usarCauso(l.i, l.cartas) };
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

  /** A corrida de um jogador, para mandar ao outro aparelho (fora da mesa). */
  dadosDe(lugar: AssentoJogador): DadosDeUm {
    const i = indiceDe(lugar);
    return { corrida: this.corridas[i].paraDados(), sorteio: this.sorteios[i].estado };
  }
  /** Recebe a corrida do parceiro, como ele a deixou ao sair do Bolicho. */
  receberCorrida(lugar: AssentoJogador, d: DadosDeUm): void {
    if (this._mesa) throw new Error('Com a mesa em andamento, a corrida só muda por lances.');
    const i = indiceDe(lugar);
    this.sorteios[i] = aleatorioSalvavel(d.sorteio);
    const c = Corrida.deDados(d.corrida, this.sorteios[i]);
    c.emDupla = true;
    this.corridas[i] = c;
  }

  paraDados(): DadosDupla {
    return structuredClone({
      versao: 1 as const,
      semente: this.semente,
      etapa: this._mesa ? this._etapa - 1 : this._etapa,
      jogadores: this.antesDaMesa ?? [this.dadosDe(0), this.dadosDe(2)],
      lances: this.lances,
    });
  }
  static deDados(d: DadosDupla): CorridaDupla {
    if (d.versao !== 1) throw new Error('Versão de save desconhecida.');
    const c = new CorridaDupla(d.semente);
    c.receberCorrida(0, d.jogadores[0]);
    c.receberCorrida(2, d.jogadores[1]);
    c._etapa = d.etapa;
    for (const l of d.lances) c.lance(l);
    return c;
  }
}
