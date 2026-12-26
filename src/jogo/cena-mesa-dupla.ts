import Phaser from 'phaser';
import type { AvisoDupla, LanceMostrado, SessaoDupla } from '../rede/sessao-dupla';
import {
  type Acao,
  type Assento,
  type Canto,
  type Carta,
  type Evento,
  type EventoDupla,
  type Jogador,
  type LugarNaDupla,
  type MaoDupla,
  type MotivoPontos,
  type VistaDaDupla,
  CAUSOS,
  RAIVA_MAXIMA,
  equipeDe,
  nomeCarta,
  parceiroDe,
  proximoAssento,
} from '../regras';
import { type AtalhoMesa, type BotaoMesa, CenaMesa, type PosicaoCarta, TEMPO_DAR } from './cena-mesa';
import { esperaBot, fatorEspera } from './configuracoes';
import { CORES, LARGURA, PAISAGEM, criarCarta, criarVerso, texto } from './desenho';
import { acompanharDupla, irParaATelaDaDupla, itemSairDaDupla } from './dupla';
import { type ItemMenu, confirmar, mostrarListaDeBotoes } from './menu';
import { avisar } from './paineis';
import { NOME_CANTO, NOME_MOTIVO } from './textos';
import { contorno, recorte } from './gravura';
import { PALETA } from './paleta';

/** Recados prontos para o parceiro. Os adversários não ouvem. */
const RECADOS = ['Tenho carta forte', 'Tô sem nada', 'Deixa comigo', 'Mata essa!', 'Pode trucar!', 'Tenho bom envido'];

interface Lugar {
  x: number;
  y: number;
  /** Primeira carta na mão e para que lado vão as outras. */
  cartas: { x: number; y: number; passo: number; larg: number };
  balao: { x: number; y: number };
}

/** Onde sentam os outros três. Em cima os dois adversários, embaixo a dupla: assim cada vaza mostra as cartas deles contra as nossas. */
function lugares(deitada: boolean): { esquerda: Lugar; direita: Lugar; parceiro: Lugar; raiva: { x: number; y: number }; meuBalao: { x: number; y: number }; passoPar: number } {
  if (deitada) {
    return {
      esquerda: { x: 362, y: 62, cartas: { x: 440, y: 66, passo: 40, larg: 50 }, balao: { x: 480, y: 170 } },
      direita: { x: 936, y: 62, cartas: { x: 858, y: 66, passo: -40, larg: 50 }, balao: { x: 820, y: 170 } },
      parceiro: { x: 362, y: 456, cartas: { x: 432, y: 462, passo: 26, larg: 36 }, balao: { x: 470, y: 400 } },
      raiva: { x: 590, y: 66 },
      meuBalao: { x: 700, y: 440 },
      passoPar: 38,
    };
  }
  return {
    esquerda: { x: 66, y: 304, cartas: { x: 142, y: 306, passo: 44, larg: 58 }, balao: { x: 190, y: 402 } },
    direita: { x: 654, y: 304, cartas: { x: 578, y: 306, passo: -44, larg: 58 }, balao: { x: 530, y: 402 } },
    parceiro: { x: 60, y: 744, cartas: { x: 128, y: 750, passo: 28, larg: 40 }, balao: { x: 200, y: 680 } },
    raiva: { x: 304, y: 300 },
    meuBalao: { x: 400, y: 822 },
    passoPar: 40,
  };
}

/**
 * A mesa em dupla: dois jogadores, cada um no seu aparelho, contra dois adversários. Tudo o que é
 * igual ao 1 contra 1 vem de `CenaMesa`; aqui ficam os quatro lugares, o parceiro e a espera.
 * Os lances só acontecem quando saem de `sessao.proximo()`, na mesma ordem nos dois aparelhos.
 */
export class CenaMesaDupla extends CenaMesa {
  private sessao!: SessaoDupla;
  private lugar!: LugarNaDupla;
  private vista!: VistaDaDupla;
  private jogadaDaVez: { assento: Assento; vaza: number } | null = null;
  private relogioDoAdversario: Phaser.Time.TimerEvent | null = null;
  protected override readonly textos = { maoSua: 'Mão da dupla!', vazaSua: 'nossa', campeao: 'Vocês venceram', perde: 'tentos e vocês perdem' };

  constructor() {
    super('mesa-dupla');
  }

  protected override layout() {
    const L = super.layout();
    const mudancas = PAISAGEM
      ? { xVaza: (i: number) => 484 + i * 166, monte: { x: 700, y: 66 }, yVazaDele: 212, yVazaMinha: 368, yRotuloVaza: 290, largVaza: 76, dxMinha: 38, vale: { x: 362, y: 180 }, yAviso: 446 }
      : { xVaza: (i: number) => 206 + i * 180, monte: { x: 410, y: 306 }, yVazaDele: 456, yVazaMinha: 636, yRotuloVaza: 546, largVaza: 88, dxMinha: 40, vale: { x: 60, y: 440 }, gana: { x: 58, y: 560 }, yAviso: 712 };
    return { ...L, ...mudancas };
  }

  private get dupla(): MaoDupla {
    return this.vista.dupla;
  }
  private get eu() {
    return this.sessao.lugar;
  }
  private get indice(): 0 | 1 {
    return this.eu === 0 ? 0 : 1;
  }

  // ---------- Fluxo ----------

  protected override comecar() {
    const sessao = acompanharDupla(this, (a) => this.avisoDaDupla(a));
    const mesa = sessao?.dupla?.mesa;
    if (!sessao || !mesa) return irParaATelaDaDupla(this);
    this.sessao = sessao;
    this.relogioDoAdversario = null;
    this.gloriaExibida = null;
    this.jogadaDaVez = null;
    this.mao = undefined!; // a cena é reaproveitada: não mostra a mão da mesa passada
    this.adv = { ...this.adv, do: 'deles', curto: 'Eles' };
    this.lugar = mesa.lugares[this.indice];
    this.mesa = this.lugar;
    const anterior = this.lugar.historico[this.lugar.historico.length - 1];
    if (!mesa.maoAtual && !anterior) return this.mostrarAbertura();
    // Voltou no meio da mesa (queda, jogo fechado): retoma de onde a corrida está.
    this.vista = (this.lugar.maoAtual ?? anterior!.mao) as VistaDaDupla;
    this.mao = this.vista;
    this.eventosLidos = this.mao.eventos.length;
    this.vazasDestacadas = this.mao.vazas.length;
    if (!mesa.maoAtual || this.mao.terminada) sessao.seguir();
    this.andar();
  }

  /** "Sentar à mesa" e "Continuar": a mão nova vem quando o parceiro também tocar. */
  protected override proximaMao() {
    this.ocupado = false;
    this.sessao.seguir();
    this.andar();
    if (!this.mao && !this.painel) this.mostrarEspera();
  }

  /** Antes da primeira mão ainda não há mesa para desenhar: só o aviso. */
  private mostrarEspera() {
    this.camada.removeAll(true);
    this.por(texto(this, this.L.centro, this.L.yRotuloVaza, this.textoDeEspera(), 28, PALETA.cinzaClaro, { align: 'center', wordWrap: { width: 560 } }));
  }

  private avisoDaDupla(a: AvisoDupla) {
    if (a.t === 'recado') this.falar(this.sessao.parceiro, RECADOS[a.i] ?? '');
    else if (a.t === 'baralho?') this.perguntarBaralho();
    else if (a.t === 'baralho!' && !a.sim) this.falar(this.sessao.parceiro, 'Não, vamos jogar!');
    if (!this.ocupado) this.andar();
  }

  /** Mostra o próximo lance, se houver; senão redesenha e espera (o parceiro ou o adversário). */
  private andar(): void {
    if (this.ocupado) return;
    const r = this.sessao.proximo();
    if (r) return this.mostrarLance(r);
    if (this.mao) this.desenhar();
    else if (!this.painel) this.mostrarEspera();
    if (this.relogioDoAdversario || this.sessao.adversarioDaVez === null) return;
    this.relogioDoAdversario = this.time.delayedCall(esperaBot(), () => {
      this.relogioDoAdversario = null;
      this.sessao.jogarAdversario();
    });
  }
  /** Fica ocupada por um instante, para a animação aparecer, e segue. */
  private respirar(ms: number) {
    this.ocupado = true;
    this.time.delayedCall(ms * fatorEspera(), () => {
      this.ocupado = false;
      this.andar();
    });
  }

  private mostrarLance({ lance, resposta }: LanceMostrado): void {
    switch (lance.tipo) {
      case 'dar':
        this.recolherEDar();
        return;
      case 'jogar':
      case 'falar':
        this.ocupado = true;
        this.processarEventos();
        if (!this.mao.terminada) this.respirar(lance.tipo === 'jogar' ? 420 : 650);
        return;
      case 'mate':
        if (lance.lugar === this.eu) this.falar(this.eu, 'Um mate e cartas novas!');
        else this.falar(lance.lugar, `Tomei um mate (${lance.cartas.length})`);
        return this.andar();
      case 'causo':
        avisar(this, `${lance.lugar === this.eu ? '' : 'Parceiro: '}${resposta.texto ?? ''}`);
        return this.andar();
      case 'encerrar': {
        this.ocupado = true;
        const [a, b] = resposta.resumos!;
        const [meu, dele] = this.indice === 0 ? [a, b] : [b, a];
        this.gloriaDoParceiro = dele.gloria;
        void this.animarPontuacao(meu, this.mesa.gloria - meu.gloria - dele.gloria);
        return;
      }
      case 'concluir':
        this.ocupado = true;
        return this.mostrarFimDaMesa();
      default:
        return this.andar();
    }
  }
  private gloriaDoParceiro = 0;

  /** Junta as cartas da mão anterior e dá as novas. */
  private recolherEDar() {
    this.fecharPainel();
    this.ocupado = true;
    super.proximaMao();
  }
  protected override darCartas() {
    this.vista = this.lugar.maoAtual!;
    this.mao = this.vista;
    this.jogadaDaVez = null;
    this.mostrarMaoNova(12);
  }

  /** Fim da distribuição ou do aviso da mão: é a vez de alguém. */
  protected override agendarBot() {
    if (this.ocupado) return;
    // Sem mate nem causo para usar agora, não há o que preparar.
    if (this.sessao.preparando && !this.podePreparar()) this.sessao.ficarPronto();
    this.andar();
  }

  protected override aplicar(acao: Acao) {
    this.envidoAberto = false;
    this.selecaoTroca = null;
    this.selecaoCauso = null;
    // Quem está na vez pode jogar direto, sem tocar em "Pronto" antes.
    this.sessao.ficarPronto();
    this.sessao.pedir(this.sessao.lanceDaAcao(this.eu, acao));
    if (!this.ocupado) this.andar();
  }
  protected override fecharMao() {
    this.ocupado = false;
    this.sessao.seguir();
    this.andar();
  }

  protected override confirmarTroca() {
    const sel = this.selecaoTroca;
    if (!sel?.length) return;
    this.selecaoTroca = null;
    this.sessao.pedir({ tipo: 'mate', lugar: this.eu, cartas: this.indicesNaMao(sel) });
    if (!this.ocupado) this.andar();
  }
  protected override usarCauso(i: number, indices: number[]) {
    this.sessao.pedir({ tipo: 'causo', lugar: this.eu, i, cartas: indices });
    if (!this.ocupado) this.andar();
  }

  protected override irAoBaralho() {
    const { nivelTruco } = this.mao;
    confirmar(this, `Ir ao baralho entrega a mão da dupla: eles levam ${nivelTruco} tento${nivelTruco > 1 ? 's' : ''}. Perguntar ao parceiro?`, 'Perguntar', () => this.sessao.pedirBaralho());
  }
  private perguntarBaralho() {
    const { nivelTruco } = this.mao;
    confirmar(
      this,
      `Seu parceiro quer ir ao baralho. Se você topar, eles levam ${nivelTruco} tento${nivelTruco > 1 ? 's' : ''}.`,
      'Topo',
      () => this.sessao.responderBaralho(true),
      () => this.sessao.responderBaralho(false),
      'Não, vamos jogar',
    );
  }

  // ---------- O que posso fazer agora ----------

  /** Tenho mate ou causo de mão que ainda dá para usar nesta mão. */
  private podePreparar(): boolean {
    return this.mesa.podeTrocar() || (this.corrida.podeCausoDeMao && this.corrida.causos.some((id) => CAUSOS[id].uso === 'mao'));
  }
  private naMinhaVez(): boolean {
    return this.vista.minhaVez && (!this.sessao.preparando || this.sessao.parceiroPronto);
  }
  protected override podeMexer(): boolean {
    const s = this.sessao;
    if (this.mao.terminada || !s.ligada || s.esperandoResposta || s.esperandoBaralho || this.mesa.maoAtual !== this.mao) return false;
    return this.naMinhaVez() || this.podePreparar();
  }
  protected override acoesAgora(): Acao[] {
    return this.naMinhaVez() ? this.vista.acoesValidas() : [];
  }
  protected override ajustarBotoes(botoes: BotaoMesa[], vezMinha: boolean): BotaoMesa[] {
    const s = this.sessao;
    if (!vezMinha || this.selecaoTroca || this.selecaoCauso || !s.preparando || s.estouPronto || this.naMinhaVez()) return botoes;
    return [...botoes, { rotulo: 'Pronto', cor: CORES.principal, acao: () => (s.ficarPronto(), this.andar()) }];
  }

  protected override textoDeEspera(): string {
    const s = this.sessao;
    if (!s.ligada) return 'Seu parceiro perdeu a conexão. A mesa espera ele voltar.';
    if (!this.mao || this.mesa.maoAtual !== this.mao) return 'Esperando seu parceiro continuar…';
    if (s.esperandoBaralho) return 'Esperando seu parceiro responder…';
    if (s.preparando) return s.estouPronto ? 'Seu parceiro está se preparando…' : 'Troque cartas ou use causos antes de começar';
    if (this.vista.minhaVez) return s.esperandoResposta ? '' : 'Toque numa carta para jogar';
    const quem = this.dupla.decidem[0]!;
    if (quem === s.parceiro) return this.mao.pendente && this.dupla.temFlorDe(quem) ? 'Seu parceiro tem flor: ele responde' : 'Vez do seu parceiro';
    return `${this.nomeDe(quem)} está pensando…`;
  }

  protected override atalhosExtras(): AtalhoMesa[] {
    return [{ rotulo: 'Falar', desenho: 'causo', cor: CORES.principal, acao: () => this.escolherRecado() }];
  }
  private escolherRecado() {
    mostrarListaDeBotoes(
      this,
      'Falar com o parceiro',
      [
        ...RECADOS.map((r, i) => ({
          rotulo: r,
          acao: () => {
            this.sessao.mandarRecado(i);
            this.falar(this.eu, r);
          },
        })),
        { rotulo: 'Voltar', cor: CORES.neutro, acao: () => {} },
      ],
      'Os adversários não ouvem.',
    );
  }

  // ---------- Nomes ----------

  private nomeDe(a: Assento): string {
    if (a === this.eu) return 'Você';
    if (a === this.sessao.parceiro) return 'Parceiro';
    if (this.corrida.chefeAtual) return a === 1 ? this.nomeDoChefe : 'Ajudante';
    return `${this.nomeDoChefe} ${a === 1 ? 1 : 2}`;
  }
  private get nomeDoChefe(): string {
    return this.adv.o.replace(/^[OA] /, '');
  }
  protected override get nos(): string {
    return 'Vocês';
  }
  protected override get eles(): string {
    return 'Eles';
  }
  protected override get nomeAdv(): string {
    return this.nomeDoChefe;
  }
  protected override textoDoEmpate(vencedor: Jogador): string {
    return `empate: ${vencedor === 0 ? 'levam vocês' : 'levam eles'}, mais perto do mão`;
  }
  protected override quemFoi(e: Evento & { jogador: Jogador }): string {
    const { assento } = e as EventoDupla;
    return assento === undefined ? (e.jogador === 0 ? this.nos : this.eles) : this.nomeDe(assento);
  }
  /** Em dupla vale o maior de cada lado. */
  protected override disputa(motivo: MotivoPontos): [number, number] | null {
    const qual = motivo === 'envido' ? 'envido' : motivo === 'flor_contra_flor' || motivo === 'contraflor' ? 'flor' : null;
    return qual && [this.dupla.melhorDaEquipe(0, qual).pontos, this.dupla.melhorDaEquipe(1, qual).pontos];
  }

  // ---------- Desenho ----------

  /** Depois de mim joga quem está à direita. */
  private lugarDe(a: Assento): Lugar {
    const l = lugares(PAISAGEM);
    if (a === proximoAssento(this.eu)) return l.direita;
    return a === parceiroDe(this.eu) ? l.parceiro : l.esquerda;
  }

  private falar(a: Assento, fala: string, grande = false, canto?: Canto) {
    this.balao(equipeDe(a), fala, grande, canto, a === this.eu ? lugares(PAISAGEM).meuBalao : this.lugarDe(a).balao);
  }

  protected override reagir(evento: Evento) {
    const e = evento as EventoDupla;
    const a = e.assento;
    switch (e.tipo) {
      case 'cantou':
        this.falar(a!, `${NOME_CANTO[e.canto]}!`, true, e.canto);
        this.cameras.main.shake(140, 0.004);
        break;
      case 'quis':
        this.falar(a!, 'Quero!');
        break;
      case 'nao_quis': {
        this.falar(a!, 'Não quero.');
        const r = lugares(PAISAGEM).raiva;
        if (e.jogador === 1 && this.mesa.raiva > 0) this.subir(r.x, r.y + 30, `Raiva ${this.mesa.raiva}/${RAIVA_MAXIMA}`, PALETA.coloradoClaro, 22);
        break;
      }
      case 'foi_ao_baralho':
        this.falar(a!, 'Vou ao baralho.');
        break;
      case 'jogou':
        this.jogadaDaVez = { assento: a!, vaza: this.dupla.vazas.findIndex((v) => v.cartas[a!] === e.carta) };
        break;
      case 'saci':
        this.jogadaDaVez = { assento: a!, vaza: this.dupla.vazas.findIndex((v) => v.cartas[a!] === e.entra) };
        this.falar(a!, `O Saci trocou para ${nomeCarta(e.entra)}!`, true);
        break;
      case 'pontos': {
        this.flutuar(e.jogador, `+${e.pontos} ${NOME_MOTIVO[e.motivo]}`);
        const d = this.disputa(e.motivo);
        if (d) this.mostrarDisputa(e.motivo, d, e.jogador);
        break;
      }
      default:
        break;
    }
  }

  protected override processarEventos() {
    this.jogadaDaVez = null;
    super.processarEventos();
  }

  /** Moldura colorada em quem está na vez. */
  private argola(x: number, y: number, r: number, acesa: boolean) {
    const g = this.por(this.add.graphics());
    if (acesa) contorno(g, 6, CORES.colorado, x - r - 2, y - r - 2, r * 2 + 4, r * 2 + 4);
  }

  protected override desenharAdversario(novasPosicoes: Map<Carta, PosicaoCarta>) {
    const { corrida, L } = this;
    const m = this.dupla;
    const l = lugares(PAISAGEM);
    for (let k = 0; k < 3; k++) this.por(criarVerso(this, L.monte.x - k * 2, L.monte.y - k * 3, 50).setAngle(k * 3 - 3));
    const revelada = corrida.revelaCarta ? this.mao.cartasIniciais[1][0] : undefined;
    const espiada = corrida.cartaEspiada(this.mao);
    const naVez = m.terminada || this.sessao.preparando ? [] : m.decidem;
    for (const a of [proximoAssento(this.eu), parceiroDe(proximoAssento(this.eu)), this.sessao.parceiro] as Assento[]) {
      const lugar = this.lugarDe(a);
      const { x, y, cartas } = lugar;
      const dele = equipeDe(a) === 1;
      m.cartasNaMao(a).forEach((c, i) => {
        const cx = cartas.x + i * cartas.passo;
        const aberta = dele && (c === revelada || c === espiada);
        const carta = this.por(aberta ? criarCarta(this, c, cx, cartas.y, cartas.larg) : criarVerso(this, cx, cartas.y, cartas.larg));
        novasPosicoes.set(c, { x: cx, y: cartas.y, escala: cartas.larg / 120, dele: true });
        if (this.distribuindo) this.voarDoMonte(carta, cx, cartas.y, (4 * i + ((a - m.mao + 4) % 4)) * TEMPO_DAR);
      });
      const raio = dele ? (PAISAGEM ? 38 : 42) : 32;
      if (dele) this.retratoDoAdversario(a, x, y, raio);
      else this.chapeu(x, y, raio);
      this.argola(x, y, raio, naVez.includes(a));
      const nome = `${this.nomeDe(a)}${m.mao === a ? ' · mão' : ''}`;
      const t = this.por(texto(this, x, y + raio + (dele ? 14 : 10), nome, dele ? 17 : 16, PALETA.papel, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 4 }));
      // Nomes compridos nos cantos não saem do feltro.
      const margem = PAISAGEM ? 322 : 14;
      t.x = Phaser.Math.Clamp(x, margem + t.width / 2, (PAISAGEM ? 978 : LARGURA - 14) - t.width / 2);
    }
    this.desenharRaiva(l.raiva.x, l.raiva.y);
  }

  private retratoDoAdversario(a: Assento, x: number, y: number, raio: number) {
    // O chefe traz um ajudante com cara de Capataz; nas outras mesas são dois do mesmo tipo.
    const id = this.corrida.chefeAtual && a === 3 ? 'capataz' : (this.corrida.chefeAtual ?? this.corrida.tipoMesa);
    const chave = `retrato-${id}`;
    if (this.textures.exists(chave)) this.por(this.add.image(x, y, chave).setDisplaySize(raio * 2, raio * 2).setFlipX(a === 3));
  }
  /** O parceiro é só um chapéu: quem joga é uma pessoa, não um personagem. */
  private chapeu(x: number, y: number, raio: number) {
    const g = this.por(this.add.graphics());
    recorte(g, CORES.papel, x - raio, y - raio, raio * 2, raio * 2);
    recorte(g, CORES.campo, x - raio + 4, y - raio + 4, raio * 2 - 8, raio * 2 - 8);
    g.fillStyle(CORES.tinta).fillEllipse(x, y + 9, raio * 1.45, 12);
    recorte(g, CORES.tinta, x - raio * 0.4, y - 14, raio * 0.8, 24);
    g.fillStyle(CORES.colorado).fillRect(x - raio * 0.4, y + 1, raio * 0.8, 5);
  }

  protected override desenharVazas() {
    const { L } = this;
    const { passoPar } = lugares(PAISAGEM);
    const lv = L.largVaza;
    const av = lv * 1.45;
    this.dupla.vazas.forEach((vaza, i) => {
      const resolvida = vaza.vencedor !== undefined;
      const nova = resolvida && i >= this.vazasDestacadas;
      for (let k = 0; k < 4; k++) {
        // Na ordem em que foram jogadas, para a última ficar por cima.
        const a = ((vaza.primeiro + k) % 4) as Assento;
        const c = vaza.cartas[a];
        if (!c) continue;
        const naDireita = a === this.eu || a === proximoAssento(this.eu);
        const x = L.xVaza(i) + (naDireita ? passoPar : -passoPar);
        const y = equipeDe(a) === 1 ? L.yVazaDele : L.yVazaMinha;
        const matou = resolvida && vaza.ganhou === a;
        const carta = this.cartaDaVaza(c, x, y, lv);
        this.cartasNaMesa.push(carta);
        if (matou) {
          const brilho = this.por(this.add.graphics());
          contorno(brilho, 7, CORES.colorado, x - lv / 2 - 3, y - av / 2 - 3, lv + 6, av + 6);
          if (nova) {
            brilho.setAlpha(0);
            this.tweens.add({ targets: brilho, alpha: 1, delay: 300, duration: 250 });
          }
        }
        const alfa = !resolvida || matou ? 1 : vaza.vencedor === equipeDe(a) || vaza.vencedor === null ? 0.85 : 0.5;
        if (this.jogadaDaVez?.assento === a && this.jogadaDaVez.vaza === i) {
          const origem = this.posicoes.get(c) ?? { x, y: L.yMinha, escala: 1, dele: a !== this.eu };
          carta.setPosition(origem.x, origem.y).setScale(origem.escala);
          if (origem.dele) carta.scaleX = 0.01; // vira enquanto vem
          this.tweens.add({ targets: carta, x, y, scaleX: 1, scaleY: 1, duration: 300, ease: 'Cubic.easeOut' });
        }
        if (nova && alfa < 1) this.tweens.add({ targets: carta, alpha: alfa, delay: 350, duration: 300 });
        else carta.setAlpha(alfa);
      }
      if (!resolvida) return;
      const marca = vaza.vencedor === null ? 'parda' : vaza.vencedor === 0 ? this.textos.vazaSua : 'deles';
      const cor = vaza.vencedor === 0 ? PALETA.papel : vaza.vencedor === 1 ? PALETA.coloradoClaro : PALETA.cinzaClaro;
      const rotulo = this.por(texto(this, L.xVaza(i), L.yRotuloVaza, marca, 19, cor, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 4 }));
      if (nova) {
        rotulo.setScale(0);
        this.tweens.add({ targets: rotulo, scale: 1, delay: 350, duration: 220, ease: 'Back.easeOut' });
      }
    });
  }

  protected override desenharInfo() {
    const { L, corrida } = this;
    const m = this.dupla;
    const eu = this.eu;
    const pontos = (n: number) => (corrida.escondeCartas ? '?' : n);
    let info = m.temFlorDe(eu) ? `Você tem flor (${pontos(m.pontosFlorDe(eu))})` : m.semEnvido ? 'Sem envido' : `Seu envido: ${pontos(m.pontosEnvidoDe(eu))}`;
    if (m.mao === eu) info += '  ·  você é mão';
    if (corrida.revelaEnvido && !m.semEnvido) info += `\nEles: ${m.equipeTemFlor(1) ? `flor ${m.melhorDaEquipe(1, 'flor').pontos}` : `envido ${m.melhorDaEquipe(1, 'envido').pontos}`}`;
    const minhaVez = !m.terminada && this.vista.minhaVez && !this.sessao.preparando;
    const [x, yInfo] = PAISAGEM ? [740, 486] : [470, 756];
    const aviso = this.avisoDoChefe();
    const linhaInfo = this.por(texto(this, x, yInfo, info, 21, minhaVez ? PALETA.papel : PALETA.cinzaClaro, { align: 'center', fontStyle: minhaVez ? 'bold' : 'normal' }));
    if (aviso) {
      // O aviso toma o lugar da linha, que sobe: embaixo dela ele ficaria atrás das cartas da mão.
      linhaInfo.setY(yInfo - 12 - linhaInfo.height / 2);
      const linha = this.por(texto(this, x, yInfo + 4, aviso, 17, PALETA.coloradoClaro, { fontStyle: 'bold' }));
      linha.setScale(Math.min(1, 460 / linha.width));
    }
  }

  protected override cartasDoResumo(cont: Phaser.GameObjects.Container, y: number) {
    const cartas = this.dupla.cartasIniciais;
    ([1, 3] as const).forEach((a, i) =>
      cartas[a].forEach((c, k) => cont.add(criarCarta(this, c, LARGURA / 2 + (i === 0 ? -1 : 1) * 142 + (k - 1) * 80, y, 74))),
    );
  }

  /** Terminada a minha conta, a parte do parceiro entra na mesma barra. */
  protected override async depoisDaMinhaConta() {
    if (this.gloriaDoParceiro <= 0) return;
    this.subir(this.L.centro, this.L.ySubir, `Parceiro: +${this.gloriaDoParceiro} de Glória`, PALETA.papel, 32);
    await this.esperar(700);
  }
  protected override linhaDaGloria(): string {
    return this.gloriaDoParceiro > 0 ? `Seu parceiro fez mais ${this.gloriaDoParceiro}` : '';
  }

  protected override depoisDoResumo() {
    this.sessao.seguir();
    this.andar();
  }

  protected override girar() {
    super.girar();
    if (!this.mao && !this.painel && this.sessao) this.mostrarEspera();
  }

  // ---------- Menu ----------

  /** O parceiro continua jogando: a mesa não para com um painel aberto. */
  protected override pausar() {}
  protected override itemDeSair(): ItemMenu {
    return itemSairDaDupla(this);
  }
  protected override botaoDoFim() {
    return {
      rotulo: 'Outra corrida em dupla',
      cor: CORES.principal,
      aoTocar: () => {
        this.sessao.outraCorrida();
        this.scene.start('sala-dupla');
      },
    };
  }
}
