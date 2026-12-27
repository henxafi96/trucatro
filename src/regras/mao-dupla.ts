import { type Carta, compararCartas, criarBaralho, forca } from './cartas';
import { type OpcoesEnvido, cartasDoEnvido, pontosEnvido, pontosFlor, temFlor } from './envido';
import {
  type Acao,
  type Canto,
  type CantoVencido,
  type Evento,
  type Jogador,
  type LeituraDaMao,
  type MotivoFim,
  type MotivoPontos,
  type Pendente,
  type Vaza,
  CANTO_TRUCO_POR_NIVEL,
  VALOR_ENVIDO,
  chaveAcao,
  indiceDaCarta,
  outro,
  vencedorPorVazas,
} from './mao';

/**
 * Truco em duplas ou trios: uma mão com quatro ou seis lugares na roda. Os lugares pares são os
 * jogadores (equipe 0) e os ímpares são os adversários da máquina (equipe 1). Joga-se na ordem
 * 0, 1, 2, 3 (4, 5), a partir de quem é mão. Os comentários falam em dupla; no trio vale o mesmo.
 *
 * O que muda em relação à `Mao` de 1 contra 1:
 * - A vaza é da equipe da carta mais forte. Só é parda se as mais fortes forem de equipes diferentes.
 * - Qualquer um da dupla responde ao canto do outro lado, e a resposta vale pelos dois.
 * - Envido e flor: vale o maior da equipe. Empate fica com quem está mais perto do mão.
 * - Flor vem primeiro: quem tem flor pode cantá-la até jogar a sua primeira carta, mesmo com o truco
 *   já aceito. Até lá, o parceiro não canta envido nem responde canto no lugar dele.
 * - Ir ao baralho entrega a mão da dupla.
 */
const BARALHO_PADRAO = criarBaralho();

export type Assento = 0 | 1 | 2 | 3 | 4 | 5;
/** Lugares na roda: 4 na dupla, 6 no trio. */
export type Roda = 4 | 6;
export const assentosDe = (n: Roda): readonly Assento[] => (n === 4 ? [0, 1, 2, 3] : [0, 1, 2, 3, 4, 5]);
export const equipeDe = (a: Assento): Jogador => (a % 2) as Jogador;
export const proximoAssento = (a: Assento, n: Roda = 4): Assento => ((a + 1) % n) as Assento;
/** Os lugares na ordem de jogo, a partir de `a`. */
export const rodaDesde = (a: Assento, n: Roda = 4): Assento[] => assentosDe(n).map((k) => ((a + k) % n) as Assento);
/** Os outros da mesma equipe, na ordem de jogo a partir de `a`. */
export const parceirosDe = (a: Assento, n: Roda = 4): Assento[] => rodaDesde(a, n).filter((b) => b !== a && equipeDe(b) === equipeDe(a));
/** O parceiro, na dupla. */
export const parceiroDe = (a: Assento): Assento => parceirosDe(a)[0]!;
/** Quem está sentado na frente, no trio: o adversário da testa. */
export const testaDe = (a: Assento): Assento => ((a + 3) % 6) as Assento;
/** Lugar de um dos jogadores (o 4 só existe no trio). */
export type AssentoJogador = 0 | 2 | 4;

/** Num evento da dupla, `jogador` é a equipe e `assento` diz quem foi. */
export type EventoDupla = Evento & { assento?: Assento };

export interface VazaDupla {
  primeiro: Assento;
  cartas: PorAssento<Carta | null>;
  /** Equipe que venceu; `null` = parda; `undefined` = ainda em jogo. */
  vencedor?: Jogador | null;
  /** Lugar da carta que levou a vaza (abre a próxima). */
  ganhou?: Assento | null;
  /** As cartas mais fortes empataram, mesmo que alguma regra tenha dado a parda a alguém. */
  parda?: boolean;
}

/** Uma coisa por lugar. Na dupla, os lugares 4 e 5 não existem. */
export type PorAssento<T> = T[] & Record<Assento, T>;

export interface OpcoesMaoDupla {
  /** As 3 cartas de cada lugar: 4 mãos na dupla, 6 no trio. */
  cartas: readonly (readonly Carta[])[] & Record<0 | 1 | 2 | 3, readonly Carta[]>;
  mao: Assento;
  valorFalta?: () => number;
  deveEncerrar?: (mao: MaoDupla) => boolean;
  /** Comparação de cada jogador (lugares 0, 2 e 4): a carta dele contra a de um adversário. */
  comparar?: readonly (Comparador | undefined)[];
  regrasEnvido?: readonly OpcoesEnvido[];
  semEnvido?: boolean;
  /** As regras abaixo valem para a equipe inteira. */
  pardaPara?: Jogador;
  naoSobeTruco?: Jogador;
  semEnvidoPara?: Jogador;
  /** Um dos adversários abre toda vaza (Pala Invisível). */
  adversarioPrimeiro?: boolean;
  trucoCorridoCheio?: Jogador;
  /** Estas são só de quem tem o amuleto. */
  envidoQualquerVaza?: readonly Assento[];
  saci?: readonly AssentoJogador[];
  /** Posição da carta de cada jogador (lugares 0 e 2) que só pode sair na última vaza (Noiva da Serra). */
  presas?: readonly (number | undefined)[];
  /** Por jogador, as posições das cartas que mostram só o naipe (Teiniaguá). */
  semNumero?: readonly (readonly number[] | undefined)[];
  /** A primeira carta de cada adversário fica virada para um jogador até ele jogar a dele (Fantasma Tropeiro). */
  primeiraVirada?: boolean;
}

export type Comparador = (minha: Carta, dele: Carta) => number;

export class MaoDupla {
  /** Quantos lugares tem a roda. */
  readonly n: Roda;
  readonly assentos: readonly Assento[];
  readonly mao: Assento;
  readonly cartasIniciais: PorAssento<Carta[]>;
  readonly eventos: EventoDupla[] = [];
  readonly vazas: VazaDupla[] = [];
  /** Tentos da mão, por equipe. */
  readonly pontos: [number, number] = [0, 0];
  readonly cantosVencidos: CantoVencido[] = [];
  readonly regrasEnvido: PorAssento<OpcoesEnvido>;
  readonly pardaPara: Jogador | null;
  readonly semEnvido: boolean;
  readonly adversarioPrimeiro: boolean;

  private readonly o: OpcoesMaoDupla;
  private readonly naMao: PorAssento<Carta[]>;
  private readonly vistas: VistaDaDupla[];
  private vez: Assento;
  private _pendente: Pendente | null = null;
  private _quemCantou: Assento | null = null;
  private trucoSuspenso: { p: Extract<Pendente, { tipo: 'truco' }>; quem: Assento } | null = null;
  private _nivelTruco: 1 | 2 | 3 | 4 = 1;
  private palavraTruco: Jogador | null = null;
  private envidoEncerrado = false;
  private saciDisponivel: AssentoJogador[];
  /** Por lugar; os adversários nunca têm carta presa. */
  private readonly presas: PorAssento<Carta | null>;
  /** Cartas que mostram só o naipe a quem as tem na mão (Teiniaguá). */
  readonly semNumero = new Set<Carta>();
  private _terminada = false;
  private _vencedor: Jogador | null = null;
  private _motivoFim: MotivoFim | null = null;

  constructor(o: OpcoesMaoDupla) {
    for (const cs of o.cartas) if (cs.length !== 3) throw new Error('Cada jogador precisa de 3 cartas.');
    if (o.cartas.length !== 4 && o.cartas.length !== 6) throw new Error('A roda tem 4 ou 6 lugares.');
    this.o = o;
    this.n = o.cartas.length;
    this.assentos = assentosDe(this.n);
    this.mao = o.mao;
    this.cartasIniciais = o.cartas.map((c) => [...c]) as PorAssento<Carta[]>;
    this.naMao = o.cartas.map((c) => [...c]) as PorAssento<Carta[]>;
    this.regrasEnvido = (o.regrasEnvido ?? this.assentos.map(() => ({}))) as PorAssento<OpcoesEnvido>;
    this.pardaPara = o.pardaPara ?? null;
    this.semEnvido = o.semEnvido ?? false;
    this.adversarioPrimeiro = o.adversarioPrimeiro ?? false;
    this.saciDisponivel = [...(o.saci ?? [])];
    this.presas = this.assentos.map((a) => {
      const k = equipeDe(a) === 0 ? o.presas?.[a / 2] : undefined;
      return k === undefined ? null : this.naMao[a][k]!;
    }) as PorAssento<Carta | null>;
    for (const a of this.assentos) if (equipeDe(a) === 0) for (const i of o.semNumero?.[a / 2] ?? []) this.semNumero.add(this.naMao[a][i]!);
    this.vez = this.quemAbre(o.mao);
    this.abrirVaza();
    this.vistas = this.assentos.filter((a) => equipeDe(a) === 0).map((a) => new VistaDaDupla(this, a as AssentoJogador));
  }

  private abrirVaza(): void {
    this.vazas.push({ primeiro: this.vez, cartas: this.assentos.map(() => null) as unknown as PorAssento<Carta | null> });
  }

  /** Quem abre a vaza que caberia a `a`: com a Pala Invisível, o adversário mais perto. */
  quemAbre(a: Assento): Assento {
    return this.adversarioPrimeiro && equipeDe(a) === 0 ? proximoAssento(a, this.n) : a;
  }

  // ---------- Leitura do estado ----------

  /** A mão pelos olhos de um dos jogadores. É sempre o mesmo objeto para o mesmo lugar. */
  vista(a: AssentoJogador): VistaDaDupla {
    return this.vistas[a / 2]!;
  }
  get terminada(): boolean {
    return this._terminada;
  }
  get vencedor(): Jogador | null {
    return this._vencedor;
  }
  get motivoFim(): MotivoFim | null {
    return this._motivoFim;
  }
  get pendente(): Pendente | null {
    return this._pendente;
  }
  /** Lugar de quem fez o canto pendente. */
  get quemCantou(): Assento | null {
    return this._quemCantou;
  }
  get nivelTruco(): 1 | 2 | 3 | 4 {
    return this._nivelTruco;
  }
  /**
   * Quem pode agir agora: o da vez ou, com canto pendente, qualquer um da outra equipe. Se algum
   * deles tem flor para cantar, a palavra é dele; flor só quem tem responde.
   */
  get decidem(): Assento[] {
    if (this._terminada) return [];
    if (!this._pendente) return [this.vez];
    const primeiro = proximoAssento(this._quemCantou!, this.n);
    const dupla = [primeiro, ...parceirosDe(primeiro, this.n)];
    const daFlor = dupla.filter((a) => (this._pendente!.tipo === 'flor' ? this.temFlorDe(a) : this.podeCantarFlor(a)));
    return daFlor.length ? daFlor : dupla;
  }
  /** Algum parceiro de `a` tem flor e ainda pode cantá-la. */
  parceiroTemFlorACantar(a: Assento): boolean {
    return parceirosDe(a, this.n).some((b) => this.podeCantarFlor(b));
  }
  get equipeQueDecide(): Jogador {
    return this._pendente ? outro(this._pendente.cantou) : equipeDe(this.vez);
  }
  /** De quem é a vez de jogar carta, sem contar cantos pendentes. */
  get assentoDaVez(): Assento {
    return this.vez;
  }
  /** Carta de `a` que ainda não pode sair. A última carta da mão sempre pode. */
  presaDe(a: Assento): Carta | null {
    return this.naMao[a].length > 1 ? this.presas[a] : null;
  }
  /** Cartas dos adversários que `a` ainda vê viradas na mesa. */
  viradasPara(a: Assento): readonly Carta[] {
    if (!this.o.primeiraVirada || equipeDe(a) === 1 || this._terminada || this.jaJogouNaPrimeira(a)) return [];
    const { cartas } = this.vazas[0]!;
    return cartas.filter((c, b): c is Carta => equipeDe(b as Assento) === 1 && c !== null);
  }
  get vazaAtual(): VazaDupla {
    return this.vazas[this.vazas.length - 1]!;
  }
  cartasNaMao(a: Assento): readonly Carta[] {
    return this.naMao[a];
  }
  pontosEnvidoDe(a: Assento): number {
    return pontosEnvido(this.cartasIniciais[a], this.regrasEnvido[a]);
  }
  temFlorDe(a: Assento): boolean {
    return temFlor(this.cartasIniciais[a], this.regrasEnvido[a]);
  }
  pontosFlorDe(a: Assento): number {
    return this.temFlorDe(a) ? pontosFlor(this.cartasIniciais[a], this.regrasEnvido[a]) : 0;
  }
  equipeTemFlor(e: Jogador): boolean {
    return this.assentos.some((a) => equipeDe(a) === e && this.temFlorDe(a));
  }
  /** Quem da equipe tem mais pontos de envido (ou de flor); no empate, o mais perto do mão. */
  melhorDaEquipe(e: Jogador, qual: 'envido' | 'flor'): { assento: Assento; pontos: number } {
    let melhor: { assento: Assento; pontos: number } | null = null;
    for (const a of rodaDesde(this.mao, this.n)) {
      if (equipeDe(a) !== e) continue;
      const pontos = qual === 'envido' ? this.pontosEnvidoDe(a) : this.pontosFlorDe(a);
      if (!melhor || pontos > melhor.pontos) melhor = { assento: a, pontos };
    }
    return melhor!;
  }

  /** Compara a carta do jogador `a` (0, 2 ou 4) com a de um adversário, com os amuletos dele. */
  comparar(a: AssentoJogador, minha: Carta, dele: Carta): number {
    return (this.o.comparar?.[a / 2] ?? compararCartas)(minha, dele);
  }
  /** `comparar` visto do lugar `a` (os adversários estão sujeitos aos amuletos do jogador 0). */
  compararDe(a: Assento, minha: Carta, dele: Carta): number {
    return equipeDe(a) === 0 ? this.comparar(a as AssentoJogador, minha, dele) : -this.comparar(0, dele, minha);
  }
  /** As cartas do lugar `a` da mais fraca para a mais forte. Há amuletos que só valem de um lado. */
  daMaisFraca(a: Assento, cartas: readonly Carta[]): Carta[] {
    const perde = (c: Carta) => BARALHO_PADRAO.filter((x) => this.compararDe(a, c, x) < 0).length;
    return [...cartas].sort((x, y) => perde(y) - perde(x));
  }

  jaJogouNaPrimeira(a: Assento): boolean {
    return this.vazas.length > 1 || this.vazas[0]!.cartas[a] !== null;
  }

  private janelaEnvidoAberta(a: Assento): boolean {
    if (this.envidoEncerrado || this.o.semEnvidoPara === equipeDe(a)) return false;
    const p = this._pendente;
    if (p === null && this.o.envidoQualquerVaza?.includes(a) && this.vazaAtual.cartas[a] === null) return true;
    if (this.jaJogouNaPrimeira(a)) return false;
    if (p === null) return this._nivelTruco === 1;
    return p.tipo === 'truco' && p.nivel === 2 && this.trucoSuspenso === null;
  }

  private podeCantarFlor(a: Assento): boolean {
    if (!this.temFlorDe(a) || this.envidoEncerrado || this.jaJogouNaPrimeira(a)) return false;
    const p = this._pendente;
    if (p?.tipo === 'envido') return true;
    // O truco pode ter sido cantado e aceito antes de ele ter a palavra: a flor continua valendo.
    return this.o.semEnvidoPara !== equipeDe(a) && (p === null || (p.tipo === 'truco' && this.trucoSuspenso === null));
  }

  /** O que o jogador do lugar `a` pode fazer agora. */
  acoesValidas(a: Assento): Acao[] {
    if (!this.decidem.includes(a)) return [];
    const e = equipeDe(a);
    const acoes: Acao[] = [];
    const cantar = (canto: Canto) => acoes.push({ tipo: 'cantar', canto });
    const envidos = () => {
      if (!this.janelaEnvidoAberta(a) || this.semEnvido || this.parceiroTemFlorACantar(a)) return;
      cantar('envido');
      cantar('real_envido');
      cantar('falta_envido');
    };
    const p = this._pendente;
    if (p === null) {
      for (const carta of this.naMao[a]) if (carta !== this.presaDe(a)) acoes.push({ tipo: 'jogar', carta });
      if (this._nivelTruco === 1) cantar('truco');
      else if (this.palavraTruco === e && this._nivelTruco < 4 && this.o.naoSobeTruco !== e) {
        cantar(CANTO_TRUCO_POR_NIVEL[(this._nivelTruco + 1) as 3 | 4]);
      }
      envidos();
      if (this.podeCantarFlor(a)) cantar('flor');
      acoes.push({ tipo: 'ir_ao_baralho' });
      return acoes;
    }
    acoes.push({ tipo: 'quero' });
    const ultimo = p.tipo === 'truco' ? null : p.cadeia[p.cadeia.length - 1];
    if (ultimo !== 'flor') acoes.push({ tipo: 'nao_quero' });
    switch (p.tipo) {
      case 'envido':
        if (ultimo !== 'falta_envido') {
          if (!p.cadeia.includes('real_envido')) cantar('real_envido');
          cantar('falta_envido');
        }
        if (this.podeCantarFlor(a)) cantar('flor');
        break;
      case 'flor':
        if (ultimo === 'flor') cantar('contraflor');
        if (ultimo !== 'contraflor_resto') cantar('contraflor_resto');
        break;
      case 'truco':
        if (p.nivel < 4 && this.o.naoSobeTruco !== e) cantar(CANTO_TRUCO_POR_NIVEL[(p.nivel + 1) as 3 | 4]);
        envidos();
        if (this.podeCantarFlor(a)) cantar('flor');
        break;
    }
    return acoes;
  }

  ehValida(a: Assento, acao: Acao): boolean {
    if (acao.tipo === 'jogar') {
      const peca = this.naMao[a][indiceDaCarta(this.naMao[a], acao.carta)];
      if (peca && peca === this.presaDe(a)) return false;
    }
    const chave = chaveAcao(acao);
    return this.acoesValidas(a).some((x) => chaveAcao(x) === chave);
  }

  /** Mates: cada um troca antes de jogar a sua primeira carta e antes de qualquer canto da mão. */
  podeTrocar(a: Assento): boolean {
    return !this._terminada && !this._pendente && !this.jaJogouNaPrimeira(a) && !this.eventos.some((e) => e.tipo === 'cantou');
  }

  trocarCartas(a: Assento, sai: readonly Carta[], entra: readonly Carta[]): void {
    if (!this.podeTrocar(a)) throw new Error('Não dá mais para trocar cartas nesta mão.');
    if (sai.length !== entra.length) throw new Error('Troca precisa do mesmo número de cartas.');
    const indices = sai.map((c) => indiceDaCarta(this.naMao[a], c));
    if (indices.some((k) => k < 0)) throw new Error('Carta para trocar não está na mão.');
    sai.forEach((c, i) => {
      const k = indiceDaCarta(this.naMao[a], c);
      if (this.naMao[a][k] === this.presas[a]) this.presas[a] = entra[i]!;
      if (this.semNumero.has(this.naMao[a][k]!)) this.semNumero.add(entra[i]!);
      this.naMao[a][k] = entra[i]!;
      this.cartasIniciais[a][indiceDaCarta(this.cartasIniciais[a], c)] = entra[i]!;
    });
  }

  // ---------- Execução ----------

  aplicar(a: Assento, acao: Acao): void {
    if (!this.ehValida(a, acao)) throw new Error(`Ação inválida agora para o lugar ${a}: ${chaveAcao(acao)}`);
    switch (acao.tipo) {
      case 'jogar':
        return this.jogar(a, acao.carta);
      case 'cantar':
        return this.cantar(a, acao.canto);
      case 'quero':
        return this.quero(a);
      case 'nao_quero':
        return this.naoQuero(a);
      case 'ir_ao_baralho':
        return this.irAoBaralho(a);
    }
  }

  private marcar(e: Jogador, pontos: number, motivo: MotivoPontos): void {
    this.pontos[e] += pontos;
    this.eventos.push({ tipo: 'pontos', jogador: e, pontos, motivo });
    if (!this._terminada && this.o.deveEncerrar?.(this)) this.terminar(null, 'alvo');
  }

  private terminar(vencedor: Jogador | null, motivo: MotivoFim): void {
    this._terminada = true;
    this._vencedor = vencedor;
    this._motivoFim = motivo;
    this._pendente = null;
    this.eventos.push({ tipo: 'fim', vencedor, motivo });
  }

  /**
   * Resultado de uma vaza completa. Uma equipe vence se uma carta dela ganha de todas do outro
   * lado; se nenhuma ganha, é parda. Comparar só entre equipes respeita os amuletos de cada jogador.
   */
  resolverVaza(cartas: PorAssento<Carta>, primeiro: Assento): { equipe: Jogador | null; assento: Assento | null } {
    const vence = (a: Assento): boolean =>
      this.assentos.every((b) => {
        if (equipeDe(a) === equipeDe(b)) return true;
        return equipeDe(a) === 0
          ? this.comparar(a as AssentoJogador, cartas[a], cartas[b]) > 0
          : this.comparar(b as AssentoJogador, cartas[b], cartas[a]) < 0;
      });
    let ganhou: Assento | null = null;
    for (const a of rodaDesde(primeiro, this.n)) {
      if (vence(a) && (ganhou === null || forca(cartas[a]) > forca(cartas[ganhou]))) ganhou = a;
    }
    return { equipe: ganhou === null ? null : equipeDe(ganhou), assento: ganhou };
  }

  /** Quem abre a vaza seguinte. */
  abreDepois(primeiro: Assento, vencedor: Jogador | null, ganhou: Assento | null): Assento {
    if (ganhou !== null) return this.quemAbre(ganhou);
    // Parda que uma regra deu a uma equipe: abre o primeiro dela na ordem da vaza.
    if (vencedor !== null) return this.quemAbre(rodaDesde(primeiro, this.n).find((a) => equipeDe(a) === vencedor)!);
    return this.quemAbre(primeiro);
  }

  private jogar(a: Assento, carta: Carta): void {
    const jogada = this.naMao[a].splice(indiceDaCarta(this.naMao[a], carta), 1)[0]!;
    const vaza = this.vazaAtual;
    vaza.cartas[a] = jogada;
    this.eventos.push({ tipo: 'jogou', jogador: equipeDe(a), assento: a, carta: jogada });
    if (vaza.cartas.some((c) => c === null)) {
      this.vez = proximoAssento(a, this.n);
      return;
    }
    let r = this.resolverVaza(vaza.cartas as PorAssento<Carta>, vaza.primeiro);
    if (r.equipe === 1) r = this.tentarSaci(vaza) ?? r;
    vaza.parda = r.equipe === null;
    vaza.ganhou = r.assento;
    vaza.vencedor = r.equipe ?? this.pardaPara;
    this.eventos.push({ tipo: 'vaza', indice: this.vazas.length - 1, vencedor: vaza.vencedor });
    const vencedor = vencedorPorVazas(this.vazas.map((v) => v.vencedor as Jogador | null), equipeDe(this.mao));
    if (vencedor !== undefined) {
      if (this._nivelTruco >= 2) {
        this.cantosVencidos.push({ jogador: vencedor, canto: CANTO_TRUCO_POR_NIVEL[this._nivelTruco as 2 | 3 | 4], querido: true });
      }
      this.marcar(vencedor, this._nivelTruco, 'truco');
      if (!this._terminada) this.terminar(vencedor, 'vazas');
      return;
    }
    this.vez = this.abreDepois(vaza.primeiro, vaza.vencedor, r.assento);
    this.abrirVaza();
  }

  /** Pito do Saci: a dupla ia perder a vaza, e a menor carta da mão de quem tem o amuleto que a vence entra no lugar. */
  private tentarSaci(vaza: VazaDupla): { equipe: Jogador | null; assento: Assento | null } | null {
    for (const s of this.saciDisponivel) {
      const minha = vaza.cartas[s]!;
      const opcoes = this.daMaisFraca(s, this.naMao[s].filter((c) => c !== this.presas[s]));
      for (const entra of opcoes) {
        const cartas = [...vaza.cartas] as PorAssento<Carta>;
        cartas[s] = entra;
        const r = this.resolverVaza(cartas, vaza.primeiro);
        if (r.equipe !== 0) continue;
        this.saciDisponivel = this.saciDisponivel.filter((x) => x !== s);
        this.naMao[s][this.naMao[s].indexOf(entra)] = minha;
        vaza.cartas[s] = entra;
        this.eventos.push({ tipo: 'saci', jogador: 0, assento: s, sai: minha, entra });
        return r;
      }
    }
    return null;
  }

  private cantar(a: Assento, canto: Canto): void {
    const e = equipeDe(a);
    this.eventos.push({ tipo: 'cantou', jogador: e, assento: a, canto });
    const p = this._pendente;
    const suspender = () => {
      if (p?.tipo === 'truco') this.trucoSuspenso = { p, quem: this._quemCantou! };
    };
    const pendurar = (novo: Pendente) => {
      this._pendente = novo;
      this._quemCantou = a;
    };
    switch (canto) {
      case 'envido':
      case 'real_envido':
      case 'falta_envido':
        suspender();
        return pendurar({ tipo: 'envido', cadeia: [...(p?.tipo === 'envido' ? p.cadeia : []), canto], cantou: e });
      case 'flor':
        suspender();
        if (this.equipeTemFlor(outro(e))) return pendurar({ tipo: 'flor', cadeia: ['flor'], cantou: e });
        this.encerrarEnvido();
        this.cantosVencidos.push({ jogador: e, canto: 'flor' });
        return this.marcar(e, this.regrasEnvido[a].florVale ?? 3, 'flor');
      case 'contraflor':
      case 'contraflor_resto':
        if (p?.tipo !== 'flor') throw new Error('Contraflor sem flor.');
        return pendurar({ tipo: 'flor', cadeia: [...p.cadeia, canto], cantou: e });
      case 'truco':
      case 'retruco':
      case 'vale_quatro':
        // Subir em vez de responder equivale a aceitar o canto anterior.
        if (p?.tipo === 'truco') this._nivelTruco = p.nivel;
        return pendurar({ tipo: 'truco', nivel: (this._nivelTruco + 1) as 2 | 3 | 4, cantou: e });
    }
  }

  private encerrarEnvido(): void {
    this.envidoEncerrado = true;
    this._pendente = this.trucoSuspenso?.p ?? null;
    this._quemCantou = this.trucoSuspenso?.quem ?? null;
    this.trucoSuspenso = null;
  }

  /** Equipe com o maior envido (ou flor) da roda; no empate, a de quem está mais perto do mão. */
  private vencedorDaRoda(qual: 'envido' | 'flor'): Jogador {
    const [a, b] = [this.melhorDaEquipe(0, qual), this.melhorDaEquipe(1, qual)];
    if (a.pontos !== b.pontos) return a.pontos > b.pontos ? 0 : 1;
    const roda = rodaDesde(this.mao, this.n);
    return roda.indexOf(a.assento) < roda.indexOf(b.assento) ? 0 : 1;
  }

  private quero(a: Assento): void {
    const e = equipeDe(a);
    this.eventos.push({ tipo: 'quis', jogador: e, assento: a });
    const p = this._pendente!;
    if (p.tipo === 'truco') {
      this._nivelTruco = p.nivel;
      this.palavraTruco = e;
      this._pendente = null;
      this._quemCantou = null;
      return;
    }
    const ultimo = p.cadeia[p.cadeia.length - 1]!;
    const vencedor = this.vencedorDaRoda(p.tipo);
    this.cantosVencidos.push({ jogador: vencedor, canto: ultimo, querido: true });
    this.encerrarEnvido();
    if (p.tipo === 'envido') {
      const valor = p.cadeia.includes('falta_envido') ? this.falta() : somaEnvido(p.cadeia);
      this.marcar(vencedor, valor, 'envido');
    } else {
      this.marcar(vencedor, ultimo === 'contraflor_resto' ? 6 + this.falta() : 6, ultimo === 'flor' ? 'flor_contra_flor' : 'contraflor');
    }
  }

  private falta(): number {
    return this.o.valorFalta?.() ?? 12;
  }

  private naoQuero(a: Assento): void {
    this.eventos.push({ tipo: 'nao_quis', jogador: equipeDe(a), assento: a });
    const p = this._pendente!;
    if (p.tipo === 'truco') {
      const nivel = (this.o.trucoCorridoCheio === p.cantou ? p.nivel : Math.max(2, p.nivel - 1)) as 2 | 3 | 4;
      this.cantosVencidos.push({ jogador: p.cantou, canto: CANTO_TRUCO_POR_NIVEL[nivel], corrido: true });
      this.marcar(p.cantou, p.nivel - 1, 'truco_nao_querido');
      if (!this._terminada) this.terminar(p.cantou, 'nao_quero');
      return;
    }
    const anterior = p.cadeia[p.cadeia.length - 2];
    this.cantosVencidos.push({ jogador: p.cantou, canto: anterior ?? p.tipo, corrido: true });
    this.encerrarEnvido();
    if (p.tipo === 'envido') this.marcar(p.cantou, Math.max(1, somaEnvido(p.cadeia.slice(0, -1))), 'envido_nao_querido');
    else this.marcar(p.cantou, anterior === 'contraflor' ? 6 : 4, 'contraflor_nao_querida');
  }

  private irAoBaralho(a: Assento): void {
    this.eventos.push({ tipo: 'foi_ao_baralho', jogador: equipeDe(a), assento: a });
    const vencedor = outro(equipeDe(a));
    if (this._nivelTruco >= 2) {
      this.cantosVencidos.push({ jogador: vencedor, canto: CANTO_TRUCO_POR_NIVEL[this._nivelTruco as 2 | 3 | 4], corrido: true });
    }
    this.marcar(vencedor, this._nivelTruco, 'baralho');
    if (!this._terminada) this.terminar(vencedor, 'baralho');
  }
}

function somaEnvido(cadeia: readonly string[]): number {
  return cadeia.reduce((s, c) => s + (VALOR_ENVIDO[c as keyof typeof VALOR_ENVIDO] ?? 0), 0);
}

/**
 * A mão em dupla vista por um dos jogadores, com a mesma cara de uma `Mao` de 1 contra 1:
 * 0 é "eu e a minha dupla" e 1 é a dupla adversária. É por ela que a Glória e os amuletos
 * contam. Tudo o que a dupla vence vale para os dois, e cada um pontua com as próprias
 * cartas: numa vaza da dupla, contam a carta que matou e a do parceiro.
 */
export class VistaDaDupla implements LeituraDaMao {
  constructor(
    readonly dupla: MaoDupla,
    readonly assento: AssentoJogador,
  ) {}

  get mao(): Jogador {
    return equipeDe(this.dupla.mao);
  }
  get eventos(): readonly EventoDupla[] {
    return this.dupla.eventos;
  }
  get pontos(): readonly [number, number] {
    return this.dupla.pontos;
  }
  get cantosVencidos(): readonly CantoVencido[] {
    return this.dupla.cantosVencidos;
  }
  get terminada(): boolean {
    return this.dupla.terminada;
  }
  get vencedor(): Jogador | null {
    return this.dupla.vencedor;
  }
  get motivoFim(): MotivoFim | null {
    return this.dupla.motivoFim;
  }
  get pendente(): Pendente | null {
    return this.dupla.pendente;
  }
  get nivelTruco(): 1 | 2 | 3 | 4 {
    return this.dupla.nivelTruco;
  }
  get semEnvido(): boolean {
    return this.dupla.semEnvido;
  }
  /** Equipe que decide. Para saber se é a sua vez mesmo, veja `minhaVez`. */
  get quemDecide(): Jogador {
    return this.dupla.equipeQueDecide;
  }
  get minhaVez(): boolean {
    return this.dupla.decidem.includes(this.assento);
  }
  comparar(minha: Carta, dele: Carta): number {
    return this.dupla.comparar(this.assento, minha, dele);
  }
  get cartaPresa(): Carta | null {
    return this.dupla.presaDe(this.assento);
  }
  get semNumero(): ReadonlySet<Carta> {
    return this.dupla.semNumero;
  }
  get cartasViradas(): readonly Carta[] {
    return this.dupla.viradasPara(this.assento);
  }
  /** Cada vaza com a minha carta e a mais forte dos adversários. */
  get vazas(): Vaza[] {
    return this.dupla.vazas.map((v) => {
      const deles = v.cartas.filter((_, a) => a % 2 === 1).filter((c): c is Carta => c !== null).sort((x, y) => forca(y) - forca(x));
      const g = v.ganhou ?? null;
      const doParceiro = g !== null && g !== this.assento && equipeDe(g) === 0;
      return { primeiro: equipeDe(v.primeiro), cartas: [v.cartas[this.assento], deles[0] ?? null], vencedor: v.vencedor, parda: v.parda, doParceiro };
    });
  }
  get cartasIniciais(): [Carta[], Carta[]] {
    const c = this.dupla.cartasIniciais;
    return [c[this.assento], c.filter((_, a) => a % 2 === 1).flat()];
  }
  cartasNaMao(j: Jogador): readonly Carta[] {
    return j === 0 ? this.dupla.cartasNaMao(this.assento) : this.dupla.assentos.filter((a) => equipeDe(a) === 1).flatMap((a) => this.dupla.cartasNaMao(a));
  }
  /** Os meus pontos; do outro lado, o maior da dupla. */
  pontosEnvidoDe(j: Jogador): number {
    return j === 0 ? this.dupla.pontosEnvidoDe(this.assento) : this.dupla.melhorDaEquipe(1, 'envido').pontos;
  }
  cartasEnvidoDe(j: Jogador): Carta[] {
    const a = j === 0 ? this.assento : this.dupla.melhorDaEquipe(1, 'envido').assento;
    return cartasDoEnvido(this.dupla.cartasIniciais[a], this.dupla.regrasEnvido[a]);
  }
  temFlorDe(j: Jogador): boolean {
    return j === 0 ? this.dupla.temFlorDe(this.assento) : this.dupla.equipeTemFlor(1);
  }
  pontosFlorDe(j: Jogador): number {
    return j === 0 ? this.dupla.pontosFlorDe(this.assento) : this.dupla.melhorDaEquipe(1, 'flor').pontos;
  }
  acoesValidas(): Acao[] {
    return this.dupla.acoesValidas(this.assento);
  }
  podeTrocar(j: Jogador): boolean {
    return j === 0 && this.dupla.podeTrocar(this.assento);
  }
  trocarCartas(j: Jogador, sai: readonly Carta[], entra: readonly Carta[]): void {
    if (j !== 0) throw new Error('Só dá para trocar as próprias cartas.');
    this.dupla.trocarCartas(this.assento, sai, entra);
  }
}
