import { type Aleatorio, type Carta, NAIPES, type Naipe, criarBaralho, embaralhar, mesmaCarta } from './cartas';
import { type OpcoesEnvido, servePara } from './envido';
import { type Montes, type NiveisBenzedura, type ResumoGloria, calcularGloria } from './gloria';
import { type Jogador, type LeituraDaMao, Mao, type OpcoesMao, outro } from './mao';

/**
 * Uma mesa do jogo: o jogador (0) precisa juntar `metaGloria` antes que o
 * adversário (1) marque `alvoAdversario` tentos. Os tentos do jogador viram Glória;
 * os do adversário vão direto para o placar dele, sem multiplicador.
 */
export interface OpcoesMesa {
  metaGloria: number;
  /** Conta da Glória em teste (conta nova ou Dois montes): sem o Pagou para ver. */
  contaEmTeste?: boolean;
  /** Tentos que o adversário precisa para vencer a mesa. Padrão 12. */
  alvoAdversario?: number;
  /** Quanto de `alvoAdversario` vem de amuletos (em dupla, os dos dois jogadores somam). */
  alvoExtra?: number;
  niveis?: NiveisBenzedura;
  /** Quem é mão na primeira mão. Padrão: o jogador. */
  primeiroMao?: Jogador;
  aleatorio?: Aleatorio;
  /** Baralho do jogador (pode ter cartas a mais, a menos ou repetidas). Padrão: 40 cartas. */
  baralhoJogador?: readonly Carta[];
  /** Mates (trocas de cartas) por mesa. Padrão 3. */
  mates?: number;
  /** Comparação de cartas no truco, se algum amuleto mudar a hierarquia. */
  comparar?: (a: Carta, b: Carta) => number;
  /** Ajusta a Glória da mão (amuletos). Recebe o cálculo base. */
  pontuar?: (base: ResumoGloria, ctx: ContextoPontuacao) => ResumoGloria;
  /** Quantos tentos o adversário leva desta mão. Padrão: os pontos dele na mão. Recebe as mãos já fechadas da mesa. */
  tentosAdversarioDaMao?: (mao: LeituraDaMao, anteriores: readonly LeituraDaMao[], tentos?: number) => number;
  /** Baralho do adversário (Troca de Baralhos). Padrão: as 40 cartas. */
  baralhoAdversario?: readonly Carta[];
  /** Trocas de 1 carta por mão que não gastam mate (Vela do Negrinho). */
  trocaGratisPorMao?: number;
  /** Quantas cartas cada mate troca (padrão 2; Rede de Pesca: 3). */
  cartasPorTroca?: number;
  /** O mate completa a flor: ficando 2 cartas do mesmo naipe, a que entra é desse naipe (Muda de Flor). */
  mateDoNaipe?: boolean;
  /** Regras extras da mão vindas de amuletos. */
  extrasMao?: Pick<OpcoesMao, 'semEnvidoPara' | 'envidoQualquerVaza' | 'primeiroSempre' | 'saci' | 'trucoCorridoCheio' | 'abreComAFraca' | 'semTrucoPara' | 'sempreComAPalavra'>;
  /** Mates que voltam ao fim da mão, sem passar do total da mesa (Cuia Cheia). */
  matesDeVolta?: (mao: LeituraDaMao) => number;
  /** Carta que o jogador guardou da mão anterior: ele a recebe de novo e compra só as outras (Carta na Manga). */
  cartaGuardada?: () => Carta | null;
  /** O adversário ia fechar a mesa: se devolver um placar, ele fica com esses tentos e a mesa segue (Breve de São Bento). */
  salvar?: (alvo: number) => { tentos: number; amuleto: string } | null;
  /** Tentos com que o adversário começa (Tropeiro). */
  tentosIniciaisAdversario?: number;
  /** Regras de envido e flor do jogador (amuletos). */
  regrasEnvidoJogador?: OpcoesEnvido;
  /** Sem envido na mesa (Delegado). */
  semEnvido?: boolean;
  /** Vaza parda vai para este jogador (Juiz de Paz). */
  pardaPara?: Jogador;
  /** O adversário não pode subir o truco (Boleadeira). */
  adversarioNaoSobe?: boolean;
  /**
   * Chamado ao dar as cartas de cada mão, antes de a mão começar. Pode mexer nas cartas do
   * jogador (`minhas`, trocando por cartas de `resto`), mudar a comparação só nesta mão e
   * deixar um aviso para a tela. Usado pelas Assombrações.
   */
  aoDarCartas?: (ctx: ContextoDistribuicao) => AjusteDaMao | void;
  /** A primeira carta do adversário em cada mão fica virada até o jogador jogar a dele (Fantasma Tropeiro). */
  primeiraVirada?: boolean;
  /** Cartas do baralho do jogador que não voltam nesta mesa. A lista pode crescer durante a mesa (Mãe-d'Água). */
  foraDoBaralho?: readonly Carta[];
  /** Se o jogador trucou em cada uma das últimas mãos da corrida, antes desta mesa (fama de trucador). */
  trucosAnteriores?: readonly boolean[];
  /** Tentos que o adversário ganha quando a mão termina, além dos que venceu nela (Porca dos Sete Leitões). */
  tentosNoFimDaMao?: (mao: LeituraDaMao, anteriores: readonly LeituraDaMao[]) => number;
}

/** O que as Assombrações mudam numa mão, ao dar as cartas. */
export interface AjusteDaMao {
  comparar?: (a: Carta, b: Carta) => number;
  aviso?: string;
  /** Posição da carta do jogador que só pode sair na última vaza (Noiva da Serra). */
  presa?: number;
  /** Posição da carta do adversário que só pode sair na última vaza (Véu da Noiva). */
  presaDele?: number;
  /** Posições das cartas do jogador que mostram só o naipe (Teiniaguá). */
  semNumero?: readonly number[];
  /** Carta que saiu da mão antes de a mão começar, e a que ficou no lugar dela (Boitatá). */
  queimada?: CartaQueimada;
  /** Cartas que trocaram de mão (Baile dos Enforcados). */
  permuta?: Permuta;
}

export interface Permuta {
  dada: Carta;
  recebida: Carta;
}

export interface CartaQueimada {
  sai: Carta;
  entra: Carta;
}

export interface ContextoDistribuicao {
  indiceMao: number;
  minhas: Carta[];
  /** As cartas do adversário (em dupla, do que joga logo depois deste jogador). */
  dele: Carta[];
  /** O que sobrou do baralho do jogador, na ordem em que ele vai comprar. */
  resto: Carta[];
  /** O que sobrou do baralho do adversário (Brasa do Boitatá). Só em 1 contra 1. */
  restoDele?: Carta[];
  /** A comparação de cartas que vale nesta mão (a do jogador é sempre a primeira). */
  comparar?: (a: Carta, b: Carta) => number;
}

export interface ContextoPontuacao {
  mao: LeituraDaMao;
  /** Quantas mãos já foram fechadas nesta mesa antes desta (0 = primeira mão). */
  indiceMao: number;
  matesRestantes: number;
  matesPorMesa: number;
  /** Tentos do adversário antes desta mão. */
  tentosAdversario?: number;
  /** Mãos já fechadas nesta mesa, da primeira à última. */
  anteriores?: readonly LeituraDaMao[];
  /** Raiva do adversário no fim da mão. */
  raiva?: number;
  /** Os montes da mesa antes desta mão (conta Dois montes). */
  montes?: Montes;
}

/** O baralho sem as cartas que estão fora nesta mesa. */
export function baralhoDaMesa(baralho: readonly Carta[], fora: readonly Carta[] = []): Carta[] {
  return baralho.filter((c) => !fora.includes(c));
}

export type ResultadoMesa = 'vitoria' | 'derrota' | null;

/** Até onde vai a raiva do adversário numa mesa. */
export const RAIVA_MAXIMA = 3;

/**
 * Raiva do adversário: cada vez que ele corre de um canto seu (envido, flor ou truco), fica
 * mais brabo; cada vez que quer, desabafa um pouco. Vai de 0 a `RAIVA_MAXIMA` e zera a cada mesa.
 */
export function raivaDoAdversario(maos: readonly Pick<LeituraDaMao, 'eventos'>[]): number {
  let raiva = 0;
  for (const m of maos) {
    for (const e of m.eventos) {
      if (e.tipo === 'nao_quis' && e.jogador === 1) raiva = Math.min(RAIVA_MAXIMA, raiva + 1);
      else if (e.tipo === 'quis' && e.jogador === 1) raiva = Math.max(0, raiva - 1);
    }
  }
  return raiva;
}

/** Quantas mãos os adversários lembram: quem muda de jeito perde a fama. */
export const MAOS_DA_FAMA = 20;
/** Até onde vai a fama de trucador. */
export const FAMA_MAXIMA = 3;
/** Fração das mãos (com as de base) em que a fama começa e em que chega ao máximo. */
const TRUCA_MUITO = 0.84;
const TRUCA_SEMPRE = 0.93;
/** Mãos comuns somadas à conta: no começo da corrida, a fama só vem depois de 5 mãos trucadas seguidas. */
const MAOS_DE_BASE = 6;
const TRUCOS_DE_BASE = 4.5;

/** O jogador cantou truco, retruco ou vale quatro nesta mão. */
export const trucouNaMao = (mao: Pick<LeituraDaMao, 'eventos'>): boolean =>
  mao.eventos.some((e) => e.tipo === 'cantou' && e.jogador === 0 && (e.canto === 'truco' || e.canto === 'retruco' || e.canto === 'vale_quatro'));

/**
 * Fama de trucador, de 0 a `FAMA_MAXIMA`: quem truca quase toda mão fica falado no pago, e o
 * adversário paga mais para ver e retruca mais. `trucos` diz, mão a mão, se o jogador trucou;
 * só valem as últimas `MAOS_DA_FAMA`, que são coisas que o adversário viu na mesa.
 * Com 20 mãos: 18 trucadas dão fama 1, 19 dão 2 e 20 dão 3.
 */
export function famaDeTrucador(trucos: readonly boolean[]): number {
  const maos = trucos.slice(-MAOS_DA_FAMA);
  const taxa = (maos.filter(Boolean).length + TRUCOS_DE_BASE) / (maos.length + MAOS_DE_BASE);
  const fama = Math.round((FAMA_MAXIMA * (taxa - TRUCA_MUITO)) / (TRUCA_SEMPRE - TRUCA_MUITO));
  return Math.min(FAMA_MAXIMA, Math.max(0, fama));
}

/**
 * Muda de Flor: se ficam na mão 2 cartas do mesmo naipe, põe na frente do monte as cartas desse
 * naipe. A marca Coringa conta para todos os naipes; com 2 Coringas, vale o naipe que tem mais
 * cartas no monte. Em qualquer outro caso, o monte fica como está.
 */
export function naipeNaFrente(monte: readonly Carta[], fica: readonly Carta[], cores = false): Carta[] {
  if (fica.length !== 2) return [...monte];
  // Com o Poncho de Duas Caras, as duas cores valem como naipe.
  const doNaipe = (c: Carta, n: Naipe) => servePara({ ...c, marca: undefined }, n, cores);
  const naMao = (n: Naipe) => fica.filter((c) => servePara(c, n, cores)).length;
  const noMonte = (n: Naipe) => monte.filter((c) => doNaipe(c, n)).length;
  const naipe = [...NAIPES].sort((a, b) => naMao(b) - naMao(a) || noMonte(b) - noMonte(a))[0]!;
  if (naMao(naipe) < 2) return [...monte];
  return [...monte.filter((c) => doNaipe(c, naipe)), ...monte.filter((c) => !doNaipe(c, naipe))];
}

/** As regras da mesa que valem numa mão de 1 contra 1. */
export const regrasDaMao = (o: OpcoesMesa) =>
  ({
    regrasEnvido: [o.regrasEnvidoJogador ?? {}, {}],
    semEnvido: o.semEnvido,
    pardaPara: o.pardaPara,
    naoSobeTruco: o.adversarioNaoSobe ? 1 : undefined,
    primeiraVirada: o.primeiraVirada,
    ...o.extrasMao,
  }) satisfies Partial<OpcoesMao>;

export class Mesa {
  readonly metaGloria: number;
  readonly alvoAdversario: number;
  readonly matesPorMesa: number;
  gloria = 0;
  /** Conta Dois montes: o Lastro e a Gana juntados até aqui (nas outras contas, não mudam). A Gana começa em 1. */
  montes: Montes = { lastro: 0, gana: 1 };
  tentosAdversario = 0;
  mates: number;
  readonly historico: { mao: LeituraDaMao; gloria: ResumoGloria }[] = [];
  niveis: NiveisBenzedura;
  /** Regra especial que vale só para a mão atual (Assombrações). */
  avisoDaMao: string | null = null;
  /** A carta que o Boitatá levou nesta mão, para a tela mostrar o fogo. */
  cartaQueimada: CartaQueimada | null = null;
  /** A troca de pares do Baile nesta mão. */
  permuta: Permuta | null = null;

  protected proximoMao: Jogador;
  private readonly aleatorio: Aleatorio;
  private readonly baralhoJogador: readonly Carta[];
  protected readonly opcoes: OpcoesMesa;
  protected restoJogador: Carta[] = [];
  protected _maoAtual: LeituraDaMao | null = null;
  /** Trocas grátis que sobram na mão atual. */
  trocasGratis = 0;

  constructor(opcoes: OpcoesMesa) {
    this.opcoes = opcoes;
    this.metaGloria = opcoes.metaGloria;
    this.alvoAdversario = opcoes.alvoAdversario ?? 12;
    this.niveis = opcoes.niveis ?? {};
    this.proximoMao = opcoes.primeiroMao ?? 0;
    this.aleatorio = opcoes.aleatorio ?? Math.random;
    this.baralhoJogador = opcoes.baralhoJogador ?? criarBaralho();
    this.matesPorMesa = opcoes.mates ?? 3;
    this.mates = this.matesPorMesa;
    this.tentosAdversario = opcoes.tentosIniciaisAdversario ?? 0;
  }

  get maoAtual(): LeituraDaMao | null {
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

  tentosAdversarioDaMao(mao: LeituraDaMao): number {
    const anteriores = this.historico.map((h) => h.mao);
    const tentos = this.opcoes.tentosAdversarioDaMao ? this.opcoes.tentosAdversarioDaMao(mao, anteriores) : mao.pontos[1];
    return tentos + (mao.terminada ? (this.opcoes.tentosNoFimDaMao?.(mao, anteriores) ?? 0) : 0);
  }

  /** As mãos que contam para o que o chefe junta na mesa (leitões da Porca), com a que está em andamento. */
  get maosDoChefe(): LeituraDaMao[] {
    const maos = this.historico.map((h) => h.mao);
    if (this._maoAtual && !maos.includes(this._maoAtual)) maos.push(this._maoAtual);
    return maos;
  }

  /** Raiva do adversário nesta mesa, contando a mão em andamento (veja `raivaDoAdversario`). */
  get raiva(): number {
    const maos = this.historico.map((h) => h.mao);
    if (this._maoAtual && !maos.includes(this._maoAtual)) maos.push(this._maoAtual);
    return raivaDoAdversario(maos);
  }

  /** Se o jogador trucou em cada mão já fechada, as de antes desta mesa e as dela. */
  get trucos(): boolean[] {
    return [...(this.opcoes.trucosAnteriores ?? []), ...this.historico.map((h) => trucouNaMao(h.mao))];
  }

  /** Fama de trucador do jogador (veja `famaDeTrucador`). Só muda quando uma mão termina. */
  get fama(): number {
    return famaDeTrucador(this.trucos);
  }

  /** O adversário correu do último truco que o jogador cantou nesta mesa (o São Tomé paga o próximo). */
  get correuDoUltimoTruco(): boolean {
    const maos = this.historico.map((h) => h.mao);
    if (this._maoAtual && !maos.includes(this._maoAtual)) maos.push(this._maoAtual);
    let correu = false;
    for (const m of maos) {
      let truco = false;
      for (const e of m.eventos) {
        if (e.tipo === 'cantou') truco = e.jogador === 0 && (e.canto === 'truco' || e.canto === 'retruco' || e.canto === 'vale_quatro');
        else if (truco && (e.tipo === 'quis' || e.tipo === 'nao_quis') && e.jogador === 1) correu = e.tipo === 'nao_quis';
      }
    }
    return correu;
  }

  /** Placar do adversário contando a mão em andamento. */
  get tentosAdversarioAoVivo(): number {
    const m = this._maoAtual;
    return this.tentosAdversario + (m ? this.tentosAdversarioDaMao(m) : 0);
  }

  /**
   * Dá as cartas: o jogador compra do próprio baralho e o adversário de um baralho padrão.
   * `cartas` permite forçar a distribuição (testes).
   */
  novaMao(cartas?: [Carta[], Carta[]]): Mao {
    if (this.resultado) throw new Error('A mesa já terminou.');
    if (this._maoAtual && !this._maoAtual.terminada) throw new Error('A mão atual não terminou.');
    // Uma carta nunca aparece duas vezes na mesa: o adversário não recebe cartas que
    // estão com o jogador, e o jogador não compra (nos mates) cartas que estão com o adversário.
    let distribuicao = cartas;
    let baralhoDele: Carta[] = [];
    const meu = embaralhar(baralhoDaMesa(this.baralhoJogador, this.opcoes.foraDoBaralho), this.aleatorio);
    if (!distribuicao) {
      const guardada = this.opcoes.cartaGuardada?.();
      const k = guardada ? meu.indexOf(guardada) : -1;
      if (k >= 0) meu.unshift(...meu.splice(k, 1));
      const minhas = meu.slice(0, 3);
      baralhoDele = embaralhar(this.opcoes.baralhoAdversario ?? criarBaralho(), this.aleatorio).filter((c) => !minhas.some((m) => mesmaCarta(m, c)));
      distribuicao = [minhas, baralhoDele.splice(0, 3)];
    }
    const naMesa = [...distribuicao[0], ...distribuicao[1]];
    this.restoJogador = meu.filter((c) => !naMesa.some((m) => mesmaCarta(m, c)));
    const minhas = [...distribuicao[0]];
    const dele = [...distribuicao[1]];
    const ajuste = this.opcoes.aoDarCartas?.({
      indiceMao: this.historico.length,
      minhas,
      dele,
      resto: this.restoJogador,
      restoDele: baralhoDele,
    });
    // Se o adversário comprou outra carta, ela sai do baralho do jogador.
    this.restoJogador = this.restoJogador.filter((c) => !dele.some((m) => mesmaCarta(m, c)));
    this.avisoDaMao = ajuste?.aviso ?? null;
    this.cartaQueimada = ajuste?.queimada ?? null;
    this.permuta = ajuste?.permuta ?? null;
    const o = this.opcoes;
    const mao = new Mao({
      ...regrasDaMao(o),
      cartas: [minhas, dele],
      mao: this.proximoMao,
      valorFalta: () => this.valorFalta(),
      deveEncerrar: (_p, m) => this.tentosAdversario + this.tentosAdversarioDaMao(m) >= this.alvoAdversario,
      comparar: ajuste?.comparar ?? o.comparar,
      presa: ajuste?.presa,
      semNumero: ajuste?.semNumero,
      presaDele: ajuste?.presaDele,
    });
    this.trocasGratis = o.trocaGratisPorMao ?? 0;
    this._maoAtual = mao;
    this.proximoMao = outro(this.proximoMao);
    return mao;
  }

  /**
   * Um causo mudou (ou tirou, com `null`) uma carta do baralho no meio da mão: o que ainda vai ser
   * comprado, e o que está fora nesta mesa, acompanha.
   */
  trocarNoBaralho(velha: Carta, nova: Carta | null): void {
    const listas = [this.restoJogador, ...(nova && this.opcoes.foraDoBaralho ? [this.opcoes.foraDoBaralho as Carta[]] : [])];
    for (const lista of listas) {
      const k = lista.indexOf(velha);
      if (k >= 0) lista.splice(k, 1, ...(nova ? [nova] : []));
    }
  }

  podeTrocar(): boolean {
    return (
      (this.mates > 0 || this.trocasGratis > 0) &&
      this.restoJogador.length > 0 &&
      !!this._maoAtual &&
      this._maoAtual.podeTrocar(0)
    );
  }

  /** Quantas cartas dá para trocar de uma vez agora (sem mate, só a troca grátis de 1), sem passar do que resta no baralho. */
  get limiteTroca(): number {
    return Math.min(this.mates > 0 ? (this.opcoes.cartasPorTroca ?? 2) : 1, this.restoJogador.length);
  }

  /**
   * Troca cartas da mão do jogador por cartas do baralho dele. Uma troca de 1 carta usa
   * primeiro a troca grátis da mão (se houver); senão gasta 1 mate (até 2 cartas, ou 3 com a Rede de Pesca).
   */
  trocarCartas(sai: readonly Carta[]): Carta[] {
    const mao = this._maoAtual;
    if (!mao || !this.podeTrocar()) throw new Error('Não dá para trocar agora.');
    const gratis = sai.length === 1 && this.trocasGratis > 0;
    if (sai.length < 1 || sai.length > (gratis ? 1 : this.limiteTroca)) throw new Error('Troca com cartas demais.');
    if (!gratis && this.mates <= 0) throw new Error('Sem mates.');
    if (this.restoJogador.length < sai.length) throw new Error('O baralho acabou.');
    if (this.opcoes.mateDoNaipe) {
      const fica = [...mao.cartasNaMao(0)];
      for (const c of sai) fica.splice(fica.findIndex((x) => mesmaCarta(x, c)), 1);
      this.restoJogador = naipeNaFrente(this.restoJogador, fica, this.opcoes.regrasEnvidoJogador?.coresNaFlor);
    }
    const entra = this.restoJogador.splice(0, sai.length);
    mao.trocarCartas(0, sai, entra);
    if (gratis) this.trocasGratis--;
    else this.mates--;
    return entra;
  }

  /** Devolve os mates que os amuletos dão por esta mão, até o total da mesa (depois de ela pontuar). */
  protected devolverMates(mao: LeituraDaMao): void {
    const voltam = this.opcoes.matesDeVolta?.(mao) ?? 0;
    if (voltam) this.mates = Math.max(this.mates, Math.min(this.matesPorMesa, this.mates + voltam));
  }

  /** Fecha a mão: converte os tentos do jogador em Glória e soma os do adversário. */
  encerrarMao(): ResumoGloria {
    const mao = this._maoAtual;
    if (!mao || !mao.terminada) throw new Error('Não há mão terminada para encerrar.');
    const base = calcularGloria(mao, 0, this.niveis, !this.opcoes.contaEmTeste);
    const resumo = this.opcoes.pontuar
      ? this.opcoes.pontuar(base, {
          mao,
          indiceMao: this.historico.length,
          matesRestantes: this.mates,
          matesPorMesa: this.matesPorMesa,
          tentosAdversario: this.tentosAdversario,
          anteriores: this.historico.map((h) => h.mao),
          montes: this.montes,
          raiva: this.raiva,
        })
      : base;
    this.gloria += resumo.gloria;
    if (resumo.montes) this.montes = resumo.montes.depois;
    this.tentosAdversario = Math.max(0, this.tentosAdversario + this.tentosAdversarioDaMao(mao));
    const salvo = this.gloria < this.metaGloria && this.tentosAdversario >= this.alvoAdversario ? this.opcoes.salvar?.(this.alvoAdversario) : null;
    if (salvo) {
      this.tentosAdversario = salvo.tentos;
      const texto = `O adversário volta para ${salvo.tentos} tentos`;
      (resumo.efeitos ??= []).push({ amuleto: salvo.amuleto, texto });
      resumo.passos?.push({ origem: 'amuleto', nome: salvo.amuleto, texto, lastro: resumo.lastro, gana: resumo.gana, tentos: resumo.tentos });
    }
    this.devolverMates(mao);
    this.historico.push({ mao, gloria: resumo });
    this._maoAtual = null;
    return resumo;
  }
}
