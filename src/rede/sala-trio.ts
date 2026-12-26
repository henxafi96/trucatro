import { type AparelhosDaRoda, type OpcoesSalaRoda, SalaRoda } from './sala-roda';

export type { AbrirSala } from './sala-roda';

/** A sala do trio contra a máquina: três aparelhos, nos lugares pares da mesa. */
export type LugarDeConvidado = 2 | 4;
/** De que aparelho é cada lugar de convidado. */
export type AparelhosDoTrio = AparelhosDaRoda<LugarDeConvidado>;

export class SalaTrio<M> extends SalaRoda<M, LugarDeConvidado> {
  constructor(o: Omit<OpcoesSalaRoda<M, LugarDeConvidado>, 'modo' | 'convidados' | 'comecou'>) {
    super({ ...o, modo: 'trio', convidados: [2, 4] });
  }
}
