import { type Aleatorio, type Carta, criarBaralho, embaralhar, mesmaCarta } from './cartas';
import { type ResumoGloria, calcularGloria } from './gloria';
import { type Acao, type Jogador, type LeituraDaMao, Mao } from './mao';
import { type Assento, type AssentoJogador, type Comparador, MaoDupla, type PorAssento, type Roda, VistaDaDupla, assentosDe, equipeDe, proximoAssento, rodaDesde, testaDe } from './mao-dupla';
import { type AjusteDaMao, Mesa, type OpcoesMesa, type ResultadoMesa, baralhoDaMesa, raivaDoAdversario, regrasDaMao } from './mesa';
import { FALTA_NA_TESTA, Testa } from './testa';

/**
 * Uma mesa em dupla ou em trio: dois ou três jogadores, cada um com o próprio baralho, amuletos,
 * benzeduras e mates, contra o mesmo número de adversários. A Glória de todos soma para a mesma
 * meta, e os tentos dos adversários vão para um placar só. As opções de cada jogador vêm da
 * corrida dele (`Corrida.opcoesDaMesa`).
 *
 * No trio, a mão de seis alterna com a testa (`Testa`) até os adversários chegarem à metade do placar.
 */
export interface OpcoesMesaDupla {
  jogadores: UmPorJogador<OpcoesMesa>;
  aleatorio?: Aleatorio;
  /** Quem é mão na primeira mão. Padrão: o jogador do lugar 0. */
  primeiroMao?: Assento;
}

/** Um item por jogador, na ordem dos lugares 0, 2 e 4: dois na dupla, três no trio. */
export type UmPorJogador<T> = [T, T] | [T, T, T];
/** A mão em jogo pelos olhos de um jogador: a mão de todos ou o duelo dele na testa. */
export type MaoDoLugar = VistaDaDupla | Mao;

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
  override get maoAtual(): MaoDoLugar | null {
    return this._maoAtual as MaoDoLugar | null;
  }
  override get raiva(): number {
    return this.dupla.raiva;
  }
  override get tentosAdversarioAoVivo(): number {
    return this.dupla.tentosAdversarioAoVivo;
  }
  override tentosAdversarioDaMao(mao: LeituraDaMao): number {
    if (mao instanceof VistaDaDupla) return this.dupla.tentosAdversarioDaMao(mao.dupla);
    const f = this.opcoes.tentosAdversarioDaMao;
    const tentos = f ? f(mao, this.historico.map((h) => h.mao)) : mao.pontos[1];
    return tentos + this.dupla.tentosDoChefe(mao);
  }
  override get maosDoChefe(): LeituraDaMao[] {
    return this.dupla.maosDoChefe;
  }
  override novaMao(): never {
    throw new Error('Em dupla, quem dá as cartas é a MesaDupla.');
  }
  override encerrarMao(): never {
    throw new Error('Em dupla, quem encerra a mão é a MesaDupla.');
  }

  /** Cartas que ele pode comprar agora: nada que esteja com um adversário ou com ele, nem a cópia que um parceiro tem. */
  comprasPossiveis(cartas: PorAssento<readonly Carta[]>): Carta[] {
    const de = (f: (a: number) => boolean) => cartas.filter((_, a) => f(a)).flat();
    const meu = this.assento;
    return semUmaCopia(semNenhuma(this.monte, de((a) => a === meu || a % 2 === 1)), de((a) => a !== meu && a % 2 === 0));
  }
  private atualizarResto(): void {
    this.restoJogador = this.comprasPossiveis(this.dupla.cartasIniciais);
  }
  override trocarNoBaralho(velha: Carta, nova: Carta | null): void {
    super.trocarNoBaralho(velha, nova);
    const k = this.monte.indexOf(velha);
    if (k >= 0) this.monte.splice(k, 1, ...(nova ? [nova] : []));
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
  receberMao(vista: MaoDoLugar, ajuste: AjusteDaMao): void {
    this._maoAtual = vista;
    this.avisoDaMao = ajuste.aviso ?? null;
    this.cartaQueimada = ajuste.queimada ?? null;
    this.permuta = ajuste.permuta ?? null;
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
    this.devolverMates(this.maoAtual!);
    this.historico.push({ mao: this.maoAtual!, gloria });
    this._maoAtual = null;
    this.gloria = total;
    this.tentosAdversario = tentosAdversario;
  }
}

export class MesaDupla {
  readonly lugares: UmPorJogador<LugarNaDupla>;
  /** Lugares na roda: 4 na dupla, 6 no trio. */
  readonly n: Roda;
  readonly metaGloria: number;
  readonly alvoAdversario: number;
  readonly historico: (MaoDupla | Testa)[] = [];
  /** Quanto cada jogador já somou de Glória nesta mesa. */
  readonly gloriaDe: number[];
  tentosAdversario: number;
  private readonly aleatorio: Aleatorio;
  private proximoMao: Assento;
  private _maoAtual: MaoDupla | Testa | null = null;

  constructor(o: OpcoesMesaDupla) {
    const a = o.jogadores[0];
    this.n = (o.jogadores.length * 2) as Roda;
    this.aleatorio = o.aleatorio ?? Math.random;
    this.proximoMao = o.primeiroMao ?? 0;
    this.metaGloria = a.metaGloria;
    // Os tentos a mais que cada amuleto pede somam; o alvo do chefe conta uma vez só.
    this.alvoAdversario = alvoBase(a) + o.jogadores.reduce((s, j) => s + extraDoAlvo(j), 0);
    this.tentosAdversario = a.tentosIniciaisAdversario ?? 0;
    this.gloriaDe = o.jogadores.map(() => 0);
    this.lugares = o.jogadores.map(
      (j, i) => new LugarNaDupla(this, (i * 2) as AssentoJogador, { ...j, metaGloria: this.metaGloria, alvoAdversario: this.alvoAdversario }),
    ) as UmPorJogador<LugarNaDupla>;
  }

  /** A mão de todos em andamento; `null` entre as mãos e durante a testa. */
  get maoAtual(): MaoDupla | null {
    return this._maoAtual instanceof MaoDupla ? this._maoAtual : null;
  }
  /** A testa em andamento (só no trio). */
  get testaAtual(): Testa | null {
    return this._maoAtual instanceof Testa ? this._maoAtual : null;
  }
  /**
   * A próxima mão é testa: no trio, uma sim, uma não, até os adversários chegarem à metade do
   * placar. A mesa abre com a testa porque muitas acabam em uma ou duas mãos.
   */
  get vezDaTesta(): boolean {
    const ultima = this.historico[this.historico.length - 1];
    return this.n === 6 && !(ultima instanceof Testa) && this.tentosAdversario < this.alvoAdversario / 2;
  }
  /** As cartas que o lugar `a` ainda tem para jogar. */
  cartasNaMao(a: Assento): readonly Carta[] {
    const m = this._maoAtual;
    if (!m) return [];
    return (m instanceof Testa ? m.dueloDe(a).cartasNaMao(equipeDe(a)) : m.cartasNaMao(a)) ?? [];
  }
  /** O lugar `a` age, na mão de todos ou no duelo dele. */
  aplicar(a: Assento, acao: Acao): void {
    if (!this._maoAtual) throw new Error('Não há mão em andamento.');
    this._maoAtual.aplicar(a, acao);
  }
  /** Com que cartas cada lugar ficou nesta mão, também na testa. */
  get cartasIniciais(): PorAssento<readonly Carta[]> {
    const m = this._maoAtual;
    if (!m) throw new Error('Não há mão em andamento.');
    if (m instanceof MaoDupla) return m.cartasIniciais;
    return assentosDe(this.n).map((a) => m.dueloDe(a).cartasIniciais[a % 2 === 0 ? 0 : 1]) as PorAssento<Carta[]>;
  }
  get gloria(): number {
    return this.gloriaDe.reduce((s, g) => s + g, 0);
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
  /**
   * Tentos que os adversários levam da mão, depois dos amuletos. Na mão de todos, valem os amuletos
   * de cada jogador, um depois do outro; na testa, os de cada um valem no duelo dele.
   */
  tentosAdversarioDaMao(mao: MaoDupla | Testa): number {
    if (mao instanceof Testa) return this.lugares.reduce((s, l, i) => s + Math.max(0, l.tentosAdversarioDaMao(mao.duelos[i]!)), 0);
    return this.tentosDoChefe(mao.vista(this.lugares[0].assento)) + Math.max(
      0,
      this.lugares.reduce((tentos, l) => {
        const f = l.opcoesDoJogador.tentosAdversarioDaMao;
        return f ? f(mao.vista(l.assento), l.historico.map((h) => h.mao), tentos) : tentos;
      }, mao.pontos[1]),
    );
  }
  /**
   * As mãos desta mesa pelos olhos do chefe: cada mão de todos conta uma vez, porque as vazas são da
   * equipe, e cada testa conta os três duelos.
   */
  get maosDoChefe(): LeituraDaMao[] {
    const maos = [...this.historico];
    if (this._maoAtual && !maos.includes(this._maoAtual)) maos.push(this._maoAtual);
    return maos.flatMap((m): LeituraDaMao[] => (m instanceof Testa ? [...m.duelos] : [m.vista(this.lugares[0].assento)]));
  }
  /**
   * Tentos que o chefe ganha no fim desta mão (ou deste duelo), além dos que venceu nela. A conta é
   * uma só para todos: na testa, um duelo soma ao que os que acabaram, antes dele na ordem, deixaram.
   */
  tentosDoChefe(mao: LeituraDaMao): number {
    const f = this.lugares[0].opcoesDoJogador.tentosNoFimDaMao;
    if (!f || !mao.terminada) return 0;
    const maos = this.maosDoChefe;
    const k = maos.findIndex((m) => (m instanceof VistaDaDupla && mao instanceof VistaDaDupla ? m.dupla === mao.dupla : m === mao));
    return f(mao, (k < 0 ? maos : maos.slice(0, k)).filter((m) => m.terminada));
  }
  get tentosAdversarioAoVivo(): number {
    return this.tentosAdversario + (this._maoAtual ? this.tentosAdversarioDaMao(this._maoAtual) : 0);
  }
  private get adversariosFecharam(): boolean {
    return this.tentosAdversarioAoVivo >= this.alvoAdversario;
  }

  /** Sorteia (ou recebe) as cartas de todos e aplica o que muda na distribuição. */
  private distribuir(
    daTesta: boolean,
    cartas?: readonly Carta[][],
  ): { d: PorAssento<Carta[]>; ajustes: AjusteDaMao[]; presas: (number | undefined)[]; comparar: (Comparador | undefined)[] } {
    if (this.resultado) throw new Error('A mesa já terminou.');
    if (this._maoAtual) throw new Error('A mão atual não foi encerrada.');
    const lugares: LugarNaDupla[] = this.lugares;
    const quantos = lugares.length;
    for (const l of lugares) l.monte = embaralhar(baralhoDaMesa(l.opcoesDoJogador.baralhoJogador ?? criarBaralho(), l.opcoesDoJogador.foraDoBaralho), this.aleatorio);
    let d = cartas?.map((c) => [...c]) as PorAssento<Carta[]> | undefined;
    if (!d) {
      d = assentosDe(this.n).map(() => []) as unknown as PorAssento<Carta[]>;
      // Quem compra primeiro alterna, para a carta que mais de um tem não ir sempre para o mesmo.
      for (let i = 0; i < quantos; i++) {
        const l = lugares[(this.historico.length + i) % quantos]!;
        const dosParceiros = d.flat();
        d[l.assento] = semUmaCopia(l.monte, dosParceiros).slice(0, 3);
        // Baralho muito pequeno: aceita repetir a carta de um parceiro, para nunca faltar.
        if (d[l.assento].length < 3) d[l.assento] = l.monte.slice(0, 3);
      }
      for (const [i, l] of lugares.entries()) {
        const a = (i * 2 + 1) as Assento;
        const baralho = embaralhar(l.opcoesDoJogador.baralhoAdversario ?? criarBaralho(), this.aleatorio);
        d[a] = semNenhuma(baralho, d.flat()).slice(0, 3);
        if (d[a].length < 3) d[a] = semNenhuma(embaralhar(criarBaralho(), this.aleatorio), d.flat()).slice(0, 3);
      }
    }
    for (const l of lugares) l.monte = l.monte.filter((c) => !d[l.assento].includes(c));

    const ajustes: AjusteDaMao[] = [];
    const presas: (number | undefined)[] = [];
    const comparar: (Comparador | undefined)[] = [];
    for (const l of lugares) {
      const o = l.opcoesDoJogador;
      const minhas = d[l.assento];
      const resto = l.comprasPossiveis(d);
      const ajuste = o.aoDarCartas?.({ indiceMao: this.historico.length, minhas, dele: d[daTesta ? testaDe(l.assento) : proximoAssento(l.assento, this.n)], resto });
      l.monte = l.monte.filter((c) => !minhas.includes(c));
      ajustes.push(ajuste ?? {});
      presas.push(ajuste?.presa);
      comparar.push(ajuste?.comparar ?? o.comparar);
    }
    return { d, ajustes, presas, comparar };
  }

  private comecar(mao: MaoDupla | Testa, ajustes: AjusteDaMao[]): void {
    this._maoAtual = mao;
    this.lugares.forEach((l, i) => l.receberMao(mao instanceof Testa ? mao.duelos[i]! : mao.vista(l.assento), ajustes[i]!));
    this.proximoMao = proximoAssento(this.proximoMao, this.n);
  }

  /** Dá as cartas da mão que vem agora: a de todos ou, no trio, a testa. */
  dar(): void {
    if (this.vezDaTesta) this.novaTesta();
    else this.novaMao();
  }

  /** Dá as cartas da mão de todos. `cartas` força a distribuição (testes). */
  novaMao(cartas?: readonly Carta[][]): MaoDupla {
    const { d, ajustes, presas, comparar } = this.distribuir(false, cartas);
    const os = this.lugares.map((l) => l.opcoesDoJogador);
    const daEquipe = <T>(f: (o: OpcoesMesa) => T | undefined): T | undefined => os.map(f).find((x) => x !== undefined);
    const quemTem = (f: (o: OpcoesMesa) => boolean) => this.lugares.map((l) => l.assento).filter((_, i) => f(os[i]!));
    const mao = new MaoDupla({
      cartas: d,
      mao: this.proximoMao,
      valorFalta: () => this.valorFalta(),
      deveEncerrar: (m) => this.tentosAdversario + this.tentosAdversarioDaMao(m) >= this.alvoAdversario,
      comparar,
      regrasEnvido: os.flatMap((o) => [o.regrasEnvidoJogador ?? {}, {}]),
      semEnvido: os.some((o) => o.semEnvido),
      pardaPara: daEquipe((o) => o.pardaPara),
      naoSobeTruco: os.some((o) => o.adversarioNaoSobe) ? 1 : undefined,
      semEnvidoPara: daEquipe((o) => o.extrasMao?.semEnvidoPara),
      adversarioPrimeiro: os.some((o) => o.extrasMao?.primeiroSempre === 1),
      trucoCorridoCheio: daEquipe((o) => o.extrasMao?.trucoCorridoCheio) as Jogador | undefined,
      envidoQualquerVaza: quemTem((o) => o.extrasMao?.envidoQualquerVaza === 0),
      saci: quemTem((o) => o.extrasMao?.saci === 0),
      presas,
      semNumero: ajustes.map((a) => a.semNumero),
      primeiraVirada: os.some((o) => o.primeiraVirada),
    });
    this.comecar(mao, ajustes);
    return mao;
  }

  /** Dá as cartas da testa. Em cada duelo é mão quem vem antes na roda. `cartas` força a distribuição (testes). */
  novaTesta(cartas?: readonly Carta[][]): Testa {
    if (this.n !== 6) throw new Error('A testa só existe no trio.');
    const { d, ajustes, presas, comparar } = this.distribuir(true, cartas);
    const roda = rodaDesde(this.proximoMao, this.n);
    const duelos = this.lugares.map((l, i) => {
      const dele = testaDe(l.assento);
      return new Mao({
        ...regrasDaMao(l.opcoesDoJogador),
        cartas: [d[l.assento], d[dele]],
        mao: roda.indexOf(l.assento) < roda.indexOf(dele) ? 0 : 1,
        valorFalta: () => FALTA_NA_TESTA,
        valorResto: () => FALTA_NA_TESTA,
        deveEncerrar: () => this.adversariosFecharam,
        comparar: comparar[i],
        presa: presas[i],
        semNumero: ajustes[i]!.semNumero,
      });
    });
    const testa = new Testa(duelos, () => this.adversariosFecharam);
    this.comecar(testa, ajustes);
    return testa;
  }

  /** Fecha a mão (ou a testa): cada jogador pontua com as próprias cartas e amuletos, e as Glórias somam. */
  encerrarMao(): UmPorJogador<ResumoGloria> {
    const mao = this._maoAtual;
    if (!mao || !mao.terminada) throw new Error('Não há mão terminada para encerrar.');
    const tentos = this.tentosAdversarioAoVivo;
    const resumos = this.lugares.map((l) => l.pontuarMao(calcularGloria(l.maoAtual!, 0, l.niveis))) as UmPorJogador<ResumoGloria>;
    resumos.forEach((r, i) => (this.gloriaDe[i]! += r.gloria));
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
