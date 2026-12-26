import { type EstadoSala, type MotivoFechada, Sala } from '../rede/sala';
import type { Acao } from '../regras';
import { Duelo, type MensagemDuelo, type OuvinteDuelo } from '../versus/duelo';
import { carregarPerfil, type SalaSalva, salvarSala } from './salvar-versus';

export interface OuvinteSessao extends OuvinteDuelo {
  aoEstado(estado: EstadoSala, motivo?: MotivoFechada): void;
}

const SURDO: OuvinteSessao = { aoTrocarLuta() {}, aoLance() {}, aoMudar() {}, aoFala() {}, aoEstado() {} };

/** Uma partida entre dois aparelhos: a sala, o duelo e o que fica salvo. Sobrevive à troca de cenas. */
export class SessaoOnline {
  readonly sala: Sala<MensagemDuelo>;
  readonly duelo: Duelo;
  motivo: MotivoFechada | undefined;
  private ouvinte: OuvinteSessao = SURDO;

  constructor(o: { anfitriao: boolean; codigo?: string; salva?: SalaSalva }) {
    const { salva } = o;
    this.duelo = new Duelo(
      o.anfitriao,
      carregarPerfil(),
      (m) => this.sala.enviar(m),
      {
        aoTrocarLuta: () => (this.guardar(), this.ouvinte.aoTrocarLuta()),
        aoLance: () => (this.guardar(), this.ouvinte.aoLance()),
        aoMudar: () => (this.guardar(), this.ouvinte.aoMudar()),
        aoFala: (i) => this.ouvinte.aoFala(i),
      },
      () => crypto.getRandomValues(new Uint32Array(1))[0]!,
      salva?.estado,
    );
    this.sala = new Sala<MensagemDuelo>({
      modo: 'versus',
      anfitriao: o.anfitriao,
      codigo: o.codigo ?? salva?.codigo,
      voltando: !!salva,
      aoReceber: (m) => this.duelo.receber(m),
      aoMudar: (estado, motivo) => {
        this.motivo = motivo;
        if (estado === 'ligada') this.duelo.ligou();
        // O outro saiu de propósito: não há para onde voltar.
        if (estado === 'fechada' && motivo === 'saiu') salvarSala(null);
        this.ouvinte.aoEstado(estado, motivo);
      },
    });
  }

  ouvir(o: OuvinteSessao | null): void {
    this.ouvinte = o ?? SURDO;
  }

  jogar(acao: Acao): void {
    this.duelo.jogar(acao);
    this.guardar();
  }

  /** Sai de vez: avisa o outro e esquece a sala. */
  sair(): void {
    this.ouvir(null);
    this.sala.fechar();
    salvarSala(null);
  }

  private guardar(): void {
    const estado = this.duelo.estado();
    if (!estado) return;
    salvarSala({ codigo: this.sala.codigo, anfitriao: this.duelo.anfitriao, estado, adversario: this.duelo.adversario?.nome ?? '' });
  }
}

/** Endereço que abre o jogo direto na sala. */
export function linkDaSala(codigo: string): string {
  return `${location.origin}${location.pathname}?sala=${codigo}`;
}

/** Código que veio no link do convite; some do endereço para não entrar de novo ao recarregar. */
export function codigoDoConvite(): string | null {
  const codigo = new URLSearchParams(location.search).get('sala');
  if (!codigo) return null;
  history.replaceState(null, '', location.pathname);
  return /^\d{4}$/.test(codigo) ? codigo : null;
}
