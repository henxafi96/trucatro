import type { EstadoSala, MotivoFechada, OpcoesSala } from '../src/rede/sala';
import type { AbrirSala } from '../src/rede/sala-roda';

/** Salas de dois de mentira: um anfitrião e um convidado por modo e código; as mensagens esperam em `fila`. */
export class RedeFalsa {
  readonly fila: (() => void)[] = [];
  private readonly donas = new Map<string, Falsa>();
  private sorteio = 1000;
  private aparelhos = 0;
  /** As salas abertas por um aparelho; sem nome, um aparelho novo. */
  abrirDe(quem = `aparelho-${++this.aparelhos}`): AbrirSala {
    return (<M>(o: OpcoesSala<M>) => new Falsa(this, o as OpcoesSala<unknown>, quem)) as unknown as AbrirSala;
  }

  codigo() {
    return String(++this.sorteio);
  }
  registrar(f: Falsa) {
    if (f.o.anfitriao) this.donas.set(f.nome, f);
    this.fila.push(() => (f.o.anfitriao ? f.mudar('esperando') : this.ligar(f)));
  }
  ligar(f: Falsa) {
    const dona = this.donas.get(f.nome);
    if (!dona || dona.estado === 'fechada') return f.mudar('fechada', 'nao_existe');
    // As mesmas regras de `Sala.aceita`.
    const { dono, outros = [] } = dona.o.reserva ?? {};
    const vaga = !dona.outro || dona.outro.quem === f.quem;
    if (f.quem !== dono && (outros.includes(f.quem) || !vaga)) {
      // Como na de verdade: a ligação abre só para dizer que está cheia.
      f.mudar('ligada');
      return f.mudar('fechada', 'cheia');
    }
    if (!vaga) dona.outro!.mudar('fechada', 'cheia');
    if (dona.outro !== f) dona.mudar('caiu');
    dona.outro = f;
    f.outro = dona;
    dona.mudar('ligada');
    f.mudar('ligada');
  }
  entregar() {
    while (this.fila.length) this.fila.shift()!();
  }
}
export class Falsa {
  estado: EstadoSala = 'abrindo';
  outro: Falsa | null = null;
  readonly codigo: string;
  constructor(
    readonly rede: RedeFalsa,
    readonly o: OpcoesSala<unknown>,
    readonly quem: string,
  ) {
    this.codigo = o.codigo ?? rede.codigo();
    rede.registrar(this);
  }
  get aparelhoDoConvidado() {
    return this.outro?.quem ?? null;
  }
  get nome() {
    return `${this.o.modo}-${this.codigo}`;
  }
  mudar(e: EstadoSala, motivo?: MotivoFechada) {
    if (this.estado === e || this.estado === 'fechada') return;
    this.estado = e;
    this.o.aoMudar(e, motivo);
  }
  enviar(m: unknown) {
    if (this.estado !== 'ligada') return false;
    const [texto, para] = [JSON.stringify(m), this.outro!];
    this.rede.fila.push(() => para.estado === 'ligada' && para.o.aoReceber(JSON.parse(texto)));
    return true;
  }
  fechar() {
    if (this.estado === 'fechada') return;
    const outro = this.outro;
    this.estado = 'fechada';
    this.rede.fila.push(() => outro?.mudar('fechada', 'saiu'));
  }
  cair() {
    this.mudar('caiu');
    this.outro?.mudar('caiu');
  }
}
