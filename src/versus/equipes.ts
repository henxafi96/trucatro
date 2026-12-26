import { type Acao, type Assento, type DadosLutaEquipes, type Jogador, LutaEquipes, type Roda, assentosDe, equipeDe, parceirosDe } from '../regras';
import { type Perfil, SEM_NOME, perfilLimpo } from './duelo';

/**
 * Versus entre duas equipes de pessoas (2x2, ou 3x3 com testa), um aparelho para cada uma.
 *
 * Todos rodam a mesma `LutaEquipes`, mas quem põe os lances em ordem é o anfitrião: os outros pedem,
 * ele confere, aplica e avisa todos. Assim dois parceiros que respondem juntos, ou três duelos ao
 * mesmo tempo, dão no mesmo em todos os aparelhos. Quando a ligação de alguém volta, o anfitrião
 * manda o estado inteiro, e fica valendo.
 */

/** Lugar de cada um na sala (0 = anfitrião). Não muda; o lugar na mesa pode mudar antes da luta. */
export type Pessoa = Assento;

export interface EstadoEquipes {
  n: Roda;
  /** Quem senta em cada lugar da mesa. Lugares pares são uma equipe, ímpares a outra. */
  mesa: Pessoa[];
  /** Por pessoa; `null` = ainda não entrou. */
  perfis: (Perfil | null)[];
  luta: DadosLutaEquipes | null;
  /** Lutas vencidas por equipe com esta formação, sem contar a atual. */
  vitorias: [number, number];
  /** Quem já pediu a revanche. */
  revanche: Pessoa[];
}

export type MensagemEquipes =
  /** Ao anfitrião. */
  | { t: 'ola'; perfil: Perfil }
  | { t: 'trocar'; com: Assento }
  | { t: 'pedir'; luta: number; momento: string; acao: Acao }
  | { t: 'revanche' }
  /** Do anfitrião. */
  | { t: 'estado'; estado: EstadoEquipes }
  /** `luta` é a semente: um lance atrasado da luta anterior não entra na nova. */
  | { t: 'lance'; luta: number; i: number; lugar: Assento; acao: Acao }
  /** Uma das `FALAS`, para todos; não fica guardada. */
  | { t: 'fala'; i: number }
  /** Entre parceiros; não ficam guardadas. */
  | { t: 'recado'; i: number }
  | { t: 'baralho?'; momento: string }
  | { t: 'baralho!'; momento: string; sim: boolean };

export interface OuvinteEquipes {
  /** Uma luta começou, acabou ou foi trocada pela do anfitrião: desenhe tudo de novo. */
  aoTrocarLuta(): void;
  /** Entrou mais um lance em `luta`. */
  aoLance(): void;
  /** Mudou a mesa, um nome, os pedidos de revanche ou a conversa sobre ir ao baralho. */
  aoMudar(): void;
  /** Um parceiro mandou o recado `i`. */
  aoRecado(de: Assento, i: number): void;
  /** Alguém mandou a fala `i` para todos, ainda sem conferir. */
  aoFala(de: Assento, i: number): void;
  /** Um parceiro não topou ir ao baralho. */
  aoRecusarBaralho(de: Assento): void;
}

export class Equipes {
  estado: EstadoEquipes;
  luta: LutaEquipes | null = null;
  /** O meu lugar na sala; o convidado só sabe depois de entrar. */
  eu: Pessoa;
  /** Um parceiro quer ir ao baralho e espera a minha resposta. */
  pedidoDeBaralho: { de: Assento; momento: string } | null = null;
  /** O meu pedido para ir ao baralho e quem já topou. */
  private meuPedido: { momento: string; topou: Assento[] } | null = null;
  /** Momento em que pedi um lance que o anfitrião ainda não confirmou. */
  private pedidoEm: string | null = null;

  constructor(
    readonly anfitriao: boolean,
    n: Roda,
    private perfil: Perfil,
    /** Manda a todos ou só a uma pessoa. */
    private readonly enviar: (m: MensagemEquipes, para?: Pessoa) => void,
    private readonly ouvinte: OuvinteEquipes,
    private readonly novaSemente: () => number,
    salvo?: { eu: Pessoa; estado: EstadoEquipes | null },
  ) {
    this.eu = salvo?.eu ?? 0;
    this.estado = { n, mesa: [...assentosDe(n)], perfis: assentosDe(n).map(() => null), luta: null, vitorias: [0, 0], revanche: [] };
    if (salvo?.estado) this.adotar(salvo.estado);
    if (anfitriao) this.estado.perfis[0] = perfilLimpo(perfil);
  }

  // ---------- Leitura ----------

  get n(): Roda {
    return this.estado.n;
  }
  /** O meu lugar na mesa. */
  get meuLugar(): Assento {
    return this.lugarDe(this.eu);
  }
  get minhaEquipe(): Jogador {
    return equipeDe(this.meuLugar);
  }
  lugarDe(p: Pessoa): Assento {
    return this.estado.mesa.indexOf(p) as Assento;
  }
  /** Quem senta no lugar `a` da mesa, ou `null` se ainda não entrou. Sem nome, é "Jogador 3". */
  perfilDe(a: Assento): Perfil | null {
    const p = this.estado.perfis[this.estado.mesa[a]!];
    return p ? { ...p, nome: p.nome === SEM_NOME ? `Jogador ${this.estado.mesa[a]! + 1}` : p.nome } : null;
  }
  /** Lutas vencidas contando a atual, se já terminou. */
  get placarDaSala(): [number, number] {
    const v: [number, number] = [...this.estado.vitorias];
    const w = this.luta?.vencedor;
    if (w !== null && w !== undefined) v[w]++;
    return v;
  }
  /** Já joguei e espero o anfitrião confirmar. */
  get esperandoConfirmacao(): boolean {
    return this.pedidoEm !== null && this.pedidoEm === this.luta?.momentoDe(this.meuLugar);
  }
  /** Pedi para ir ao baralho e espero os parceiros. */
  get esperandoBaralho(): boolean {
    return this.meuPedido !== null && this.meuPedido.momento === this.luta?.momentoDe(this.meuLugar);
  }

  // ---------- Sala de espera ----------

  /** O convidado achou lugar na sala. */
  sentar(p: Pessoa): void {
    this.eu = p;
    this.apresentar();
  }
  /** Manda o meu nome ao anfitrião. */
  apresentar(): void {
    if (!this.anfitriao) this.enviar({ t: 'ola', perfil: this.perfil }, 0);
  }
  /** Mudei de nome ou de retrato na sala de espera. */
  mudarPerfil(perfil: Perfil): void {
    this.perfil = perfil;
    if (!this.anfitriao) return this.apresentar();
    this.estado.perfis[0] = perfilLimpo(perfil);
    this.anunciar();
    this.ouvinte.aoMudar();
  }
  /** Mudou quem está na sala. `presentes` são as pessoas ligadas agora. */
  ligacaoMudou(presentes: readonly Pessoa[]): void {
    if (!this.anfitriao) return;
    if (!this.luta) this.estado.perfis = this.estado.perfis.map((p, i) => (presentes.includes(i as Pessoa) ? p : null));
    this.anunciar();
  }
  /** Troca de lugar na mesa com quem está (ou vai estar) no lugar `com`. */
  trocarCom(com: Assento): void {
    if (this.luta || com === this.meuLugar) return;
    if (this.anfitriao) this.trocar(this.eu, com);
    else this.enviar({ t: 'trocar', com }, 0);
  }
  /** Todos entraram e se apresentaram. */
  get completa(): boolean {
    return this.estado.perfis.every((p) => p !== null);
  }
  /** Só o anfitrião começa a primeira luta. */
  comecar(): void {
    if (!this.anfitriao || this.luta || !this.completa) return;
    this.novaLuta();
  }
  /** Só o anfitrião, com a luta terminada: volta à sala de espera para mudar as equipes. */
  mudarEquipes(): void {
    if (!this.anfitriao || this.luta?.vencedor == null) return;
    this.luta = null;
    this.estado.vitorias = [0, 0];
    this.estado.revanche = [];
    this.anunciar();
    this.ouvinte.aoTrocarLuta();
  }

  // ---------- Na luta ----------

  /** Lance deste aparelho. Só acontece de fato quando `aoLance` avisar. */
  jogar(acao: Acao): void {
    const l = this.luta;
    const a = this.meuLugar;
    if (!l || this.esperandoConfirmacao || !this.podeAgir(a, acao)) return;
    this.meuPedido = null;
    if (this.anfitriao) return this.confirmar(a, acao);
    this.pedidoEm = l.momentoDe(a);
    this.enviar({ t: 'pedir', luta: l.semente, momento: this.pedidoEm, acao }, 0);
  }

  /** Ir ao baralho entrega a mão de todos: os parceiros precisam topar. Na testa cada um decide o seu duelo. */
  pedirBaralho(daTesta: boolean): void {
    if (daTesta) return this.jogar({ tipo: 'ir_ao_baralho' });
    if (!this.luta || !this.podeAgir(this.meuLugar, { tipo: 'ir_ao_baralho' })) return;
    const momento = this.luta.momentoDe(this.meuLugar);
    this.meuPedido = { momento, topou: [] };
    this.aosParceiros({ t: 'baralho?', momento });
    this.ouvinte.aoMudar();
  }
  responderBaralho(sim: boolean): void {
    const p = this.pedidoDeBaralho;
    this.pedidoDeBaralho = null;
    if (p) this.enviar({ t: 'baralho!', momento: p.momento, sim }, this.estado.mesa[p.de]);
  }
  falar(i: number): void {
    this.enviar({ t: 'fala', i });
  }
  mandarRecado(i: number): void {
    this.aosParceiros({ t: 'recado', i });
  }

  pedirRevanche(): void {
    if (this.luta?.vencedor == null || this.estado.revanche.includes(this.eu)) return;
    if (this.anfitriao) this.querRevanche(this.eu);
    else this.enviar({ t: 'revanche' }, 0);
  }

  // ---------- Mensagens ----------

  receber(m: MensagemEquipes, de: Pessoa): void {
    if (m?.t === 'fala') {
      if (this.luta && de !== this.eu) this.ouvinte.aoFala(this.lugarDe(de), m.i);
      return;
    }
    if (this.anfitriao) this.receberPedido(m, de);
    else if (de === 0) this.receberDoAnfitriao(m);
    this.receberDeParceiro(m, this.lugarDe(de));
  }

  private receberPedido(m: MensagemEquipes, de: Pessoa): void {
    switch (m?.t) {
      case 'ola':
        this.estado.perfis[de] = perfilLimpo(m.perfil);
        this.anunciar();
        this.ouvinte.aoMudar();
        return;
      case 'trocar':
        if (!this.luta) this.trocar(de, m.com);
        return;
      case 'pedir': {
        const l = this.luta;
        const a = this.lugarDe(de);
        // Pedido de antes de algo que ele ainda não viu: o aviso do que mudou já está a caminho.
        if (!l || m.luta !== l.semente || m.momento !== l.momentoDe(a)) return;
        if (this.podeAgir(a, m.acao)) this.confirmar(a, m.acao);
        // Não deveria acontecer: manda tudo de novo, para o aparelho dele não ficar esperando.
        else this.enviar({ t: 'estado', estado: this.fotografia() }, de);
        return;
      }
      case 'revanche':
        this.querRevanche(de);
        return;
    }
  }

  private receberDoAnfitriao(m: MensagemEquipes): void {
    if (m?.t === 'estado') {
      const antes = this.luta;
      if (!this.adotar(m.estado)) return;
      this.pedidoEm = null;
      const igual = antes?.semente === this.luta?.semente && antes?.lances.length === this.luta?.lances.length;
      if (igual) this.ouvinte.aoMudar();
      else this.ouvinte.aoTrocarLuta();
    } else if (m?.t === 'lance') {
      const l = this.luta;
      if (!l || m.luta !== l.semente || m.i < l.lances.length) return;
      // Faltou algum no caminho: o anfitrião responde a apresentação com o estado inteiro.
      if (m.i > l.lances.length) return this.apresentar();
      l.aplicar(m.lugar, m.acao);
      this.depoisDoLance();
    }
  }

  private receberDeParceiro(m: MensagemEquipes, de: Assento): void {
    const l = this.luta;
    const eu = this.meuLugar;
    if (!l || de === eu || equipeDe(de) !== equipeDe(eu)) return;
    if (m.t === 'recado') this.ouvinte.aoRecado(de, m.i);
    else if (m.t === 'baralho?' && m.momento === l.momentoDe(eu)) {
      this.pedidoDeBaralho = { de, momento: m.momento };
      this.ouvinte.aoMudar();
    } else if (m.t === 'baralho!' && this.esperandoBaralho && m.momento === this.meuPedido!.momento) {
      if (!m.sim) {
        this.meuPedido = null;
        this.ouvinte.aoRecusarBaralho(de);
      } else if (!this.meuPedido!.topou.includes(de)) this.meuPedido!.topou.push(de);
      if (this.meuPedido?.topou.length === parceirosDe(eu, this.n).length) this.jogar({ tipo: 'ir_ao_baralho' });
      this.ouvinte.aoMudar();
    }
  }

  // ---------- Por dentro ----------

  private aosParceiros(m: MensagemEquipes): void {
    for (const a of parceirosDe(this.meuLugar, this.n)) this.enviar(m, this.estado.mesa[a]);
  }

  /** O lance vale agora, contando com as cartas da próxima mão se a atual já terminou. */
  private podeAgir(a: Assento, acao: Acao): boolean {
    const l = this.luta!;
    if (l.vencedor !== null) return false;
    if (l.mao.terminada) l.proximaMao();
    return l.ehValida(a, acao);
  }

  /** Só no anfitrião: o lance entra na luta e vai para todos. */
  private confirmar(lugar: Assento, acao: Acao): void {
    const l = this.luta!;
    l.aplicar(lugar, acao);
    this.enviar({ t: 'lance', luta: l.semente, i: l.lances.length - 1, lugar, acao });
    this.depoisDoLance();
  }

  private depoisDoLance(): void {
    const momento = this.luta!.momentoDe(this.meuLugar);
    if (this.pedidoDeBaralho && this.pedidoDeBaralho.momento !== momento) this.pedidoDeBaralho = null;
    this.ouvinte.aoLance();
  }

  private trocar(quem: Pessoa, com: Assento): void {
    const { mesa } = this.estado;
    const de = this.lugarDe(quem);
    if (mesa[com] === undefined || de === com) return;
    [mesa[de], mesa[com]] = [mesa[com]!, mesa[de]!];
    this.anunciar();
    this.ouvinte.aoMudar();
  }

  private querRevanche(p: Pessoa): void {
    const { revanche } = this.estado;
    if (this.luta?.vencedor == null || revanche.includes(p)) return;
    revanche.push(p);
    if (revanche.length === this.n) return this.novaLuta();
    this.anunciar();
    this.ouvinte.aoMudar();
  }

  private novaLuta(): void {
    this.estado.vitorias = this.placarDaSala;
    this.estado.revanche = [];
    this.luta = new LutaEquipes(this.novaSemente(), this.n);
    this.anunciar();
    this.ouvinte.aoTrocarLuta();
  }

  /** O estado para mandar ou guardar. */
  fotografia(): EstadoEquipes {
    return structuredClone({ ...this.estado, luta: this.luta?.paraDados() ?? null });
  }
  private anunciar(): void {
    this.enviar({ t: 'estado', estado: this.fotografia() });
  }

  private adotar(e: EstadoEquipes): boolean {
    try {
      if (e.n !== this.estado.n) return false;
      this.luta = e.luta && LutaEquipes.deDados(e.luta);
      this.estado = { ...e, perfis: e.perfis.map((p) => p && perfilLimpo(p)) };
      return true;
    } catch {
      return false; // estado estragado, ou de outra versão do jogo: fica com o daqui
    }
  }
}
