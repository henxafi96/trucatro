import { type DadosLuta, Luta } from '../regras';
import { TORRE } from '../ia/torre';

/** A subida da torre contra a máquina: em que adversário está e quantas vezes já caiu. */
export interface DadosSubida {
  /** Índice do adversário atual; igual ao tamanho da torre quando venceu todos. */
  andar: number;
  /** Lutas perdidas para cada adversário. */
  quedas: number[];
  /** Luta em andamento, para continuar depois. */
  luta: DadosLuta | null;
}

export class Subida {
  andar = 0;
  quedas: number[] = TORRE.map(() => 0);
  luta: Luta | null = null;

  static deDados(d: DadosSubida): Subida {
    const s = new Subida();
    s.andar = Math.max(0, Math.min(TORRE.length, Math.floor(d.andar) || 0));
    s.quedas = TORRE.map((_, i) => Math.max(0, Number(d.quedas?.[i]) || 0));
    s.luta = d.luta && !s.campeao ? Luta.deDados(d.luta) : null;
    return s;
  }

  paraDados(): DadosSubida {
    return { andar: this.andar, quedas: [...this.quedas], luta: this.luta?.paraDados() ?? null };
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

  /** Fecha a luta terminada: quem vence sobe um andar, quem perde fica e pode tentar de novo. */
  concluir(): boolean {
    const v = this.luta?.vencedor;
    if (v === null || v === undefined) throw new Error('A luta ainda não terminou.');
    if (v === 0) this.andar++;
    else this.quedas[this.andar]!++;
    this.luta = null;
    return v === 0;
  }
}
