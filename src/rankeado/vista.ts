import type { Carta } from '../regras/cartas';
import type { Acao, CantoVencido, Evento, Jogador, LeituraDaMao, Mao, MotivoFim, Pendente, Vaza } from '../regras/mao';

/**
 * O que o servidor conta a cada jogador. As cartas do outro só aparecem depois de jogadas: o
 * celular nunca recebe o que não pode ser visto, então não há o que espiar.
 */
export interface VistaDaMao {
  /** Posição da mão na partida, a partir de 0. */
  i: number;
  mao: Jogador;
  /** As 3 cartas com que você começou e as que ainda tem. */
  iniciais: Carta[];
  minhas: Carta[];
  /** Quantas cartas o outro ainda tem. */
  deles: number;
  eventos: Evento[];
  vazas: Vaza[];
  pontos: [number, number];
  cantosVencidos: CantoVencido[];
  terminada: boolean;
  vencedor: Jogador | null;
  motivoFim: MotivoFim | null;
  pendente: Pendente | null;
  nivelTruco: 1 | 2 | 3 | 4;
  quemDecide: Jogador;
  /** O que você pode fazer agora; vazio na vez do outro. */
  acoes: Acao[];
  /** Envido e flor de cada um. O do outro é `null` até a disputa revelar. */
  envido: [number | null, number | null];
  flor: [number | null, number | null];
}

export type FimDaPartida = 'placar' | 'tempo' | 'desistiu' | 'cancelada';

export interface Adversario {
  nome: string;
  retrato: string;
  elo: number;
  jogos: number;
}

export interface VistaDaPartida {
  id: string;
  /** Sobe a cada mudança: uma notícia atrasada é ignorada. */
  versao: number;
  eu: Jogador;
  alvo: number;
  adversario: Adversario;
  vale: boolean;
  /** Os dois já chegaram e as cartas foram dadas. */
  comecou: boolean;
  /** Milissegundos que restam a quem está na vez. */
  restam: number;
  fim: { motivo: FimDaPartida; vencedor: Jogador | null; delta: number; elo: number } | null;
  /** As mãos que mudaram, em ordem. */
  maos: VistaDaMao[];
}

const revela = (mao: Mao, motivos: string[]) => mao.eventos.some((e) => e.tipo === 'pontos' && motivos.includes(e.motivo));

export function vistaDaMao(mao: Mao, i: number, eu: Jogador): VistaDaMao {
  const ele: Jogador = eu === 0 ? 1 : 0;
  const envidoAberto = revela(mao, ['envido']);
  const florAberta = revela(mao, ['flor_contra_flor', 'contraflor']);
  const envido: [number | null, number | null] = [null, null];
  const flor: [number | null, number | null] = [null, null];
  envido[eu] = mao.pontosEnvidoDe(eu);
  if (envidoAberto) envido[ele] = mao.pontosEnvidoDe(ele);
  if (mao.temFlorDe(eu)) flor[eu] = mao.pontosFlorDe(eu);
  if (florAberta) flor[ele] = mao.pontosFlorDe(ele);
  return {
    i,
    mao: mao.mao,
    iniciais: mao.cartasIniciais[eu],
    minhas: [...mao.cartasNaMao(eu)],
    deles: mao.cartasNaMao(ele).length,
    eventos: [...mao.eventos],
    vazas: mao.vazas.map((v) => ({ ...v, cartas: [...v.cartas] })),
    pontos: [...mao.pontos],
    cantosVencidos: [...mao.cantosVencidos],
    terminada: mao.terminada,
    vencedor: mao.vencedor,
    motivoFim: mao.motivoFim,
    pendente: mao.pendente,
    nivelTruco: mao.nivelTruco,
    quemDecide: mao.quemDecide,
    acoes: !mao.terminada && mao.quemDecide === eu ? mao.acoesValidas() : [],
    envido,
    flor,
  };
}

/** Carta do outro que ainda não se sabe qual é. A tela só desenha o verso dela. */
const escondida = (): Carta => ({ numero: 4, naipe: 'copas' });

/**
 * Uma mão contada pelo servidor, com a mesma cara da `Mao` para a tela. Cada notícia atualiza o
 * mesmo objeto, e cada carta conhecida é sempre a mesma peça, para as animações a seguirem.
 */
export class MaoContada implements LeituraDaMao {
  /** No rankeado não há Teiniaguá. */
  readonly semNumero: ReadonlySet<Carta> = new Set();
  private v: VistaDaMao;
  private readonly pecas = new Map<string, Carta>();
  private readonly fechadas = [escondida(), escondida(), escondida()];
  /** Um lance está a caminho do servidor: nada mais pode ser jogado. */
  enviando = false;

  constructor(vista: VistaDaMao, private readonly eu: Jogador) {
    this.v = this.comPecas(vista);
  }

  atualizar(vista: VistaDaMao): void {
    this.v = this.comPecas(vista);
  }

  private peca(c: Carta): Carta {
    const k = `${c.numero}-${c.naipe}`;
    const p = this.pecas.get(k) ?? c;
    this.pecas.set(k, p);
    return p;
  }

  private comPecas(v: VistaDaMao): VistaDaMao {
    const p = (c: Carta) => this.peca(c);
    return {
      ...v,
      iniciais: v.iniciais.map(p),
      minhas: v.minhas.map(p),
      eventos: v.eventos.map((e) => (e.tipo === 'jogou' ? { ...e, carta: p(e.carta) } : e)),
      vazas: v.vazas.map((x) => ({ ...x, cartas: [x.cartas[0] && p(x.cartas[0]), x.cartas[1] && p(x.cartas[1])] })),
      acoes: v.acoes.map((a) => (a.tipo === 'jogar' ? { ...a, carta: p(a.carta) } : a)),
    };
  }

  get mao() { return this.v.mao; }
  get eventos() { return this.v.eventos; }
  get vazas() { return this.v.vazas; }
  get pontos() { return this.v.pontos; }
  get cantosVencidos() { return this.v.cantosVencidos; }
  get terminada() { return this.v.terminada; }
  get vencedor() { return this.v.vencedor; }
  get motivoFim() { return this.v.motivoFim; }
  get pendente() { return this.v.pendente; }
  get nivelTruco() { return this.v.nivelTruco; }
  get quemDecide() { return this.v.quemDecide; }
  readonly semEnvido = false;
  readonly cartaPresa = null;
  readonly cartasViradas = [];

  get cartasIniciais(): [Carta[], Carta[]] {
    const ele = this.eu === 0 ? 1 : 0;
    const jogadas = this.v.vazas.flatMap((x) => x.cartas[ele] ?? []);
    const dele = [...jogadas, ...this.fechadas].slice(0, 3);
    return this.eu === 0 ? [this.v.iniciais, dele] : [dele, this.v.iniciais];
  }
  cartasNaMao(j: Jogador): readonly Carta[] {
    return j === this.eu ? this.v.minhas : this.fechadas.slice(0, this.v.deles);
  }
  acoesValidas(): Acao[] {
    return this.enviando ? [] : this.v.acoes;
  }
  pontosEnvidoDe(j: Jogador): number {
    return this.v.envido[j] ?? 0;
  }
  temFlorDe(j: Jogador): boolean {
    return this.v.flor[j] !== null;
  }
  pontosFlorDe(j: Jogador): number {
    return this.v.flor[j] ?? 0;
  }
  cartasEnvidoDe(): Carta[] {
    return [];
  }
  podeTrocar(): boolean {
    return false;
  }
  trocarCartas(): void {
    throw new Error('No truco normal não há troca de cartas.');
  }
}

/** A partida inteira contada pelo servidor, com a mesma cara da `Luta` para a tela. */
export class LutaContada {
  readonly maos: MaoContada[] = [];
  private vista: VistaDaPartida;
  /** Até quando vai a vez, no relógio deste aparelho. */
  prazo = 0;

  constructor(vista: VistaDaPartida, agora = Date.now()) {
    if (vista.maos[0] && vista.maos[0].i !== 0) throw new Error('Falta o começo da partida.');
    this.vista = vista;
    this.receber(vista, agora, true);
  }

  /** Junta uma notícia. Devolve `false` se faltou alguma no meio: aí é preciso pedir a partida de novo. */
  receber(v: VistaDaPartida, agora = Date.now(), primeira = false): boolean {
    if (v.id !== this.vista.id) return true;
    if (!primeira && v.versao < this.vista.versao) return true;
    // A primeira mão da notícia tem que ser uma já conhecida: a última daqui pode ter mudado sem aviso.
    const conhecida = Math.max(0, this.maos.length - 1);
    if (v.maos.length && v.maos[0]!.i > conhecida) return false;
    this.vista = v;
    this.prazo = agora + v.restam;
    for (const m of v.maos) {
      const daqui = this.maos[m.i];
      if (daqui) daqui.atualizar(m);
      else this.maos.push(new MaoContada(m, v.eu));
    }
    return true;
  }

  get id() { return this.vista.id; }
  get versao() { return this.vista.versao; }
  get eu() { return this.vista.eu; }
  get adversario() { return this.vista.adversario; }
  get vale() { return this.vista.vale; }
  get comecou() { return this.vista.comecou; }
  get fim() { return this.vista.fim; }

  // ---------- O que a tela da luta lê ----------

  get semente(): string { return this.vista.id; }
  get mao(): MaoContada { return this.maos.at(-1)!; }
  get vencedor(): Jogador | null { return this.vista.fim?.vencedor ?? null; }
  /** Só o tamanho importa: zero quer dizer que a partida está começando. */
  get lances(): readonly unknown[] {
    return this.maos.length > 1 ? this.maos : (this.maos[0]?.eventos ?? []);
  }
  get partida(): { alvo: number; historico: MaoContada[] } {
    return { alvo: this.vista.alvo, historico: this.maos.filter((m) => m.terminada) };
  }
  get placar(): [number, number] {
    return this.maos.reduce<[number, number]>((s, m) => [s[0] + m.pontos[0], s[1] + m.pontos[1]], [0, 0]);
  }
  proximaMao(): MaoContada {
    return this.mao;
  }
}
