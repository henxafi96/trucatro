import { type EstadoSala, type MotivoFechada, Sala } from '../rede/sala';
import { type AbrirSala, SalaRoda } from '../rede/sala-roda';
import { type Roda, assentosDe } from '../regras';
import { Equipes, type MensagemEquipes, type OuvinteEquipes, type Pessoa } from '../versus/equipes';
import { type EquipesSalvas, carregarPerfil, salvarEquipes } from './salvar-versus';

export interface OuvinteSessaoEquipes extends OuvinteEquipes {
  aoEstado(estado: EstadoSala, motivo?: MotivoFechada): void;
}

const SURDO: OuvinteSessaoEquipes = { aoTrocarLuta() {}, aoLance() {}, aoMudar() {}, aoRecado() {}, aoFala() {}, aoRecusarBaralho() {}, aoEstado() {} };

/** Uma partida entre equipes: a sala de quatro ou seis aparelhos, a partida e o que fica salvo. Sobrevive à troca de cenas. */
export class SessaoEquipes {
  readonly sala: SalaRoda<MensagemEquipes, Pessoa>;
  readonly equipes: Equipes;
  readonly anfitriao: boolean;
  private ouvinte: OuvinteSessaoEquipes = SURDO;
  private salvou = false;

  constructor(o: { n: Roda; anfitriao: boolean; codigo?: string; salva?: EquipesSalvas }, abrir: AbrirSala = (x) => new Sala(x)) {
    const { salva } = o;
    this.anfitriao = o.anfitriao;
    const guardando = (avisar: () => void) => () => (this.guardar(), avisar());
    this.equipes = new Equipes(
      o.anfitriao,
      o.n,
      carregarPerfil(),
      (m, para) => this.sala?.enviar(m, para),
      {
        aoTrocarLuta: guardando(() => this.ouvinte.aoTrocarLuta()),
        aoLance: guardando(() => this.ouvinte.aoLance()),
        aoMudar: guardando(() => this.ouvinte.aoMudar()),
        aoRecado: (de, i) => this.ouvinte.aoRecado(de, i),
        aoFala: (de, i) => this.ouvinte.aoFala(de, i),
        aoRecusarBaralho: (de) => this.ouvinte.aoRecusarBaralho(de),
      },
      () => crypto.getRandomValues(new Uint32Array(1))[0]!,
      salva && { eu: salva.eu, estado: salva.estado },
    );
    let caiu = false;
    this.sala = new SalaRoda<MensagemEquipes, Pessoa>({
      modo: `equipes${o.n}-`,
      convidados: assentosDe(o.n).slice(1),
      lugar: o.anfitriao ? 0 : (salva?.eu ?? null),
      codigo: o.codigo ?? salva?.codigo,
      voltando: !!salva,
      aparelhos: salva?.aparelhos,
      abrir,
      comecou: () => this.equipes.luta !== null,
      aoSentar: (p) => this.equipes.sentar(p),
      aoReceber: (m, de) => this.equipes.receber(m, de),
      aoMudar: (estado, motivo) => {
        // Alguém saiu de propósito: não há para onde voltar.
        if (estado === 'fechada' && motivo === 'saiu') this.esquecer();
        else if (estado !== 'fechada') this.equipes.ligacaoMudou(this.sala.presentes);
        if (estado === 'caiu') caiu = true;
        else if (caiu) {
          caiu = false;
          this.equipes.apresentar();
        }
        this.ouvinte.aoEstado(estado, motivo);
      },
    });
  }

  get ligada(): boolean {
    return this.sala.estado === 'ligada';
  }
  /** Lugares da mesa de quem está sem conexão. Vazio quando quem caiu fui eu. */
  get ausentes() {
    const { presentes } = this.sala;
    if (!presentes.length) return [];
    return assentosDe(this.equipes.n).filter((a) => !presentes.includes(this.equipes.estado.mesa[a]!));
  }

  ouvir(o: OuvinteSessaoEquipes | null): void {
    this.ouvinte = o ?? SURDO;
  }

  /** Sai de vez: avisa os outros e esquece a sala. */
  sair(): void {
    this.ouvir(null);
    this.sala.fechar();
    this.esquecer();
  }
  /** Sem luta começada, o que está salvo é de outra partida e fica como está. */
  private esquecer(): void {
    if (this.salvou || this.equipes.luta) salvarEquipes(null);
    this.salvou = false;
  }

  /** Só depois de a luta começar. O convidado não precisa guardar a luta: o anfitrião manda. */
  private guardar(): void {
    const { equipes } = this;
    if (!this.sala) return;
    // Voltaram à sala de espera para mudar as equipes.
    if (!equipes.luta) return this.esquecer();
    this.salvou = true;
    salvarEquipes({
      n: equipes.n,
      codigo: this.sala.codigo,
      anfitriao: this.anfitriao,
      eu: equipes.eu,
      aparelhos: this.anfitriao ? this.sala.aparelhos : undefined,
      estado: this.anfitriao ? equipes.fotografia() : null,
    });
  }
}

/** Endereço que abre o jogo direto na sala de equipes. */
export function linkDasEquipes(n: Roda, codigo: string): string {
  return `${location.origin}${location.pathname}?${CONVITE[n]}=${codigo}`;
}
const CONVITE = { 4: '2x2', 6: '3x3' } as const;

/** Convite que veio no endereço; some dele para não entrar de novo ao recarregar. */
export function conviteDasEquipes(): { n: Roda; codigo: string } | null {
  const busca = new URLSearchParams(location.search);
  for (const n of [4, 6] as const) {
    const codigo = busca.get(CONVITE[n]);
    if (codigo === null) continue;
    history.replaceState(null, '', location.pathname);
    return /^\d{4}$/.test(codigo) ? { n, codigo } : null;
  }
  return null;
}
