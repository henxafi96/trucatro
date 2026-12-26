import type { EstadoSala, MotivoFechada, OpcoesSala, Sala } from './sala';

/**
 * Sala de vários aparelhos com um código só, montada com salas de dois.
 *
 * O anfitrião abre uma `Sala` para cada convidado, todas com o mesmo código, e repassa as mensagens
 * de um convidado aos outros. Quem entra tenta o primeiro lugar e, se já tem gente, o seguinte. Só
 * conta como `ligada` quando todos estão: a partida não anda com alguém fora.
 */

type Pacote<M, L extends number> =
  | { de: 0 | L; para?: 0 | L; m: M }
  /** Do anfitrião: quem está na sala agora. */
  | { presentes: (0 | L)[] };

export type AbrirSala = <M>(o: OpcoesSala<M>) => Pick<Sala<M>, 'codigo' | 'estado' | 'enviar' | 'fechar' | 'aparelhoDoConvidado'>;
type Ligacao<M, L extends number> = ReturnType<typeof abrirTipada<M, L>>;
const abrirTipada = <M, L extends number>(abrir: AbrirSala, o: OpcoesSala<Pacote<M, L>>) => abrir<Pacote<M, L>>(o);

/** De que aparelho é cada lugar de convidado. */
export type AparelhosDaRoda<L extends number = number> = Partial<Record<L, string>>;

export interface OpcoesSalaRoda<M, L extends number = number> {
  /** Começo do nome de cada sala de dois; o número do lugar vem depois. */
  modo: string;
  /** Os lugares dos convidados, na ordem em que são oferecidos. O anfitrião é sempre o 0. */
  convidados: readonly L[];
  /** 0 = anfitrião; outro = convidado que volta ao lugar dele; `null` = convidado novo. */
  lugar: 0 | L | null;
  codigo?: string;
  voltando?: boolean;
  /** Anfitrião reabrindo a sala: os aparelhos de antes, para cada um voltar ao seu lugar. */
  aparelhos?: AparelhosDaRoda<L>;
  abrir: AbrirSala;
  /** O convidado achou lugar na sala: chamado uma vez, antes de qualquer mensagem. */
  aoSentar?: (lugar: 0 | L) => void;
  aoReceber: (msg: M, de: 0 | L) => void;
  aoMudar: (estado: EstadoSala, motivo?: MotivoFechada) => void;
  /**
   * A partida já começou? Até lá a sala é só uma sala de espera: quem sai ou cai deixa o lugar vago
   * para qualquer um, e as mensagens passam mesmo com gente faltando. Sem esta opção, a partida
   * começa assim que todos entram.
   */
  comecou?: () => boolean;
}

/** Na sala de espera, tempo para quem caiu voltar antes de o lugar ficar vago. */
const GUARDA_LUGAR_MS = 15000;

export class SalaRoda<M, L extends number = number> {
  private _estado: EstadoSala = 'abrindo';
  private _codigo: string;
  private _lugar: 0 | L | null;
  private _presentes: (0 | L)[] = [];
  private readonly ligacoes = new Map<L, Ligacao<M, L>>();
  /** Todos já estiveram juntos. */
  private completou: boolean;

  constructor(private readonly o: OpcoesSalaRoda<M, L>) {
    this._lugar = o.lugar;
    this.completou = !!o.voltando;
    if (o.lugar === 0) {
      this._codigo = o.codigo ?? '';
      for (const l of o.convidados) this.abrirLugar(l);
    } else {
      if (!o.codigo) throw new Error('Para entrar numa sala é preciso o código.');
      this._codigo = o.codigo;
      this.entrar(o.lugar ?? o.convidados[0]!);
    }
  }

  get anfitriao(): boolean {
    return this._lugar === 0;
  }
  get codigo(): string {
    return this._codigo;
  }
  get estado(): EstadoSala {
    return this._estado;
  }
  /** O meu lugar, ou `null` enquanto o convidado procura um. */
  get lugar(): 0 | L | null {
    return this._lugar;
  }
  /** Quem está na sala agora, contando comigo. */
  get presentes(): readonly (0 | L)[] {
    return this._presentes;
  }

  /** Só no anfitrião: o aparelho de cada lugar, para guardar com a corrida. */
  get aparelhos(): AparelhosDaRoda<L> {
    const r: AparelhosDaRoda<L> = {};
    for (const l of this.o.convidados) {
      const id = (this.anfitriao && this.ligacoes.get(l)?.aparelhoDoConvidado) || this.o.aparelhos?.[l];
      if (id) r[l] = id;
    }
    return r;
  }

  /** Manda a todos os outros ou só a um. Devolve `false` se não chegou a todos (com a partida em andamento, falta alguém e nada é mandado). */
  enviar(m: M, para?: 0 | L): boolean {
    if (this._lugar === null || this._estado === 'fechada') return false;
    if (this._estado !== 'ligada' && (!this.o.comecou || this.o.comecou())) return false;
    return this.repassar({ de: this._lugar, para, m });
  }

  /** Sai da sala de vez e avisa os outros. */
  fechar(): void {
    this._estado = 'fechada';
    for (const l of this.ligacoes.values()) l.fechar();
  }

  // ---------- Por dentro ----------

  /** A partida está em andamento: quem falta caiu e tem o lugar guardado. */
  private get jaCompletou(): boolean {
    return this.o.comecou ? this.o.comecou() : this.completou;
  }

  private repassar(p: Extract<Pacote<M, L>, { m: M }>): boolean {
    let foi = true;
    for (const [lugar, l] of this.ligacoes) {
      const serve = !this.anfitriao || (lugar !== p.de && (p.para === undefined || p.para === lugar));
      if (serve && !l.enviar(p)) foi = false;
    }
    return foi;
  }

  private mudar(estado: EstadoSala, motivo?: MotivoFechada) {
    if (this._estado === 'fechada' || this._estado === estado) return;
    this._estado = estado;
    if (estado === 'ligada') this.completou = true;
    if (estado === 'fechada') for (const l of this.ligacoes.values()) l.fechar();
    this.o.aoMudar(estado, motivo);
  }

  // Anfitrião

  private abrirLugar(lugar: L) {
    const sala = abrirTipada<M, L>(this.o.abrir, {
      modo: `${this.o.modo}${lugar}`,
      anfitriao: true,
      // O primeiro lugar sorteia o código; os outros usam o mesmo.
      codigo: this._codigo || undefined,
      voltando: this.o.voltando,
      reserva: this.o.aparelhos && {
        dono: this.o.aparelhos[lugar],
        outros: this.o.convidados.flatMap((l) => (l !== lugar && this.o.aparelhos![l]) || []),
      },
      aoReceber: (p) => {
        if (this._estado === 'fechada' || 'presentes' in p) return;
        if (p.para === undefined || p.para !== 0) this.repassar(p);
        if (p.para === undefined || p.para === 0) this.o.aoReceber(p.m, p.de);
      },
      aoMudar: (estado, motivo) => {
        if (this.ligacoes.get(lugar) !== sala) return;
        if (estado === 'fechada') {
          // Antes de a corrida começar, quem desiste só deixa o lugar vago.
          if (motivo === 'saiu' && !this.jaCompletou) this.abrirLugar(lugar);
          else return this.mudar('fechada', motivo);
        }
        if (estado === 'caiu' && this.o.comecou) this.vagarDepois(lugar, sala);
        this.conferirAnfitriao();
      },
    });
    this.ligacoes.set(lugar, sala);
    this._codigo = sala.codigo;
  }

  /** Na sala de espera, quem caiu e não voltou perde o lugar. */
  private vagarDepois(lugar: L, sala: Ligacao<M, L>) {
    setTimeout(() => {
      if (this._estado === 'fechada' || this.jaCompletou || this.ligacoes.get(lugar) !== sala || sala.estado !== 'caiu') return;
      this.ligacoes.delete(lugar);
      sala.fechar();
      this.abrirLugar(lugar);
      this.conferirAnfitriao();
    }, GUARDA_LUGAR_MS);
  }

  private conferirAnfitriao() {
    if (this._estado === 'fechada') return;
    // O código pode mudar enquanto o primeiro lugar abre (já em uso por outra sala).
    const [um, ...outros] = this.o.convidados;
    const primeira = this.ligacoes.get(um!)!;
    if (primeira.codigo !== this._codigo) {
      this._codigo = primeira.codigo;
      for (const l of outros) {
        const antiga = this.ligacoes.get(l);
        this.ligacoes.delete(l);
        antiga?.fechar();
        this.abrirLugar(l);
      }
    }
    const estados = this.o.convidados.map((l) => this.ligacoes.get(l)!.estado);
    this._presentes = [0, ...this.o.convidados.filter((_, i) => estados[i] === 'ligada')];
    const antes = this._estado;
    // Os convidados ficam sabendo antes de receber qualquer mensagem do jogo.
    for (const l of this.ligacoes.values()) l.enviar({ presentes: this._presentes });
    if (this._presentes.length === this.o.convidados.length + 1) this.mudar('ligada');
    else if (this.jaCompletou) this.mudar('caiu');
    else if (this._estado === 'ligada' || !estados.includes('abrindo')) this.mudar('esperando');
    // Mudou quem está na sala sem mudar o estado dela: a tela de espera mostra os lugares.
    if (this._estado === antes && this._estado !== 'abrindo') this.o.aoMudar(this._estado);
  }

  // Convidado

  private entrar(lugar: L) {
    const sala = abrirTipada<M, L>(this.o.abrir, {
      modo: `${this.o.modo}${lugar}`,
      anfitriao: false,
      codigo: this._codigo,
      voltando: this.o.voltando,
      aoReceber: (p) => {
        if (this._estado === 'fechada') return;
        if ('presentes' in p) {
          // Só esta mensagem confirma o lugar: uma sala cheia também liga por um instante, para dizer que está cheia.
          if (this._lugar !== lugar) {
            this._lugar = lugar;
            this.o.aoSentar?.(lugar);
          }
          this.conferirConvidado(p.presentes);
        }
        else this.o.aoReceber(p.m, p.de);
      },
      aoMudar: (estado, motivo) => {
        if (this.ligacoes.get(lugar) !== sala) return;
        if (estado === 'fechada') {
          const proximo = this.o.convidados[this.o.convidados.indexOf(lugar) + 1];
          if (motivo === 'cheia' && this._lugar === null && proximo !== undefined) {
            this.ligacoes.delete(lugar);
            this.entrar(proximo);
          } else this.mudar('fechada', motivo);
        } else if (estado === 'caiu') {
          this._presentes = [];
          this.mudar('caiu');
        }
      },
    });
    this.ligacoes.set(lugar, sala);
  }

  private conferirConvidado(presentes: (0 | L)[]) {
    this._presentes = presentes;
    const antes = this._estado;
    this.mudar(presentes.length === this.o.convidados.length + 1 ? 'ligada' : this.jaCompletou ? 'caiu' : 'esperando');
    if (this._estado === antes) this.o.aoMudar(this._estado);
  }
}
