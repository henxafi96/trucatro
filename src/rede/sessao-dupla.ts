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
  equipeDe,
} from '../regras';
import type { EstadoSala } from './sala';

/**
 * A corrida em dupla de um dos aparelhos, ligada à do outro. Não desenha nada: as telas leem
 * daqui e são avisadas por `aoAvisar`.
 *
 * O anfitrião (lugar 0) é quem põe os lances da mesa em ordem e quem faz os adversários jogarem.
 * O convidado (lugar 2) pede os lances e só joga quando eles voltam. Fora da mesa, cada um mexe
 * na própria corrida e manda uma cópia ao outro.
 */

/** O que cada um quer fazer no caminho: só acontece quando os dois querem o mesmo. */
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
  /** Do anfitrião: o lance `n` da mesa é este. `conta` confere se os dois aparelhos estão iguais. */
  | { t: 'lance'; etapa: number; n: number; l: LanceDupla; conta: number }
  /** O pedido não vale mais (o parceiro foi mais rápido, por exemplo). */
  | { t: 'nao' }
  | { t: 'repete' }
  /** Já vi o que tinha para ver neste ponto da mesa: pode seguir. */
  | { t: 'segue'; ponto: number }
  /** Já usei (ou não quero usar) mates e causos na mão `mao`: pode começar. */
  | { t: 'pronto'; mao: number }
  /** Quero ir ao baralho, o que entrega a mão dos dois. `n` é o lance em que pedi. */
  | { t: 'baralho?'; n: number }
  | { t: 'baralho!'; n: number; sim: boolean }
  | { t: 'recado'; i: number };

export type AvisoDupla =
  /** Mudou tudo de uma vez: a tela deve se refazer a partir da sessão. */
  | { t: 'refazer' }
  /** Há lance para mostrar: a tela chama `proximo()` quando puder. */
  | { t: 'lance' }
  /** O parceiro mudou (Bolicho, vontade de sentar, baralho, pronto para seguir) ou a ligação mudou. */
  | { t: 'parceiro' }
  | { t: 'recado'; i: number }
  /** O parceiro quer ir ao baralho e espera a resposta (`responderBaralho`). */
  | { t: 'baralho?' }
  /** O parceiro respondeu ao meu pedido de ir ao baralho. */
  | { t: 'baralho!'; sim: boolean }
  /** Os dois aparelhos não conseguem ficar iguais: versões diferentes do jogo. */
  | { t: 'versao' };

/** O que a sessão precisa da ligação (é o que a `Sala` oferece). */
export interface Canal {
  readonly estado: EstadoSala;
  enviar(msg: MsgDupla): boolean;
}

export interface LanceMostrado {
  lance: LanceDupla;
  resposta: RespostaDoLance;
}

/** Lances por mesa ficam muito abaixo disso; junta etapa e lance num número só. */
const PONTOS_POR_ETAPA = 100000;

export class SessaoDupla {
  dupla: CorridaDupla | null = null;
  canal: Canal | null = null;
  aoAvisar: (a: AvisoDupla) => void = () => {};
  meuQuer: Quer = null;
  querDoParceiro: Quer = null;
  meuBaralho: IdBaralho | null = null;
  /** O baralho que o parceiro escolheu para a próxima corrida. */
  baralhoDoParceiro: IdBaralho | null = null;
  /** Fiz um pedido que ainda não saiu em `proximo()`: até lá não faço outro (toque duplo). */
  esperandoResposta = false;

  /** Lances recebidos (convidado) ou pedidos (anfitrião) que a tela ainda não mostrou. */
  private fila: { l: LanceDupla; n: number; conta?: number; meu?: boolean; adversario?: boolean }[] = [];
  private meuPonto = -1;
  private pontoDoParceiro = -1;
  private minhaMaoPronta = -1;
  private maoProntaDoParceiro = -1;
  /** Em que lance eu (ou o parceiro) pedi para ir ao baralho. */
  private meuBaralhoEm = -1;
  private baralhoDeleEm = -1;
  private bot: { etapa: number; joga: BotDupla } | null = null;
  private desiguais = 0;
  /** Corrida que já acabou, para não voltar a ela ao começar outra. */
  private terminada: number | null = null;

  constructor(
    readonly lugar: AssentoJogador,
    private readonly salvar: (d: DadosDupla | null) => void = () => {},
    private readonly semear: () => number = () => Math.floor(Math.random() * 2 ** 31),
  ) {}

  get anfitriao(): boolean {
    return this.lugar === 0;
  }
  get parceiro(): AssentoJogador {
    return this.lugar === 0 ? 2 : 0;
  }
  get ligada(): boolean {
    return this.canal?.estado === 'ligada';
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
  get parceiroJaSeguiu(): boolean {
    return this.pontoDoParceiro === this.ponto;
  }

  /** Número da mão em andamento na corrida, ou -1 se não há mão. */
  private get maoAgora(): number {
    const m = this.dupla?.mesa;
    return m?.maoAtual ? this.dupla!.etapa * PONTOS_POR_ETAPA + m.historico.length : -1;
  }
  get estouPronto(): boolean {
    return this.minhaMaoPronta === this.maoAgora;
  }
  get parceiroPronto(): boolean {
    return this.maoProntaDoParceiro === this.maoAgora;
  }
  /** Começo da mão: ninguém faz o primeiro lance até os dois dizerem que já usaram mates e causos. */
  get preparando(): boolean {
    const mao = this.dupla?.mesa?.maoAtual;
    return !!mao && !mao.terminada && mao.eventos.length === 0 && !(this.estouPronto && this.parceiroPronto);
  }
  /** Estou esperando o parceiro dizer se vamos ao baralho. */
  get esperandoBaralho(): boolean {
    return this.meuBaralhoEm === this.ponto;
  }
  /** O parceiro espera a minha resposta sobre ir ao baralho. */
  get parceiroQuerBaralho(): boolean {
    return this.baralhoDeleEm === this.ponto;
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
    this.baralhoDeleEm = -1;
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

  receber(m: MsgDupla): void {
    switch (m.t) {
      case 'baralho':
        this.baralhoDoParceiro = m.id;
        if (!m.id && !this.dupla && this.meuBaralho) this.mandarBaralho();
        this.comecarSePronta();
        return this.aoAvisar({ t: 'parceiro' });
      case 'estado':
        return this.receberEstado(m.d);
      case 'eu':
        if (!this.dupla || this.dupla.mesa || m.etapa !== this.dupla.etapa) return;
        this.dupla.receberCorrida(this.parceiro, m.d);
        this.querDoParceiro = m.quer;
        this.guardar();
        if (!this.decidirCaminho()) this.aoAvisar({ t: 'parceiro' });
        return;
      case 'peco':
        if (!this.anfitriao) return;
        this.fila.push({ l: m.l, n: m.n });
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
        this.pontoDoParceiro = m.ponto;
        this.aoAvisar({ t: 'parceiro' });
        return this.aoAvisar({ t: 'lance' });
      case 'pronto':
        this.maoProntaDoParceiro = m.mao;
        this.aoAvisar({ t: 'parceiro' });
        return;
      case 'baralho?':
        this.baralhoDeleEm = m.n;
        // Se a minha tela ainda não chegou ao lance do pedido, ele espera (veja `proximo`).
        if (m.n < this.ponto) this.canal?.enviar({ t: 'baralho!', n: m.n, sim: false });
        else this.avisarBaralho();
        return;
      case 'baralho!':
        if (m.n !== this.ponto || !this.esperandoBaralho) return;
        this.meuBaralhoEm = -1;
        this.aoAvisar({ t: 'baralho!', sim: m.sim });
        if (m.sim) this.pedir({ tipo: 'falar', lugar: this.lugar, acao: { tipo: 'ir_ao_baralho' } });
        return;
      case 'recado':
        return this.aoAvisar({ t: 'recado', i: m.i });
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
    this.querDoParceiro = null;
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
    if (!this.anfitriao || this.dupla || !this.meuBaralho || !this.baralhoDoParceiro || !this.ligada) return;
    this.dupla = new CorridaDupla(this.semear(), [this.meuBaralho, this.baralhoDoParceiro]);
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
    this.baralhoDoParceiro = null;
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
    if (!this.anfitriao || !d || !q || q !== this.querDoParceiro || !d.prontos || !this.ligada) return false;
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
    const n = this.dupla.quantosLances;
    if (this.anfitriao) {
      this.esperandoResposta = true;
      this.fila.push({ l, n, meu: true });
      this.aoAvisar({ t: 'lance' });
    } else this.esperandoResposta = this.canal!.enviar({ t: 'peco', n, l });
  }

  /** Uma ação da mão, já com a carta trocada pelo índice dela. */
  lanceDaAcao(lugar: Assento, acao: Acao): LanceDupla {
    if (acao.tipo !== 'jogar') return { tipo: 'falar', lugar, acao };
    return { tipo: 'jogar', lugar, k: this.dupla!.mesa!.maoAtual!.cartasNaMao(lugar).indexOf(acao.carta) };
  }

  /** Já usei os mates e causos que queria nesta mão. */
  ficarPronto(): void {
    if (this.estouPronto || this.maoAgora < 0) return;
    this.minhaMaoPronta = this.maoAgora;
    this.canal?.enviar({ t: 'pronto', mao: this.minhaMaoPronta });
    this.aoAvisar({ t: 'parceiro' });
  }

  /** Ir ao baralho entrega a mão dos dois: só acontece se o parceiro disser que sim. */
  pedirBaralho(): void {
    this.meuBaralhoEm = this.ponto;
    this.canal?.enviar({ t: 'baralho?', n: this.ponto });
    this.aoAvisar({ t: 'parceiro' });
  }
  responderBaralho(sim: boolean): void {
    if (!this.parceiroQuerBaralho) return;
    this.baralhoDeleEm = -1;
    this.canal?.enviar({ t: 'baralho!', n: this.ponto, sim });
  }

  /** Terminei de ver este ponto da mesa (abertura, mão jogada, contagem). Com os dois prontos, anda. */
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
      if (f.meu) this.esperandoResposta = false;
      const r = this.pedidoVale(d, f) ? this.executar(d, f.l) : null;
      if (r) return r;
      if (!f.meu && !f.adversario) this.canal!.enviar({ t: 'nao' });
    }
    if (!this.jaSegui || !this.parceiroJaSeguiu) return null;
    const mao = d.mesa.maoAtual;
    if (mao) return mao.terminada ? this.executar(d, { tipo: 'encerrar' }) : null;
    return this.executar(d, { tipo: d.mesa.resultado ? 'concluir' : 'dar' });
  }

  private pedidoVale(d: CorridaDupla, f: { l: LanceDupla; n: number; meu?: boolean; adversario?: boolean }): boolean {
    const l = f.l;
    if (!('lugar' in l)) return false;
    // Pedido feito antes de outro lance sair: um "quero" atrasado cairia em outro canto, e um repetido valeria duas vezes.
    if (f.n !== d.quantosLances) return false;
    if ((l.tipo === 'falar' || l.tipo === 'jogar') && this.preparando) return false;
    return l.lugar === (f.meu ? this.lugar : this.parceiro) || (!!f.adversario && equipeDe(l.lugar) === 1);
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

  /** Um número que só bate se os dois aparelhos tiverem as mesmas cartas e o mesmo placar. */
  private conta(d: CorridaDupla): number {
    let h = d.etapa;
    const junta = (n: number) => (h = (Math.imul(h, 31) + n) | 0);
    const m = d.mesa;
    if (m) {
      junta(m.gloria * 10);
      junta(m.tentosAdversarioAoVivo);
      for (const cs of m.maoAtual?.cartasIniciais ?? []) for (const c of cs) junta(c.numero * 10 + c.naipe.charCodeAt(0));
    }
    for (const c of d.corridas) junta(c.pila * 7 + c.causos.length);
    return h;
  }

  /** De qual adversário é a vez, se for de algum. Só o anfitrião joga por eles. */
  get adversarioDaVez(): Assento | null {
    const mao = this.dupla?.mesa?.maoAtual;
    if (!this.anfitriao || !mao || mao.terminada || this.preparando) return null;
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
      this.bot = { etapa: d.etapa, joga: botDaMesaDupla(c.tipoMesa, c.chefeAtual, medroso) };
    }
    const acao = this.bot.joga(mesa.maoAtual!, a, Math.random, {
      tentosFaltando: mesa.alvoAdversario - mesa.tentosAdversarioAoVivo,
      progressoDoJogador: mesa.gloria / mesa.metaGloria,
      raiva: mesa.raiva,
    });
    this.fila.push({ l: this.lanceDaAcao(a, acao), n: d.quantosLances, adversario: true });
    this.aoAvisar({ t: 'lance' });
  }

  mandarRecado(i: number): void {
    this.canal?.enviar({ t: 'recado', i });
  }
}
