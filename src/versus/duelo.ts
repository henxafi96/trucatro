import { type Acao, type DadosLuta, type Jogador, Luta, outro } from '../regras';

/**
 * Jogador contra jogador: os dois aparelhos rodam a mesma luta (mesma semente) e trocam só os
 * lances. O anfitrião é o jogador 0 e quem começa cada luta. Quando a ligação volta depois de uma
 * queda, os dois trocam o que têm e fica valendo o histórico mais longo.
 */
export interface Perfil {
  nome: string;
  retrato: string;
}

export interface EstadoDuelo {
  luta: DadosLuta;
  /** Lutas vencidas por cada um nesta sala, sem contar a atual. */
  vitorias: [number, number];
}

export type MensagemDuelo =
  | { t: 'ola'; perfil: Perfil; estado: EstadoDuelo | null; revanche: boolean }
  | { t: 'estado'; estado: EstadoDuelo }
  /** `luta` é a semente: um lance atrasado da luta anterior não entra na nova. */
  | { t: 'lance'; luta: number; i: number; acao: Acao }
  | { t: 'revanche' }
  /** Uma das `FALAS`; não fica guardada. */
  | { t: 'fala'; i: number };

export interface OuvinteDuelo {
  /** Uma luta começou ou foi trocada pela do outro: desenhe tudo de novo. */
  aoTrocarLuta(): void;
  /** O outro jogou: `luta` já está com o lance aplicado. */
  aoLance(): void;
  /** Mudou o nome do outro ou o pedido de revanche. */
  aoMudar(): void;
  /** O outro mandou a fala `i`, ainda sem conferir. */
  aoFala(i: number): void;
}

/** O nome de quem não escolheu nenhum. */
export const SEM_NOME = 'Visitante';

export function perfilLimpo(p: unknown): Perfil {
  const q = (p ?? {}) as Partial<Perfil>;
  const nome = String(q.nome ?? '').replace(/\s+/g, ' ').trim().slice(0, 14);
  return { nome: nome || SEM_NOME, retrato: String(q.retrato ?? 'peao') };
}

export class Duelo {
  readonly eu: Jogador;
  luta: Luta | null = null;
  vitorias: [number, number] = [0, 0];
  adversario: Perfil | null = null;
  querRevanche: [boolean, boolean] = [false, false];

  constructor(
    readonly anfitriao: boolean,
    private readonly perfil: Perfil,
    private readonly enviar: (m: MensagemDuelo) => void,
    private readonly ouvinte: OuvinteDuelo,
    private readonly novaSemente: () => number,
    salvo?: EstadoDuelo | null,
  ) {
    this.eu = anfitriao ? 0 : 1;
    if (salvo) this.adotar(salvo);
  }

  /** Lutas vencidas contando a atual, se já terminou. */
  get placarDaSala(): [number, number] {
    const v: [number, number] = [...this.vitorias];
    const w = this.luta?.vencedor;
    if (w !== null && w !== undefined) v[w]++;
    return v;
  }

  estado(): EstadoDuelo | null {
    return this.luta && { luta: this.luta.paraDados(), vitorias: [...this.vitorias] };
  }

  /** Chame toda vez que a ligação ficar de pé. */
  ligou(): void {
    this.enviar({ t: 'ola', perfil: this.perfil, estado: this.estado(), revanche: this.querRevanche[this.eu] });
  }

  /** Lance deste aparelho. */
  jogar(acao: Acao): void {
    const l = this.luta;
    if (!l || l.mao.terminada || l.mao.quemDecide !== this.eu) throw new Error('Não é a sua vez.');
    l.aplicar(acao);
    this.enviar({ t: 'lance', luta: l.semente, i: l.lances.length - 1, acao });
  }

  falar(i: number): void {
    this.enviar({ t: 'fala', i });
  }

  pedirRevanche(): void {
    if (this.luta?.vencedor == null || this.querRevanche[this.eu]) return;
    this.querRevanche[this.eu] = true;
    this.enviar({ t: 'revanche' });
    this.talvezRevanche();
  }

  receber(m: MensagemDuelo): void {
    switch (m?.t) {
      case 'ola':
        this.adversario = perfilLimpo(m.perfil);
        // Os dois lados aprendem o que falta; o anfitrião começa a primeira luta.
        if (this.combinar(m.estado)) this.ouvinte.aoTrocarLuta();
        if (this.anfitriao && !this.luta) this.comecar();
        if (this.mesmaLuta(m.estado)) this.querRevanche[outro(this.eu)] = m.revanche === true;
        this.ouvinte.aoMudar();
        this.talvezRevanche();
        return;
      case 'estado':
        if (this.combinar(m.estado)) this.ouvinte.aoTrocarLuta();
        return;
      case 'lance':
        this.receberLance(m);
        return;
      case 'fala':
        this.ouvinte.aoFala(m.i);
        return;
      case 'revanche':
        if (this.luta?.vencedor == null) return;
        this.querRevanche[outro(this.eu)] = true;
        this.ouvinte.aoMudar();
        this.talvezRevanche();
        return;
    }
  }

  private receberLance(m: Extract<MensagemDuelo, { t: 'lance' }>): void {
    const l = this.luta;
    if (!l || m.luta !== l.semente || m.i !== l.lances.length || l.vencedor !== null) return;
    // Se a mão terminou aqui, o lance já é da próxima: dá as cartas para saber de quem é a vez.
    if (l.mao.terminada) l.proximaMao();
    // Só vale lance do outro, na vez dele e dentro das regras.
    if (l.mao.quemDecide === this.eu || !l.mao.ehValida(m.acao)) return;
    l.aplicar(m.acao);
    this.ouvinte.aoLance();
  }

  private mesmaLuta(e: EstadoDuelo | null): boolean {
    return !!e && e.luta.semente === this.luta?.semente;
  }

  /** Fica com o estado do outro se ele souber mais. Devolve se trocou a luta daqui. */
  private combinar(e: EstadoDuelo | null): boolean {
    if (!e) return false;
    if (this.mesmaLuta(e)) return e.luta.lances.length > this.luta!.lances.length && this.adotar(e);
    // Lutas diferentes: vale a do anfitrião, que é quem começa cada uma. O anfitrião que perdeu
    // a sua (reinstalou o jogo) fica com a do convidado.
    return (!this.anfitriao || !this.luta) && this.adotar(e);
  }

  private adotar(e: EstadoDuelo): boolean {
    try {
      const nova = Luta.deDados(e.luta);
      if (nova.semente !== this.luta?.semente) this.querRevanche = [false, false];
      this.luta = nova;
      this.vitorias = [Number(e.vitorias[0]) || 0, Number(e.vitorias[1]) || 0];
      return true;
    } catch {
      return false; // estado estragado: fica com o daqui
    }
  }

  private talvezRevanche(): void {
    if (this.anfitriao && this.querRevanche[0] && this.querRevanche[1]) this.comecar();
  }

  private comecar(): void {
    this.vitorias = this.placarDaSala;
    this.querRevanche = [false, false];
    this.luta = new Luta(this.novaSemente());
    this.enviar({ t: 'estado', estado: this.estado()! });
    this.ouvinte.aoTrocarLuta();
  }
}
