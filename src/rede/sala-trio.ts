import type { AssentoJogador } from '../regras';
import type { EstadoSala, MotivoFechada, OpcoesSala, Sala } from './sala';

/**
 * Sala de três aparelhos com um código só, montada com salas de dois.
 *
 * O anfitrião abre uma `Sala` para cada convidado, as duas com o mesmo código, e repassa as
 * mensagens de um convidado ao outro. Quem entra tenta o lugar 2 e, se já tem gente, o 4. Só conta
 * como `ligada` quando os três estão: a corrida em trio não anda com alguém fora.
 */

type Pacote<M> =
  | { de: AssentoJogador; para?: AssentoJogador; m: M }
  /** Do anfitrião: quem está na sala agora. */
  | { presentes: AssentoJogador[] };

export type AbrirSala = <M>(o: OpcoesSala<M>) => Pick<Sala<M>, 'codigo' | 'estado' | 'enviar' | 'fechar' | 'aparelhoDoConvidado'>;
type Ligacao<M> = ReturnType<typeof abrirTipada<M>>;
const abrirTipada = <M>(abrir: AbrirSala, o: OpcoesSala<Pacote<M>>) => abrir<Pacote<M>>(o);

export type LugarDeConvidado = 2 | 4;
const CONVIDADOS: readonly LugarDeConvidado[] = [2, 4];
/** De que aparelho é cada lugar de convidado. */
export type AparelhosDoTrio = Partial<Record<LugarDeConvidado, string>>;

export interface OpcoesSalaTrio<M> {
  /** 0 = anfitrião; 2 ou 4 = convidado que volta ao lugar dele; `null` = convidado novo. */
  lugar: AssentoJogador | null;
  codigo?: string;
  voltando?: boolean;
  /** Anfitrião reabrindo a sala: os aparelhos de antes, para cada um voltar ao seu lugar. */
  aparelhos?: AparelhosDoTrio;
  abrir: AbrirSala;
  /** O convidado achou lugar na sala: chamado uma vez, antes de qualquer mensagem. */
  aoSentar?: (lugar: AssentoJogador) => void;
  aoReceber: (msg: M, de: AssentoJogador) => void;
  aoMudar: (estado: EstadoSala, motivo?: MotivoFechada) => void;
}

export class SalaTrio<M> {
  private _estado: EstadoSala = 'abrindo';
  private _codigo: string;
  private _lugar: AssentoJogador | null;
  private _presentes: AssentoJogador[] = [];
  private readonly ligacoes = new Map<LugarDeConvidado, Ligacao<M>>();
  /** Os três já estiveram juntos: daí em diante, quem falta caiu. */
  private jaCompletou: boolean;

  constructor(private readonly o: OpcoesSalaTrio<M>) {
    this._lugar = o.lugar;
    this.jaCompletou = !!o.voltando;
    if (o.lugar === 0) {
      this._codigo = o.codigo ?? '';
      this.abrirLugar(2);
      this.abrirLugar(4);
    } else {
      if (!o.codigo) throw new Error('Para entrar numa sala é preciso o código.');
      this._codigo = o.codigo;
      this.entrar(o.lugar ?? 2);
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
  get lugar(): AssentoJogador | null {
    return this._lugar;
  }
  /** Quem está na sala agora, contando comigo. */
  get presentes(): readonly AssentoJogador[] {
    return this._presentes;
  }

  /** Só no anfitrião: o aparelho de cada lugar, para guardar com a corrida. */
  get aparelhos(): AparelhosDoTrio {
    const r: AparelhosDoTrio = {};
    for (const l of CONVIDADOS) {
      const id = (this.anfitriao && this.ligacoes.get(l)?.aparelhoDoConvidado) || this.o.aparelhos?.[l];
      if (id) r[l] = id;
    }
    return r;
  }

  /** Manda aos dois parceiros ou só a um. Devolve `false` (e não manda) se falta alguém na sala. */
  enviar(m: M, para?: AssentoJogador): boolean {
    if (this._estado !== 'ligada' || this._lugar === null) return false;
    return this.repassar({ de: this._lugar, para, m });
  }

  /** Sai da sala de vez e avisa os outros. */
  fechar(): void {
    this._estado = 'fechada';
    for (const l of this.ligacoes.values()) l.fechar();
  }

  // ---------- Por dentro ----------

  private repassar(p: Extract<Pacote<M>, { m: M }>): boolean {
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
    if (estado === 'ligada') this.jaCompletou = true;
    if (estado === 'fechada') for (const l of this.ligacoes.values()) l.fechar();
    this.o.aoMudar(estado, motivo);
  }

  // Anfitrião

  private abrirLugar(lugar: LugarDeConvidado) {
    const sala = abrirTipada<M>(this.o.abrir, {
      modo: `trio${lugar}`,
      anfitriao: true,
      // O primeiro lugar sorteia o código; o segundo usa o mesmo.
      codigo: this._codigo || undefined,
      voltando: this.o.voltando,
      reserva: this.o.aparelhos && {
        dono: this.o.aparelhos[lugar],
        outros: CONVIDADOS.flatMap((l) => (l !== lugar && this.o.aparelhos![l]) || []),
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
        this.conferirAnfitriao();
      },
    });
    this.ligacoes.set(lugar, sala);
    this._codigo = sala.codigo;
  }

  private conferirAnfitriao() {
    if (this._estado === 'fechada') return;
    // O código pode mudar enquanto o primeiro lugar abre (já em uso por outra sala).
    const primeira = this.ligacoes.get(2)!;
    if (primeira.codigo !== this._codigo) {
      this._codigo = primeira.codigo;
      const segunda = this.ligacoes.get(4);
      this.ligacoes.delete(4);
      segunda?.fechar();
      this.abrirLugar(4);
    }
    const estados = CONVIDADOS.map((l) => this.ligacoes.get(l)!.estado);
    this._presentes = [0, ...CONVIDADOS.filter((_, i) => estados[i] === 'ligada')];
    const antes = this._estado;
    // Os convidados ficam sabendo antes de receber qualquer mensagem do jogo.
    for (const l of this.ligacoes.values()) l.enviar({ presentes: this._presentes });
    if (this._presentes.length === 3) this.mudar('ligada');
    else if (this.jaCompletou) this.mudar('caiu');
    else if (!estados.includes('abrindo')) this.mudar('esperando');
    // Mudou quem está na sala sem mudar o estado dela: a tela de espera mostra os lugares.
    if (this._estado === antes && this._estado !== 'abrindo') this.o.aoMudar(this._estado);
  }

  // Convidado

  private entrar(lugar: LugarDeConvidado) {
    const sala = abrirTipada<M>(this.o.abrir, {
      modo: `trio${lugar}`,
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
          if (motivo === 'cheia' && this._lugar === null && lugar === 2) {
            this.ligacoes.delete(2);
            this.entrar(4);
          } else this.mudar('fechada', motivo);
        } else if (estado === 'caiu') {
          this._presentes = [];
          this.mudar('caiu');
        }
      },
    });
    this.ligacoes.set(lugar, sala);
  }

  private conferirConvidado(presentes: AssentoJogador[]) {
    this._presentes = presentes;
    const antes = this._estado;
    this.mudar(presentes.length === 3 ? 'ligada' : this.jaCompletou ? 'caiu' : 'esperando');
    if (this._estado === antes) this.o.aoMudar(this._estado);
  }
}
