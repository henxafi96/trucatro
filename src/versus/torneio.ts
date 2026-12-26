import { type DadosLuta, Luta } from '../regras';
import { TORRE } from '../ia/torre';

/** Fichas no começo de cada subida: cada derrota gasta uma, e sem fichas a derrota volta ao primeiro andar. */
export const FICHAS_INICIAIS = 3;
/** Vencer estes andares (índices; na tela, 3, 6 e 9) dá uma ficha. */
export const ANDARES_COM_FICHA: readonly number[] = [2, 5, 8];

/** A subida da torre contra a máquina: em que adversário está, as fichas e quantas vezes já perdeu. */
export interface DadosSubida {
  /** Índice do adversário atual; igual ao tamanho da torre quando venceu todos. */
  andar: number;
  /** Lutas perdidas para cada adversário, em todas as tentativas desde a última torre vencida. */
  quedas: number[];
  /** Andar mais alto a que já chegou (índice). Subidas salvas antes de existir não têm. */
  melhor?: number;
  /** Fichas que sobram. Subidas salvas antes de existir ganham as iniciais. */
  fichas?: number;
  /** Luta em andamento, para continuar depois. */
  luta: DadosLuta | null;
}

export class Subida {
  andar = 0;
  quedas: number[] = TORRE.map(() => 0);
  melhor = 0;
  fichas = FICHAS_INICIAIS;
  luta: Luta | null = null;

  static deDados(d: DadosSubida): Subida {
    const s = new Subida();
    s.andar = Math.max(0, Math.min(TORRE.length, Math.floor(d.andar) || 0));
    s.quedas = TORRE.map((_, i) => Math.max(0, Number(d.quedas?.[i]) || 0));
    s.melhor = Math.min(TORRE.length, Math.max(s.andar, Math.floor(Number(d.melhor)) || 0, ...s.quedas.map((q, i) => (q > 0 ? i : 0))));
    s.fichas = Math.max(0, Math.floor(Number(d.fichas ?? FICHAS_INICIAIS)) || 0);
    s.luta = d.luta && !s.campeao ? Luta.deDados(d.luta) : null;
    return s;
  }

  paraDados(): DadosSubida {
    return { andar: this.andar, quedas: [...this.quedas], melhor: this.melhor, fichas: this.fichas, luta: this.luta?.paraDados() ?? null };
  }

  get campeao(): boolean {
    return this.andar >= TORRE.length;
  }
  get totalQuedas(): number {
    return this.quedas.reduce((a, b) => a + b, 0);
  }

  /** Continua a luta em andamento ou começa outra com o adversário do andar. O jogador é o 0. */
  lutar(semente: number): Luta {
    if (this.campeao) throw new Error('A torre já foi vencida.');
    return (this.luta ??= new Luta(semente));
  }

  /** Fecha a luta terminada: quem vence sobe um andar; quem perde gasta uma ficha ou, sem fichas, volta ao primeiro. */
  concluir(): boolean {
    const v = this.luta?.vencedor;
    if (v === null || v === undefined) throw new Error('A luta ainda não terminou.');
    if (v === 0) {
      if (ANDARES_COM_FICHA.includes(this.andar)) this.fichas++;
      this.andar++;
    } else {
      this.quedas[this.andar]!++;
      if (this.fichas > 0) this.fichas--;
      else {
        this.andar = 0;
        this.fichas = FICHAS_INICIAIS;
      }
    }
    this.melhor = Math.max(this.melhor, this.andar);
    this.luta = null;
    return v === 0;
  }

  /** Depois de vencer a torre: sobe outra vez, com as derrotas zeradas. */
  subirDeNovo(): void {
    this.andar = 0;
    this.fichas = FICHAS_INICIAIS;
    this.quedas = TORRE.map(() => 0);
    this.luta = null;
  }
}
