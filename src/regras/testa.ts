import type { Acao, Evento, Mao } from './mao';
import { type Assento, type AssentoJogador, testaDe } from './mao-dupla';

/** Na testa, a falta envido e a contraflor e o resto valem 6 (Regulamento do MTG). */
export const FALTA_NA_TESTA = 6;

/** Num evento da testa, `duelo` é o lugar do jogador daquele duelo. */
export type EventoDaTesta = Evento & { duelo: AssentoJogador };

/**
 * A testa do trio: em vez de uma mão de seis, três mãos de 1 contra 1 ao mesmo tempo, cada
 * jogador contra o adversário sentado na sua frente. Os duelos não esperam um pelo outro, e a
 * testa acaba quando os três acabam. Se os tentos dos três juntos fecham a mesa para os
 * adversários, o que ainda estava em jogo é cortado.
 */
export class Testa {
  /** Tudo o que aconteceu nos três duelos, na ordem. */
  readonly eventos: EventoDaTesta[] = [];

  constructor(
    /** Os duelos dos lugares 0, 2 e 4. Em cada um, 0 é o jogador e 1 é o adversário dele. */
    readonly duelos: readonly Mao[],
    private readonly acabouAMesa: () => boolean = () => false,
  ) {
    if (duelos.length !== 3) throw new Error('A testa tem três duelos.');
  }

  /** O duelo em que o lugar `a` joga, de qualquer dos lados. */
  dueloDe(a: Assento): Mao {
    return this.duelos[(a % 2 === 0 ? a : testaDe(a)) / 2]!;
  }
  get terminada(): boolean {
    return this.duelos.every((d) => d.terminada);
  }
  /** Todos os lugares que podem agir agora: um por duelo em andamento. */
  get decidem(): Assento[] {
    return this.duelos.flatMap((d, i) => {
      if (d.terminada) return [];
      const jogador = (i * 2) as AssentoJogador;
      return [d.quemDecide === 0 ? jogador : testaDe(jogador)];
    });
  }
  /** Tentos da testa, por equipe, antes dos amuletos. */
  get pontos(): [number, number] {
    return [0, 1].map((e) => this.duelos.reduce((s, d) => s + d.pontos[e]!, 0)) as [number, number];
  }
  acoesValidas(a: Assento): Acao[] {
    return this.decidem.includes(a) ? this.dueloDe(a).acoesValidas() : [];
  }

  aplicar(a: Assento, acao: Acao): void {
    if (!this.decidem.includes(a)) throw new Error(`Não é a vez do lugar ${a}.`);
    this.guardandoEventos(() => this.dueloDe(a).aplicar(acao));
    if (this.acabouAMesa()) this.guardandoEventos(() => this.duelos.forEach((d) => d.interromper()));
  }
  private guardandoEventos(f: () => void): void {
    const antes = this.duelos.map((d) => d.eventos.length);
    f();
    this.duelos.forEach((d, i) => {
      for (const e of d.eventos.slice(antes[i])) this.eventos.push({ ...e, duelo: (i * 2) as AssentoJogador });
    });
  }
}
