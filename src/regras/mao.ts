import { type Carta, compararCartas, criarBaralho, mesmaCarta } from './cartas';
import { type OpcoesEnvido, cartasDoEnvido, pontosEnvido, pontosFlor, temFlor } from './envido';

const BARALHO_PADRAO = criarBaralho();

/**
 * Uma mão de truco gaudério entre dois jogadores (0 e 1).
 *
 * A mão é uma máquina de estados: em cada momento um jogador decide (`quemDecide`),
 * `acoesValidas()` lista o que ele pode fazer e `aplicar()` executa a escolha.
 * Regras de base: Regulamento de Esportes Campeiros do MTG (truco de cego), adaptado para 1 contra 1.
 */

export type Jogador = 0 | 1;
export const outro = (j: Jogador): Jogador => (j === 0 ? 1 : 0);

export type CantoEnvido = 'envido' | 'real_envido' | 'falta_envido';
export type CantoFlor = 'flor' | 'contraflor' | 'contraflor_resto';
export type CantoTruco = 'truco' | 'retruco' | 'vale_quatro';
export type Canto = CantoEnvido | CantoFlor | CantoTruco;

export type Acao =
  | { tipo: 'jogar'; carta: Carta }
  | { tipo: 'cantar'; canto: Canto }
  | { tipo: 'quero' }
  | { tipo: 'nao_quero' }
  | { tipo: 'ir_ao_baralho' };

export type Pendente =
  | { tipo: 'envido'; cadeia: CantoEnvido[]; cantou: Jogador }
  | { tipo: 'flor'; cadeia: CantoFlor[]; cantou: Jogador }
  | { tipo: 'truco'; nivel: 2 | 3 | 4; cantou: Jogador };

export interface Vaza {
  primeiro: Jogador;
  cartas: [Carta | null, Carta | null];
  /** Quem venceu a vaza; `null` = parda; `undefined` = ainda em jogo. */
  vencedor?: Jogador | null;
  /** Só em dupla: a vaza empatou na carta mais forte, que pode não ser a sua. */
  parda?: boolean;
  /** Só em dupla: quem levou a vaza foi a carta do parceiro, e não a sua. */
  doParceiro?: boolean;
}

export type MotivoPontos =
  | 'envido'
  | 'envido_nao_querido'
  | 'flor'
  | 'flor_contra_flor'
  | 'contraflor'
  | 'contraflor_nao_querida'
  | 'truco'
  | 'truco_nao_querido'
  | 'baralho';

export type Evento =
  | { tipo: 'jogou'; jogador: Jogador; carta: Carta }
  | { tipo: 'cantou'; jogador: Jogador; canto: Canto }
  | { tipo: 'quis'; jogador: Jogador }
  | { tipo: 'nao_quis'; jogador: Jogador }
  | { tipo: 'foi_ao_baralho'; jogador: Jogador }
  | { tipo: 'vaza'; indice: number; vencedor: Jogador | null }
  | { tipo: 'pontos'; jogador: Jogador; pontos: number; motivo: MotivoPontos }
  | { tipo: 'fim'; vencedor: Jogador | null; motivo: MotivoFim }
  /** Pito do Saci: a carta que ia perder a vaza voltou para a mão e outra entrou no lugar. */
  | { tipo: 'saci'; jogador: Jogador; sai: Carta; entra: Carta };

export type MotivoFim = 'vazas' | 'nao_quero' | 'baralho' | 'alvo';

/**
 * Um canto que alguém venceu. Base para o multiplicador de Glória.
 * Vence quem leva o canto querido, quem canta flor sem flor do outro lado e quem
 * canta e vê o outro correr: o canto corrido vale o nível que já estava aceito
 * (o canto anterior da cadeia) ou, se ninguém tinha aceito nada, o primeiro canto.
 */
export interface CantoVencido {
  jogador: Jogador;
  canto: Canto;
  /** O outro quis e perdeu: houve disputa. */
  querido?: boolean;
  /** O outro correu ("não quero"). */
  corrido?: boolean;
}

/**
 * O que a Glória, os amuletos, a corrida e a tela leem de uma mão. A `Mao` de 1 contra 1 é
 * uma, e a visão de cada jogador numa mão em dupla (`VistaDaDupla`) é outra.
 */
export interface LeituraDaMao {
  readonly mao: Jogador;
  readonly cartasIniciais: [Carta[], Carta[]];
  readonly eventos: readonly Evento[];
  readonly vazas: readonly Vaza[];
  readonly pontos: readonly [number, number];
  readonly cantosVencidos: readonly CantoVencido[];
  readonly semEnvido: boolean;
  readonly terminada: boolean;
  readonly vencedor: Jogador | null;
  readonly motivoFim: MotivoFim | null;
  readonly pendente: Pendente | null;
  readonly nivelTruco: 1 | 2 | 3 | 4;
  readonly quemDecide: Jogador;
  /** Carta do jogador que ainda não pode sair (Noiva da Serra). */
  readonly cartaPresa: Carta | null;
  /** Cartas do jogador que mostram só o naipe, inclusive as já jogadas (Teiniaguá). */
  readonly semNumero: ReadonlySet<Carta>;
  /** Cartas do outro lado que estão viradas na mesa: o jogador ainda não sabe quais são (Fantasma Tropeiro). */
  readonly cartasViradas: readonly Carta[];
  /** Compara a carta do jogador com a do outro lado, com as regras desta mão (0 = empate). */
  comparar?(minha: Carta, dele: Carta): number;
  cartasNaMao(j: Jogador): readonly Carta[];
  pontosEnvidoDe(j: Jogador): number;
  cartasEnvidoDe(j: Jogador): Carta[];
  temFlorDe(j: Jogador): boolean;
  pontosFlorDe(j: Jogador): number;
  acoesValidas(): Acao[];
  podeTrocar(j: Jogador): boolean;
  trocarCartas(j: Jogador, sai: readonly Carta[], entra: readonly Carta[]): void;
}

export interface OpcoesMao {
  /** As 3 cartas de cada jogador. */
  cartas: [readonly Carta[], readonly Carta[]];
  /** Jogador que é mão (começa jogando e vence empates). */
  mao: Jogador;
  /** Quanto vale a falta envido / o resto da contraflor. A partida informa; padrão 12. */
  valorFalta?: () => number;
  /** Chamado após cada ponto marcado; se devolver true, a mão termina na hora (alguém fechou a partida). */
  deveEncerrar?: (pontosDaMao: readonly [number, number], mao: Mao) => boolean;
  /** Comparação de cartas no truco (amuletos podem mudar a hierarquia). Padrão: `compararCartas`. */
  comparar?: (a: Carta, b: Carta) => number;
  /** Regras de envido e flor de cada jogador (amuletos como Relógio de Bolso e Laço Trançado). */
  regrasEnvido?: [OpcoesEnvido, OpcoesEnvido];
  /** Sem envido nesta mão (Delegado). A flor continua valendo. */
  semEnvido?: boolean;
  /** Vaza parda vai para este jogador em vez de empatar (Juiz de Paz). */
  pardaPara?: Jogador;
  /** Este jogador não pode subir o truco (retruco e vale quatro). Pode cantar o primeiro truco. */
  naoSobeTruco?: Jogador;
  /** Este jogador não pode cantar envido (Cabresto). */
  semEnvidoPara?: Jogador;
  /** Este jogador pode cantar envido em qualquer vaza, antes de jogar a carta dela (Sanfona Encantada). */
  envidoQualquerVaza?: Jogador;
  /** Este jogador joga primeiro em toda vaza (Pala Invisível). Quem é mão continua o mesmo. */
  primeiroSempre?: Jogador;
  /**
   * Pito do Saci: uma vez por mão, quando este jogador ia perder uma vaza, a carta dele volta
   * para a mão e entra no lugar a menor carta da mão que vence a do outro (se houver).
   */
  saci?: Jogador;
  /** Quando o outro corre do truco deste jogador, vale o canto recusado e não o anterior (Chapéu de Aba Larga). */
  trucoCorridoCheio?: Jogador;
  /** Quanto vale ao todo a contraflor e o resto. Padrão: 6 mais a falta. Na testa, vale 6. */
  valorResto?: () => number;
  /** Posição da carta do jogador 0 que só pode sair na última vaza (Noiva da Serra). */
  presa?: number;
  /** Posição da carta do jogador 1 que só pode sair na última vaza (Véu da Noiva). */
  presaDele?: number;
  /** Quando este jogador abre a mão, tem que sair com a carta mais fraca (Sinuelo). */
  abreComAFraca?: Jogador;
  /** Este jogador não pode cantar o primeiro truco da mão (Bocal). */
  semTrucoPara?: Jogador;
  /** Este jogador pode subir o truco mesmo que tenha sido dele o último canto aceito (Fio do Bigode). */
  sempreComAPalavra?: Jogador;
  /** A primeira carta do jogador 1 fica virada até o jogador 0 jogar a dele (Fantasma Tropeiro). */
  primeiraVirada?: boolean;
  /** Posições das cartas do jogador 0 que mostram só o naipe (Teiniaguá). */
  semNumero?: readonly number[];
}

export const VALOR_ENVIDO: Record<Exclude<CantoEnvido, 'falta_envido'>, number> = {
  envido: 2,
  real_envido: 3,
};

export const CANTO_TRUCO_POR_NIVEL: Record<2 | 3 | 4, CantoTruco> = {
  2: 'truco',
  3: 'retruco',
  4: 'vale_quatro',
};

export function chaveAcao(a: Acao): string {
  switch (a.tipo) {
    case 'jogar':
      return `jogar:${a.carta.numero}:${a.carta.naipe}`;
    case 'cantar':
      return `cantar:${a.canto}`;
    default:
      return a.tipo;
  }
}

/** Posição de uma carta numa lista: primeiro a mesma peça (cartas repetidas), depois o mesmo número e naipe. */
export function indiceDaCarta(cartas: readonly Carta[], c: Carta): number {
  const k = cartas.indexOf(c);
  return k >= 0 ? k : cartas.findIndex((x) => mesmaCarta(x, c));
}

/** Decide quem venceu a mão pelas vazas, ou `undefined` se ainda não está decidido. */
export function vencedorPorVazas(
  resultados: readonly (Jogador | null)[],
  mao: Jogador,
): Jogador | undefined {
  const vitorias = [0, 0];
  for (const r of resultados) if (r !== null) vitorias[r]!++;
  if (vitorias[0]! >= 2) return 0;
  if (vitorias[1]! >= 2) return 1;
  if (resultados.length < 2) return undefined;
  const [a, b, c] = resultados;
  // Venceu a primeira e empatou a segunda: ganha quem venceu a primeira.
  if (a !== null && b === null) return a!;
  // Primeira parda: ganha quem vencer a segunda.
  if (a === null && b !== null) return b!;
  if (resultados.length < 3) return undefined;
  if (c !== null) return c!;
  // Terceira parda: vale a primeira; se tudo empatou, ganha o mão.
  if (a !== null) return a!;
  return mao;
}

type FimDaMao = Pick<LeituraDaMao, 'vencedor' | 'motivoFim' | 'vazas'>;

/** A última vaza que o jogador (ou a dupla) levou, se venceu a mão nas cartas; se o outro correu, nenhuma. */
export function vazaQueVenceuAMao(mao: FimDaMao): Vaza | undefined {
  if (mao.vencedor !== 0 || mao.motivoFim !== 'vazas') return undefined;
  return [...mao.vazas].reverse().find((v) => v.vencedor === 0);
}

/** A carta do jogador que venceu a mão. Em dupla, `null` se quem levou a vaza foi o parceiro. */
export function cartaQueVenceuAMao(mao: FimDaMao): Carta | null {
  const vaza = vazaQueVenceuAMao(mao);
  return vaza && !vaza.doParceiro ? vaza.cartas[0] : null;
}

export class Mao implements LeituraDaMao {
  readonly mao: Jogador;
  /** As 3 cartas com que cada um ficou para a mão (depois de trocas com mate). Base do envido e da flor. */
  readonly cartasIniciais: [Carta[], Carta[]];
  readonly eventos: Evento[] = [];
  readonly vazas: Vaza[] = [];
  readonly pontos: [number, number] = [0, 0];
  readonly cantosVencidos: CantoVencido[] = [];

  private readonly naMao: [Carta[], Carta[]];
  private readonly valorFalta: () => number;
  private readonly valorResto: () => number;
  private readonly deveEncerrar?: (p: readonly [number, number], mao: Mao) => boolean;
  readonly comparar: (a: Carta, b: Carta) => number;
  readonly regrasEnvido: [OpcoesEnvido, OpcoesEnvido];
  readonly semEnvido: boolean;
  readonly pardaPara: Jogador | null;
  readonly naoSobeTruco: Jogador | null;
  readonly semEnvidoPara: Jogador | null;
  readonly envidoQualquerVaza: Jogador | null;
  readonly primeiroSempre: Jogador | null;
  readonly trucoCorridoCheio: Jogador | null;
  private saciDisponivel: Jogador | null;
  private readonly presas: [Carta | null, Carta | null];
  readonly semNumero = new Set<Carta>();
  readonly abreComAFraca: Jogador | null;
  private readonly semTrucoPara: Jogador | null;
  private readonly sempreComAPalavra: Jogador | null;
  private readonly primeiraVirada: boolean;

  private vez: Jogador;
  private _pendente: Pendente | null = null;
  private trucoSuspenso: Extract<Pendente, { tipo: 'truco' }> | null = null;
  /** Valor do truco já aceito: 1 = ninguém trucou. */
  private _nivelTruco: 1 | 2 | 3 | 4 = 1;
  /** Quem pode subir o truco (quem aceitou o último canto). */
  private palavraTruco: Jogador | null = null;
  private envidoEncerrado = false;

  private _terminada = false;
  private _vencedor: Jogador | null = null;
  private _motivoFim: MotivoFim | null = null;

  constructor(opcoes: OpcoesMao) {
    for (const cs of opcoes.cartas) {
      if (cs.length !== 3) throw new Error('Cada jogador precisa de 3 cartas.');
    }
    this.mao = opcoes.mao;
    this.cartasIniciais = [[...opcoes.cartas[0]], [...opcoes.cartas[1]]];
    this.naMao = [[...opcoes.cartas[0]], [...opcoes.cartas[1]]];
    this.valorFalta = opcoes.valorFalta ?? (() => 12);
    this.valorResto = opcoes.valorResto ?? (() => 6 + this.valorFalta());
    this.deveEncerrar = opcoes.deveEncerrar;
    this.comparar = opcoes.comparar ?? ((a, b) => compararCartas(a, b));
    this.regrasEnvido = opcoes.regrasEnvido ?? [{}, {}];
    this.semEnvido = opcoes.semEnvido ?? false;
    this.pardaPara = opcoes.pardaPara ?? null;
    this.naoSobeTruco = opcoes.naoSobeTruco ?? null;
    this.semEnvidoPara = opcoes.semEnvidoPara ?? null;
    this.envidoQualquerVaza = opcoes.envidoQualquerVaza ?? null;
    this.primeiroSempre = opcoes.primeiroSempre ?? null;
    this.trucoCorridoCheio = opcoes.trucoCorridoCheio ?? null;
    this.saciDisponivel = opcoes.saci ?? null;
    const presa = (j: Jogador, i?: number) => (i === undefined ? null : this.naMao[j][i]!);
    this.presas = [presa(0, opcoes.presa), presa(1, opcoes.presaDele)];
    for (const i of opcoes.semNumero ?? []) this.semNumero.add(this.naMao[0][i]!);
    this.abreComAFraca = opcoes.abreComAFraca ?? null;
    this.semTrucoPara = opcoes.semTrucoPara ?? null;
    this.sempreComAPalavra = opcoes.sempreComAPalavra ?? null;
    this.primeiraVirada = opcoes.primeiraVirada ?? false;
    this.vez = this.primeiroSempre ?? opcoes.mao;
    this.vazas.push({ primeiro: this.vez, cartas: [null, null] });
  }

  // ---------- Leitura do estado ----------

  get terminada(): boolean {
    return this._terminada;
  }
  /** Vencedor da mão no truco (`null` se a mão foi interrompida por alguém fechar a partida). */
  get vencedor(): Jogador | null {
    return this._vencedor;
  }
  get motivoFim(): MotivoFim | null {
    return this._motivoFim;
  }
  get pendente(): Pendente | null {
    return this._pendente;
  }
  get nivelTruco(): 1 | 2 | 3 | 4 {
    return this._nivelTruco;
  }
  get quemDecide(): Jogador {
    if (this._pendente) return outro(this._pendente.cantou);
    return this.vez;
  }
  cartasNaMao(j: Jogador): readonly Carta[] {
    return this.naMao[j];
  }
  /** Pontos de envido de `j`, com as regras de amuletos dele. */
  pontosEnvidoDe(j: Jogador): number {
    return pontosEnvido(this.cartasIniciais[j], this.regrasEnvido[j]);
  }
  /** Cartas de `j` que fazem os pontos do envido dele. */
  cartasEnvidoDe(j: Jogador): Carta[] {
    return cartasDoEnvido(this.cartasIniciais[j], this.regrasEnvido[j]);
  }
  temFlorDe(j: Jogador): boolean {
    return temFlor(this.cartasIniciais[j], this.regrasEnvido[j]);
  }
  pontosFlorDe(j: Jogador): number {
    return pontosFlor(this.cartasIniciais[j], this.regrasEnvido[j]);
  }

  /** Carta de `j` que ainda não pode sair. A última carta da mão sempre pode. */
  presaDe(j: Jogador): Carta | null {
    return this.naMao[j].length > 1 ? this.presas[j] : null;
  }
  /** A única carta que `j` pode jogar agora, se alguma regra manda nele (Sinuelo). */
  obrigadaDe(j: Jogador): Carta | null {
    if (this.abreComAFraca !== j || this.vazas.length > 1 || this.vazas[0]!.primeiro !== j || this.jaJogouNaPrimeira(j)) return null;
    const soltas = this.naMao[j].filter((c) => c !== this.presaDe(j));
    return this.maisFracaDe(j, soltas);
  }
  /** A carta mais fraca de `cartas` na mão de `j`, pela comparação desta mão (lua cheia e amuletos). */
  private maisFracaDe(j: Jogador, cartas: readonly Carta[]): Carta {
    return this.daMaisFraca(j, cartas)[0]!;
  }
  /** `comparar` visto por `j`: positivo se a carta dele (`minha`) vence a do outro. */
  compararDe(j: Jogador, minha: Carta, dele: Carta): number {
    return j === 0 ? this.comparar(minha, dele) : -this.comparar(dele, minha);
  }
  /** As cartas de `j` da mais fraca para a mais forte. Há amuletos que só valem de um lado. */
  daMaisFraca(j: Jogador, cartas: readonly Carta[]): Carta[] {
    const perde = (c: Carta) => BARALHO_PADRAO.filter((x) => this.compararDe(j, c, x) < 0).length;
    return [...cartas].sort((a, b) => perde(b) - perde(a));
  }
  get cartaPresa(): Carta | null {
    return this.presaDe(0);
  }
  /** Cartas do outro que `j` ainda vê viradas na mesa. */
  viradasPara(j: Jogador): readonly Carta[] {
    const c = this.vazas[0]!.cartas[1];
    const virada = this.primeiraVirada && j === 0 && !this._terminada && c !== null && !this.jaJogouNaPrimeira(0);
    return virada ? [c] : [];
  }
  get cartasViradas(): readonly Carta[] {
    return this.viradasPara(0);
  }

  get vazaAtual(): Vaza {
    return this.vazas[this.vazas.length - 1]!;
  }

  private jaJogouNaPrimeira(j: Jogador): boolean {
    return this.vazas.length > 1 || this.vazas[0]!.cartas[j] !== null;
  }

  /** Envido e flor só podem ser cantados na primeira vaza, antes de o jogador jogar a sua carta. */
  private janelaEnvidoAberta(j: Jogador): boolean {
    if (this.envidoEncerrado || this.semEnvidoPara === j) return false;
    const p = this._pendente;
    if (this.envidoQualquerVaza === j && this.vazaAtual.cartas[j] === null) {
      // Sanfona Encantada: em qualquer vaza, com truco ou sem, desde que não haja canto pendente.
      if (p === null) return true;
    }
    if (this.jaJogouNaPrimeira(j)) return false;
    if (p === null) return this._nivelTruco === 1;
    // "O envido está primeiro": responder ao primeiro truco com envido.
    if (p.tipo === 'truco') return p.nivel === 2 && this.trucoSuspenso === null;
    return false;
  }

  private podeCantarFlor(j: Jogador): boolean {
    if (!this.temFlorDe(j) || this.envidoEncerrado || this.jaJogouNaPrimeira(j)) {
      return false;
    }
    const p = this._pendente;
    if (p?.tipo === 'envido') return true; // a flor atropela o envido
    return this.janelaEnvidoAberta(j);
  }

  acoesValidas(): Acao[] {
    if (this._terminada) return [];
    const j = this.quemDecide;
    const acoes: Acao[] = [];
    const cantar = (canto: Canto) => acoes.push({ tipo: 'cantar', canto });
    const p = this._pendente;

    if (p === null) {
      const obrigada = this.obrigadaDe(j);
      for (const carta of this.naMao[j]) if (carta !== this.presaDe(j) && (!obrigada || carta === obrigada)) acoes.push({ tipo: 'jogar', carta });
      if (this._nivelTruco === 1) {
        if (this.semTrucoPara !== j) cantar('truco');
      } else if ((this.palavraTruco === j || this.sempreComAPalavra === j) && this._nivelTruco < 4 && this.naoSobeTruco !== j) {
        cantar(CANTO_TRUCO_POR_NIVEL[(this._nivelTruco + 1) as 3 | 4]);
      }
      if (this.janelaEnvidoAberta(j) && !this.semEnvido) {
        cantar('envido');
        cantar('real_envido');
        cantar('falta_envido');
      }
      if (this.podeCantarFlor(j)) cantar('flor');
      acoes.push({ tipo: 'ir_ao_baralho' });
      return acoes;
    }

    switch (p.tipo) {
      case 'envido': {
        acoes.push({ tipo: 'quero' }, { tipo: 'nao_quero' });
        const ultimo = p.cadeia[p.cadeia.length - 1];
        const temReal = p.cadeia.includes('real_envido');
        // Decisão do dono: não existe "envido envido". Para subir, só real envido ou falta envido.
        if (ultimo !== 'falta_envido') {
          if (!temReal) cantar('real_envido');
          cantar('falta_envido');
        }
        if (this.podeCantarFlor(j)) cantar('flor');
        break;
      }
      case 'flor': {
        const ultimo = p.cadeia[p.cadeia.length - 1];
        // Flor contra flor: aceita automaticamente (quero) ou sobe para contraflor.
        if (ultimo === 'flor') {
          acoes.push({ tipo: 'quero' });
          cantar('contraflor');
          cantar('contraflor_resto');
        } else if (ultimo === 'contraflor') {
          acoes.push({ tipo: 'quero' }, { tipo: 'nao_quero' });
          cantar('contraflor_resto');
        } else {
          acoes.push({ tipo: 'quero' }, { tipo: 'nao_quero' });
        }
        break;
      }
      case 'truco': {
        acoes.push({ tipo: 'quero' }, { tipo: 'nao_quero' });
        if (p.nivel < 4 && this.naoSobeTruco !== j) cantar(CANTO_TRUCO_POR_NIVEL[(p.nivel + 1) as 3 | 4]);
        if (this.janelaEnvidoAberta(j) && !this.semEnvido) {
          cantar('envido');
          cantar('real_envido');
          cantar('falta_envido');
        }
        if (this.podeCantarFlor(j)) cantar('flor');
        break;
      }
    }
    return acoes;
  }

  ehValida(acao: Acao): boolean {
    // Com cartas repetidas, a presa pode ter uma igual solta: confere a peça.
    if (acao.tipo === 'jogar') {
      const minhas = this.naMao[this.quemDecide];
      const peca = minhas[indiceDaCarta(minhas, acao.carta)];
      if (peca && peca === this.presaDe(this.quemDecide)) return false;
    }
    const chave = chaveAcao(acao);
    return this.acoesValidas().some((a) => chaveAcao(a) === chave);
  }

  /** Trocar cartas (gastando mate) só vale antes de o jogador jogar e antes de qualquer canto. */
  podeTrocar(j: Jogador): boolean {
    return (
      !this._terminada &&
      this._pendente === null &&
      !this.jaJogouNaPrimeira(j) &&
      !this.eventos.some((e) => e.tipo === 'cantou')
    );
  }

  /** Substitui cartas da mão do jogador `j` (usado pelos mates). */
  trocarCartas(j: Jogador, sai: readonly Carta[], entra: readonly Carta[]): void {
    if (!this.podeTrocar(j)) throw new Error('Não dá mais para trocar cartas nesta mão.');
    if (sai.length !== entra.length) throw new Error('Troca precisa do mesmo número de cartas.');
    for (const [i, c] of sai.entries()) {
      const k = indiceDaCarta(this.naMao[j], c);
      if (k < 0) throw new Error('Carta para trocar não está na mão.');
      const peca = this.naMao[j][k]!;
      this.naMao[j][k] = entra[i]!;
      const ki = indiceDaCarta(this.cartasIniciais[j], c);
      this.cartasIniciais[j][ki] = entra[i]!;
      // A Noiva continua na carona: passa para a carta que entrou.
      if (peca === this.presas[j]) this.presas[j] = entra[i]!;
      // E a carta que entra no lugar de uma sem número também não mostra o dela.
      if (this.semNumero.has(peca)) this.semNumero.add(entra[i]!);
    }
  }

  // ---------- Execução ----------

  /** Corta a mão no meio, sem vencedor: na testa, outro duelo já decidiu a mesa. */
  interromper(): void {
    if (!this._terminada) this.terminar(null, 'alvo');
  }

  aplicar(acao: Acao): void {
    if (!this.ehValida(acao)) {
      throw new Error(`Ação inválida agora: ${chaveAcao(acao)}`);
    }
    const j = this.quemDecide;
    switch (acao.tipo) {
      case 'jogar':
        return this.jogar(j, acao.carta);
      case 'cantar':
        return this.cantar(j, acao.canto);
      case 'quero':
        return this.quero(j);
      case 'nao_quero':
        return this.naoQuero(j);
      case 'ir_ao_baralho':
        return this.irAoBaralho(j);
    }
  }

  private marcar(j: Jogador, pontos: number, motivo: MotivoPontos): void {
    this.pontos[j] += pontos;
    this.eventos.push({ tipo: 'pontos', jogador: j, pontos, motivo });
    if (!this._terminada && this.deveEncerrar?.(this.pontos, this)) {
      this.terminar(null, 'alvo');
    }
  }

  private terminar(vencedor: Jogador | null, motivo: MotivoFim): void {
    this._terminada = true;
    this._vencedor = vencedor;
    this._motivoFim = motivo;
    this._pendente = null;
    this.eventos.push({ tipo: 'fim', vencedor, motivo });
  }

  private jogar(j: Jogador, carta: Carta): void {
    const mao = this.naMao[j];
    const i = indiceDaCarta(mao, carta);
    const jogada = mao.splice(i, 1)[0]!;
    const vaza = this.vazaAtual;
    vaza.cartas[j] = jogada;
    this.eventos.push({ tipo: 'jogou', jogador: j, carta: jogada });

    let [c0, c1] = vaza.cartas;
    if (c0 === null || c1 === null) {
      this.vez = outro(j);
      return;
    }
    let cmp = this.comparar(c0, c1);
    const s = this.saciDisponivel;
    if (s !== null && (s === 0 ? cmp < 0 : cmp > 0)) {
      // Pito do Saci: troca pela menor carta da mão que vence.
      const minha = s === 0 ? c0 : c1;
      const dele = s === 0 ? c1 : c0;
      const vence = this.daMaisFraca(s, this.naMao[s].filter((c) => c !== this.presas[s] && this.compararDe(s, c, dele) > 0));
      const entra = vence[0];
      if (entra) {
        this.saciDisponivel = null;
        const k = this.naMao[s].indexOf(entra);
        this.naMao[s][k] = minha;
        vaza.cartas[s] = entra;
        this.eventos.push({ tipo: 'saci', jogador: s, sai: minha, entra });
        [c0, c1] = vaza.cartas as [Carta, Carta];
        cmp = this.comparar(c0, c1);
      }
    }
    vaza.vencedor = cmp > 0 ? 0 : cmp < 0 ? 1 : this.pardaPara;
    this.eventos.push({ tipo: 'vaza', indice: this.vazas.length - 1, vencedor: vaza.vencedor });

    const vencedor = vencedorPorVazas(
      this.vazas.map((v) => v.vencedor as Jogador | null),
      this.mao,
    );
    if (vencedor !== undefined) {
      const valor = this._nivelTruco;
      if (this._nivelTruco >= 2) {
        this.cantosVencidos.push({
          jogador: vencedor,
          canto: CANTO_TRUCO_POR_NIVEL[this._nivelTruco as 2 | 3 | 4],
          querido: true,
        });
      }
      this.marcar(vencedor, valor, 'truco');
      if (!this._terminada) this.terminar(vencedor, 'vazas');
      return;
    }
    // Quem venceu a vaza começa a próxima; na parda, começa quem jogou primeiro.
    const proximo = this.primeiroSempre ?? vaza.vencedor ?? vaza.primeiro;
    this.vazas.push({ primeiro: proximo, cartas: [null, null] });
    this.vez = proximo;
  }

  private cantar(j: Jogador, canto: Canto): void {
    this.eventos.push({ tipo: 'cantou', jogador: j, canto });
    const p = this._pendente;
    switch (canto) {
      case 'envido':
      case 'real_envido':
      case 'falta_envido': {
        if (p?.tipo === 'envido') {
          p.cadeia.push(canto);
          p.cantou = j;
        } else {
          if (p?.tipo === 'truco') this.trucoSuspenso = p;
          this._pendente = { tipo: 'envido', cadeia: [canto], cantou: j };
        }
        return;
      }
      case 'flor': {
        // A flor anula o envido e suspende o truco até ser resolvida.
        if (p?.tipo === 'truco') this.trucoSuspenso = p;
        this._pendente = null;
        if (this.temFlorDe(outro(j))) {
          this._pendente = { tipo: 'flor', cadeia: ['flor'], cantou: j };
          return;
        }
        this.encerrarEnvido();
        this.cantosVencidos.push({ jogador: j, canto: 'flor' });
        this.marcar(j, this.regrasEnvido[j].florVale ?? 3, 'flor');
        return;
      }
      case 'contraflor':
      case 'contraflor_resto': {
        if (p?.tipo !== 'flor') throw new Error('Contraflor sem flor.');
        p.cadeia.push(canto);
        p.cantou = j;
        return;
      }
      case 'truco':
      case 'retruco':
      case 'vale_quatro': {
        if (p?.tipo === 'truco') {
          // Subir em vez de responder equivale a aceitar o canto anterior.
          this._nivelTruco = p.nivel;
          this._pendente = { tipo: 'truco', nivel: (p.nivel + 1) as 3 | 4, cantou: j };
        } else {
          this._pendente = {
            tipo: 'truco',
            nivel: (this._nivelTruco + 1) as 2 | 3 | 4,
            cantou: j,
          };
        }
        return;
      }
    }
  }

  private encerrarEnvido(): void {
    this.envidoEncerrado = true;
    this._pendente = this.trucoSuspenso;
    this.trucoSuspenso = null;
  }

  /** Vencedor de envido ou flor: mais pontos; empate fica com o mão. */
  private vencedorComparando(pontos: (j: Jogador) => number): Jogador {
    const p0 = pontos(0);
    const p1 = pontos(1);
    if (p0 === p1) return this.mao;
    return p0 > p1 ? 0 : 1;
  }

  private quero(j: Jogador): void {
    this.eventos.push({ tipo: 'quis', jogador: j });
    const p = this._pendente!;
    switch (p.tipo) {
      case 'envido': {
        const valor = p.cadeia.includes('falta_envido')
          ? this.valorFalta()
          : p.cadeia.reduce((s, c) => s + VALOR_ENVIDO[c as 'envido' | 'real_envido'], 0);
        const vencedor = this.vencedorComparando((x) => this.pontosEnvidoDe(x));
        this.cantosVencidos.push({ jogador: vencedor, canto: p.cadeia[p.cadeia.length - 1]!, querido: true });
        this.encerrarEnvido();
        this.marcar(vencedor, valor, 'envido');
        return;
      }
      case 'flor': {
        const ultimo = p.cadeia[p.cadeia.length - 1]!;
        const vencedor = this.vencedorComparando((x) => this.pontosFlorDe(x));
        const valor = ultimo === 'contraflor_resto' ? this.valorResto() : 6;
        this.cantosVencidos.push({ jogador: vencedor, canto: ultimo, querido: true });
        this.encerrarEnvido();
        this.marcar(vencedor, valor, ultimo === 'flor' ? 'flor_contra_flor' : 'contraflor');
        return;
      }
      case 'truco': {
        this._nivelTruco = p.nivel;
        this.palavraTruco = j;
        this._pendente = null;
        return;
      }
    }
  }

  private naoQuero(j: Jogador): void {
    this.eventos.push({ tipo: 'nao_quis', jogador: j });
    const p = this._pendente!;
    switch (p.tipo) {
      case 'envido': {
        // Vale o que já estava aceito antes do último canto; se era o primeiro canto, 1.
        const anteriores = p.cadeia.slice(0, -1);
        const valor =
          anteriores.length === 0
            ? 1
            : anteriores.reduce((s, c) => s + VALOR_ENVIDO[c as 'envido' | 'real_envido'], 0);
        this.cantosVencidos.push({ jogador: p.cantou, canto: anteriores[anteriores.length - 1] ?? 'envido', corrido: true });
        this.encerrarEnvido();
        this.marcar(p.cantou, valor, 'envido_nao_querido');
        return;
      }
      case 'flor': {
        const anterior = p.cadeia[p.cadeia.length - 2];
        const valor = anterior === 'contraflor' ? 6 : 4;
        this.cantosVencidos.push({ jogador: p.cantou, canto: anterior ?? 'flor', corrido: true });
        this.encerrarEnvido();
        this.marcar(p.cantou, valor, 'contraflor_nao_querida');
        return;
      }
      case 'truco': {
        // Correu do truco: vale o nível já aceito; do primeiro truco, vale o próprio truco.
        const nivel = (this.trucoCorridoCheio === p.cantou ? p.nivel : Math.max(2, p.nivel - 1)) as 2 | 3 | 4;
        this.cantosVencidos.push({ jogador: p.cantou, canto: CANTO_TRUCO_POR_NIVEL[nivel], corrido: true });
        this.marcar(p.cantou, p.nivel - 1, 'truco_nao_querido');
        if (!this._terminada) this.terminar(p.cantou, 'nao_quero');
        return;
      }
    }
  }

  private irAoBaralho(j: Jogador): void {
    this.eventos.push({ tipo: 'foi_ao_baralho', jogador: j });
    const vencedor = outro(j);
    // Ir ao baralho com truco aceito é correr: o truco aceito conta para quem ficou.
    if (this._nivelTruco >= 2) {
      this.cantosVencidos.push({ jogador: vencedor, canto: CANTO_TRUCO_POR_NIVEL[this._nivelTruco as 2 | 3 | 4], corrido: true });
    }
    this.marcar(vencedor, this._nivelTruco, 'baralho');
    if (!this._terminada) this.terminar(vencedor, 'baralho');
  }
}
