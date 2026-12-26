import { type Bot, botDaMesa } from '../ia/bot';
import { type BotDupla, botDaMesaDupla } from '../ia/dupla';
import {
  type Acao,
  type Assento,
  type AssentoJogador,
  type Corrida,
  CorridaDupla,
  type DadosDeUm,
  type DadosDupla,
  type IdBaralho,
  type LanceDupla,
  type RespostaDoLance,
  type UmPorJogador,
  equipeDe,
  testaDe,
} from '../regras';
import type { EstadoSala } from './sala';

/**
 * A corrida em dupla ou em trio de um dos aparelhos, ligada à dos outros. Não desenha nada: as
 * telas leem daqui e são avisadas por `aoAvisar`.
 *
 * O anfitrião (lugar 0) é quem põe os lances da mesa em ordem e quem faz os adversários jogarem.
 * Os convidados (lugares 2 e, no trio, 4) pedem os lances e só jogam quando eles voltam. Fora da
 * mesa, cada um mexe na própria corrida e manda uma cópia aos outros.
 */

/** O que cada um quer fazer no caminho: só acontece quando todos querem o mesmo. */
export type Quer = 'sentar' | 'pular' | null;

export type MsgDupla =
  /** O baralho que escolhi para a próxima corrida. `null` = ainda não escolhi, e quem já escolheu repete a sua. */
  | { t: 'baralho'; id: IdBaralho | null }
  /** Do anfitrião: a corrida inteira. */
  | { t: 'estado'; d: DadosDupla }
  /** A minha corrida, fora da mesa. */
  | { t: 'eu'; etapa: number; d: DadosDeUm; quer: Quer }
  /** Do convidado: quero fazer este lance, visto até o lance `n`. */
  | { t: 'peco'; n: number; l: LanceDupla }
  /** Do anfitrião: o lance `n` da mesa é este. `conta` confere se os aparelhos estão iguais. */
  | { t: 'lance'; etapa: number; n: number; l: LanceDupla; conta: number }
  /** O pedido não vale mais (o parceiro foi mais rápido, por exemplo). */
  | { t: 'nao' }
  | { t: 'repete' }
  /** Já vi o que tinha para ver neste ponto da mesa: pode seguir. */
  | { t: 'segue'; ponto: number }
  /** Já usei (ou não quero usar) mates e causos na mão `mao`: pode começar. */
  | { t: 'pronto'; mao: number }
  /** Quero ir ao baralho, o que entrega a mão de todos. `n` é o lance em que pedi. */
  | { t: 'baralho?'; n: number }
  | { t: 'baralho!'; n: number; sim: boolean }
  | { t: 'recado'; i: number }
  /** Uma das `FALAS`. */
  | { t: 'fala'; i: number };

export type AvisoDupla =
  /** Mudou tudo de uma vez: a tela deve se refazer a partir da sessão. */
  | { t: 'refazer' }
  /** Há lance para mostrar: a tela chama `proximo()` quando puder. */
  | { t: 'lance' }
  /** O parceiro mudou (Bolicho, vontade de sentar, baralho, pronto para seguir) ou a ligação mudou. */
  | { t: 'parceiro' }
  | { t: 'recado'; i: number; de: AssentoJogador }
  | { t: 'fala'; i: number; de: AssentoJogador }
  /** O parceiro quer ir ao baralho e espera a resposta (`responderBaralho`). */
  | { t: 'baralho?' }
  /** Os parceiros deixaram, ou um deles (`de`) não deixou, eu ir ao baralho. */
  | { t: 'baralho!'; sim: boolean; de: AssentoJogador }
  /** Os aparelhos não conseguem ficar iguais: versões diferentes do jogo. */
  | { t: 'versao' };

/** O que a sessão precisa da ligação (é o que a `Sala` oferece). */
export interface Canal {
  readonly estado: EstadoSala;
  /** Só no trio: quem está na sala agora, contando comigo. Vazio quando fui eu que caí. */
  readonly presentes?: readonly AssentoJogador[];
  /** Manda a todos os parceiros ou, com `para`, só a um. */
  enviar(msg: MsgDupla, para?: AssentoJogador): boolean;
}

export interface LanceMostrado {
  lance: LanceDupla;
  resposta: RespostaDoLance;
}

/** Lances por mesa ficam muito abaixo disso; junta etapa e lance num número só. */
const PONTOS_POR_ETAPA = 100000;

/** O que sei de um parceiro. */
class Parceiro {
  quer: Quer = null;
  /** O baralho que ele escolheu para a próxima corrida. */
  baralho: IdBaralho | null = null;
  /** Até que ponto da mesa ele já viu. */
  ponto = -1;
  maoPronta = -1;
  /** Em que lance ele pediu para ir ao baralho. */
  pediuBaralhoEm = -1;
  /** Ele deixou eu ir ao baralho (vale para o meu pedido atual). */
  deixou = false;
  constructor(readonly lugar: AssentoJogador) {}
}

export class SessaoDupla {
  dupla: CorridaDupla | null = null;
  canal: Canal | null = null;
  aoAvisar: (a: AvisoDupla) => void = () => {};
  meuQuer: Quer = null;
  meuBaralho: IdBaralho | null = null;
  /** Fiz um pedido que ainda não saiu em `proximo()`: até lá não faço outro (toque duplo). */
  esperandoResposta = false;

  /** Lances recebidos (convidado) ou pedidos (anfitrião) que a tela ainda não mostrou. */
  private fila: { l: LanceDupla; n: number; conta?: number; de?: AssentoJogador; adversario?: boolean }[] = [];
  private parceiros: Parceiro[] = [];
  private meuPonto = -1;
  private minhaMaoPronta = -1;
  /** Em que lance eu pedi para ir ao baralho. */
  private meuBaralhoEm = -1;
  private bot: { etapa: number; joga: BotDupla; naTesta: Bot } | null = null;
  private desiguais = 0;
  /** Corrida que já acabou, para não voltar a ela ao começar outra. */
  private terminada: number | null = null;

  constructor(
    private _lugar: AssentoJogador,
    private readonly salvar: (d: DadosDupla | null) => void = () => {},
    private readonly semear: () => number = () => Math.floor(Math.random() * 2 ** 31),
    readonly pessoas: 2 | 3 = 2,
  ) {
    this.sentarEm(_lugar);
  }

  get lugar(): AssentoJogador {
    return this._lugar;
  }
  /** No trio, o convidado só sabe o lugar dele ao entrar na sala. */
  sentarEm(lugar: AssentoJogador): void {
    this._lugar = lugar;
    const lugares: AssentoJogador[] = this.pessoas === 2 ? [0, 2] : [0, 2, 4];
    // Na ordem da roda, a partir de mim.
    const eu = lugares.indexOf(lugar);
    this.parceiros = lugares.slice(1).map((_, i) => new Parceiro(lugares[(eu + 1 + i) % this.pessoas]!));
  }


  get anfitriao(): boolean {
    return this.lugar === 0;
  }
  /** O parceiro (na dupla) ou o primeiro deles na roda, depois de mim. */
  get parceiro(): AssentoJogador {
    return this.parceiros[0]!.lugar;
  }
  get lugaresDosParceiros(): AssentoJogador[] {
    return this.parceiros.map((p) => p.lugar);
  }
  private de(lugar: AssentoJogador): Parceiro {
    const p = this.parceiros.find((x) => x.lugar === lugar);
    if (!p) throw new Error(`Não há parceiro no lugar ${lugar}.`);
    return p;
  }
  querDe(lugar: AssentoJogador): Quer {
    return this.de(lugar).quer;
  }
  baralhoDe(lugar: AssentoJogador): IdBaralho | null {
    return this.de(lugar).baralho;
  }
  get querDoParceiro(): Quer {
    return this.parceiros[0]!.quer;
  }
  get baralhoDoParceiro(): IdBaralho | null {
    return this.parceiros[0]!.baralho;
  }
  get ligada(): boolean {
    return this.canal?.estado === 'ligada';
  }
  /** Quem do trio está sem conexão. Vazio se estão todos, ou se não dá para saber (eu mesmo caí). */
  get semConexao(): AssentoJogador[] {
    const p = this.canal?.presentes;
    return this.ligada || !p?.length ? [] : this.lugaresDosParceiros.filter((l) => !p.includes(l));
  }
  get corrida(): Corrida {
    return this.dupla!.corridaDe(this.lugar);
  }
  get corridaDoParceiro(): Corrida {
    return this.dupla!.corridaDe(this.parceiro);
  }
  private get ponto(): number {
    return this.dupla ? this.dupla.etapa * PONTOS_POR_ETAPA + this.dupla.quantosLances : -1;
  }
  get jaSegui(): boolean {
    return this.meuPonto === this.ponto;
  }
  /** Todos os parceiros já viram este ponto da mesa. */
  get parceiroJaSeguiu(): boolean {
    return this.parceiros.every((p) => p.ponto === this.ponto);
  }

  /** Número da mão em andamento na corrida, ou -1 se não há mão. */
  private get maoAgora(): number {
    const m = this.dupla?.mesa;
    return m?.maoAtual || m?.testaAtual ? this.dupla!.etapa * PONTOS_POR_ETAPA + m.historico.length : -1;
  }
  get estouPronto(): boolean {
    return this.minhaMaoPronta === this.maoAgora;
  }
  get parceiroPronto(): boolean {
    return this.parceiros.every((p) => p.maoPronta === this.maoAgora);
  }
  /**
   * Começo da mão: ninguém faz o primeiro lance até todos dizerem que já usaram mates e causos.
   * Na testa, cada duelo começa quando o jogador dele está pronto, sem esperar os outros.
   */
  get preparando(): boolean {
    return this.preparandoEm(this.lugar);
  }
  private preparandoEm(lugar: AssentoJogador): boolean {
    const mesa = this.dupla?.mesa;
    const duelo = mesa?.testaAtual?.dueloDe(lugar);
    if (duelo) return !duelo.terminada && duelo.eventos.length === 0 && !this.prontoEm(lugar);
    const mao = mesa?.maoAtual;
    return !!mao && !mao.terminada && mao.eventos.length === 0 && !(this.estouPronto && this.parceiroPronto);
  }
  private prontoEm(lugar: AssentoJogador): boolean {
    return lugar === this.lugar ? this.estouPronto : this.de(lugar).maoPronta === this.maoAgora;
  }
  /** Estou esperando os parceiros dizerem se vamos ao baralho. */
  get esperandoBaralho(): boolean {
    return this.meuBaralhoEm === this.ponto;
  }
  /** O parceiro que espera a minha resposta sobre ir ao baralho, se houver. */
  get quemQuerBaralho(): AssentoJogador | null {
    return this.parceiros.find((p) => p.pediuBaralhoEm === this.ponto)?.lugar ?? null;
  }
  get parceiroQuerBaralho(): boolean {
    return this.quemQuerBaralho !== null;
  }

  private mandarBaralho(): void {
    this.canal?.enviar({ t: 'baralho', id: this.dupla ? null : this.meuBaralho });
  }

  // ---------- Ligação ----------

  /** A tela da sala avisa aqui cada mudança da ligação. */
  ligacaoMudou(): void {
    this.esperandoResposta = false;
    // Um pedido de baralho feito antes da queda pode ter se perdido: quem quiser pede de novo.
    this.meuBaralhoEm = -1;
    for (const p of this.parceiros) p.pediuBaralhoEm = -1;
    if (this.ligada) {
      this.mandarBaralho();
      if (this.anfitriao) this.mandarEstado();
      else this.mandarEu();
      if (this.dupla?.mesa) {
        this.canal!.enviar({ t: 'segue', ponto: this.meuPonto });
        this.canal!.enviar({ t: 'pronto', mao: this.minhaMaoPronta });
      }
    }
    this.aoAvisar({ t: 'parceiro' });
  }

  /** Chegou uma mensagem do parceiro `lugar`. */
  receber(m: MsgDupla, lugar: AssentoJogador = this.parceiro): void {
    const quem = this.de(lugar);
    switch (m.t) {
      case 'baralho':
        quem.baralho = m.id;
        if (!m.id && !this.dupla && this.meuBaralho) this.mandarBaralho();
        this.comecarSePronta();
        return this.aoAvisar({ t: 'parceiro' });
      case 'estado':
        return this.receberEstado(m.d);
      case 'eu':
        if (!this.dupla || this.dupla.mesa || m.etapa !== this.dupla.etapa) return;
        this.dupla.receberCorrida(lugar, m.d);
        quem.quer = m.quer;
        this.guardar();
        if (!this.decidirCaminho()) this.aoAvisar({ t: 'parceiro' });
        return;
      case 'peco':
        if (!this.anfitriao) return;
        this.fila.push({ l: m.l, n: m.n, de: lugar });
        return this.aoAvisar({ t: 'lance' });
      case 'lance': {
        if (this.anfitriao || !this.dupla) return;
        if (m.etapa !== this.dupla.etapa || m.n !== this.dupla.quantosLances + this.fila.length) {
          this.canal?.enviar({ t: 'repete' });
          return;
        }
        this.fila.push({ l: m.l, n: m.n, conta: m.conta });
        return this.aoAvisar({ t: 'lance' });
      }
      case 'nao':
        this.esperandoResposta = false;
        return this.aoAvisar({ t: 'parceiro' });
      case 'repete':
        if (this.anfitriao) this.mandarEstado();
        return;
      case 'segue':
        quem.ponto = m.ponto;
        this.aoAvisar({ t: 'parceiro' });
        return this.aoAvisar({ t: 'lance' });
      case 'pronto':
        quem.maoPronta = m.mao;
        return this.aoAvisar({ t: 'parceiro' });
      case 'baralho?':
        quem.pediuBaralhoEm = m.n;
        // Se a minha tela ainda não chegou ao lance do pedido, ele espera (veja `proximo`).
        if (m.n < this.ponto) this.canal?.enviar({ t: 'baralho!', n: m.n, sim: false }, lugar);
        else this.avisarBaralho();
        return;
      case 'baralho!':
        if (m.n !== this.ponto || !this.esperandoBaralho) return;
        quem.deixou = m.sim;
        // Um "não" basta para ficar; para ir, todos têm que deixar.
        if (m.sim && !this.parceiros.every((p) => p.deixou)) return;
        this.meuBaralhoEm = -1;
        this.aoAvisar({ t: 'baralho!', sim: m.sim, de: lugar });
        if (m.sim) this.pedir({ tipo: 'falar', lugar: this.lugar, acao: { tipo: 'ir_ao_baralho' } });
        return;
      case 'recado':
        return this.aoAvisar({ t: 'recado', i: m.i, de: lugar });
      case 'fala':
        return this.aoAvisar({ t: 'fala', i: m.i, de: lugar });
    }
  }

  private avisarBaralho(): void {
    if (this.parceiroQuerBaralho) this.aoAvisar({ t: 'baralho?' });
  }

  private mandarEstado(): void {
    if (this.dupla && this.anfitriao) this.canal?.enviar({ t: 'estado', d: this.dupla.paraDados() });
    this.mandarEu();
  }
  private mandarEu(): void {
    if (!this.dupla || this.dupla.mesa) return;
    this.canal?.enviar({ t: 'eu', etapa: this.dupla.etapa, d: this.dupla.dadosDe(this.lugar), quer: this.meuQuer });
  }

  private receberEstado(d: DadosDupla): void {
    if (this.anfitriao || d.semente === this.terminada) return;
    const nova = CorridaDupla.deDados(d);
    const minha = this.dupla;
    if (minha && minha.semente === d.semente && minha.etapa === nova.etapa) {
      // Fora da mesa, a minha corrida é a daqui; a do parceiro chega logo depois, num "eu".
      if (!minha.mesa) return;
      if (minha.quantosLances + this.fila.length === nova.quantosLances && !this.desiguais) return;
    }
    this.dupla = nova;
    this.refeita();
  }

  private refeita(): void {
    this.fila = [];
    this.meuBaralhoEm = -1;
    this.meuQuer = null;
    for (const p of this.parceiros) p.quer = null;
    this.esperandoResposta = false;
    this.guardar();
    this.aoAvisar({ t: 'refazer' });
  }

  private guardar(): void {
    this.salvar(this.dupla && !this.dupla.fim ? this.dupla.paraDados() : null);
  }

  // ---------- Começo e fim ----------

  escolherBaralho(id: IdBaralho): void {
    this.meuBaralho = id;
    this.mandarBaralho();
    this.comecarSePronta();
    this.aoAvisar({ t: 'parceiro' });
  }

  private comecarSePronta(): void {
    if (!this.anfitriao || this.dupla || !this.meuBaralho || !this.ligada) return;
    // O anfitrião é o lugar 0: os parceiros já estão na ordem dos lugares.
    const baralhos = [this.meuBaralho, ...this.parceiros.map((p) => p.baralho)];
    if (baralhos.includes(null)) return;
    this.dupla = new CorridaDupla(this.semear(), baralhos as UmPorJogador<IdBaralho>);
    this.mandarEstado();
    this.refeita();
  }

  /** Volta a uma corrida salva neste aparelho. */
  retomar(d: DadosDupla): void {
    try {
      this.dupla = CorridaDupla.deDados(d);
    } catch {
      // O jogo mudou desde o save e os lances não valem mais: a dupla volta para antes da mesa.
      this.dupla = CorridaDupla.deDados({ ...d, lances: [] });
    }
  }

  /** Depois do fim: a mesma dupla escolhe os baralhos de novo. */
  outraCorrida(): void {
    this.terminada = this.dupla?.semente ?? this.terminada;
    this.dupla = null;
    this.fila = [];
    this.meuBaralho = null;
    // A escolha guardada pode ser a da corrida velha. Se ele já escolheu a nova, repete ao saber da minha.
    for (const p of this.parceiros) p.baralho = null;
    this.mandarBaralho();
  }

  // ---------- Fora da mesa ----------

  /** A minha corrida mudou (compra, prenda, saída do Bolicho): guarda e manda ao parceiro. */
  mudeiMinhaCorrida(): void {
    if (!this.dupla || this.dupla.mesa) return;
    if (this.corrida.fase !== 'mesa') this.meuQuer = null;
    this.guardar();
    this.mandarEu();
  }

  querer(q: Quer): void {
    this.meuQuer = q;
    this.mandarEu();
    if (!this.decidirCaminho()) this.aoAvisar({ t: 'parceiro' });
  }

  private decidirCaminho(): boolean {
    const d = this.dupla;
    const q = this.meuQuer;
    if (!this.anfitriao || !d || !q || this.parceiros.some((p) => p.quer !== q) || !d.prontos || !this.ligada) return false;
    if (q === 'pular' && !d.corridas.every((c) => c.podePular)) return false;
    d.lance({ tipo: q });
    this.meuQuer = null;
    this.mandarEstado();
    this.refeita();
    return true;
  }

  // ---------- Na mesa ----------

  /** Peço um lance meu. Ele só acontece quando sair em `proximo()`. */
  pedir(l: LanceDupla): void {
    if (!this.dupla || !this.ligada || this.esperandoResposta) return;
    const n = this.dupla.lancesDe(this.lugar);
    if (this.anfitriao) {
      this.esperandoResposta = true;
      this.fila.push({ l, n, de: this.lugar });
      this.aoAvisar({ t: 'lance' });
    } else this.esperandoResposta = this.canal!.enviar({ t: 'peco', n, l });
  }

  /** Uma ação da mão, já com a carta trocada pelo índice dela. */
  lanceDaAcao(lugar: Assento, acao: Acao): LanceDupla {
    if (acao.tipo !== 'jogar') return { tipo: 'falar', lugar, acao };
    return { tipo: 'jogar', lugar, k: this.dupla!.mesa!.cartasNaMao(lugar).indexOf(acao.carta) };
  }

  /** Já usei os mates e causos que queria nesta mão. */
  ficarPronto(): void {
    if (this.estouPronto || this.maoAgora < 0) return;
    this.minhaMaoPronta = this.maoAgora;
    this.canal?.enviar({ t: 'pronto', mao: this.minhaMaoPronta });
    this.aoAvisar({ t: 'parceiro' });
  }

  /**
   * Ir ao baralho entrega a mão de todos: só acontece se os parceiros disserem que sim. Na testa,
   * cada um entrega só o próprio duelo e não precisa perguntar.
   */
  pedirBaralho(): void {
    if (this.dupla?.mesa?.testaAtual) return this.pedir({ tipo: 'falar', lugar: this.lugar, acao: { tipo: 'ir_ao_baralho' } });
    for (const p of this.parceiros) p.deixou = false;
    this.meuBaralhoEm = this.ponto;
    this.canal?.enviar({ t: 'baralho?', n: this.ponto });
    this.aoAvisar({ t: 'parceiro' });
  }
  responderBaralho(sim: boolean): void {
    const quem = this.quemQuerBaralho;
    if (quem === null) return;
    this.de(quem).pediuBaralhoEm = -1;
    this.canal?.enviar({ t: 'baralho!', n: this.ponto, sim }, quem);
  }

  /** Terminei de ver este ponto da mesa (abertura, mão jogada, contagem). Com todos prontos, anda. */
  seguir(): void {
    if (this.jaSegui) return;
    this.meuPonto = this.ponto;
    this.canal?.enviar({ t: 'segue', ponto: this.meuPonto });
    this.aoAvisar({ t: 'lance' });
  }

  /** Executa o próximo lance e o devolve para a tela mostrar, ou `null` se não há nenhum agora. */
  proximo(): LanceMostrado | null {
    const d = this.dupla;
    if (!d) return null;
    const r = this.anfitriao ? this.proximoDoAnfitriao(d) : this.proximoDoConvidado(d);
    if (r) this.avisarBaralho();
    return r;
  }

  private proximoDoConvidado(d: CorridaDupla): LanceMostrado | null {
    const f = this.fila.shift();
    if (!f) return null;
    this.esperandoResposta = false;
    let resposta: RespostaDoLance;
    try {
      resposta = d.lance(f.l);
      if (this.conta(d) !== f.conta) throw new Error('Os dois aparelhos ficaram diferentes.');
    } catch {
      this.fila = [];
      this.desiguais++;
      if (this.desiguais > 2) this.aoAvisar({ t: 'versao' });
      else this.canal?.enviar({ t: 'repete' });
      return null;
    }
    this.desiguais = 0;
    this.guardar();
    return { lance: f.l, resposta };
  }

  private proximoDoAnfitriao(d: CorridaDupla): LanceMostrado | null {
    // Com o parceiro fora do ar a mesa espera por ele.
    if (!this.ligada || !d.mesa) return null;
    while (this.fila.length) {
      const f = this.fila.shift()!;
      if (f.de === this.lugar) this.esperandoResposta = false;
      const r = this.pedidoVale(d, f) ? this.executar(d, f.l) : null;
      if (r) return r;
      if (f.de !== undefined && f.de !== this.lugar) this.canal!.enviar({ t: 'nao' }, f.de);
    }
    if (!this.jaSegui || !this.parceiroJaSeguiu) return null;
    const mao = d.mesa.maoAtual ?? d.mesa.testaAtual;
    if (mao) return mao.terminada ? this.executar(d, { tipo: 'encerrar' }) : null;
    return this.executar(d, { tipo: d.mesa.resultado ? 'concluir' : 'dar' });
  }

  private pedidoVale(d: CorridaDupla, f: { l: LanceDupla; n: number; de?: AssentoJogador; adversario?: boolean }): boolean {
    const l = f.l;
    if (!('lugar' in l)) return false;
    // Pedido feito antes de outro lance sair: um "quero" atrasado cairia em outro canto, e um repetido valeria duas vezes.
    if (f.n !== d.lancesDe(l.lugar)) return false;
    if ((l.tipo === 'falar' || l.tipo === 'jogar') && this.preparandoEm(this.jogadorDoDuelo(l.lugar))) return false;
    return f.adversario ? equipeDe(l.lugar) === 1 : l.lugar === f.de;
  }

  /** Na testa, o jogador do duelo em que o lugar `a` está. */
  private jogadorDoDuelo(a: Assento): AssentoJogador {
    return (equipeDe(a) === 0 ? a : testaDe(a)) as AssentoJogador;
  }

  private executar(d: CorridaDupla, l: LanceDupla): LanceMostrado | null {
    const { etapa, quantosLances: n } = d;
    let resposta: RespostaDoLance;
    try {
      resposta = d.lance(l);
    } catch {
      return null;
    }
    this.guardar();
    this.canal!.enviar({ t: 'lance', etapa, n, l, conta: this.conta(d) });
    return { lance: l, resposta };
  }

  /** Um número que só bate se os aparelhos tiverem as mesmas cartas e o mesmo placar. */
  private conta(d: CorridaDupla): number {
    let h = d.etapa;
    const junta = (n: number) => (h = (Math.imul(h, 31) + n) | 0);
    const m = d.mesa;
    if (m) {
      junta(m.gloria * 10);
      junta(m.tentosAdversarioAoVivo);
      for (const cs of m.maoAtual || m.testaAtual ? m.cartasIniciais : []) for (const c of cs) junta(c.numero * 10 + c.naipe.charCodeAt(0));
    }
    for (const c of d.corridas) junta(c.pila * 7 + c.causos.length);
    return h;
  }

  /** De qual adversário é a vez, se for de algum. Só o anfitrião joga por eles. */
  get adversarioDaVez(): Assento | null {
    const mesa = this.dupla?.mesa;
    if (!this.anfitriao || !mesa) return null;
    const testa = mesa.testaAtual;
    if (testa) return testa.decidem.find((a) => equipeDe(a) === 1 && !this.preparandoEm(testaDe(a) as AssentoJogador)) ?? null;
    const mao = mesa.maoAtual;
    if (!mao || mao.terminada || this.preparando) return null;
    return mao.decidem.find((a) => equipeDe(a) === 1) ?? null;
  }

  /** O adversário da vez pensa e joga. */
  jogarAdversario(): void {
    const a = this.adversarioDaVez;
    if (a === null || !this.ligada) return;
    const d = this.dupla!;
    const mesa = d.mesa!;
    const c = d.corridaDe(0);
    if (this.bot?.etapa !== d.etapa) {
      const medroso = d.corridas.some((x) => x.adversarioMedroso);
      this.bot = { etapa: d.etapa, joga: botDaMesaDupla(c.tipoMesa, c.chefeAtual, medroso), naTesta: botDaMesa(c.tipoMesa, c.chefeAtual, medroso) };
    }
    const contexto = {
      tentosFaltando: mesa.alvoAdversario - mesa.tentosAdversarioAoVivo,
      progressoDoJogador: mesa.gloria / mesa.metaGloria,
      raiva: mesa.raiva,
    };
    const duelo = mesa.testaAtual?.dueloDe(a);
    const acao = duelo ? this.bot.naTesta(duelo, Math.random, contexto) : this.bot.joga(mesa.maoAtual!, a, Math.random, contexto);
    this.fila.push({ l: this.lanceDaAcao(a, acao), n: d.lancesDe(a), adversario: true });
    this.aoAvisar({ t: 'lance' });
  }

  mandarFala(i: number): void {
    this.canal?.enviar({ t: 'fala', i });
  }
  mandarRecado(i: number): void {
    this.canal?.enviar({ t: 'recado', i });
  }
}
