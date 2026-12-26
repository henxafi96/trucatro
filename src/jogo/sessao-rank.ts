import { LutaContada, type VistaDaPartida } from '../rankeado/vista';
import type { Aviso } from '../rankeado/servidor';
import type { Acao } from '../regras';
import { ErroDoServidor, escutar, naConta, verPartida } from './servidor';

export interface OuvinteRank {
  /** Chegou novidade da partida: lance, mão nova ou fim. */
  aoLance(): void;
  /** Mudou a ligação, ou um lance foi recusado. */
  aoMudar(): void;
  /** O outro mandou a fala `i`. */
  aoFala(i: number): void;
}

/** De quanto em quanto tempo pergunta pela partida, para o caso de um aviso se perder. */
const PERGUNTA_MS = 12_000;

/**
 * Uma partida do rankeado. O servidor manda: daqui só saem pedidos de lance, e a tela mostra o que
 * ele contar.
 */
export class SessaoRank {
  readonly luta: LutaContada;
  /** O servidor não respondeu na última tentativa. */
  semSinal = false;
  recusa: string | null = null;
  private ouvinte: OuvinteRank | null = null;
  private readonly calar: () => void;
  private readonly relogio: ReturnType<typeof setInterval>;
  private perguntando = false;
  private readonly acordar = () => {
    if (document.visibilityState === 'visible') void this.perguntar();
  };

  constructor(vista: VistaDaPartida, canal: string) {
    this.luta = new LutaContada(vista);
    this.calar = escutar(canal, (a) => this.ouvirAviso(a), () => void this.perguntar());
    this.relogio = setInterval(() => void this.perguntar(), PERGUNTA_MS);
    document.addEventListener('visibilitychange', this.acordar);
  }

  ouvir(o: OuvinteRank | null): void {
    this.ouvinte = o;
  }

  private ouvirAviso(a: Aviso): void {
    if (a.t === 'vista') this.receber(a.vista);
    else if (a.t === 'fala' && a.partida === this.luta.id) this.ouvinte?.aoFala(a.i);
  }

  /** Fala perdida no caminho não faz falta: não tenta de novo. */
  falar(i: number): void {
    void naConta('falar', { partida: this.luta.id, i }).catch(() => {});
  }

  jogar(acao: Acao): void {
    const { luta } = this;
    const { mao } = luta;
    mao.enviando = true;
    this.recusa = null;
    const desde = luta.maos.length - 1;
    naConta<{ vista: VistaDaPartida }>('jogar', { partida: luta.id, versao: luta.versao, acao, desde }).then(
      ({ vista }) => {
        mao.enviando = false;
        this.semSinal = false;
        this.receber(vista);
        this.ouvinte?.aoMudar();
      },
      (e: ErroDoServidor) => {
        // Pode ter chegado lá mesmo sem resposta: só libera a mesa depois de perguntar.
        this.recusa = e.codigo === 'rede' ? 'Sem sinal. Tentando de novo...' : e.message;
        void this.perguntar(true).then(() => {
          mao.enviando = false;
          this.ouvinte?.aoMudar();
        });
      },
    );
  }

  async desistir(): Promise<void> {
    this.receber((await naConta<{ vista: VistaDaPartida }>('desistir', { partida: this.luta.id })).vista);
  }

  /** Pergunta como está a partida. `insistir` só volta depois de conseguir (ou de a sessão fechar). */
  async perguntar(insistir = false): Promise<void> {
    if ((this.perguntando && !insistir) || this.luta.fim) return;
    this.perguntando = true;
    try {
      for (;;) {
        try {
          const vista = await verPartida(this.luta.id, Math.max(0, this.luta.maos.length - 1));
          const voltou = this.semSinal;
          this.semSinal = false;
          this.receber(vista);
          if (voltou) this.ouvinte?.aoMudar();
          return;
        } catch {
          if (!this.semSinal) {
            this.semSinal = true;
            this.ouvinte?.aoMudar();
          }
          if (!insistir || this.fechada) return;
          await new Promise((ok) => setTimeout(ok, 2000));
        }
      }
    } finally {
      this.perguntando = false;
    }
  }

  private fechada = false;
  fechar(): void {
    this.fechada = true;
    this.ouvinte = null;
    this.calar();
    clearInterval(this.relogio);
    document.removeEventListener('visibilitychange', this.acordar);
  }

  private receber(v: VistaDaPartida): void {
    const { luta } = this;
    const versao = luta.versao;
    if (!luta.receber(v)) {
      void verPartida(luta.id).then((tudo) => this.receber(tudo), () => {});
      return;
    }
    if (luta.versao === versao) return;
    if (luta.fim) clearInterval(this.relogio);
    this.ouvinte?.aoLance();
  }
}
