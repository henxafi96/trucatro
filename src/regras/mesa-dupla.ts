import { type Aleatorio, type Carta, criarBaralho, embaralhar, mesmaCarta } from './cartas';
import { type ResumoGloria, calcularGloria } from './gloria';
import type { Jogador, LeituraDaMao } from './mao';
import { type Assento, type AssentoJogador, type Comparador, MaoDupla, type VistaDaDupla, proximoAssento } from './mao-dupla';
import { Mesa, type OpcoesMesa, type ResultadoMesa, baralhoDaMesa, raivaDoAdversario } from './mesa';

/**
 * Uma mesa em dupla: dois jogadores, cada um com o próprio baralho, amuletos, benzeduras e mates,
 * contra dois adversários. A Glória dos dois soma para a mesma meta, e os tentos dos adversários
 * vão para um placar só. As opções de cada jogador vêm da corrida dele (`Corrida.opcoesDaMesa`).
 */
export interface OpcoesMesaDupla {
  jogadores: [OpcoesMesa, OpcoesMesa];
  aleatorio?: Aleatorio;
  /** Quem é mão na primeira mão. Padrão: o jogador do lugar 0. */
  primeiroMao?: Assento;
}

const LUGARES: readonly AssentoJogador[] = [0, 2];

/** Tira de `cartas` uma cópia de cada carta de `usadas` (e não todas: cartas repetidas de um baralho seguem valendo). */
function semUmaCopia(cartas: readonly Carta[], usadas: readonly Carta[]): Carta[] {
  const sobra = [...cartas];
  for (const u of usadas) {
    const k = sobra.findIndex((c) => mesmaCarta(c, u));
    if (k >= 0) sobra.splice(k, 1);
  }
  return sobra;
}
const semNenhuma = (cartas: readonly Carta[], usadas: readonly Carta[]) => cartas.filter((c) => !usadas.some((u) => mesmaCarta(u, c)));

/** A mesa como um dos jogadores a vê: mesma Glória e mesmo placar, mas com os seus mates, amuletos e histórico. */
export class LugarNaDupla extends Mesa {
  /** O que sobrou do baralho dele nesta mão, na ordem da compra. */
  monte: Carta[] = [];

  constructor(
    readonly dupla: MesaDupla,
    readonly assento: AssentoJogador,
    opcoes: OpcoesMesa,
  ) {
    super(opcoes);
  }
  override get maoAtual(): VistaDaDupla | null {
    return this._maoAtual as VistaDaDupla | null;
  }
  override get raiva(): number {
    return this.dupla.raiva;
  }
  override get tentosAdversarioAoVivo(): number {
    return this.dupla.tentosAdversarioAoVivo;
  }
  override tentosAdversarioDaMao(mao: LeituraDaMao): number {
    return this.dupla.tentosAdversarioDaMao((mao as VistaDaDupla).dupla);
  }
  override novaMao(): never {
    throw new Error('Em dupla, quem dá as cartas é a MesaDupla.');
  }
  override encerrarMao(): never {
    throw new Error('Em dupla, quem encerra a mão é a MesaDupla.');
  }

  /** Cartas que ele pode comprar agora: nada que esteja com um adversário ou com ele, nem a cópia que o parceiro tem. */
  comprasPossiveis(minhas: readonly Carta[], doParceiro: readonly Carta[], deles: readonly Carta[]): Carta[] {
    return semUmaCopia(semNenhuma(this.monte, [...minhas, ...deles]), doParceiro);
  }
  private atualizarResto(): void {
    const m = this.maoAtual!.dupla;
    const parceiro = this.assento === 0 ? 2 : 0;
    this.restoJogador = this.comprasPossiveis(m.cartasIniciais[this.assento], m.cartasIniciais[parceiro], [
      ...m.cartasIniciais[1],
      ...m.cartasIniciais[3],
    ]);
  }
  override podeTrocar(): boolean {
    if (!this.maoAtual) return false;
    this.atualizarResto();
    return super.podeTrocar();
  }
  override trocarCartas(sai: readonly Carta[]): Carta[] {
    const entra = super.trocarCartas(sai);
    this.monte = this.monte.filter((c) => !entra.includes(c));
    return entra;
  }

  // ---------- Usados pela MesaDupla ----------

  get opcoesDoJogador(): OpcoesMesa {
    return this.opcoes;
  }
  receberMao(vista: VistaDaDupla, aviso: string | null): void {
    this._maoAtual = vista;
    this.avisoDaMao = aviso;
    this.trocasGratis = this.opcoes.trocaGratisPorMao ?? 0;
  }
  pontuarMao(base: ResumoGloria): ResumoGloria {
    return this.opcoes.pontuar
      ? this.opcoes.pontuar(base, {
          mao: this.maoAtual!,
          indiceMao: this.historico.length,
          matesRestantes: this.mates,
          matesPorMesa: this.matesPorMesa,
          tentosAdversario: this.tentosAdversario,
          anteriores: this.historico.map((h) => h.mao),
        })
      : base;
  }
  guardarMao(gloria: ResumoGloria, total: number, tentosAdversario: number): void {
    this.historico.push({ mao: this.maoAtual!, gloria });
    this._maoAtual = null;
    this.gloria = total;
    this.tentosAdversario = tentosAdversario;
  }
}

export class MesaDupla {
  readonly lugares: [LugarNaDupla, LugarNaDupla];
  readonly metaGloria: number;
  readonly alvoAdversario: number;
  readonly historico: MaoDupla[] = [];
  /** Quanto cada jogador já somou de Glória nesta mesa. */
  readonly gloriaDe: [number, number] = [0, 0];
  tentosAdversario: number;
  private readonly aleatorio: Aleatorio;
  private proximoMao: Assento;
  private _maoAtual: MaoDupla | null = null;

  constructor(o: OpcoesMesaDupla) {
    const [a, b] = o.jogadores;
    this.aleatorio = o.aleatorio ?? Math.random;
    this.proximoMao = o.primeiroMao ?? 0;
    this.metaGloria = a.metaGloria;
    // Os tentos a mais que cada amuleto pede somam; o alvo do chefe conta uma vez só.
    this.alvoAdversario = alvoBase(a) + extraDoAlvo(a) + extraDoAlvo(b);
    this.tentosAdversario = a.tentosIniciaisAdversario ?? 0;
    this.lugares = [
      new LugarNaDupla(this, 0, { ...a, alvoAdversario: this.alvoAdversario }),
      new LugarNaDupla(this, 2, { ...b, metaGloria: this.metaGloria, alvoAdversario: this.alvoAdversario }),
    ];
  }

  get maoAtual(): MaoDupla | null {
    return this._maoAtual;
  }
  get gloria(): number {
    return this.gloriaDe[0] + this.gloriaDe[1];
  }
  get resultado(): ResultadoMesa {
    return this.lugares[0].resultado;
  }
  get raiva(): number {
    const maos = [...this.historico];
    if (this._maoAtual && !maos.includes(this._maoAtual)) maos.push(this._maoAtual);
    return raivaDoAdversario(maos);
  }
  valorFalta(): number {
    return Math.max(1, this.alvoAdversario - this.tentosAdversario);
  }
  /** Tentos que os adversários levam da mão, depois dos amuletos dos dois jogadores. */
  tentosAdversarioDaMao(mao: MaoDupla): number {
    // As vazas são da dupla: o que o chefe ganha com elas conta uma vez só.
    const [l] = this.lugares;
    const doChefe = mao.terminada ? (l.opcoesDoJogador.tentosNoFimDaMao?.(mao.vista(l.assento), l.historico.map((h) => h.mao)) ?? 0) : 0;
    return doChefe + Math.max(
      0,
      this.lugares.reduce((tentos, l) => {
        const f = l.opcoesDoJogador.tentosAdversarioDaMao;
        return f ? f(mao.vista(l.assento), l.historico.map((h) => h.mao), tentos) : tentos;
      }, mao.pontos[1]),
    );
  }
  get tentosAdversarioAoVivo(): number {
    return this.tentosAdversario + (this._maoAtual ? this.tentosAdversarioDaMao(this._maoAtual) : 0);
  }

  /** Dá as cartas aos quatro. `cartas` força a distribuição (testes). */
  novaMao(cartas?: [Carta[], Carta[], Carta[], Carta[]]): MaoDupla {
    if (this.resultado) throw new Error('A mesa já terminou.');
    if (this._maoAtual) throw new Error('A mão atual não foi encerrada.');
    const [la, lb] = this.lugares;
    for (const l of this.lugares) l.monte = embaralhar(baralhoDaMesa(l.opcoesDoJogador.baralhoJogador ?? criarBaralho(), l.opcoesDoJogador.foraDoBaralho), this.aleatorio);
    let d = cartas?.map((c) => [...c]) as [Carta[], Carta[], Carta[], Carta[]] | undefined;
    if (!d) {
      // Quem compra primeiro alterna, para a carta que os dois têm não ir sempre para o mesmo.
      d = [[], [], [], []];
      const ordem = this.historico.length % 2 === 0 ? [la, lb] : [lb, la];
      ordem.forEach((l, i) => {
        const parceiro = ordem[1 - i]!;
        d![l.assento] = semUmaCopia(l.monte, d![parceiro.assento]).slice(0, 3);
        // Baralho muito pequeno: aceita repetir a carta do parceiro, para nunca faltar.
        if (d![l.assento].length < 3) d![l.assento] = l.monte.slice(0, 3);
      });
      for (const [i, a] of ([1, 3] as const).entries()) {
        const baralho = embaralhar(this.lugares[i]!.opcoesDoJogador.baralhoAdversario ?? criarBaralho(), this.aleatorio);
        d[a] = semNenhuma(baralho, d.flat()).slice(0, 3);
        if (d[a].length < 3) d[a] = semNenhuma(embaralhar(criarBaralho(), this.aleatorio), d.flat()).slice(0, 3);
      }
    }
    for (const l of this.lugares) l.monte = l.monte.filter((c) => !d![l.assento].includes(c));

    const avisos: (string | null)[] = [null, null];
    const presas: [number | undefined, number | undefined] = [undefined, undefined];
    const comparar: [Comparador | undefined, Comparador | undefined] = [undefined, undefined];
    this.lugares.forEach((l, i) => {
      const o = l.opcoesDoJogador;
      const minhas = d![l.assento];
      const resto = l.comprasPossiveis(minhas, d![l.assento === 0 ? 2 : 0], [...d![1], ...d![3]]);
      const ajuste = o.aoDarCartas?.({ indiceMao: this.historico.length, minhas, dele: d![proximoAssento(l.assento)], resto });
      l.monte = l.monte.filter((c) => !minhas.includes(c));
      avisos[i] = ajuste?.aviso ?? null;
      presas[i] = ajuste?.presa;
      comparar[i] = ajuste?.comparar ?? o.comparar;
    });

    const os = this.lugares.map((l) => l.opcoesDoJogador);
    const daEquipe = <T>(f: (o: OpcoesMesa) => T | undefined): T | undefined => os.map(f).find((x) => x !== undefined);
    const quemTem = (f: (o: OpcoesMesa) => boolean) => LUGARES.filter((_, i) => f(os[i]!));
    const mao = new MaoDupla({
      cartas: d,
      mao: this.proximoMao,
      valorFalta: () => this.valorFalta(),
      deveEncerrar: (m) => this.tentosAdversario + this.tentosAdversarioDaMao(m) >= this.alvoAdversario,
      comparar,
      regrasEnvido: [os[0]!.regrasEnvidoJogador ?? {}, {}, os[1]!.regrasEnvidoJogador ?? {}, {}],
      semEnvido: os.some((o) => o.semEnvido),
      pardaPara: daEquipe((o) => o.pardaPara),
      naoSobeTruco: os.some((o) => o.adversarioNaoSobe) ? 1 : undefined,
      semEnvidoPara: daEquipe((o) => o.extrasMao?.semEnvidoPara),
      adversarioPrimeiro: os.some((o) => o.extrasMao?.primeiroSempre === 1),
      trucoCorridoCheio: daEquipe((o) => o.extrasMao?.trucoCorridoCheio) as Jogador | undefined,
      envidoQualquerVaza: quemTem((o) => o.extrasMao?.envidoQualquerVaza === 0),
      saci: quemTem((o) => o.extrasMao?.saci === 0),
      presas,
      primeiraVirada: os.some((o) => o.primeiraVirada),
    });
    this._maoAtual = mao;
    this.lugares.forEach((l, i) => l.receberMao(mao.vista(l.assento), avisos[i]!));
    this.proximoMao = proximoAssento(this.proximoMao);
    return mao;
  }

  /** Fecha a mão: cada jogador pontua com as próprias cartas e amuletos, e as duas Glórias somam. */
  encerrarMao(): [ResumoGloria, ResumoGloria] {
    const mao = this._maoAtual;
    if (!mao || !mao.terminada) throw new Error('Não há mão terminada para encerrar.');
    const tentos = this.tentosAdversario + this.tentosAdversarioDaMao(mao);
    const resumos = this.lugares.map((l) => l.pontuarMao(calcularGloria(mao.vista(l.assento), 0, l.niveis))) as [ResumoGloria, ResumoGloria];
    this.gloriaDe[0] += resumos[0].gloria;
    this.gloriaDe[1] += resumos[1].gloria;
    this.tentosAdversario = tentos;
    this.lugares.forEach((l, i) => l.guardarMao(resumos[i]!, this.gloria, tentos));
    this.historico.push(mao);
    this._maoAtual = null;
    return resumos;
  }
}

const ALVO_PADRAO = 12;
const extraDoAlvo = (o: OpcoesMesa) => o.alvoExtra ?? 0;
const alvoBase = (o: OpcoesMesa) => (o.alvoAdversario ?? ALVO_PADRAO) - extraDoAlvo(o);
