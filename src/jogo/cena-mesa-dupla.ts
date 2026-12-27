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
  type AssentoJogador,
  type MaoDoLugar,
  type MotivoPontos,
  type ResumoGloria,
  CAUSOS,
  Mao,
  RAIVA_MAXIMA,
  Testa,
  VistaDaDupla,
  equipeDe,
  nomeCarta,
  rodaDesde,
  temTrinca,
  testaDe,
} from '../regras';
import { type AtalhoMesa, type BotaoMesa, CenaMesa, type PosicaoCarta, TEMPO_DAR, layoutMesa, medidasEmPe } from './cena-mesa';
import { esperaBot, fatorEspera } from './configuracoes';
import { CORES, LARGURA, LETRA_MIN, PAISAGEM, TELA_A, criarCarta, criarVerso, entre, texto } from './desenho';
import { acompanharDupla, irParaATelaDaDupla, itemSairDaDupla, nomeDoParceiro, quemCaiu } from './dupla';
import { Conversa, abaDeFalas, abaDeRecados } from './falas';
import { type ItemMenu, confirmar } from './menu';
import { avisar } from './paineis';
import { NOME_CANTO, NOME_MOTIVO } from './textos';
import { contorno, recorte } from './gravura';
import { PALETA } from './paleta';
import { contarModo, contarPrimeira } from './uso';

/** Recados prontos para o parceiro. Os adversários não ouvem. */
export const RECADOS = ['Tenho carta forte', 'Tô sem nada', 'Deixa comigo', 'Mata essa!', 'Pode trucar!', 'Tenho bom envido'];

/** Cor da fita do chapéu de cada jogador do trio, igual nos três aparelhos. */
const FITAS = [CORES.colorado, CORES.papel, CORES.cinza];

export interface LugarNaMesa {
  x: number;
  y: number;
  /** Primeira carta na mão e para que lado vão as outras. */
  cartas: { x: number; y: number; passo: number; larg: number };
  balao: { x: number; y: number };
}

interface Disposicao {
  /** Quem joga depois de mim fica à direita; o do meio só existe no trio, e é quem está na minha frente. */
  adversarios: { esquerda: LugarNaMesa; meio?: LugarNaMesa; direita: LugarNaMesa };
  parceiros: { esquerda: LugarNaMesa; direita: LugarNaMesa };
  raioAdversario: number;
  raiva: { x: number; y: number };
  meuBalao: { x: number; y: number };
  /** Distância entre as colunas de cartas de uma vaza (na dupla são duas, no trio três). */
  passoVaza: number;
  info: { x: number; y: number; larg: number };
}

/**
 * Onde sentam os outros. Em cima os adversários, embaixo a nossa equipe: assim cada vaza mostra as
 * cartas deles contra as nossas.
 */
/** Na dupla o parceiro senta sempre à esquerda. */
const soUm = (l: LugarNaMesa) => ({ esquerda: l, direita: l });
const PARCEIRO_DEITADA = soUm({ x: 362, y: 456, cartas: { x: 432, y: 462, passo: 26, larg: 36 }, balao: { x: 470, y: 400 } });

/** Em pé, a altura dos retratos de cima e dos parceiros, que ficam logo acima da minha mão. */
function alturasEmPe() {
  const yAdv = entre(382, 480);
  const { topoMao } = medidasEmPe();
  return { yAdv, yPar: topoMao - 74, topoMao };
}

export function disposicao(deitada: boolean, trio: boolean): Disposicao {
  if (trio && deitada) {
    const dele = (x: number): LugarNaMesa => ({ x, y: 56, cartas: { x: x + 56, y: 62, passo: 26, larg: 42 }, balao: { x: x + 56, y: 160 } });
    return {
      adversarios: { esquerda: dele(364), meio: dele(584), direita: dele(804) },
      parceiros: {
        esquerda: { x: 362, y: 456, cartas: { x: 426, y: 462, passo: 26, larg: 36 }, balao: { x: 450, y: 400 } },
        direita: { x: 938, y: 456, cartas: { x: 874, y: 462, passo: -26, larg: 36 }, balao: { x: 850, y: 400 } },
      },
      raioAdversario: 32,
      raiva: { x: 928, y: 150 },
      meuBalao: { x: 650, y: 440 },
      passoVaza: 58,
      info: { x: 650, y: 486, larg: 290 },
    };
  }
  if (deitada) {
    return {
      adversarios: {
        esquerda: { x: 362, y: 62, cartas: { x: 440, y: 66, passo: 40, larg: 50 }, balao: { x: 480, y: 170 } },
        direita: { x: 936, y: 62, cartas: { x: 858, y: 66, passo: -40, larg: 50 }, balao: { x: 820, y: 170 } },
      },
      parceiros: PARCEIRO_DEITADA,
      raioAdversario: 38,
      raiva: { x: 590, y: 66 },
      meuBalao: { x: 700, y: 440 },
      passoVaza: 76,
      info: { x: 740, y: 486, larg: 460 },
    };
  }
  const { yAdv, yPar, topoMao } = alturasEmPe();
  const parceiro = (x: number, lado: 1 | -1): LugarNaMesa => ({ x, y: yPar, cartas: { x: x + lado * 68, y: yPar + 6, passo: lado * 28, larg: 44 }, balao: { x: x + lado * 140, y: yPar - 66 } });
  if (trio) {
    const dele = (x: number): LugarNaMesa => ({ x, y: yAdv, cartas: { x: x + 58, y: yAdv + 4, passo: 28, larg: 52 }, balao: { x: x + 60, y: yAdv + 100 } });
    return {
      adversarios: { esquerda: dele(48), meio: dele(286), direita: dele(524) },
      parceiros: { esquerda: parceiro(54, 1), direita: parceiro(666, -1) },
      raioAdversario: 34,
      raiva: { x: 664, y: yAdv + 90 },
      meuBalao: { x: 360, y: topoMao - 10 },
      passoVaza: 60,
      /** Em pé, o pé do bloco de textos. */
      info: { x: 360, y: topoMao - 8, larg: 320 },
    };
  }
  const adversario = (x: number, lado: 1 | -1): LugarNaMesa => ({ x, y: yAdv, cartas: { x: x + lado * 76, y: yAdv + 4, passo: lado * 40, larg: 64 }, balao: { x: x + lado * 124, y: yAdv + 100 } });
  return {
    adversarios: { esquerda: adversario(66, 1), direita: adversario(654, -1) },
    parceiros: soUm(parceiro(60, 1)),
    raioAdversario: 42,
    raiva: { x: 312, y: yAdv - 6 },
    meuBalao: { x: 400, y: topoMao - 10 },
    passoVaza: 80,
    info: { x: 460, y: topoMao - 8, larg: 440 },
  };
}

/**
 * A mesa em dupla ou em trio: cada jogador no seu aparelho, contra o mesmo número de adversários.
 * Tudo o que é igual ao 1 contra 1 vem de `CenaMesa`; aqui ficam os lugares da roda, os parceiros e
 * a espera. Os lances só acontecem quando saem de `sessao.proximo()`, na mesma ordem em todos os
 * aparelhos.
 *
 * Na testa do trio a mão é de 1 contra 1, desenhada como a de `CenaMesa`, com um resumo dos duelos
 * dos parceiros (`naTesta` separa os dois casos).
 */
export class CenaMesaDupla extends CenaMesa {
  private sessao!: SessaoDupla;
  private lugar!: LugarNaDupla;
  private vista!: VistaDaDupla;
  private jogadaDaVez: { assento: Assento; vaza: number } | null = null;
  private relogioDoAdversario: Phaser.Time.TimerEvent | null = null;
  /** Já mostrei o fim do meu duelo: quando os outros acabarem, sigo. */
  private viMeuDuelo = false;

  private conversa = new Conversa(this);

  constructor() {
    super('mesa-dupla');
  }

  protected override layout() {
    // Na testa em pé, os duelos dos parceiros ficam embaixo dos botões.
    const L = layoutMesa(PAISAGEM, this.naTesta && !PAISAGEM ? 100 : 0);
    // Deitada, as vazas da testa se apertam para dar lugar aos duelos dos parceiros.
    if (this.naTesta) return PAISAGEM ? { ...L, xVaza: (i: number) => 460 + i * 168, yAviso: 492 } : L;
    if (PAISAGEM) {
      const mudancas = this.trio
        ? { xVaza: (i: number) => 442 + i * 208, monte: { x: 990, y: 66 }, yVazaDele: 204, yVazaMinha: 364, yRotuloVaza: 284, largVaza: 66, dxMinha: 0, vale: { x: 378, y: 130 }, yAviso: 446 }
        : { xVaza: (i: number) => 484 + i * 166, monte: { x: 700, y: 66 }, yVazaDele: 212, yVazaMinha: 368, yRotuloVaza: 290, largVaza: 76, dxMinha: 38, vale: { x: 362, y: 180 }, yAviso: 446 };
      return { ...L, ...mudancas };
    }
    // Em pé: os adversários em cima, o parceiro logo acima da minha mão e as vazas no meio.
    const { yAdv, yPar } = alturasEmPe();
    const trio = this.trio;
    const de = yAdv + (trio ? 122 : 74);
    const ate = yPar - 46;
    const largVaza = Math.max(trio ? 66 : 80, Math.min(trio ? 76 : 96, Math.floor((ate - de - 30) / 2.9)));
    const meio = Math.round((de + ate) / 2);
    const vao = Math.max(30, Math.min(64, ate - de - largVaza * 2.9));
    const dy = vao / 2 + largVaza * 0.725;
    const comum = {
      yVazaDele: meio - dy,
      yVazaMinha: meio + dy,
      yRotuloVaza: meio,
      largVaza,
      yBalao: [L.yBalao[0], yAdv + 100] as readonly [number, number],
      yFlutuar: [meio + dy + 40, meio - dy] as const,
      ySubir: meio,
      yGanaSubir: meio - 40,
      yAvisoMao: meio,
      total: { x: LARGURA / 2, y: meio },
      lua: { ...L.lua, y: meio - 50 },
      largMonte: 66,
      rGana: 60,
    };
    if (!trio) {
      return { ...L, ...comum, xVaza: (i: number) => 224 + i * 170, monte: { x: 420, y: yAdv }, dxMinha: 40, vale: { x: 66, y: meio - 96 }, gana: { x: 66, y: meio }, parada: { x: 88, y: meio + 112 } };
    }
    // No trio a Gana vai para o lado da mão, que encosta na esquerda.
    const largMinha = Math.min(168, L.largMinha);
    const gana = { x: 650, y: L.yMinha };
    return {
      ...L,
      ...comum,
      xVaza: (i: number) => 122 + i * 208,
      monte: { x: 684, y: meio },
      dxMinha: 0,
      vale: { x: 76, y: yAdv + 92 },
      gana,
      parada: { x: 636, y: gana.y + 112 },
      centroMinha: 290,
      largMinha,
      passoMinha: largMinha + 12,
    };
  }

  private get dupla(): MaoDupla {
    return this.vista.dupla;
  }
  private get eu() {
    return this.sessao.lugar;
  }
  private get indice(): number {
    return this.eu / 2;
  }
  private get trio(): boolean {
    return this.sessao?.pessoas === 3;
  }
  /** A mão em jogo (ou a que acabou de fechar) é a testa: estou num duelo só meu. */
  private get naTesta(): boolean {
    return this.mao instanceof Mao;
  }
  private get onde(): Disposicao {
    return disposicao(PAISAGEM, this.trio);
  }

  // ---------- Fluxo ----------

  protected override comecar() {
    const sessao = acompanharDupla(this, (a) => this.avisoDaDupla(a));
    const mesa = sessao?.dupla?.mesa;
    if (!sessao || !mesa) return irParaATelaDaDupla(this);
    if (this.sessao !== sessao) this.conversa = new Conversa(this);
    this.sessao = sessao;
    contarModo(this.trio ? 'trio' : 'dupla');
    contarPrimeira('sentou');
    this.relogioDoAdversario = null;
    this.gloriaExibida = null;
    this.jogadaDaVez = null;
    this.mao = undefined!; // a cena é reaproveitada: não mostra a mão da mesa passada
    this.adv = { ...this.adv, do: 'deles', curto: 'Eles' };
    this.viMeuDuelo = false;
    this.lugar = mesa.lugares[this.indice]!;
    this.mesa = this.lugar;
    const anterior = this.lugar.historico[this.lugar.historico.length - 1];
    this.textos = this.textosDaMao();
    if (!this.lugar.maoAtual && !anterior) return this.mostrarAbertura();
    // Voltou no meio da mesa (queda, jogo fechado): retoma de onde a corrida está.
    this.pegarMao((this.lugar.maoAtual ?? anterior!.mao) as MaoDoLugar);
    this.eventosLidos = this.mao.eventos.length;
    this.jaViAGana();
    this.vazasDestacadas = this.mao.vazas.length;
    if (this.naTesta && this.lugar.maoAtual) this.viMeuDuelo = this.mao.terminada;
    else if (!this.lugar.maoAtual || this.mao.terminada) sessao.seguir();
    this.andar();
  }

  /** A mão mudou: a de todos e a testa têm textos e posições diferentes. */
  private pegarMao(mao: MaoDoLugar) {
    this.mao = mao;
    if (mao instanceof VistaDaDupla) this.vista = mao;
    this.viMeuDuelo = false;
    this.textos = this.textosDaMao();
    this.L = this.layout();
  }
  private textosDaMao() {
    const dele = { campeao: 'Vocês venceram', perde: 'tentos e é derrota' };
    if (this.naTesta) return { ...dele, maoSua: 'Duelo seu!', vazaSua: 'sua' };
    return { ...dele, maoSua: this.trio ? 'Mão do trio!' : 'Mão da dupla!', vazaSua: 'nossa' };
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
    if (a.t === 'recado') this.falar(a.de, RECADOS[a.i] ?? '');
    else if (a.t === 'fala') {
      if (!this.refazerFim && this.conversa.aceita(a.de, a.i)) this.mostrarFala(a.de, a.i);
      return;
    } else if (a.t === 'baralho?') this.perguntarBaralho();
    else if (a.t === 'baralho!' && !a.sim) this.falar(a.de, 'Não, vamos jogar!');
    if (!this.ocupado) this.andar();
  }

  /** Mostra o próximo lance, se houver; senão redesenha e espera (o parceiro ou o adversário). */
  private andar(): void {
    if (this.ocupado) return;
    // Meu duelo acabou antes: quando a testa inteira acaba, sigo com os outros.
    if (this.viMeuDuelo && this.sessao.dupla?.mesa?.testaAtual?.terminada) this.sessao.seguir();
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
        // Lance do duelo de um parceiro: só o resumo muda, a não ser que ele tenha cortado o meu.
        if (this.naTesta && this.mao.eventos.length === this.eventosLidos) return this.andar();
        this.ocupado = true;
        this.processarEventos();
        if (!this.mao.terminada) this.respirar(lance.tipo === 'jogar' ? 420 : 650);
        return;
      case 'mate':
        if (lance.lugar === this.eu) this.falar(this.eu, 'Um mate e cartas novas!');
        else this.falar(lance.lugar, `${this.naTesta ? `${this.nomeDe(lance.lugar)}: ` : ''}Tomei um mate (${lance.cartas.length})`);
        return this.andar();
      case 'descartar':
        // O número do causo que eu estava usando pode ter mudado.
        if (lance.lugar === this.eu) this.selecaoCauso = null;
        avisar(this, `${lance.lugar === this.eu ? '' : `${this.nomeDe(lance.lugar)}: `}${resposta.texto ?? ''}`);
        return this.andar();
      case 'causo':
        avisar(this, `${lance.lugar === this.eu ? '' : `${this.nomeDe(lance.lugar)}: `}${resposta.texto ?? ''}`);
        return this.andar();
      case 'encerrar': {
        this.ocupado = true;
        const resumos: readonly ResumoGloria[] = resposta.resumos!;
        const meu = resumos[this.indice]!;
        this.gloriaDoParceiro = resumos.reduce((soma, x) => soma + x.gloria, 0) - meu.gloria;
        void this.animarPontuacao(meu, this.mesa.gloria - meu.gloria - this.gloriaDoParceiro);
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
    this.pegarMao(this.lugar.maoAtual!);
    this.jogadaDaVez = null;
    this.mostrarMaoNova(this.naTesta ? 6 : this.trio ? 18 : 12);
    if (this.naTesta) avisar(this, `Testa: você contra ${this.nomeDe(testaDe(this.eu))}`, this.L.yAvisoMao, 1800);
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
    if (this.naTesta) this.viMeuDuelo = true;
    else this.sessao.seguir();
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

  protected override descartarCauso(i: number) {
    this.sessao.pedir({ tipo: 'descartar', lugar: this.eu, i });
    if (!this.ocupado) this.andar();
  }

  protected override irAoBaralho() {
    const { nivelTruco } = this.mao;
    const tentos = `${nivelTruco} tento${nivelTruco > 1 ? 's' : ''}`;
    if (this.naTesta) return confirmar(this, `Ir ao baralho entrega só o seu duelo: eles levam ${tentos}.`, 'Ir ao baralho', () => this.sessao.pedirBaralho());
    confirmar(this, `Ir ao baralho entrega a mão ${this.trio ? 'do trio' : 'da dupla'}: eles levam ${tentos}. Perguntar ${this.trio ? 'aos parceiros' : 'ao parceiro'}?`, 'Perguntar', () => this.sessao.pedirBaralho());
  }
  private perguntarBaralho() {
    const { nivelTruco } = this.mao;
    confirmar(
      this,
      `${this.trio ? this.nomeDe(this.sessao.quemQuerBaralho!) : 'Seu parceiro'} quer ir ao baralho. Se ${this.trio ? 'todos toparem' : 'você topar'}, eles levam ${nivelTruco} tento${nivelTruco > 1 ? 's' : ''}.`,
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
    if (this.naTesta) return !this.mao.terminada && this.mao.quemDecide === 0;
    return this.vista.minhaVez && (!this.sessao.preparando || this.sessao.parceiroPronto);
  }
  protected override podeMexer(): boolean {
    const s = this.sessao;
    if (this.mao.terminada || !s.ligada || s.esperandoResposta || s.esperandoBaralho || this.mesa.maoAtual !== this.mao) return false;
    return this.naMinhaVez() || this.podePreparar();
  }
  protected override acoesAgora(): Acao[] {
    return this.naMinhaVez() ? this.mao.acoesValidas() : [];
  }
  protected override ajustarBotoes(botoes: BotaoMesa[], vezMinha: boolean): BotaoMesa[] {
    const s = this.sessao;
    if (!vezMinha || this.selecaoTroca || this.selecaoCauso || !s.preparando || s.estouPronto || this.naMinhaVez()) return botoes;
    return [...botoes, { rotulo: 'Pronto', cor: CORES.principal, acao: () => (s.ficarPronto(), this.andar()) }];
  }

  protected override textoDeEspera(): string {
    const s = this.sessao;
    const parceiro = this.trio ? 'os parceiros' : 'seu parceiro';
    if (!s.ligada) return this.trio ? `${quemCaiu(s)}. A mesa espera voltar.` : 'Seu parceiro perdeu a conexão. A mesa espera ele voltar.';
    if (!this.mao || this.mesa.maoAtual !== this.mao) return `Esperando ${parceiro} ${this.trio ? 'continuarem' : 'continuar'}…`;
    if (s.esperandoBaralho) return `Esperando ${parceiro} ${this.trio ? 'responderem' : 'responder'}…`;
    if (this.naTesta) {
      if (s.preparando) return 'Troque cartas ou use causos antes de começar';
      if (this.mao.quemDecide === 0) return s.esperandoResposta ? '' : 'Toque numa carta para jogar';
      return `${this.nomeDe(testaDe(this.eu))} está pensando…`;
    }
    if (s.preparando) {
      if (!s.estouPronto) return 'Troque cartas ou use causos antes de começar';
      return this.trio ? 'Os parceiros estão se preparando…' : 'Seu parceiro está se preparando…';
    }
    if (this.vista.minhaVez) return s.esperandoResposta ? '' : 'Toque numa carta para jogar';
    const quem = this.dupla.decidem[0]!;
    if (equipeDe(quem) === 1) return `${this.nomeDe(quem)} está pensando…`;
    const nome = this.trio ? this.nomeDe(quem) : 'Seu parceiro';
    return this.mao.pendente && this.dupla.temFlorDe(quem) ? `${nome} tem flor: ele responde` : this.trio ? `Vez do ${nome}` : 'Vez do seu parceiro';
  }

  protected override atalhosExtras(): AtalhoMesa[] {
    return [{ rotulo: 'Falar', desenho: 'causo', cor: CORES.principal, acao: () => this.escolherFala() }];
  }
  /** Contra a máquina, só os parceiros ouvem: as falas são para brincar, e os recados, para combinar. */
  private escolherFala() {
    this.conversa.abrir([
      abaDeFalas('Falas', (i) => {
        this.sessao.mandarFala(i);
        this.mostrarFala(this.eu, i);
      }),
      abaDeRecados('Combinar', RECADOS, (i) => {
        this.sessao.mandarRecado(i);
        this.falar(this.eu, RECADOS[i]!);
      }),
    ]);
  }
  private mostrarFala(a: Assento, i: number) {
    this.conversa.mostrar(a, i, this.lugarDaFala(a), 1);
  }

  // ---------- Nomes ----------

  private nomeDe(a: Assento): string {
    if (a === this.eu) return 'Você';
    if (equipeDe(a) === 0) return nomeDoParceiro(this.sessao, a as AssentoJogador);
    if (this.corrida.chefeAtual) return a === 1 ? this.nomeDoChefe : this.trio ? `Ajudante ${(a - 1) / 2}` : 'Ajudante';
    return `${this.nomeDoChefe} ${(a + 1) / 2}`;
  }
  private get nomeDoChefe(): string {
    return this.adv.o.replace(/^[OA] /, '');
  }
  protected override get nos(): string {
    return this.naTesta ? 'Você' : 'Vocês';
  }
  protected override get eles(): string {
    return this.naTesta ? this.nomeAdv : 'Eles';
  }
  protected override get nomeAdv(): string {
    return this.naTesta ? this.nomeDe(testaDe(this.eu)) : this.nomeDoChefe;
  }
  protected override chaveRetrato(): string | null {
    return this.naTesta ? this.retratoDe(testaDe(this.eu)) : super.chaveRetrato();
  }
  protected override textoDoEmpate(vencedor: Jogador): string {
    if (this.naTesta) return super.textoDoEmpate(vencedor);
    return `empate: ${vencedor === 0 ? 'levam vocês' : 'levam eles'}, mais perto do mão`;
  }
  protected override quemFoi(e: Evento & { jogador: Jogador }): string {
    const { assento } = e as EventoDupla;
    return assento === undefined ? (e.jogador === 0 ? this.nos : this.eles) : this.nomeDe(assento);
  }
  /** Em dupla vale o maior de cada lado. */
  protected override disputa(motivo: MotivoPontos): [number, number] | null {
    if (this.naTesta) return super.disputa(motivo);
    const qual = motivo === 'envido' ? 'envido' : motivo === 'flor_contra_flor' || motivo === 'contraflor' ? 'flor' : null;
    return qual && [this.dupla.melhorDaEquipe(0, qual).pontos, this.dupla.melhorDaEquipe(1, qual).pontos];
  }

  // ---------- Desenho ----------

  /** Em que coluna fica o lugar `a`, em relação a mim: -1 à esquerda, 0 no meio, 1 à direita. */
  private coluna(a: Assento): -1 | 0 | 1 {
    const n = this.trio ? 6 : 4;
    const passo = (a - this.eu + n) % n;
    if (!this.trio) return passo === 0 || passo === 1 ? 1 : -1;
    return passo === 0 || passo === 3 ? 0 : passo < 3 ? 1 : -1;
  }
  private lugarDe(a: Assento): LugarNaMesa {
    const { adversarios, parceiros } = this.onde;
    const c = this.coluna(a);
    if (equipeDe(a) === 0) return c === 1 ? parceiros.direita : parceiros.esquerda;
    return c === 0 ? adversarios.meio! : c === 1 ? adversarios.direita : adversarios.esquerda;
  }

  protected override lugarDoChefe() {
    return this.naTesta ? super.lugarDoChefe() : this.lugarDe(1);
  }

  private lugarDaFala(a: Assento): { x: number; y: number } {
    if (!this.naTesta) return a === this.eu ? this.onde.meuBalao : this.lugarDe(a).balao;
    if (a === this.eu) return { x: this.L.centro, y: this.L.yBalao[0] };
    // Em cima do quadro do duelo do parceiro.
    const { x, y } = this.lugarDoDuelo(a);
    return { x, y: y - (PAISAGEM ? 100 : 82) };
  }
  private falar(a: Assento, fala: string, grande = false, canto?: Canto) {
    this.balao(equipeDe(a), fala, grande, canto, this.lugarDaFala(a));
  }

  protected override reagir(evento: Evento) {
    if (this.naTesta) return super.reagir(evento);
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
        const r = this.onde.raiva;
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

  protected override foiMeu(e: Evento): boolean {
    return this.naTesta || e.tipo === 'vaza' ? super.foiMeu(e) : (e as EventoDupla).assento === this.eu;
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
    if (this.naTesta) {
      super.desenharAdversario(novasPosicoes);
      return this.desenharOutrosDuelos();
    }
    const { corrida, L, onde } = this;
    const m = this.dupla;
    for (let k = 0; k < 3; k++) this.por(criarVerso(this, L.monte.x - k * 2, L.monte.y - k * 3, PAISAGEM ? 50 : L.largMonte).setAngle(k * 3 - 3));
    const revelada = corrida.revelaCarta ? this.mao.cartasIniciais[1][0] : undefined;
    const espiadas = corrida.cartasEspiadas(this.mao);
    const naVez = m.terminada || this.sessao.preparando ? [] : m.decidem;
    for (const a of rodaDesde(this.eu, m.n).slice(1)) {
      const lugar = this.lugarDe(a);
      const { x, y, cartas } = lugar;
      const dele = equipeDe(a) === 1;
      m.cartasNaMao(a).forEach((c, i) => {
        const cx = cartas.x + i * cartas.passo;
        const naDanca = c === this.permuta?.dada;
        const aberta = dele && !naDanca && (c === revelada || espiadas.includes(c));
        const carta = this.por(aberta ? criarCarta(this, c, cx, cartas.y, cartas.larg) : criarVerso(this, cx, cartas.y, cartas.larg));
        novasPosicoes.set(c, { x: cx, y: cartas.y, escala: cartas.larg / 120, dele: true });
        if (naDanca && this.permuta!.dancando) carta.setVisible(false);
        if (this.distribuindo) this.voarDoMonte(carta, cx, cartas.y, (m.n * i + ((a - m.mao + m.n) % m.n)) * TEMPO_DAR);
      });
      const raio = dele ? onde.raioAdversario : 32;
      if (dele) this.retratoDoAdversario(a, x, y, raio);
      else this.chapeu(x, y, raio, a);
      this.argola(x, y, raio, naVez.includes(a));
      const nome = `${this.nomeDe(a)}${m.mao === a ? ' · mão' : ''}`;
      const t = this.por(texto(this, x, y + raio + (PAISAGEM ? (dele ? 14 : 10) : 18), nome, PAISAGEM ? 18 : LETRA_MIN, PALETA.papel, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 4 }));
      // Em trio os nomes são vizinhos: o comprido encolhe.
      if (this.trio && !PAISAGEM) t.setScale(Math.min(1, 226 / t.width));
      // Nomes compridos nos cantos não saem do feltro.
      const margem = PAISAGEM ? 322 : 14;
      t.x = Phaser.Math.Clamp(x, margem + t.displayWidth / 2, (PAISAGEM ? 978 : LARGURA - 14) - t.displayWidth / 2);
    }
    this.desenharRaiva(onde.raiva.x, onde.raiva.y);
  }

  /** A fama de trucador é só da corrida sozinho. */
  protected override get fama(): number {
    return 0;
  }

  private retratoDoAdversario(a: Assento, x: number, y: number, raio: number) {
    const chave = this.retratoDe(a);
    if (chave) this.por(this.add.image(x, y, chave).setDisplaySize(raio * 2, raio * 2).setFlipX(a === 3));
  }
  /** O chefe traz ajudantes com cara de Capataz; nas outras mesas são todos do mesmo tipo. */
  private retratoDe(a: Assento): string | null {
    const id = this.corrida.chefeAtual && a !== 1 ? 'capataz' : (this.corrida.chefeAtual ?? this.corrida.tipoMesa);
    const chave = `retrato-${id}`;
    return this.textures.exists(chave) ? chave : null;
  }

  /** Na testa, onde fica o resumo do duelo do parceiro `a`. */
  private lugarDoDuelo(a: Assento): { x: number; y: number } {
    const k = this.coluna(a) === 1 ? 1 : 0;
    return PAISAGEM ? { x: 948, y: 250 + k * 124 } : { x: 46 + k * 354, y: TELA_A - 68 };
  }
  /** Como vão os duelos dos parceiros: as vazas de cada um e, no fim, os tentos. */
  private desenharOutrosDuelos() {
    const m = this.sessao.dupla?.mesa;
    const testa = m?.testaAtual ?? m?.historico[m.historico.length - 1];
    if (!(testa instanceof Testa)) return;
    if (this.viMeuDuelo && !testa.terminada) {
      const [px, py] = PAISAGEM ? [1141, 360] : [this.L.centro, this.L.em.yBotoes];
      this.por(texto(this, px, py, 'Seu duelo acabou. Esperando os parceiros…', PAISAGEM ? 22 : 27, PAISAGEM ? PALETA.cinzaClaro : PALETA.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: PAISAGEM ? 240 : 640 } }));
    }
    for (const a of this.sessao.lugaresDosParceiros) {
      const d = testa.dueloDe(a);
      const { x, y } = this.lugarDoDuelo(a);
      // Em pé, uma faixa embaixo dos botões; deitada, um quadro estreito ao lado das vazas.
      if (PAISAGEM) recorte(this.por(this.add.graphics()), CORES.papel, x - 64, y - 54, 128, 108);
      else recorte(this.por(this.add.graphics()), CORES.papel, x - 34, y - 44, 340, 88);
      if (PAISAGEM) this.chapeu(x - 32, y - 24, 22, a);
      else this.chapeu(x, y, 28, a);
      const [nossos, deles] = d.pontos;
      const situacao = this.sessao.semConexao.includes(a) ? 'sem conexão' : d.terminada ? `fez ${nossos}, levou ${deles}` : d.nivelTruco > 1 ? `jogando · vale ${d.nivelTruco}` : 'jogando';
      const xTexto = PAISAGEM ? x - 56 : x + 38;
      const nome = texto(this, xTexto, PAISAGEM ? y + 12 : y - 18, this.nomeDe(a), PAISAGEM ? 18 : LETRA_MIN, PALETA.tinta, { fontStyle: 'bold' });
      this.por(nome.setOrigin(0, 0.5));
      nome.setScale(Math.min(1, (PAISAGEM ? 116 : 190) / nome.width));
      const tSit = this.por(texto(this, xTexto, PAISAGEM ? y + 36 : y + 18, situacao, PAISAGEM ? 18 : LETRA_MIN, PALETA.tinta).setOrigin(0, 0.5));
      tSit.setScale(Math.min(1, (PAISAGEM ? 116 : 260) / tSit.width));
      const marcas = PAISAGEM ? { x: x + 10, y: y - 24 } : { x: x + 250, y: y - 18 };
      const g = this.por(this.add.graphics());
      d.vazas.forEach((v, i) => {
        if (v.vencedor === undefined) return;
        const cor = v.vencedor === 0 ? CORES.campo : v.vencedor === 1 ? CORES.colorado : CORES.cinza;
        const vx = marcas.x + i * 18;
        g.fillStyle(CORES.tinta).fillRect(vx - 7, marcas.y - 9, 14, 18);
        g.fillStyle(cor).fillRect(vx - 5, marcas.y - 7, 10, 14);
      });
    }
  }
  /** O parceiro é só um chapéu: quem joga é uma pessoa, não um personagem. */
  private chapeu(x: number, y: number, raio: number, a: Assento) {
    const fita = this.trio ? FITAS[a / 2]! : CORES.colorado;
    const g = this.por(this.add.graphics());
    recorte(g, CORES.papel, x - raio, y - raio, raio * 2, raio * 2);
    recorte(g, CORES.campo, x - raio + 4, y - raio + 4, raio * 2 - 8, raio * 2 - 8);
    g.fillStyle(CORES.tinta).fillEllipse(x, y + 9, raio * 1.45, 12);
    recorte(g, CORES.tinta, x - raio * 0.4, y - 14, raio * 0.8, 24);
    g.fillStyle(fita).fillRect(x - raio * 0.4, y + 1, raio * 0.8, 5);
  }

  protected override desenharVazas() {
    if (this.naTesta) return super.desenharVazas();
    const { L } = this;
    const { n } = this.dupla;
    const { passoVaza } = this.onde;
    const lv = L.largVaza;
    const av = lv * 1.45;
    this.dupla.vazas.forEach((vaza, i) => {
      const resolvida = vaza.vencedor !== undefined;
      const nova = this.animacao.destacando(vaza, resolvida && i >= this.vazasDestacadas);
      for (let k = 0; k < n; k++) {
        // Na ordem em que foram jogadas, para a última ficar por cima.
        const a = ((vaza.primeiro + k) % n) as Assento;
        const c = vaza.cartas[a];
        if (!c) continue;
        // Na dupla são duas colunas, uma de cada lado do centro; no trio, três.
        const x = L.xVaza(i) + this.coluna(a) * (this.trio ? passoVaza : passoVaza / 2);
        const y = equipeDe(a) === 1 ? L.yVazaDele : L.yVazaMinha;
        const matou = resolvida && vaza.ganhou === a;
        const carta = this.cartaDaVaza(c, x, y, lv);
        this.cartasNaMesa.push(carta);
        if (matou) {
          const brilho = this.por(this.add.graphics());
          contorno(brilho, 7, CORES.colorado, x - lv / 2 - 3, y - av / 2 - 3, lv + 6, av + 6);
          if (nova) {
            brilho.setAlpha(0);
            this.animacao.destacar(brilho, { alpha: 1 }, { delay: 300, duration: 250 });
          }
        }
        const alfa = !resolvida || matou ? 1 : vaza.vencedor === equipeDe(a) || vaza.vencedor === null ? 0.85 : 0.5;
        if (this.jogadaDaVez?.assento === a && this.jogadaDaVez.vaza === i) {
          const origem = this.posicoes.get(c) ?? { x, y: L.yMinha, escala: 1, dele: a !== this.eu };
          this.voarParaVaza(this.jogadaDaVez, c, carta, origem, { x, y }, a === this.eu);
        }
        if (nova && alfa < 1) this.animacao.destacar(carta, { alpha: alfa }, { delay: 350, duration: 300 });
        else carta.setAlpha(alfa);
      }
      if (!resolvida) return;
      const marca = vaza.vencedor === null ? 'parda' : vaza.vencedor === 0 ? this.textos.vazaSua : 'deles';
      const cor = vaza.vencedor === 0 ? PALETA.papel : vaza.vencedor === 1 ? PALETA.coloradoClaro : PALETA.cinzaClaro;
      const rotulo = this.por(texto(this, L.xVaza(i), L.yRotuloVaza, marca, PAISAGEM ? 19 : 26, cor, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 4 }));
      if (nova) {
        rotulo.setScale(0);
        this.animacao.destacar(rotulo, { scale: 1 }, { delay: 350, duration: 220, ease: 'Back.easeOut' });
      }
    });
  }

  protected override get lugarDaDica() {
    return this.naTesta ? super.lugarDaDica : this.onde.info;
  }
  protected override desenharInfo() {
    if (this.naTesta) return super.desenharInfo();
    if (this.queima || this.permuta) return;
    const D = PAISAGEM;
    // Em pé, a dica da troca (ou do causo) toma o lugar destas linhas.
    if (!D && (this.selecaoTroca ?? this.selecaoCauso) && this.podeMexer()) return;
    const { corrida } = this;
    const m = this.dupla;
    const eu = this.eu;
    const pontos = (n: number) => (corrida.escondeCartas ? '?' : n);
    let info = m.temFlorDe(eu) ? `Você tem flor (${pontos(m.pontosFlorDe(eu))})` : m.semEnvido ? 'Sem envido' : `Seu envido: ${pontos(m.pontosEnvidoDe(eu))}`;
    if (!corrida.escondeCartas && temTrinca(m.cartasIniciais[eu])) info += '  ·  trinca';
    if (m.mao === eu) info += this.trio ? '\nvocê é mão' : '  ·  você é mão';
    if (corrida.revelaEnvido && !m.semEnvido) info += `\nEles: ${m.equipeTemFlor(1) ? `flor ${m.melhorDaEquipe(1, 'flor').pontos}` : `envido ${m.melhorDaEquipe(1, 'envido').pontos}`}`;
    const minhaVez = !m.terminada && this.vista.minhaVez && !this.sessao.preparando;
    const { x, larg } = this.onde.info;
    const yInfo = this.onde.info.y - this.folgaDaGrinalda;
    const aviso = this.avisoDoChefe();
    const linhaInfo = this.por(texto(this, x, yInfo, info, D ? 21 : LETRA_MIN, minhaVez ? PALETA.papel : PALETA.cinzaClaro, { align: 'center', fontStyle: minhaVez ? 'bold' : 'normal', ...(D ? {} : { stroke: PALETA.tinta, strokeThickness: 4 }) }));
    if (!D) linhaInfo.setOrigin(0.5, 1);
    if (aviso) {
      // O aviso toma o lugar da linha, que sobe: embaixo dela ele ficaria atrás das cartas da mão.
      // Em trio (e em pé) o vão é estreito, e o aviso quebra em linhas em vez de encolher.
      const linha = this.por(texto(this, x, yInfo, aviso, D ? 18 : LETRA_MIN, PALETA.coloradoClaro, { fontStyle: 'bold', align: 'center', ...(this.trio || !D ? { wordWrap: { width: larg } } : {}) }));
      linha.setScale(Math.min(1, larg / linha.width));
      if (D) {
        linha.setY(yInfo + 15 - linha.displayHeight / 2);
        linhaInfo.setY(linha.y - linha.displayHeight / 2 - 4 - linhaInfo.height / 2);
      } else {
        linha.setOrigin(0.5, 1);
        linhaInfo.setY(yInfo - linha.displayHeight);
      }
    }
  }

  protected override cartasDoResumo(cont: Phaser.GameObjects.Container, y: number) {
    if (this.naTesta) return super.cartasDoResumo(cont, y);
    const { cartasIniciais, assentos } = this.dupla;
    const eles = assentos.filter((a) => equipeDe(a) === 1);
    const [entre, passo, larg] = this.trio ? [190, 52, 48] : [284, 80, 74];
    eles.forEach((a, i) =>
      cartasIniciais[a].forEach((c, k) => cont.add(criarCarta(this, c, LARGURA / 2 + (i - (eles.length - 1) / 2) * entre + (k - 1) * passo, y, larg))),
    );
  }

  /** Terminada a minha conta, a parte do parceiro entra na mesma barra. */
  protected override async depoisDaMinhaConta() {
    if (this.gloriaDoParceiro <= 0) return;
    this.subir(this.L.centro, this.L.ySubir, `${this.trio ? 'Parceiros' : 'Parceiro'}: +${this.gloriaDoParceiro} de Glória`, PALETA.papel, 32);
    await this.esperar(700);
  }
  protected override linhaDaGloria(): string {
    return this.gloriaDoParceiro > 0 ? `${this.trio ? 'Seus parceiros fizeram' : 'Seu parceiro fez'} mais ${this.gloriaDoParceiro}` : '';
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
  protected override itensDoMenu(voltar: () => void): ItemMenu[] {
    return [this.conversa.itemDoMenu(voltar)];
  }
  protected override itemDeSair(): ItemMenu {
    return itemSairDaDupla(this);
  }
  protected override botaoDoFim() {
    return {
      rotulo: this.trio ? 'Outra corrida em trio' : 'Outra corrida em dupla',
      cor: CORES.principal,
      aoTocar: () => {
        this.sessao.outraCorrida();
        this.scene.start('sala-dupla');
      },
    };
  }
}
