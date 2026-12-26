import { type Aleatorio, type Carta, criarBaralho, embaralhar } from '../regras/cartas';
import { type Acao, type Jogador, type Mao, chaveAcao } from '../regras/mao';
import { Partida } from '../regras/partida';

export const ALVO = 12;

/**
 * O que o servidor guarda de uma partida. As cartas de cada mão são sorteadas só quando a mão
 * começa, com o sorteio forte do servidor. Não há semente: com ela daria para descobrir, pelas
 * cartas já vistas, todas as que ainda vêm.
 */
export interface DadosDaPartida {
  primeiroMao: Jogador;
  maos: [Carta[], Carta[]][];
  lances: Acao[];
}

export class PartidaDoServidor {
  readonly maos: Mao[] = [];
  private readonly partida: Partida;
  private readonly dados: DadosDaPartida;

  constructor(dados: DadosDaPartida, private readonly sortear: Aleatorio) {
    this.partida = new Partida({ alvo: ALVO, primeiroMao: dados.primeiroMao });
    this.dados = { ...dados, maos: [...dados.maos], lances: [] };
    this.darCartas();
    for (const a of dados.lances) this.aplicar(a);
  }

  static nova(sortear: Aleatorio): DadosDaPartida {
    return new PartidaDoServidor({ primeiroMao: sortear() < 0.5 ? 0 : 1, maos: [], lances: [] }, sortear).paraDados();
  }

  paraDados(): DadosDaPartida {
    return this.dados;
  }
  get mao(): Mao {
    return this.maos.at(-1)!;
  }
  get vencedor(): Jogador | null {
    return this.partida.vencedor;
  }
  /** De quem é a vez, ou `null` se a partida acabou. */
  get vez(): Jogador | null {
    return this.vencedor === null ? this.mao.quemDecide : null;
  }

  /** A ação da regra que corresponde ao pedido, ou `null`. O que vem de fora nunca é usado direto. */
  acaoValida(j: Jogador, pedido: unknown): Acao | null {
    if (this.vez !== j) return null;
    let chave: string;
    try {
      chave = chaveAcao(pedido as Acao);
    } catch {
      return null;
    }
    return this.mao.acoesValidas().find((a) => chaveAcao(a) === chave) ?? null;
  }

  aplicar(acao: Acao): void {
    this.mao.aplicar(acao);
    this.dados.lances.push(acao);
    if (!this.mao.terminada) return;
    this.partida.encerrarMao();
    if (this.partida.vencedor === null) this.darCartas();
  }

  private darCartas(): void {
    const i = this.maos.length;
    if (!this.dados.maos[i]) {
      const b = embaralhar(criarBaralho(), this.sortear);
      this.dados.maos[i] = [b.slice(0, 3), b.slice(3, 6)];
    }
    this.maos.push(this.partida.novaMao(this.dados.maos[i]));
  }
}
