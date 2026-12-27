import Phaser from 'phaser';
import { AnimacaoDaMesa } from './animacao-mesa';
import { CartaEmChamas } from './carta-em-chamas';
import { CartaDeVidro } from './carta-de-vidro';
import { FogoDoPlacar, fogoNoTotal } from './fogo-placar';
import { Visagens, desenharVeu } from './visagens';
import { botDaMesa } from '../ia/bot';
import {
  type IdCauso,
  type Acao,
  type Canto,
  type Carta,
  type Corrida,
  type Evento,
  type Jogador,
  type LeituraDaMao,
  type Mesa,
  MesaSolo,
  type MotivoPontos,
  type ResumoGloria,
  ASSOMBRACOES,
  CHEFES,
  NEMESES,
  PATROES,
  escolherNemesis,
  LEITOES,
  LEITOES_NO_COMECO,
  type IdChefe,
  GLORIA_POR_TENTO,
  blefesDe,
  calcularGloria,
  temTrinca,
  TOTAL_PAGOS,
  definicao,
  CAUSOS,
  leitoesSoltos,
  type Permuta,
  nomeCarta,
  textoDoEstado,
  type Montes,
  parteDaParada,
  FAMA_MAXIMA,
  RAIVA_MAXIMA,
} from '../regras';
import {
  ALTURA,
  CORES,
  LARGURA,
  abrirPainel,
  criarBotao,
  criarBotaoExplicado,
  criarCarta,
  criarFichaAmuleto,
  criarVerso,
  criarAtalho,
  desenharBarra,
  desenharQuadro,
  texto,
  cabecalho,
  criarSelo,
  PAISAGEM,
  TELA_A,
  TELA_L,
  LARG_FUNDO,
  aoGirar,
  entre,
  LETRA_MIN,
  TOQUE_MIN,
  seloTecla,
  teclasDoRotulo,
} from './desenho';
import { atalho, temMouse } from './teclado';
import { comToque } from './toque-iphone';
import { fundoFixo } from './cenario';
import { config, esperaBot, fatorEspera } from './configuracoes';
import { confirmar, type ItemMenu, mostrarComoJogar, mostrarConfiguracoes, mostrarListaDeBotoes } from './menu';
import { avisar, criarFichaCauso, mostrarOrdemDasCartas } from './paineis';
import { fundoDaMesa, somDoEvento, tocar, vibrar } from './som';
import { apagarCorrida, salvarCorrida, salvarMesa } from './salvar';
import { registrarCorrida } from './registro';
import { conferirNaTrilha } from './salvar-trilha';
import { mostrarAbertos } from './trilha';
import { type LinhaFim, mostrarTelaFim } from './fim';
import { NOME_BENZEDURA, NOME_CONQUISTA, NOME_CANTO, NOME_MOTIVO, type NomesAdversario, descricaoAmuleto, nomesDoAdversario, rotuloAmuleto, regraDoChefe } from './textos';
import { contorno, corDaLetra, marcaDeFogo, moeda, recorte, tento, vetores } from './gravura';
import { PALETA } from './paleta';
import { itemReportarBug } from './recado';

export { ALTURA, LARGURA };

/** Número com vírgula e até duas casas (os montes da conta Dois montes). */
const comVirgula = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');

/** Encolhe o texto que passaria da largura que tem. */
function caber(t: Phaser.GameObjects.Text, larg: number) {
  t.setScale(Math.min(1, larg / t.width));
}


/**
 * As medidas em pé que acompanham a altura: placar em cima, botões presos no pé, a mão logo acima
 * deles e a mesa no meio. `rodape` reserva um lugar embaixo dos botões (os duelos da testa).
 */
export function medidasEmPe(rodape = 0) {
  const altBotao = Math.min(106, entre(TOQUE_MIN, 106));
  const yBotoes = TELA_A - 24 - rodape - altBotao / 2;
  const baseMao = yBotoes - altBotao / 2 - 12;
  const altMao = Math.round(Math.min(304, entre(296, 304)) - rodape * 0.7);
  return {
    cab: { yTit: entre(44, 58), yGloria: entre(106, 137), yBarra: entre(124, 164), altBarra: entre(24, 28), yTentos: entre(176, 222), fim: entre(204, 270) },
    /** A linha dos amuletos e dos atalhos. */
    yFileira: entre(252, 330),
    altBotao,
    yBotoes,
    rodape,
    baseMao,
    altMao,
    topoMao: baseMao - altMao,
  };
}
export type MedidasEmPe = ReturnType<typeof medidasEmPe>;

/**
 * Onde fica cada coisa na mesa. Em pé: placar em cima, botões embaixo. Deitada: placar
 * numa coluna à esquerda, a mesa no meio e os botões (e a contagem da Glória) à direita.
 */
export function layoutMesa(deitada: boolean, rodape = 0) {
  const m = medidasEmPe(rodape);
  if (!deitada) {
    const largMinha = Math.round(m.altMao / 1.45);
    const yRet = entre(392, 488);
    // As vazas ficam no meio do vão entre o adversário e as duas linhas de texto.
    const de = yRet + 68;
    const ate = m.topoMao - 92;
    const largVaza = Math.max(88, Math.min(122, Math.floor((ate - de - 26) / 2.9)));
    const meio = Math.round((de + ate) / 2);
    const dy = 13 + largVaza * 0.725;
    const largDele = Math.min(95, entre(84, 95));
    const passoDele = largDele + 12;
    const rGana = Math.min(77, entre(66, 77));
    const tamRetrato = Math.min(121, entre(108, 121));
    return {
      em: m,
      centro: LARGURA / 2,
      /** O meio da minha mão de cartas. */
      centroMinha: LARGURA / 2,
      xVaza: (i: number) => 250 + i * 144,
      monte: { x: 650, y: meio },
      largMonte: 81,
      yDele: yRet,
      largDele,
      passoDele,
      /** O meio da mão dele, que em pé encosta na direita. */
      centroDele: LARGURA - 22 - passoDele - largDele / 2,
      yVazaDele: meio - dy,
      yVazaMinha: meio + dy,
      yRotuloVaza: meio,
      largVaza,
      /** Quanto a minha carta fica ao lado do centro da vaza (em dupla, o parceiro divide o lugar). */
      dxMinha: 0,
      yAviso: m.topoMao - 6,
      yMinha: m.baseMao - m.altMao / 2,
      largMinha,
      passoMinha: largMinha + 18,
      retrato: { x: 29 + tamRetrato / 2, y: yRet },
      tamRetrato,
      fama: { x: 45 + tamRetrato, y: yRet + 26 },
      avisoFama: { x: LARGURA / 2, y: m.yFileira },
      vale: { x: 103, y: meio - rGana - 30 },
      gana: { x: 103, y: meio },
      rGana,
      /** Dois montes: o aviso da parada, embaixo do medalhão. */
      parada: { x: 103, y: meio + rGana + 54 },
      yBalao: [m.topoMao - 110, yRet + 108] as readonly [number, number],
      yFlutuar: [meio + dy + 40, meio - dy] as const,
      ySubir: meio,
      yGanaSubir: meio - 40,
      yAvisoMao: meio,
      total: { x: LARGURA / 2, y: meio },
      /** Assombrações: onde a lua nasce e por onde os bichos correm. */
      lua: { x: LARGURA / 2, y: meio - 50, raio: 230, horizonte: m.topoMao + 80 },
      corredor: { y: m.topoMao - 6, de: -140, ate: LARGURA + 140, alt: 120 },
      gloriaHud: { x: LARGURA - 130, y: m.cab.yGloria },
      barraHud: { x: LARGURA / 2, y: m.cab.yBarra + m.cab.altBarra / 2, l: LARGURA - 58 },
      // Os amuletos vão da esquerda até os atalhos; com muitos, ficam mais juntos ou em duas linhas.
      amuleto: (i: number, n: number, atalhos = 3) => {
        const limite = LARGURA - 108 - (atalhos - 1) * 108;
        const r0 = Math.min(38, entre(33, 38));
        const passo = Math.min(2 * r0 + 6, (limite - 24 - 2 * r0) / Math.max(1, n - 1));
        const r = Math.min(r0, passo / 2 - 2);
        if (n < 2 || r >= 28) return { x: 24 + r0 + i * passo, y: m.yFileira, r: n < 2 ? r0 : r };
        const porLinha = Math.ceil(n / 2);
        const p = Math.min(62, (limite - 24 - 58) / Math.max(1, porLinha - 1));
        return { x: 53 + (i % porLinha) * p, y: m.cab.fim + 36 + Math.floor(i / porLinha) * 62, r: Math.min(29, p / 2 - 2) };
      },
      ySubirAmuleto: m.yFileira + 90,
      atalho: (i: number, n: number) => ({ x: LARGURA - 59 - (n - 1 - i) * (n > 4 ? 100 : 108), y: m.yFileira }),
      /** Os textos da mão: o pé do bloco fica em `y`, logo acima das cartas. */
      info: { x: LARGURA / 2, y: m.topoMao - 6, origem: 0.5, larg: 680 },
    };
  }
    return {
    em: m,
    centro: 648,
    centroDele: 648,
    centroMinha: 648,
    xVaza: (i: number) => 468 + i * 180,
    monte: { x: 938, y: 96 },
    largMonte: 62,
    tamRetrato: 100,
    rGana: 54,
    yDele: 82,
    largDele: 76,
    passoDele: 92,
    yVazaDele: 228,
    yVazaMinha: 414,
    yRotuloVaza: 322,
    largVaza: 100,
    dxMinha: 0,
    yAviso: 300,
    yMinha: 612,
    largMinha: 140,
    passoMinha: 164,
    retrato: { x: 388, y: 74 },
    fama: { x: 480, y: 26 },
    avisoFama: { x: 170, y: 360 },
    vale: { x: 846, y: 82 },
    gana: { x: 150, y: 658 },
    parada: { x: 302, y: 658 },
    yBalao: [452, 190] as readonly [number, number],
    yFlutuar: [470, 150] as const,
    ySubir: 300,
    yGanaSubir: 300,
    yAvisoMao: 360,
    total: { x: 648, y: 330 },
    lua: { x: 648, y: 290, raio: 190, horizonte: 610 },
    corredor: { y: 510, de: -200, ate: 1480, alt: 110 },
    gloriaHud: { x: 220, y: 136 },
    barraHud: { x: 150, y: 156, l: 280 },
    // Coluna da esquerda: até cinco amuletos numa linha; com mais, menores e até sete por linha.
    amuleto: (i: number, n: number, _atalhos?: number) =>
      n <= 5 ? { x: 40 + i * 56, y: 298, r: 22 } : { x: 34 + (i % 7) * 40, y: 298 + Math.floor(i / 7) * 46, r: 18 },
    ySubirAmuleto: 350,
    // Quatro por linha: na dupla o "Falar" pode ser o quinto.
    atalho: (i: number, _n: number) => ({ x: 40 + (i % 4) * 74, y: 400 + Math.floor(i / 4) * 84 }),
    info: { x: 20, y: 486, origem: 0, larg: 270 },
  };
}
/** Posições da mesa. */
export type LayoutMesa = ReturnType<typeof layoutMesa>;
/** Um botão de jogada. */
export interface BotaoMesa {
  rotulo: string;
  cor: number;
  acao: () => void;
  /** Em pé, o nome em cima e uma linha menor embaixo (o mate). */
  explicado?: [nome: string, frase: string];
}
/** Por que as cartas escolhidas não servem para o causo. */
function porQueNaoServe(id: IdCauso): string {
  const motivos: Partial<Record<IdCauso, string>> = {
    ferreiro: 'A mais forte do naipe não sobe. Escolha outra carta.',
    payador: 'Só sota, cavalo e rei viram 7. Escolha outra carta.',
    compadre: 'As duas já têm o mesmo número.',
    casamenteira: 'Precisam ser de naipes diferentes, e o baralho não fica com menos de 20.',
    aparte: 'O baralho não fica com menos de 20 cartas.',
    guasqueiro: 'A primeira precisa ter uma marca que a segunda não tem.',
    caa_yari: 'Precisam ser de naipes diferentes.',
    angoera: 'Precisam ser de números diferentes.',
    ao_ao: 'O baralho não fica com menos de 20 cartas.',
  };
  return motivos[id] ?? 'Não dá para usar o causo nessas cartas.';
}

/** Um atalho redondo (Cartas, Histórico, Causos). */
export interface AtalhoMesa {
  rotulo: string;
  desenho: Parameters<typeof criarAtalho>[4];
  cor: number;
  acao: () => void;
}
/** Onde uma carta foi desenhada. */
export type PosicaoCarta = { x: number; y: number; escala: number; dele: boolean };
/** Intervalo entre uma carta e outra ao dar as cartas (ms). */
export const TEMPO_DAR = 90;
/** Cor dos botões e balões de flor. */
export const COR_FLOR = CORES.campo;

export class CenaMesa extends Phaser.Scene {
  protected corrida!: Corrida;
  protected mesa!: Mesa;
  /** A mão pelos olhos deste jogador: é por ela que a tela lê tudo. */
  protected mao!: LeituraDaMao;
  /** A mesa que o jogador e o bot jogam, salva a cada lance (a dupla joga por outro caminho). */
  private solo: MesaSolo | null = null;
  protected eventosLidos = 0;
  protected ocupado = false;
  protected camada!: Phaser.GameObjects.Container;
  protected painel: Phaser.GameObjects.Container | null = null;
  protected ultimaJogada: { jogador: Jogador; vaza: number } | null = null;
  /** Cartas escolhidas para trocar com mate; `null` = fora do modo de troca. */
  protected selecaoTroca: Carta[] | null = null;
  /** Causo de mão sendo usado: o índice dele e as cartas escolhidas, na ordem. */
  protected selecaoCauso: { i: number; cartas: Carta[] } | null = null;
  protected bot!: ReturnType<typeof botDaMesa>;
  /** Glória mostrada no placar durante a animação (antes de somar a mão). */
  protected gloriaExibida: number | null = null;
  /** Dois montes: os montes de antes da mão, que o placar mostra enquanto a conta passa. */
  private montesExibidos: Montes | null = null;
  /** O jogador tocou na tela para acelerar a animação da pontuação. */
  protected acelerar = false;
  /** Gana da mão em andamento na última vez que a tela foi desenhada, para comemorar quando sobe. */
  private ganaAnterior = 1;
  /** Por quanto o Pagou para ver já multiplicava, e os passos já contados, no último aviso da Gana. */
  private pagouAnterior = 1;
  private passosAnteriores = new Set<string>();
  protected quadroNestaMao: Phaser.GameObjects.Container | null = null;
  protected adv!: NomesAdversario;
  /** Desenhar a mão nova saindo do monte. */
  protected distribuindo = false;
  /** O Boitatá levou uma carta desta mão: até o fogo passar, a tela mostra a carta que saiu. */
  protected queima: { sai: Carta; entra: Carta; chamas: CartaEmChamas | null } | null = null;
  protected readonly visagens = new Visagens(this);
  /** O Baile trocou cartas nesta mão: até a dança acabar, a tela mostra a que você deu. */
  protected permuta: (Permuta & { dancando: boolean }) | null = null;
  /** Véu da Noiva: quanto já caiu (1 = posto), a carta que está com ele e o desenho atual. */
  private veu: { p: number; carta: Carta | null; g: Phaser.GameObjects.Graphics | null; faixa: Phaser.GameObjects.Container | null } = { p: 1, carta: null, g: null, faixa: null };
  /** Cartas das vazas como estão na tela, e a que a Mãe-d'Água levou. */
  protected cartasDasVazas = new Map<Carta, Phaser.GameObjects.Container>();
  private afundada: Carta | null = null;
  /** Cartas de Vidro que quebraram na contagem: não aparecem mais nesta mão. */
  private readonly quebradas = new Set<Carta>();
  private vidro: CartaDeVidro | null = null;
  /** Teiniaguá: a carta que está virando no caminho até a vaza. */
  private revelando: Carta | null = null;
  /** Onde cada carta na mão estava no último desenho, para a jogada sair dali. */
  protected posicoes = new Map<Carta, PosicaoCarta>();
  /** Quantas vazas já foram destacadas (as novas ganham animação). */
  protected vazasDestacadas = 0;
  protected readonly animacao = new AnimacaoDaMesa(this);
  /** O botão "Envido…" foi aberto e mostra os três envidos. */
  protected envidoAberto = false;
  /** Cartas na mesa no último desenho, para recolher no fim da mão. */
  protected cartasNaMesa: Phaser.GameObjects.Container[] = [];
  /** Balão de fala na tela agora, pelo lugar onde aparece. */
  private baloes = new Map<string, Phaser.GameObjects.Container>();
  /** Mensagens subindo agora (para empilhar as que saem juntas). */
  protected subindo: Phaser.GameObjects.Text[] = [];
  /** Posições da mesa para a tela atual (em pé ou deitada). */
  protected L: LayoutMesa = layoutMesa(false);
  protected fundo: Phaser.GameObjects.Container | null = null;
  /** Tela de fim aberta (vitória/derrota): é refeita quando a tela gira. */
  protected refazerFim: (() => void) | null = null;

  constructor(chave = 'mesa') {
    super(chave);
  }

  protected layout(): LayoutMesa {
    return layoutMesa(PAISAGEM);
  }

  init(dados: { corrida: Corrida; retomar?: MesaSolo }) {
    this.corrida = dados.corrida;
    this.solo = dados.retomar ?? null;
    this.fundo = null;
    this.refazerFim = null;
    this.L = this.layout();
    this.painel = null;
    this.ocupado = false;
    this.time.paused = false;
    this.gloriaExibida = null;
    this.queima = null;
    this.permuta = null;
    this.revelando = null;
    this.afundada = null;
    this.quebradas.clear();
    this.vidro = null;
    this.veu = { p: 1, carta: null, g: null, faixa: null };
    this.visagens.esquecer();
    this.selecaoTroca = null;
    this.selecaoCauso = null;
    this.montesExibidos = null;
    this.baloes.clear();
    this.subindo = [];
  }

  create() {
    aoGirar(this, () => this.girar());
    this.desenharFundo();
    this.camada = this.add.container(0, 0);
    if (this.corrida.fase === 'prenda') {
      // As prendas agora ficam na tela do caminho.
      this.scene.start('caminho', { corrida: this.corrida });
      return;
    }
    this.adv = nomesDoAdversario(this.corrida);
    fundoDaMesa(this);
    this.comecar();
  }

  /** Senta à mesa e mostra quem é o adversário. */
  protected comecar() {
    const retomada = !!this.solo;
    this.solo ??= new MesaSolo(this.corrida, Math.floor(Math.random() * 0x100000000));
    this.mesa = this.solo.mesa;
    this.bot = botDaMesa(this.corrida.tipoMesa, this.corrida.chefeDaRegra, this.corrida.adversarioMedroso);
    salvarMesa(this.solo);
    if (retomada) this.retomar();
    else this.mostrarAbertura();
  }

  /** O jogo foi fechado no meio desta mesa: volta ao ponto em que ela estava. */
  private retomar() {
    const { mesa } = this;
    const ultima = mesa.historico.at(-1);
    if (!mesa.maoAtual && !ultima) return this.mostrarAbertura();
    this.mao = mesa.maoAtual ?? ultima!.mao;
    this.eventosLidos = this.mao.eventos.length;
    this.jaViAGana();
    this.vazasDestacadas = this.mao.vazas.filter((v) => v.vencedor !== undefined).length;
    this.ultimaJogada = null;
    this.envidoAberto = false;
    this.gloriaExibida = null;
    this.posicoes.clear();
    this.viradasNaTela.clear();
    this.cartasNaMesa = [];
    if (!mesa.maoAtual) {
      // Fechou depois de contar a mão: mostra o resumo dela de novo e segue dali.
      this.ocupado = true;
      for (const p of ultima!.gloria.passos ?? []) if (p.quebrou) this.quebradas.add(p.quebrou);
      this.desenhar();
      this.mostrarResumo(ultima!.gloria);
    } else if (this.mao.terminada) {
      this.ocupado = true;
      this.desenhar();
      this.time.delayedCall(600 * fatorEspera(), () => this.fecharMao());
    } else this.depoisDeDar();
  }

  /** Textura do retrato do adversário desta mesa (chefe ou tipo de mesa). */
  protected chaveRetrato(): string | null {
    return this.retratoDaMesa();
  }
  /** O dono da mesa, mesmo que quem está jogando agora seja um ajudante dele. */
  private retratoDaMesa(): string | null {
    const id = this.corrida.chefeAtual ?? this.corrida.tipoMesa;
    const chave = `retrato-${id}`;
    return this.textures.exists(chave) ? chave : null;
  }

  protected get nomeAdv(): string {
    return this.adv.curto;
  }

  /** A tela girou: refaz o fundo e a mesa nas posições novas, sem perder a partida. */
  protected girar() {
    this.visagens.encerrar();
    this.vidro?.destruir();
    this.L = this.layout();
    this.desenharFundo();
    if (this.mesa && this.mao) this.desenhar();
    if (this.refazerFim) {
      this.fecharPainel();
      this.refazerFim();
    }
  }

  // ---------- Fluxo ----------

  protected proximaMao() {
    // Recolhe as cartas da mão anterior para o monte antes de dar as novas.
    const velhas = this.cartasNaMesa.filter((c) => c.active);
    this.cartasNaMesa = [];
    if (velhas.length) {
      this.ocupado = true;
      for (const c of velhas) {
        this.camada.remove(c);
        this.add.existing(c);
        this.tweens.add({ targets: c, x: this.L.monte.x, y: this.L.monte.y, scale: 0.5, angle: 90, alpha: 0, duration: 320 * fatorEspera(), ease: 'Cubic.easeIn', onComplete: () => c.destroy() });
      }
      this.time.delayedCall(340 * fatorEspera(), () => this.darCartas());
      return;
    }
    this.darCartas();
  }

  protected darCartas() {
    this.mao = this.solo!.darCartas();
    salvarMesa(this.solo!);
    this.mostrarMaoNova(6);
  }

  /** Mostra a mão que acabou de ser dada, com `cartas` saindo do monte. */
  protected mostrarMaoNova(cartas: number) {
    this.eventosLidos = 0;
    this.zerarGana();
    this.ultimaJogada = null;
    this.selecaoTroca = null;
    this.selecaoCauso = null;
    this.vazasDestacadas = 0;
    this.posicoes.clear();
    this.viradasNaTela.clear();
    this.queima = this.mesa.cartaQueimada && { ...this.mesa.cartaQueimada, chamas: null };
    this.permuta = this.mesa.permuta && { ...this.mesa.permuta, dancando: false };
    this.afundada = null;
    this.quebradas.clear();
    this.veu = { p: this.mao.cartaPresa ? 0 : 1, carta: null, g: null, faixa: null };
    this.ocupado = true;
    this.distribuindo = true;
    this.desenhar();
    this.distribuindo = false;
    this.time.delayedCall(TEMPO_DAR * cartas * fatorEspera() + 250, () => {
      this.ocupado = false;
      this.depoisDeDar();
    });
  }

  protected depoisDeDar() {
    this.desenhar();
    if (this.mesa.avisoDaMao) {
      // Assombração mexeu nesta mão: avisa antes de o bot jogar.
      const avisoDaMao = this.mesa.avisoDaMao;
      const aviso = () => avisar(this, avisoDaMao, this.L.yAvisoMao, 2600);
      this.ocupado = true;
      // O par do Baile dança no meio da mesa: o aviso espera ele acabar.
      // Com o Lobisomem, ele espera a lua subir, para não tapar o bicho.
      const lobisomem = this.corrida.chefeDaRegra === 'lobisomem' && !!avisoDaMao.includes('Lua cheia');
      if (this.permuta) this.dancarPar(aviso);
      else if (lobisomem) this.time.delayedCall(700 * fatorEspera(), aviso);
      else aviso();
      this.queimarCarta();
      if (lobisomem) this.visagens.luaCheia(this.L.lua, 1550 * fatorEspera());
      if (this.mao.cartaPresa) this.cairVeu();
      this.desenhar();
      this.time.delayedCall(1600 * fatorEspera(), () => {
        this.ocupado = false;
        this.desenhar();
        this.agendarBot();
      });
      return;
    }
    this.agendarBot();
  }

  /** A carta que o Boitatá levou pega fogo, e a comprada aparece por baixo. */
  private queimarCarta() {
    const { queima } = this;
    if (!queima) return;
    // Trocada pelo Convite, a carta comprada não está na mão: sem fogo.
    if (!this.mao.cartasNaMao(0).includes(queima.entra)) {
      this.queima = null;
      return;
    }
    queima.chamas = new CartaEmChamas(this, queima.sai, this.L.largMinha);
    queima.chamas.queimar(1250 * fatorEspera(), () => {
      this.queima = null;
      this.desenhar();
    });
    tocar('fogo');
    vibrar([30, 60, 30]);
  }

  /** Baile: a carta que você deu e a que recebeu dançam e trocam de lugar. */
  private dancarPar(fim: () => void) {
    const par = this.permuta!;
    const [meu, dele] = [this.posicoes.get(par.recebida), this.posicoes.get(par.dada)];
    const acabar = () => {
      this.permuta = null;
      this.desenhar();
      fim();
    };
    if (!meu || !dele) return acabar();
    par.dancando = true;
    this.visagens.dancar(par.dada, par.recebida, meu, dele, 1500 * fatorEspera(), acabar);
  }

  /** Noiva: o véu cai sobre a carta presa e se abre, ficando a grinalda. */
  private cairVeu() {
    const { veu } = this;
    const mostrar = (p: number) => {
      veu.p = p;
      if (veu.g?.active) desenharVeu(veu.g, this.L.largMinha, p);
      if (veu.faixa?.active) veu.faixa.setVisible(p > 0.75);
    };
    this.visagens.correr(1350 * fatorEspera(), [], mostrar, () => mostrar(1));
  }

  /** Um leitão corre pela mesa a cada vaza perdida e, no sétimo, passa a Porca com a ninhada. */
  private soltarLeitao() {
    const soltos = LEITOES_NO_COMECO + leitoesSoltos(this.mesa.maosDoChefe);
    const { y, de, ate, alt } = this.L.corredor;
    const t = 950 * fatorEspera();
    const leitao = (atraso: number, pulos: number) => this.visagens.atravessar(['leitao'], { y, de: ate, ate: de, alt: alt * 0.62, pulos }, t, atraso);
    if (soltos % LEITOES !== 0) return leitao(0, 7);
    this.visagens.atravessar(['porca'], { y, de: ate, ate: de, alt: alt * 1.7, pulos: 5 }, t * 1.15);
    for (const i of [1, 2, 3]) leitao(i * 0.17 + 0.05, 7 + i);
  }
  private passarMula() {
    const { y, de, ate, alt } = this.L.corredor;
    this.visagens.atravessar(['mula_0', 'mula_1'], { y, de, ate, alt: alt * 1.55, pulos: 4 }, 1000 * fatorEspera());
    tocar('fogo');
  }
  /** Onde está o retrato do chefe agora. */
  protected lugarDoChefe(): { x: number; y: number } {
    return this.L.retrato;
  }

  /** Lance que veio de um toque: só vale na minha vez, senão ele seria feito em nome do adversário. */
  private meuLance(acao: Acao) {
    if (!this.ocupado && this.podeMexer()) this.aplicar(acao);
  }

  protected aplicar(acao: Acao) {
    if (this.mao.terminada) return;
    this.envidoAberto = false;
    this.selecaoTroca = null;
    this.selecaoCauso = null;
    this.solo!.aplicar(acao);
    salvarMesa(this.solo!);
    this.processarEventos();
  }

  protected processarEventos() {
    const novos = this.mao.eventos.slice(this.eventosLidos);
    this.eventosLidos = this.mao.eventos.length;
    this.ultimaJogada = null;
    for (const e of novos) {
      this.reagir(e);
      somDoEvento(e, this.foiMeu(e), this.chaveRetrato());
    }
    const chefeAtual = this.corrida.chefeDaRegra;
    if (chefeAtual === 'porca_dos_sete_leitoes' && novos.some((e) => e.tipo === 'vaza' && e.vencedor === 1)) this.soltarLeitao();
    if (chefeAtual === 'mula_sem_cabeca' && novos.some((e) => e.tipo === 'pontos' && e.jogador === 1)) this.passarMula();
    const ganhou = this.cantoQueSubiuAGana();
    if (this.mao.terminada) {
      this.ocupado = true;
      this.desenhar();
      this.time.delayedCall(1100 * fatorEspera(), () => this.fecharMao());
    } else {
      this.desenhar();
      this.agendarBot();
    }
    if (ganhou) this.comemorarGana(ganhou.texto, ganhou.gana);
  }

  /** Foi este jogador quem fez o lance (ou o lado dele, na vaza)? */
  protected foiMeu(e: Evento): boolean {
    return e.tipo === 'vaza' ? e.vencedor === 0 : 'jogador' in e && e.jogador === 0;
  }

  /** Mão terminada: conta a Glória. */
  protected fecharMao() {
    const antes = this.fama;
    const resumo = this.solo!.encerrarMao();
    salvarMesa(this.solo!);
    this.avisarDaFama(antes);
    void this.animarPontuacao(resumo);
  }

  /** Fama de trucador que a tela mostra: só a mesa solo tem (a dupla e as aulas trocam por 0). */
  protected get fama(): number {
    return this.mesa.fama;
  }

  /** A fama só muda quando a mão fecha: conta na hora, sem segurar a contagem. */
  private avisarDaFama(antes: number) {
    const agora = this.fama;
    if (agora === antes) return;
    const msg = `Sua fama ${agora > antes ? 'subiu' : 'baixou'}: ${agora}/${FAMA_MAXIMA}`;
    this.subir(this.L.avisoFama.x, this.L.avisoFama.y, msg, PALETA.papel, 24);
    // Sem nada para contar, o resumo da mão abre na hora: o aviso fica por cima dele, num canto livre.
    this.subindo.at(-1)?.setDepth(110);
  }

  /** A Glória da mão sem os amuletos, como a conta desta corrida manda. */
  private previaDaGloria(mao: CenaMesa['mao']) {
    return calcularGloria(mao, 0, this.mesa.niveis, !this.corrida.contaEmTeste);
  }

  /** Mão nova: nada subiu ainda. */
  private zerarGana() {
    this.ganaAnterior = 1;
    this.pagouAnterior = 1;
    this.passosAnteriores = new Set();
  }

  /** Voltou no meio da mão: o que já subiu antes de abrir não se comemora de novo. */
  protected jaViAGana() {
    this.zerarGana();
    this.cantoQueSubiuAGana();
  }

  /** Se a Gana da mão subiu desde o último desenho (canto vencido), devolve o que comemorar. */
  protected cantoQueSubiuAGana(): { texto: string; gana: number } | null {
    const g0 = this.previaDaGloria(this.mao);
    if (g0.gana <= this.ganaAnterior) return null;
    this.ganaAnterior = g0.gana;
    // O Pagou para ver só entra no aviso do canto que acabou de ser pago, não no que subir a Gana depois.
    const vezesPagou = g0.pagou?.vezes ?? 1;
    const pagouAgora = vezesPagou > this.pagouAnterior;
    this.pagouAnterior = vezesPagou;
    // O último passo novo que mexeu na Gana diz o motivo; com o Pagou para ver, é o canto pago.
    const passos = g0.passos ?? [];
    const chave = (p: (typeof passos)[number]) => [p.origem, p.nome, p.canto, p.benzedura, p.vaza, p.texto].join('|');
    let motivo: (typeof passos)[number] | undefined;
    passos.forEach((p, i) => {
      if (p.origem === 'pagou' || p.gana === (i > 0 ? passos[i - 1]!.gana : 1) || this.passosAnteriores.has(chave(p))) return;
      if (!pagouAgora || p.origem === 'canto') motivo = p;
    });
    this.passosAnteriores = new Set(passos.map(chave));
    if (this.mao.terminada) return null; // no fim da mão, a contagem animada já mostra tudo
    const texto =
      motivo?.origem === 'canto' && motivo.canto
        ? `${NOME_CONQUISTA[motivo.canto]} ganho!`
        : motivo?.origem === 'benzedura' && motivo.benzedura
          ? `Benzedura de ${NOME_BENZEDURA[motivo.benzedura]}!`
          : `${motivo?.nome ?? 'Gana'}!`;
    if (pagouAgora) return { texto: `${texto.slice(0, -1)}, pagou para ver!`, gana: g0.gana };
    return { texto, gana: g0.gana };
  }

  /** Comemoração quando um canto vencido aumenta o multiplicador da mão. */
  protected comemorarGana(titulo: string, gana: number) {
    const vale = this.corrida.doisMontes ? `Esta mão já soma +${comVirgula(gana - 1)} de Gana ao monte` : `Esta mão agora vale Gana ×${String(gana).replace('.', ',')}`;
    this.subir(this.L.centro, this.L.yGanaSubir, `${titulo}\n${vale}`, PALETA.papel, 32);
    const q = this.quadroNestaMao;
    if (q) {
      q.setScale(1.25);
      this.tweens.add({ targets: q, scale: 1, duration: 450, ease: 'Back.easeOut' });
    }
  }

  protected agendarBot() {
    if (this.mao.terminada || this.mao.quemDecide !== 1) return;
    this.ocupado = true;
    this.desenhar();
    this.time.delayedCall(esperaBot(), () => {
      this.ocupado = false;
      const mesa = this.mesa;
      this.aplicar(
        this.bot(this.solo!.mao, this.solo!.sorteioDoBot(), {
          tentosFaltando: mesa.alvoAdversario - mesa.tentosAdversarioAoVivo,
          progressoDoJogador: mesa.gloria / mesa.metaGloria,
          raiva: mesa.raiva,
          fama: mesa.fama,
          correu: mesa.correuDoUltimoTruco,
        }),
      );
    });
  }

  protected reagir(e: Evento) {
    switch (e.tipo) {
      case 'cantou': {
        this.balao(e.jogador, `${NOME_CANTO[e.canto]}!`, true, e.canto);
        this.cameras.main.shake(140, 0.004);
        break;
      }
      case 'quis':
        this.balao(e.jogador, 'Quero!');
        break;
      case 'nao_quis':
        this.balao(e.jogador, 'Não quero.');
        if (e.jogador === 1 && this.mesa.raiva > 0) {
          this.subir(this.L.retrato.x + (PAISAGEM ? 92 : 150), this.L.retrato.y + 40, `Raiva ${this.mesa.raiva}/${RAIVA_MAXIMA}`, PALETA.coloradoClaro, 22);
        }
        break;
      case 'foi_ao_baralho':
        this.balao(e.jogador, 'Vou ao baralho.');
        break;
      case 'jogou':
        this.ultimaJogada = { jogador: e.jogador, vaza: this.mao.vazas.findIndex((v) => v.cartas[e.jogador] === e.carta) };
        break;
      case 'pontos': {
        this.flutuar(e.jogador, `+${e.pontos} ${NOME_MOTIVO[e.motivo]}`);
        const d = this.disputa(e.motivo);
        if (d) this.mostrarDisputa(e.motivo, d, e.jogador);
        break;
      }
      case 'saci':
        this.ultimaJogada = { jogador: e.jogador, vaza: this.mao.vazas.findIndex((v) => v.cartas[e.jogador] === e.entra) };
        this.balao(e.jogador, `O Saci trocou para ${nomeCarta(e.entra)}!`, true);
        break;
      default:
        break;
    }
  }

  // ---------- Desenho ----------

  protected desenharFundo() {
    this.fundo?.destroy();
    this.fundo = fundoFixo(this, 'mesa').setDepth(-10);
  }

  /** Põe um objeto na camada da mesa, que é refeita a cada desenho. */
  protected por<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.camada.add(o);
    return o;
  }

  protected desenhar() {
    this.camada.removeAll(true);
    const L = this.L;
    const D = PAISAGEM;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => this.por(o);
    const { mesa, mao, corrida } = this;

    this.desenharPlacar();

    // Amuletos (toque para ver o que fazem).
    const ativos = corrida.amuletosAtivos;
    corrida.amuletos.forEach((a, i) => {
      const def = definicao(a.id);
      const pa = this.posAmuleto(i);
      const ficha = add(criarFichaAmuleto(this, pa.x, pa.y, pa.r, def.nome, def.raridade, textoDoEstado(a), a.acabamento));
      if (!ativos.includes(a)) ficha.setAlpha(0.3); // o Domador desligou
      ficha.setInteractive({ useHandCursor: true });
      ficha.on('pointerup', () => this.mostrarAmuleto(i));
    });
    const atalhos = this.atalhosDaMesa();
    const desce = this.desceAmuletos;
    atalhos.forEach((a, i) => {
      const pa = L.atalho(i, atalhos.length);
      // A contagem dos causos vira um selo na ficha.
      const conta = /^(.*) \((\d+)\)$/.exec(a.rotulo);
      add(criarAtalho(this, pa.x, pa.y + desce, conta ? conta[1]! : a.rotulo, a.desenho, a.cor, () => {
        if (!this.painel) a.acao();
      }, ['z', 'x', 'c', 'v', 'g'][i], D ? { letra: 18, largRotulo: 82, selo: conta?.[2] } : { r: Math.min(40, entre(38, 40)), letra: LETRA_MIN, largRotulo: atalhos.length > 4 ? 96 : 104, selo: conta?.[2] }));
    });
    if (mao.nivelTruco > 1) {
      const gv = add(this.add.graphics());
      const [lv, av] = D ? [104, 40] : [132, 48];
      recorte(gv, CORES.colorado, L.vale.x - lv / 2, L.vale.y - av / 2, lv, av);
      contorno(gv, 2, CORES.papel, L.vale.x - lv / 2, L.vale.y - av / 2, lv, av);
      add(texto(this, L.vale.x, L.vale.y, `vale ${mao.nivelTruco}`, D ? 22 : 29, PALETA.papel, { fontStyle: 'bold' }));
    }

    this.cartasNaMesa = [];
    this.cartasDasVazas.clear();
    const novasPosicoes = new Map<Carta, PosicaoCarta>();
    this.desenharAdversario(novasPosicoes);
    this.desenharVazas();
    this.vazasDestacadas = mao.vazas.filter((v) => v.vencedor !== undefined).length;
    this.desenharInfo();
    this.desenharParada();

    // Mão do jogador.
    const vezMinha = !this.ocupado && !this.painel && this.podeMexer();
    const acoes = vezMinha ? this.acoesAgora() : [];
    const podeJogar = new Set(acoes.flatMap((a) => (a.tipo === 'jogar' ? [a.carta] : [])));
    const trocando = this.selecaoTroca ?? this.selecaoCauso?.cartas ?? null;
    const comCauso = !!this.selecaoCauso;
    // Durante a contagem da Glória, a mão sai da frente do placar.
    const minhasAgora = this.gloriaExibida === null ? mao.cartasNaMao(0).filter((c) => !this.quebradas.has(c)) : [];
    // Os botões vêm antes das cartas: com duas linhas deles, em pé, as cartas encolhem.
    const botoes = this.botoesDaMesa(acoes, vezMinha, trocando);
    const duasLinhas = !D && botoes.length > 4;
    const altB = duasLinhas ? Math.min(92, L.em.altBotao) : L.em.altBotao;
    const yB = TELA_A - 24 - L.em.rodape - altB / 2;
    let { largMinha: lm, passoMinha, yMinha } = L;
    if (duasLinhas) {
      const base = yB - altB * 1.5 - 24;
      const alt = base - L.em.topoMao;
      lm = Math.round(Math.min(lm, alt / 1.45));
      passoMinha -= L.largMinha - lm;
      yMinha = base - (lm * 1.45) / 2;
    }
    minhasAgora.forEach((c, i) => {
      const x = L.centroMinha + (i - (minhasAgora.length - 1) / 2) * passoMinha;
      const marcada = trocando?.includes(c) ?? false;
      const y = marcada ? yMinha - 18 : yMinha;
      const queima = this.queima?.entra === c ? this.queima : null;
      queima?.chamas?.por(x, y, lm);
      const permuta = this.permuta?.recebida === c ? this.permuta : null;
      const carta = add(criarCarta(this, queima && !queima.chamas ? queima.sai : (permuta?.dada ?? c), x, y, lm, { escondida: mao.semNumero.has(c), trucoNormal: this.trucoNormal }));
      novasPosicoes.set(c, { x, y, escala: lm / 120, dele: false });
      if (this.distribuindo) this.voarDoMonte(carta, x, y, (mao.mao === 0 ? 2 * i : 2 * i + 1) * TEMPO_DAR);
      if (permuta?.dancando) carta.setVisible(false);
      if (c === mao.cartaPresa) this.porVeu(c, carta, lm);
      else if (c === this.veu.carta && !mao.terminada) {
        this.veu.carta = null;
        this.visagens.puxarVeu({ x, y }, lm, 520 * fatorEspera());
      }
      if (marcada) {
        const borda = add(this.add.graphics());
        contorno(borda, 7, CORES.colorado, x - lm / 2 - 4, y - lm * 0.725 - 4, lm + 8, lm * 1.45 + 8);
        borda.setDepth(1);
        // Com causo, a ordem da escolha importa (Lavadeira, Boiúna): mostra o número.
        if (comCauso && trocando!.length > 1) {
          const n = trocando!.indexOf(c) + 1;
          const sel = add(this.add.graphics()).setDepth(2);
          sel.fillStyle(CORES.colorado).fillCircle(x + lm / 2 - 6, y - lm * 0.725 + 6, 16);
          add(texto(this, x + lm / 2 - 6, y - lm * 0.725 + 6, String(n), 20, PALETA.papel, { fontStyle: 'bold' }).setDepth(3));
        }
      }
      // No computador: a carta sobe com o mouse por cima e as teclas 1, 2 e 3 jogam (ou marcam).
      const tecla = String(i + 1);
      const tocavel = (aoTocar: () => void) => {
        comToque(carta).setInteractive({ useHandCursor: true });
        carta.on('pointerup', aoTocar);
        carta.on('pointerover', (p: Phaser.Input.Pointer) => {
          if (!p.wasTouch && !this.distribuindo) carta.y = y - 14;
        });
        carta.on('pointerout', () => {
          if (!this.distribuindo) carta.y = y;
        });
        atalho(carta, [tecla], aoTocar);
        if (temMouse() && !this.distribuindo) carta.add(seloTecla(this, lm / 2 + 10, -lm * 0.725 - 10, tecla));
      };
      if (trocando && vezMinha) {
        tocavel(() => (comCauso ? this.alternarCarta(c) : this.alternarTroca(c)));
        return;
      }
      const acao: Acao = { tipo: 'jogar', carta: c };
      if (podeJogar.has(c)) tocavel(() => this.meuLance(acao));
    });

    this.posicoes = novasPosicoes;

    // Botões.
    if (D) {
      // Deitada: uma coluna de botões à direita, centralizada na altura.
      const passoB = Math.min(84, 600 / Math.max(1, botoes.length));
      const y0 = TELA_A / 2 - ((botoes.length - 1) * passoB) / 2;
      botoes.forEach((b, i) => add(comToque(criarBotao(this, 1141, y0 + i * passoB, 250, Math.min(72, passoB - 10), b.rotulo, b.cor, b.acao, teclasDaMesa(b.rotulo, i)))));
    } else {
      const colunas = 4;
      const largB = 166;
      // Os de baixo ficam na mesma linha com um ou dois andares: o segundo nasce em cima.
      const linhas = Math.ceil(botoes.length / colunas);
      botoes.forEach((b, i) => {
        const col = i % colunas;
        const lin = Math.floor(i / colunas);
        const noLinha = Math.min(colunas, botoes.length - lin * colunas);
        const x = LARGURA / 2 + (col - (noLinha - 1) / 2) * (largB + 10);
        const y = yB - (linhas - 1 - lin) * (altB + 12);
        const teclas = teclasDaMesa(b.rotulo, i);
        const botao = b.explicado
          ? criarBotaoExplicado(this, x, y, largB, altB, b.explicado[0], b.explicado[1], b.cor, b.acao, teclas)
          : criarBotao(this, x, y, largB, altB, b.rotulo, b.cor, b.acao, teclas);
        add(comToque(botao));
      });
    }
    const colB = D ? { x: 1141, yDica: 40, yEspera: TELA_A / 2, larg: 240 } : { x: LARGURA / 2, yDica: this.lugarDaDica.y, yEspera: L.em.yBotoes, larg: 640 };
    if (trocando && vezMinha) {
      const dica = comCauso ? (CAUSOS[corrida.causos[this.selecaoCauso!.i]!].dica ?? '') : 'Toque nas cartas que quer trocar';
      add(texto(this, D ? colB.x : this.lugarDaDica.x, colB.yDica, dica, D ? 20 : 27, D ? PALETA.cinzaClaro : PALETA.papel, { align: 'center', wordWrap: { width: D ? colB.larg : this.lugarDaDica.larg } }).setOrigin(0.5, D ? 0 : this.dicaAncorada));
    } else if (botoes.length === 0 && !mao.terminada) {
      const aguardando = this.textoDeEspera();
      add(texto(this, colB.x, colB.yEspera, aguardando, D ? 22 : 27, D ? PALETA.cinzaClaro : PALETA.tinta, { fontStyle: D ? 'normal' : 'bold',  align: 'center', wordWrap: { width: colB.larg } }));
    }
  }

  private botoesDaMesa(acoes: Acao[], vezMinha: boolean, trocando: readonly Carta[] | null): BotaoMesa[] {
    const { corrida, mesa, mao } = this;
    const comCauso = !!this.selecaoCauso;
    let botoes: BotaoMesa[];
    if (comCauso && vezMinha) {
      const sel = this.selecaoCauso!;
      const def = CAUSOS[corrida.causos[sel.i]!];
      const pode = corrida.podeUsarCauso(sel.i, this.indicesNaMao(sel.cartas));
      botoes = [
        { rotulo: pode ? 'Usar' : `Escolha ${def.minimo === def.cartas ? def.cartas : `${def.minimo} a ${def.cartas}`}`, cor: pode ? CORES.principal : CORES.neutro, acao: () => this.confirmarCauso() },
        { rotulo: 'Cancelar', cor: CORES.neutro, acao: () => ((this.selecaoCauso = null), this.desenhar()) },
      ];
    } else if (trocando && vezMinha) {
      botoes = [
        {
          rotulo: trocando.length ? `Trocar ${trocando.length}` : `Escolha até ${this.mesa.limiteTroca}`,
          cor: trocando.length ? CORES.principal : CORES.neutro,
          acao: () => this.confirmarTroca(),
        },
        { rotulo: 'Cancelar', cor: CORES.neutro, acao: () => this.cancelarTroca() },
      ];
    } else {
      botoes = acoes
        .filter((a) => a.tipo !== 'jogar')
        .map((a) => ({
          ...this.rotuloBotao(a),
          acao:
            a.tipo === 'ir_ao_baralho' ? () => this.irAoBaralho(a) : () => this.meuLance(a),
        }));
      // Os envidos ficam juntos num botão só quando é você quem começa o canto.
      const ehEnvido = (a: Acao) => a.tipo === 'cantar' && a.canto.includes('envido');
      const envidos = acoes.filter(ehEnvido);
      if (mao.pendente === null && envidos.length > 1) {
        if (this.envidoAberto) {
          botoes = botoes.filter((_, i) => ehEnvido(acoes.filter((a) => a.tipo !== 'jogar')[i]!));
          botoes.push({ rotulo: 'Voltar', cor: CORES.neutro, acao: () => ((this.envidoAberto = false), this.desenhar()) });
        } else {
          const lista = acoes.filter((a) => a.tipo !== 'jogar');
          const primeiro = lista.findIndex(ehEnvido);
          botoes = botoes.filter((_, i) => !ehEnvido(lista[i]!));
          botoes.splice(primeiro, 0, { rotulo: 'Envido…', cor: CORES.neutro, acao: () => ((this.envidoAberto = true), this.desenhar()) });
        }
      }
      if (vezMinha && mao.pendente === null && mesa.podeTrocar() && !this.envidoAberto) {
        const gratis = mesa.trocasGratis > 0;
        botoes.unshift({ rotulo: gratis ? `Mate (${mesa.mates} +1 grátis)` : `Mate (${mesa.mates})`, explicado: ['Mate', gratis ? `${mesa.mates} +1 grátis` : `restam ${mesa.mates}`], cor: CORES.apoio, acao: () => this.iniciarTroca() });
      }
    }
    return this.ajustarBotoes(botoes, vezMinha);
  }

  /** Placar da mesa: adversário, pila, Glória e tentos dele. */
  protected desenharPlacar() {
    const D = PAISAGEM;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => this.por(o);
    const { mesa, mao, corrida } = this;
    const tentosAdv = mesa.maoAtual === mao ? mesa.tentosAdversarioAoVivo : mesa.tentosAdversario;
    const cab = this.L.em.cab;
    const g = this.fundoDoPlacar();
    const tTitulo = add(texto(this, D ? 20 : 29, D ? 32 : cab.yTit, `Pago ${corrida.pago}  ·  ${this.adv.o}`, D ? 22 : 33, PALETA.papel, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    if (!D) caber(tTitulo, LARGURA - 336);
    // Pila como moeda.
    const pila = D ? { x: 34, y: 82 } : { x: LARGURA - 266, y: cab.yTit };
    moeda(g, pila.x, pila.y, D ? 14 : 17);
    add(texto(this, pila.x + (D ? 22 : 27), pila.y, String(corrida.pila), D ? 26 : 37, PALETA.papel, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    this.botaoMenu();
    // Prévia da Glória desta mão (antes dos amuletos, que contam no fim).
    let previa = '';
    this.quadroNestaMao = null;
    if (mesa.maoAtual === mao && this.gloriaExibida === null) {
      const g0 = this.previaDaGloria(mao);
      if (g0.gloria > 0 && !corrida.doisMontes) previa = `+${g0.gloria} nesta mão`;
      this.quadroNestaMao = add(this.criarQuadroNestaMao(g0.lastro, g0.tentos, g0.gana));
    }
    if (corrida.doisMontes) previa = this.textoDosMontes();
    const gloria = this.gloriaExibida ?? mesa.gloria;
    const hud = D
      ? { x0: 20, x1: 280, yG: 136, yBarra: 152, altBarra: 18, yPrevia: 186, yT: 222, yPips: 254 }
      : { x0: 29, x1: LARGURA - 29, yG: cab.yGloria, yBarra: cab.yBarra, altBarra: cab.altBarra, yPrevia: cab.yGloria, yT: cab.yTentos, yPips: cab.yTentos };
    // Corrida de teste com a conta nova da Glória: o rótulo avisa.
    const tGloria = add(texto(this, hud.x0, hud.yG, corrida.contaNova ? 'Glória nova' : 'Glória', D ? 22 : 28, D ? PALETA.cinzaClaro : PALETA.papel).setOrigin(0, 0.5));
    const xPrevia = D ? hud.x0 : hud.x0 + tGloria.width + 18;
    const tPrevia = previa ? add(texto(this, xPrevia, hud.yPrevia, previa, LETRA_MIN, PALETA.papel).setOrigin(0, 0.5)) : null;
    const tMeta = add(texto(this, hud.x1, hud.yG, `${gloria} / ${mesa.metaGloria}`, D ? 26 : 40, PALETA.papel, { fontStyle: 'bold' }).setOrigin(1, 0.5));
    // Dois montes passa longe das contas de sempre: a meta e os montes encolhem em vez de bater.
    if (tPrevia && corrida.doisMontes) {
      caber(tMeta, hud.x1 - hud.x0 - tGloria.width - 14);
      caber(tPrevia, D ? hud.x1 - hud.x0 : hud.x1 - tMeta.displayWidth - 16 - xPrevia);
    }
    desenharBarra(g, hud.x0, hud.yBarra, hud.x1 - hud.x0, hud.altBarra, gloria / mesa.metaGloria, CORES.colorado);
    // Tentos do adversário como marcas: cada grão de milho cheio é um tento dele.
    const tTentos = add(texto(this, hud.x0, hud.yT, `Tentos ${this.adv.do}`, D ? 20 : 26, D ? PALETA.cinzaClaro : PALETA.papel).setOrigin(0, 0.5));
    const alvo = mesa.alvoAdversario;
    const passo = D ? Math.min(22, 250 / alvo) : Math.min(30, 340 / alvo);
    if (!D) caber(tTentos, hud.x1 - hud.x0 - alvo * passo - 14);
    for (let i = 0; i < alvo; i++) {
      const x = D ? hud.x0 + 9 + i * passo : hud.x1 - 9 - (alvo - 1 - i) * passo;
      const r = D ? 9 : entre(11, 12);
      tento(g, x, hud.yPips, r, i < tentosAdv);
    }
  }

  /** Em pé, o placar tem o seu próprio bloco escuro, com um filete embaixo. Devolve onde desenhar. */
  protected fundoDoPlacar(): Phaser.GameObjects.Graphics {
    const g = this.por(this.add.graphics());
    if (!PAISAGEM) {
      const { fim } = this.L.em.cab;
      g.fillStyle(CORES.tinta).fillRect(0, 0, LARGURA, fim);
      g.fillStyle(CORES.campo).fillRect(0, fim, LARGURA, 5);
    }
    return g;
  }

  protected botaoMenu() {
    const b = PAISAGEM
      ? criarBotao(this, 228, 82, 108, 60, 'Menu', CORES.neutro, () => this.abrirMenu())
      : criarBotao(this, LARGURA - 99, this.L.em.cab.yTit, 142, TOQUE_MIN, 'Menu', CORES.neutro, () => this.abrirMenu());
    this.por(b);
  }

  // ---------- Dois montes (conta em teste) ----------

  /** "Montes: 120 × 4,5". A Gana multiplica por pelo menos 1, e é isso que aparece. */
  private textoDosMontes(): string {
    const m = (this.gloriaExibida !== null && this.montesExibidos) || this.mesa.montes;
    return `Montes: ${m.lastro} × ${comVirgula(Math.max(1, m.gana))}`;
  }

  /** Com truco em jogo, quanto da Gana vai embora se você perder a mão. */
  private desenharParada() {
    const { mesa, mao, corrida, L } = this;
    if (!corrida.doisMontes || mesa.maoAtual !== mao || mao.terminada || this.gloriaExibida !== null) return;
    const p = mao.pendente;
    // Truco dele esperando resposta: mostra quanto passaria a valer se você quiser.
    const seQuiser = p?.tipo === 'truco' && p.cantou === 1;
    const gana = mesa.montes.gana + this.previaDaGloria(mao).gana - 1;
    const perde = gana * parteDaParada(seQuiser ? p.nivel : mao.nivelTruco);
    if (perde < 0.005) return;
    const t = texto(this, 0, 0, `${seQuiser ? 'Se quiser:' : 'Parada:'}\n−${comVirgula(perde)} de Gana\nse perder`, PAISAGEM ? 18 : LETRA_MIN, PALETA.papel, { fontStyle: 'bold', align: 'center' });
    const [l, a] = PAISAGEM ? [124, 72] : [164, 96];
    caber(t, l - 8);
    const g = this.add.graphics();
    recorte(g, CORES.colorado, -l / 2, -a / 2, l, a);
    contorno(g, 2, CORES.papel, -l / 2, -a / 2, l, a);
    this.por(this.add.container(L.parada.x, L.parada.y, [g, t]));
  }

  /**
   * Fim da conta: as caixas da mão dão lugar aos montes da mesa, que rolam de antes para
   * depois, com o aviso da parada se ela levou Gana.
   */
  private async mostrarMontes(
    placar: Phaser.GameObjects.Container,
    conta: NonNullable<ResumoGloria['montes']>,
    caixas: { lastro: Phaser.GameObjects.Text; gana: Phaser.GameObjects.Text },
  ) {
    const { antes, depois, perdida } = conta;
    const D = PAISAGEM;
    const rolar = (t: Phaser.GameObjects.Text, de: number, ate: number, fmt: (v: number) => string) => {
      const por = (v: number) => {
        t.setText(fmt(v));
        caber(t, 176);
      };
      por(de);
      this.tweens.addCounter({
        from: de,
        to: ate,
        delay: this.acelerar ? 0 : 450 * fatorEspera(),
        duration: this.acelerar ? 80 : 700 * fatorEspera(),
        ease: 'Cubic.easeOut',
        onUpdate: (tw) => por(tw.getValue() ?? ate),
        onComplete: () => por(ate),
      });
    };
    rolar(caixas.lastro, antes.lastro, depois.lastro, (v) => String(Math.round(v)));
    rolar(caixas.gana, Math.max(1, antes.gana), Math.max(1, depois.gana), comVirgula);
    // Um tique por ponto, no compasso dos números, com o mesmo atraso deles.
    const maior = Math.max(Math.abs(depois.lastro - antes.lastro), Math.abs(depois.gana - antes.gana));
    this.tiquesDaConta(this.acelerar ? 80 : 700 * fatorEspera(), this.acelerar ? 1 : Math.min(8, Math.ceil(maior)), this.acelerar ? 0 : 450 * fatorEspera());
    if (perdida > 0) {
      const t = texto(this, 0, 0, `Parada perdida:${D ? '\n' : ' '}−${comVirgula(perdida)} de Gana`, D ? 19 : 24, PALETA.papel, { fontStyle: 'bold', align: 'center' });
      const larg = D ? 240 : t.width + 40;
      const alt = t.height + 14;
      caber(t, larg - 12);
      const g = this.add.graphics();
      recorte(g, CORES.colorado, -larg / 2, -alt / 2, larg, alt);
      contorno(g, 3, CORES.papel, -larg / 2, -alt / 2, larg, alt);
      placar.add(this.add.container(D ? 1141 : LARGURA / 2, D ? 634 : TELA_A - 288, [g, t]));
    }
    await this.esperar(1500);
  }

  /** A Glória da mesa caiu: o número aparece quieto, sem estouro. */
  private async mostrarQueda(gloria: number) {
    const t = texto(this, 0, -16, `−${-gloria}`, 72, PALETA.coloradoClaro, { fontStyle: 'bold' });
    const sub = texto(this, 0, 40, 'de Glória', 26, PALETA.papel);
    const larg = Math.max(260, t.width + 60);
    const g = this.add.graphics();
    recorte(g, CORES.tinta, -larg / 2, -68, larg, 136);
    contorno(g, 4, CORES.colorado, -larg / 2, -68, larg, 136);
    const cont = this.add.container(this.L.total.x, this.L.total.y, [g, t, sub]).setDepth(89);
    await this.esperar(1300);
    cont.destroy();
  }

  /** Onde fica o amuleto `i`, contando os atalhos que dividem a linha com eles. */
  protected posAmuleto(i: number): { x: number; y: number; r: number } {
    return this.L.amuleto(i, this.corrida.amuletos.length, this.atalhosDaMesa().length);
  }

  /** Em pé, a dica de escolher cartas cresce para cima (1) ou fica centrada no lugar dela (0,5). */
  protected get dicaAncorada(): number {
    return 1;
  }

  /** Atalhos redondos da mesa. */
  protected atalhosDaMesa(): AtalhoMesa[] {
    const { corrida } = this;
    const chefe = corrida.chefeAtual;
    // Consulta rápida: força das cartas, histórico e regra do chefe.
    // Atalhos redondos, com legenda pequena.
    const atalhos: AtalhoMesa[] = [
      { rotulo: 'Cartas', desenho: 'cartas', cor: CORES.neutro, acao: () => this.mostrarForcaDasCartas() },
      { rotulo: 'Histórico', desenho: 'lista', cor: CORES.neutro, acao: () => this.mostrarHistorico() },
    ];
    if (chefe) atalhos.push({ rotulo: 'Regra', desenho: 'aviso', cor: CORES.colorado, acao: () => this.mostrarRegraDoChefe() });
    if (corrida.causos.length) {
      atalhos.push({ rotulo: `Causos (${corrida.causos.length})`, desenho: 'causo', cor: CORES.neutro, acao: () => this.mostrarCausos() });
    }
    atalhos.push(...this.atalhosExtras());
    return atalhos;
  }

  protected atalhosExtras(): AtalhoMesa[] {
    return [];
  }
  /** O jogador pode jogar, cantar ou mexer nas próprias cartas agora. */
  protected podeMexer(): boolean {
    return !this.mao.terminada && this.mao.quemDecide === 0;
  }
  protected acoesAgora(): Acao[] {
    return this.mao.acoesValidas();
  }
  /** Última chance de mudar os botões de jogada antes de desenhá-los. */
  protected ajustarBotoes(botoes: BotaoMesa[], _vezMinha: boolean): BotaoMesa[] {
    return botoes;
  }
  protected textoDeEspera(): string {
    return this.mao.quemDecide === 1 ? `${this.adv.o} está pensando...` : 'Toque numa carta para jogar';
  }
  protected irAoBaralho(a: Acao) {
    const { nivelTruco } = this.mao;
    if (!config.confirmarBaralho) return this.meuLance(a);
    confirmar(this, `Ir ao baralho? ${this.adv.o} leva ${nivelTruco} tento${nivelTruco > 1 ? 's' : ''}.`, 'Ir ao baralho', () => this.meuLance(a));
  }

  /** Cartas, retrato e raiva do adversário. */
  protected desenharAdversario(novasPosicoes: Map<Carta, PosicaoCarta>) {
    const { L, mao, corrida } = this;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => this.por(o);
    // Cartas do adversário (o Rádio de Pilha mostra a primeira).
    const dele = mao.cartasNaMao(1);
    const revelada = corrida.revelaCarta ? mao.cartasIniciais[1][0] : undefined;
    const espiadas = corrida.cartasEspiadas(mao);
    // Monte: algumas cartas de costas, levemente desalinhadas.
    for (let k = 0; k < 3; k++) add(criarVerso(this, L.monte.x - k * 2, L.monte.y - k * 3, L.largMonte).setAngle(k * 3 - 3));
    dele.forEach((c, i) => {
      const x = L.centroDele + (i - (dele.length - 1) / 2) * L.passoDele;
      const naDanca = c === this.permuta?.dada;
      const carta = add(!naDanca && (c === revelada || espiadas.includes(c)) ? criarCarta(this, c, x, L.yDele, L.largDele, { trucoNormal: this.trucoNormal }) : criarVerso(this, x, L.yDele, L.largDele));
      novasPosicoes.set(c, { x, y: L.yDele, escala: L.largDele / 120, dele: true });
      if (naDanca && this.permuta!.dancando) carta.setVisible(false);
      if (this.distribuindo) this.voarDoMonte(carta, x, L.yDele, (mao.mao === 1 ? 2 * i : 2 * i + 1) * TEMPO_DAR);
    });
    const retrato = this.chaveRetrato();
    const lado = L.tamRetrato;
    if (retrato) add(this.add.image(L.retrato.x, L.retrato.y, retrato).setDisplaySize(lado, lado));
    if (PAISAGEM) {
      add(texto(this, L.retrato.x, L.retrato.y + 64, this.nomeAdv, 19, PALETA.papel, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 4 }));
      if (mao.mao === 1) add(texto(this, L.retrato.x - 14, L.retrato.y + 88, 'é mão', 18, PALETA.papel));
      this.desenharRaiva(L.retrato.x + 92, L.retrato.y);
      this.desenharFama(L.fama.x, L.fama.y);
      return;
    }
    // Em pé, o nome, a Raiva e a Fama vão em coluna ao lado do retrato.
    const x = L.retrato.x + lado / 2 + 16;
    const nome = add(texto(this, x, L.retrato.y - 42, this.nomeAdv, 29, PALETA.papel, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 5 }).setOrigin(0, 0.5));
    caber(nome, L.centroDele - L.passoDele - L.largDele / 2 - x - 10);
    this.desenharRaiva(x, L.retrato.y - 6, true);
    this.desenharFama(x, L.fama.y, true);
    if (mao.mao === 1) add(texto(this, x, L.retrato.y + (this.fama ? 56 : 26), 'é mão', LETRA_MIN, PALETA.papel, { stroke: PALETA.tinta, strokeThickness: 4 }).setOrigin(0, 0.5));
  }

  /** Fama de trucador: um balão de fala por ponto (o pago está falando). Sem fama, nada aparece. */
  protected desenharFama(xf: number, y: number, emLinha = false) {
    const fama = this.fama;
    if (!fama) return;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => this.por(o);
    const rotulo = add(texto(this, xf, emLinha ? y : y - 14, 'Fama', emLinha ? 26 : 18, PALETA.papel, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 4 }));
    if (emLinha) rotulo.setOrigin(0, 0.5);
    for (let k = 0; k < FAMA_MAXIMA; k++) {
      const pip = add(this.add.graphics());
      const px = emLinha ? xf + rotulo.width + 18 + k * 24 : xf + (k - (FAMA_MAXIMA - 1) / 2) * 20;
      const py = emLinha ? y - 1 : y + 12;
      const balao = [[-8, -9], [8, -9], [8, 4], [0, 4], [-7, 11], [-5, 4], [-8, 4]].map(([dx, dy]) => ({ x: px + dx!, y: py + dy! }));
      pip.fillStyle(k < fama ? CORES.papel : CORES.cinza).fillPoints(vetores(balao), true);
      pip.lineStyle(2, CORES.tinta).strokePoints(vetores(balao), true);
    }
  }

  /** Raiva: sobe quando ele corre dos seus cantos, desce quando ele quer. */
  protected desenharRaiva(xr: number, y: number, emLinha = false) {
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => this.por(o);
    const raiva = this.mesa.raiva;
    const cor = raiva ? PALETA.coloradoClaro : PALETA.cinzaClaro;
    const rotulo = add(texto(this, xr, emLinha ? y : y - 14, 'Raiva', emLinha ? 26 : PAISAGEM ? 18 : LETRA_MIN, cor, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 4 }));
    if (emLinha) rotulo.setOrigin(0, 0.5);
    for (let k = 0; k < RAIVA_MAXIMA; k++) {
      const pip = add(this.add.graphics());
      const px = emLinha ? xr + rotulo.width + 18 + k * 22 : xr + (k - (RAIVA_MAXIMA - 1) / 2) * 20;
      const py = emLinha ? y : y + 12;
      // Uma língua de fogo por ponto de raiva.
      const chama = [[0, -11], [6, -2], [6, 5], [0, 10], [-6, 5], [-5, -2]].map(([dx, dy]) => ({ x: px + dx!, y: py + dy! }));
      pip.fillStyle(k < raiva ? CORES.colorado : CORES.cinza).fillPoints(vetores(chama), true);
    }
  }

  /** A Noiva da Serra pegou carona nesta carta: uma faixa diz que ela ainda não pode sair. */
  private faixaDaCarona(larg: number): Phaser.GameObjects.Container {
    const alt = Math.round(larg * 0.19);
    const g = this.add.graphics();
    g.fillStyle(CORES.papel).fillRect(-larg / 2, -alt / 2, larg, alt);
    g.lineStyle(2, CORES.colorado).strokeRect(-larg / 2, -alt / 2, larg, alt);
    return this.add.container(0, larg * 0.3, [g, texto(this, 0, 0, 'carona', Math.round(alt * 0.72), PALETA.tinta, { fontStyle: 'bold' })]);
  }

  private porVeu(c: Carta, carta: Phaser.GameObjects.Container, larg: number) {
    const { veu } = this;
    veu.carta = c;
    veu.g = this.add.graphics();
    veu.faixa = this.faixaDaCarona(larg).setVisible(veu.p > 0.75);
    desenharVeu(veu.g, larg, veu.p);
    carta.add([veu.g, veu.faixa]);
  }

  /** Cartas do adversário que estão viradas na mesa (Fantasma Tropeiro), menos as que um amuleto ou causo já mostrou. */
  protected cartasViradas(): readonly Carta[] {
    const { mao, corrida } = this;
    const revelada = corrida.revelaCarta ? mao.cartasIniciais[1][0] : undefined;
    const espiadas = corrida.cartasEspiadas(mao);
    return mao.cartasViradas.filter((c) => c !== revelada && !espiadas.includes(c));
  }

  /** Desenha uma carta de vaza: de costas se está virada, e virando se acabou de ser revelada. */
  protected cartaDaVaza(c: Carta, x: number, y: number, larg: number): Phaser.GameObjects.Container {
    if (this.cartasViradas().includes(c)) {
      if (!this.viradasNaTela.has(c)) this.visagens.neblina({ x, y }, larg, 1000 * fatorEspera());
      this.viradasNaTela.add(c);
      return this.por(criarVerso(this, x, y, larg));
    }
    const carta = this.por(criarCarta(this, c, x, y, larg, { trucoNormal: this.trucoNormal }));
    this.cartasDasVazas.set(c, carta);
    if (c === this.afundada || c === this.revelando || this.quebradas.has(c)) carta.setVisible(false);
    const revelou = this.viradasNaTela.delete(c);
    if (revelou) this.visagens.neblina({ x, y }, larg, 700 * fatorEspera());
    this.animacao.desvirar(c, carta, revelou);
    return carta;
  }
  private viradasNaTela = new Set<Carta>();

  /** Em pé, os textos da mão sobem quando a Noiva está de carona: a grinalda passa da borda da carta. */
  protected get folgaDaGrinalda(): number {
    return !PAISAGEM && this.mao.cartaPresa ? 24 : 0;
  }

  /** O que o chefe fez nesta mão ou, com a Porca, quantos leitões já estão soltos. */
  protected avisoDoChefe(): string | null {
    const { mesa, mao, corrida } = this;
    if (corrida.chefeDaRegra === 'porca_dos_sete_leitoes') {
      return `Leitões soltos: ${(LEITOES_NO_COMECO + leitoesSoltos(mesa.maosDoChefe)) % LEITOES} de ${LEITOES}`;
    }
    const aviso = mesa.maoAtual === mao ? mesa.avisoDaMao : null;
    // Em pé o vão é curto, e a faixa "carona" já diz qual é a carta: o aviso da Noiva cabe em uma linha.
    return aviso && !PAISAGEM ? aviso.replace(/ no seu [^:]*: só sai/, ': a carta só sai') : aviso;
  }

  /** Vazas na mesa. */
  protected desenharVazas() {
    const { L, mao } = this;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => this.por(o);
    mao.vazas.forEach((vaza, i) => {
      const x = L.xVaza(i);
      const lv = L.largVaza;
      const av = lv * 1.45;
      for (const j of [1, 0] as Jogador[]) {
        const c = vaza.cartas[j];
        if (!c) continue;
        const y = j === 1 ? L.yVazaDele : L.yVazaMinha;
        const resolvida = vaza.vencedor !== undefined;
        const nova = this.animacao.destacando(vaza, resolvida && i >= this.vazasDestacadas);
        const venceu = resolvida && vaza.vencedor === j;
        if (venceu) {
          // Moldura colorada na carta que levou a vaza.
          const brilho = add(this.add.graphics());
          contorno(brilho, 8, CORES.colorado, x - lv / 2 - 4, y - av / 2 - 4, lv + 8, av + 8);
          if (nova) {
            brilho.setAlpha(0);
            this.animacao.destacar(brilho, { alpha: 1 }, { delay: 300, duration: 250 });
          }
        }
        const carta = this.cartaDaVaza(c, x, y, lv);
        this.cartasNaMesa.push(carta);
        const alvoAlfa = resolvida && !venceu ? (vaza.vencedor === null ? 0.85 : 0.5) : 1;
        const jogada = this.ultimaJogada;
        if (jogada?.jogador === j && jogada.vaza === i) {
          // A carta sai de onde estava (na mão ou com o adversário) e desliza até a vaza.
          const origem = this.posicoes.get(c) ?? { x, y: j === 1 ? L.yDele : L.yMinha, escala: j === 1 ? 0.7 : 1.4, dele: j === 1 };
          this.voarParaVaza(jogada, c, carta, origem, { x, y }, j === 0, j === 1 ? -8 : 8);
        }
        if (nova && alvoAlfa < 1) {
          this.animacao.destacar(carta, { alpha: alvoAlfa }, { delay: 350, duration: 300 });
        } else carta.setAlpha(alvoAlfa);
        if (nova && venceu) {
          this.animacao.destacar(carta, { scale: 1.12 }, { delay: 300, duration: 160, yoyo: true, ease: 'Quad.easeOut' });
        }
      }
      if (vaza.vencedor !== undefined) {
        const marca = vaza.vencedor === null ? 'parda' : vaza.vencedor === 0 ? this.textos.vazaSua : this.adv.do;
        const cor = vaza.vencedor === 0 ? PALETA.papel : vaza.vencedor === 1 ? PALETA.coloradoClaro : PALETA.cinzaClaro;
        const rotulo = add(texto(this, x, L.yRotuloVaza, marca, PAISAGEM ? 20 : 26, cor, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 4 }));
        // Em pé as vazas são vizinhas: um nome comprido de chefe não cabe.
        if (!PAISAGEM && rotulo.width > 140) rotulo.setText('perdida');
        if (this.animacao.destacando(vaza, false)) {
          rotulo.setScale(0);
          this.animacao.destacar(rotulo, { scale: 1 }, { delay: 350, duration: 220, ease: 'Back.easeOut' });
        }
      }
    });
  }

  /** A carta jogada desliza até a vaza: a do Fantasma flutua, e a que a Teiniaguá escondia se revela no caminho. */
  protected voarParaVaza(jogada: object, c: Carta, carta: Phaser.GameObjects.Container, origem: PosicaoCarta, ate: { x: number; y: number }, minha: boolean, angulo = 0) {
    const revela = minha && this.mao.semNumero.has(c);
    const saiu = this.animacao.voar(jogada, carta, origem, ate, angulo, this.viradasNaTela.has(c));
    if (!saiu || !revela) return;
    this.revelando = c;
    carta.setVisible(false);
    this.visagens.revelar(c, origem, ate, this.L.largVaza, 640, () => {
      this.revelando = null;
      this.cartasDasVazas.get(c)?.setVisible(true);
    });
    this.visagens.pedra(this.lugarDoChefe(), 46, 620);
    this.visagens.pedra(ate, this.L.largVaza * 0.62, 1050, 0.4);
  }

  /** Deitada, uma segunda linha de amuletos empurra os atalhos e o envido para baixo. */
  protected get desceAmuletos(): number {
    const n = this.corrida.amuletos.length;
    return PAISAGEM && n > 7 ? (Math.ceil(n / 7) - 1) * 46 : 0;
  }

  /** Em pé, onde fica a dica de escolher cartas, no lugar da linha do envido. */
  protected get lugarDaDica(): { x: number; y: number; larg: number } {
    return { x: LARGURA / 2, y: this.L.info.y, larg: 660 };
  }

  /** Os pontos de envido ou flor do jogador e o aviso desta mão. */
  protected desenharInfo() {
    if (this.queima || this.permuta) return; // os pontos já são os da mão com a carta nova
    const { L, mao, corrida } = this;
    const D = PAISAGEM;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => this.por(o);
    const escondida = corrida.escondeCartas;
    let info = mao.temFlorDe(0) ? `Você tem flor (${mao.pontosFlorDe(0)})` : mao.semEnvido ? 'Sem envido' : `Seu envido: ${mao.pontosEnvidoDe(0)}`;
    if (escondida) info = mao.temFlorDe(0) ? 'Você tem flor (?)' : mao.semEnvido ? 'Sem envido' : 'Seu envido: ?';
    if (!escondida && temTrinca(mao.cartasIniciais[0])) info += '  ·  trinca';
    const revelado = corrida.revelaEnvido && !mao.semEnvido ? `${this.adv.curto}: ${mao.temFlorDe(1) ? `flor ${mao.pontosFlorDe(1)}` : `envido ${mao.pontosEnvidoDe(1)}`}` : null;
    // Em pé, a dica da troca (ou do causo) aparece no lugar destas linhas.
    const trocandoAgora = !D && !!(this.selecaoTroca ?? this.selecaoCauso) && this.podeMexer();
    const aviso = this.avisoDoChefe();
    const pi = L.info;
    if (D) {
      // Deitada, na coluna da esquerda, longe das cartas.
      const partes = [info, ...(revelado ? [revelado.replace(': envido ', ': ')] : []), ...(mao.mao === 0 ? ['você é mão'] : [])];
      // Com duas linhas de amuletos, o texto desce: o "você é mão" sobe para a primeira linha, ou bate na Gana.
      if (this.desceAmuletos && mao.mao === 0) partes.splice(0, partes.length, `${info}  ·  você é mão`, ...partes.slice(1, -1));
      add(texto(this, pi.x, pi.y + this.desceAmuletos, partes.join('\n'), 21, PALETA.cinzaClaro, { lineSpacing: 4, wordWrap: { width: pi.larg } }).setOrigin(pi.origem, 0));
      // Uma coluna estreita à direita das vazas: embaixo das cartas do adversário não há vão.
      if (aviso) add(texto(this, 948, L.yAviso, aviso, 18, PALETA.coloradoClaro, { fontStyle: 'bold', align: 'center', wordWrap: { width: 126 } }));
      return;
    }
    if (trocandoAgora) return;
    // Em pé, até duas linhas empilhadas logo acima das cartas.
    const resto = [info, ...(revelado ? [revelado.replace(': envido ', ': ')] : [])];
    const linhas: { t: string; forte: boolean; cor: string }[] = [];
    if (aviso) {
      linhas.push({ t: [...(mao.mao === 0 ? ['Você é mão'] : []), ...resto].join('  ·  '), forte: false, cor: PALETA.papel });
      linhas.push({ t: aviso, forte: true, cor: PALETA.coloradoClaro });
    } else {
      if (mao.mao === 0) linhas.push({ t: 'Você é mão', forte: true, cor: PALETA.papel });
      linhas.push({ t: resto.join('  ·  '), forte: false, cor: PALETA.papel });
    }
    let y = pi.y - this.folgaDaGrinalda;
    for (const l of linhas.reverse()) {
      const t = add(texto(this, pi.x, y, l.t, 27, l.cor, { fontStyle: l.forte ? 'bold' : 'normal', stroke: PALETA.tinta, strokeThickness: 4, align: 'center' }).setOrigin(0.5, 1));
      // Encolhe até a letra mínima; o que ainda não couber quebra.
      if (t.width > pi.larg) t.setFontSize(Math.max(LETRA_MIN, Math.floor((27 * pi.larg) / t.width)));
      if (t.width > pi.larg + 8) t.setWordWrapWidth(pi.larg);
      y -= t.height - 2;
    }
  }

  /** Quadro fixo à esquerda da mesa: quanto a mão em andamento já vale para você. */
  protected criarQuadroNestaMao(_lastro: number, _tentos: number, gana: number): Phaser.GameObjects.Container {
    // Medalhão da Gana da mão: quanto a Glória desta mão vai ser multiplicada
    // (em Dois montes ela não multiplica a mão: é quanto a mão soma ao monte).
    const cont = this.add.container(this.L.gana.x, this.L.gana.y);
    const turbinada = gana > 1;
    const g = this.add.graphics();
    const r = this.L.rGana;
    const k = r / 54;
    marcaDeFogo(g, 0, 0, r, turbinada ? CORES.colorado : CORES.tintaClara);
    cont.add(g);
    cont.add(texto(this, 0, -26 * k, 'Gana', PAISAGEM ? 18 : 27, PALETA.papel));
    const valor = this.corrida.doisMontes ? `+${comVirgula(gana - 1)}` : `×${String(gana).replace('.', ',')}`;
    const t = texto(this, 0, 10 * k, valor, Math.round((turbinada ? 38 : 32) * (PAISAGEM ? 1 : 1.4)), PALETA.papel, { fontStyle: 'bold' });
    caber(t, 2 * r - 20);
    cont.add(t);
    cont.setSize(2 * r, 2 * r);
    return cont;
  }


  protected rotuloBotao(a: Acao): { rotulo: string; cor: number } {
    switch (a.tipo) {
      case 'cantar':
        return {
          rotulo: NOME_CANTO[a.canto],
          cor: a.canto.includes('flor') ? COR_FLOR : ['truco', 'retruco', 'vale_quatro'].includes(a.canto) ? CORES.colorado : CORES.neutro,
        };
      case 'quero':
        return { rotulo: 'Quero', cor: CORES.apoio };
      case 'nao_quero':
        return { rotulo: 'Não quero', cor: CORES.neutro };
      case 'ir_ao_baralho':
        return { rotulo: 'Ir ao baralho', cor: CORES.neutro };
      default:
        return { rotulo: '', cor: 0 };
    }
  }

  // ---------- Causos ----------

  protected indicesNaMao(cartas: readonly Carta[]): number[] {
    const naMao = this.mao.cartasNaMao(0);
    return cartas.map((c) => naMao.indexOf(c));
  }

  /** Lista dos causos do jogador, com os botões de usar e de descartar cada um. */
  protected mostrarCausos() {
    const c = this.corrida;
    const n = c.causos.length;
    if (!n) return;
    // Cada causo ocupa a altura do seu texto, com o botão logo abaixo.
    const blocos = c.causos.map((id) => {
      const def = CAUSOS[id];
      const nome = texto(this, 190, 0, def.nome, 25, PALETA.tinta, { fontStyle: 'bold', wordWrap: { width: 470 } }).setOrigin(0, 0);
      const desc = texto(this, 190, 0, def.descricao, LETRA_MIN, PALETA.tinta, { wordWrap: { width: 470 } }).setOrigin(0, 0);
      const altBloco = Math.max(210, 20 + nome.height + 8 + desc.height + 86);
      return { nome, desc, altBloco: altBloco + 24 };
    });
    const alt = 190 + blocos.reduce((t, b) => t + b.altBloco + 20, 0);
    const { cont, topo } = this.abrir(alt);
    cont.add(cabecalho(this, LARGURA / 2, topo + 56, 'Seus causos', 38, PALETA.tinta));
    let yBloco = topo + 100;
    c.causos.forEach((id, i) => {
      const def = CAUSOS[id];
      const { nome, desc, altBloco } = blocos[i]!;
      const y = yBloco;
      yBloco += altBloco + 20;
      const g = this.add.graphics();
      recorte(g, CORES.papelSombra, 50, y, LARGURA - 100, altBloco);
      cont.add(g);
      cont.add(criarFichaCauso(this, 120, y + 80, 84, def.nome));
      cont.add(nome.setY(y + 20));
      cont.add(desc.setY(y + 28 + nome.height));
      let rotulo: string;
      let pode: boolean;
      if (def.uso === 'mao') {
        pode = c.podeCausoDeMao && this.podeMexer() && !this.ocupado;
        rotulo = pode ? 'Escolher cartas' : 'Só no começo da mão';
      } else {
        pode = c.podeUsarCauso(i) && !this.ocupado;
        rotulo = pode ? 'Usar' : 'Agora não dá';
      }
      cont.add(
        criarBotao(this, 235, y + altBloco - 52, 310, TOQUE_MIN, rotulo, pode ? CORES.principal : CORES.apagado, () => {
          if (!pode) return;
          this.fecharPainel();
          if (def.uso === 'mao') {
            this.selecaoTroca = null;
            this.selecaoCauso = { i, cartas: [] };
            this.desenhar();
            return;
          }
          this.usarCauso(i, []);
        }),
      );
      const podeDescartar = c.podeDescartarCauso(i) && !this.ocupado;
      cont.add(
        criarBotao(this, 530, y + altBloco - 52, 220, TOQUE_MIN, 'Descartar', podeDescartar ? CORES.neutro : CORES.apagado, () => {
          if (podeDescartar) this.perguntarDescarte(i);
        }),
      );
    });
    cont.add(
      criarBotao(this, LARGURA / 2, topo + alt - 52, 240, TOQUE_MIN, 'Fechar', CORES.neutro, () => {
        this.fecharPainel();
        this.desenhar();
      }),
    );
  }

  protected alternarCarta(c: Carta) {
    const sel = this.selecaoCauso;
    if (!sel) return;
    const def = CAUSOS[this.corrida.causos[sel.i]!];
    const k = sel.cartas.indexOf(c);
    if (k >= 0) sel.cartas.splice(k, 1);
    else if (sel.cartas.length < def.cartas) sel.cartas.push(c);
    this.desenhar();
  }

  protected confirmarCauso() {
    const sel = this.selecaoCauso;
    if (!sel) return;
    const indices = this.indicesNaMao(sel.cartas);
    if (!this.corrida.podeUsarCauso(sel.i, indices)) {
      const id = this.corrida.causos[sel.i];
      if (id && sel.cartas.length >= CAUSOS[id].minimo) avisar(this, porQueNaoServe(id));
      return;
    }
    this.selecaoCauso = null;
    this.usarCauso(sel.i, indices);
  }

  protected usarCauso(i: number, indices: number[]) {
    const def = CAUSOS[this.corrida.causos[i]!];
    const resultado = this.solo!.usarCauso(i, indices);
    salvarMesa(this.solo!);
    avisar(this, `${def.nome}: ${resultado}`);
    this.desenhar();
  }

  private perguntarDescarte(i: number) {
    this.fecharPainel();
    this.painel = confirmar(
      this,
      `Descartar ${CAUSOS[this.corrida.causos[i]!].nome}? Você não ganha nada em troca.`,
      'Descartar',
      () => {
        this.fecharPainel();
        this.selecaoCauso = null;
        // A mão pode ter acabado enquanto a pergunta estava aberta.
        if (this.corrida.podeDescartarCauso(i) && !this.ocupado) this.descartarCauso(i);
        else {
          avisar(this, 'Agora não dá para descartar.');
          this.desenhar();
        }
      },
      () => this.mostrarCausos(),
    );
  }

  protected descartarCauso(i: number) {
    const resultado = this.solo!.descartarCauso(i);
    salvarMesa(this.solo!);
    avisar(this, resultado);
    this.desenhar();
  }

  // ---------- Mates ----------

  protected iniciarTroca() {
    this.selecaoCauso = null;
    this.selecaoTroca = [];
    this.desenhar();
  }
  protected cancelarTroca() {
    this.selecaoTroca = null;
    this.desenhar();
  }
  protected alternarTroca(c: Carta) {
    const sel = this.selecaoTroca;
    if (!sel) return;
    const i = sel.indexOf(c);
    if (i >= 0) sel.splice(i, 1);
    else if (sel.length < this.mesa.limiteTroca) sel.push(c);
    this.desenhar();
  }
  protected confirmarTroca() {
    const sel = this.selecaoTroca;
    if (!sel || sel.length === 0) return;
    const gratis = sel.length === 1 && this.mesa.trocasGratis > 0;
    this.solo!.trocarCartas(sel);
    salvarMesa(this.solo!);
    this.selecaoTroca = null;
    this.balao(0, gratis ? 'A vela do Negrinho trouxe carta nova!' : 'Um mate e cartas novas!');
    this.desenhar();
  }

  // ---------- Efeitos ----------

  /** Carta que sai do monte e vai para o lugar dela, girando. */
  protected voarDoMonte(carta: Phaser.GameObjects.Container, x: number, y: number, atraso: number) {
    tocar('dar', { atraso: atraso * fatorEspera() });
    const escala = carta.scale;
    carta.setPosition(this.L.monte.x, this.L.monte.y).setScale(0.45).setAngle(-30).setAlpha(0);
    this.tweens.add({
      targets: carta,
      x,
      y,
      scale: escala,
      angle: 0,
      alpha: 1,
      delay: atraso * fatorEspera(),
      duration: 260 * fatorEspera(),
      ease: 'Cubic.easeOut',
    });
  }

  protected balao(j: Jogador, fala: string, grande = false, canto?: Canto, onde: { x: number; y: number } = { x: this.L.centro, y: this.L.yBalao[j] }) {
    // Fala nova no mesmo lugar tira a anterior, para os balões não se encavalarem.
    const lugarDaFala = `${Math.round(onde.x)},${Math.round(onde.y)}`;
    this.baloes.get(lugarDaFala)?.destroy();
    const t = texto(this, 0, 0, fala, grande ? 40 : 32, PALETA.tinta, { fontStyle: 'bold' });
    const larg = t.width + 48;
    const alt = t.height + 24;
    // A borda diz o tipo do canto: vermelho truco, azul envido, verde flor.
    const borda = !canto ? CORES.tinta : canto.includes('envido') ? CORES.tinta : canto.includes('flor') ? COR_FLOR : CORES.colorado;
    const g = this.add.graphics();
    // Ponta do balão apontando para quem falou.
    const py = j === 1 ? -alt / 2 : alt / 2;
    const dir = j === 1 ? -1 : 1;
    recorte(g, CORES.tinta, -larg / 2 + 4, -alt / 2 + 6, larg, alt);
    g.fillStyle(CORES.papel).fillTriangle(-16, py, 16, py, 0, py + dir * 22);
    g.lineStyle(4, borda).lineBetween(-16, py, 0, py + dir * 22).lineBetween(16, py, 0, py + dir * 22);
    recorte(g, CORES.papel, -larg / 2, -alt / 2, larg, alt);
    contorno(g, 4, borda, -larg / 2, -alt / 2, larg, alt);
    g.fillStyle(CORES.papel).fillRect(-14, py - (j === 1 ? -1 : 3), 28, 4);
    // Não deixa o balão de quem senta no canto sair da tela.
    const x = Phaser.Math.Clamp(onde.x, larg / 2 + 8, TELA_L - larg / 2 - 8);
    const cont = this.add.container(x, onde.y, [g, t]).setDepth(50).setScale(0.6);
    this.baloes.set(lugarDaFala, cont);
    this.tweens.add({ targets: cont, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: cont, alpha: 0, delay: 1400, duration: 300, onComplete: () => cont.destroy() });
  }

  /** Envido ou flor querido: os pontos de cada um, para mostrar quem tinha quanto. */
  protected disputa(motivo: MotivoPontos): [number, number] | null {
    const mao = this.mao;
    if (motivo === 'envido') return [mao.pontosEnvidoDe(0), mao.pontosEnvidoDe(1)];
    if (motivo === 'flor_contra_flor' || motivo === 'contraflor') return [mao.pontosFlorDe(0), mao.pontosFlorDe(1)];
    return null;
  }

  protected textos = { maoSua: 'Mão sua!', vazaSua: 'sua', campeao: 'Você venceu', perde: 'tentos e você perde' };

  /** Como o placar chama cada lado. */
  protected get nos(): string {
    return 'Você';
  }
  protected get eles(): string {
    return this.adv.curto;
  }
  protected textoDoEmpate(vencedor: Jogador): string {
    return vencedor === 0 ? 'empate: leva você, que é mão' : `empate: leva ${this.adv.o}, que é mão`;
  }

  /** Faixa no meio da mesa: "Envido · Você 28 × 31 Peão", com quem levou em destaque. */
  protected mostrarDisputa(motivo: MotivoPontos, [meu, dele]: [number, number], vencedor: Jogador) {
    const ehFlor = motivo !== 'envido';
    const cor = ehFlor ? COR_FLOR : CORES.tinta;
    const titulo = ehFlor ? 'Flor' : 'Envido';
    const empate = meu === dele ? this.textoDoEmpate(vencedor) : '';
    const yP = empate ? 0 : 14;
    const tTitulo = texto(this, 0, yP - 44, titulo, LETRA_MIN, PALETA.cinza, { fontStyle: 'bold' });
    const tPlacar = texto(this, 0, yP, `${this.nos} ${meu}  ×  ${dele} ${this.eles}`, 38, PALETA.tinta, { fontStyle: 'bold' });
    const tEmpate = texto(this, 0, 42, empate, LETRA_MIN, PALETA.cinza);
    const larg = Math.max(tPlacar.width, tEmpate.width) + 64;
    const alt = empate ? 150 : 116;
    const g = this.add.graphics();
    recorte(g, CORES.tinta, -larg / 2 + 4, -alt / 2 + 6, larg, alt);
    recorte(g, CORES.papel, -larg / 2, -alt / 2, larg, alt);
    contorno(g, 4, cor, -larg / 2, -alt / 2, larg, alt);
    // Sublinha os pontos de quem levou.
    const meio = tPlacar.width / 2;
    g.lineStyle(4, vencedor === 0 ? CORES.campo : CORES.colorado);
    if (vencedor === 0) g.lineBetween(-meio, yP + 24, -meio + tPlacar.width * 0.42, yP + 24);
    else g.lineBetween(meio - tPlacar.width * 0.42, yP + 24, meio, yP + 24);
    const y = (this.L.yBalao[0] + this.L.yBalao[1]) / 2;
    const cont = this.add.container(this.L.centro, y, [g, tTitulo, tPlacar, tEmpate]).setDepth(55).setScale(0.6);
    this.tweens.add({ targets: cont, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.tweens.add({ targets: cont, alpha: 0, delay: 2600 * fatorEspera(), duration: 300, onComplete: () => cont.destroy() });
  }

  protected flutuar(j: Jogador, msg: string) {
    const y = this.L.yFlutuar[j];
    const t = texto(this, this.L.centro, y, msg, 30, j === 0 ? PALETA.papel : PALETA.coloradoClaro, {
      fontStyle: 'bold',
      stroke: PALETA.tinta,
      strokeThickness: 5,
    }).setDepth(60);
    this.tweens.add({ targets: t, y: y - 60, alpha: 0, delay: 900, duration: 900, onComplete: () => t.destroy() });
  }

  // ---------- Painéis ----------

  protected abrir(alt: number, folgaTopo = 0) {
    this.fecharPainel();
    const p = abrirPainel(this, alt, undefined, folgaTopo);
    this.painel = p.cont;
    return p;
  }

  protected fecharPainel() {
    this.painel?.destroy();
    this.painel = null;
  }

  protected mostrarAbertura() {
    const { corrida, mesa } = this;
    const chefe = corrida.chefeAtual;
    if (chefe) tocar('chefe');
    // Textos que mudam de tamanho (regra do chefe, "Texto maior") medidos antes de montar o painel.
    const tRegra = chefe ? texto(this, LARGURA / 2, 0, regraDoChefe(corrida, chefe), 24, PALETA.coloradoEscuro, { fontStyle: 'bold', align: 'center', wordWrap: { width: LARGURA - 180 } }) : null;
    const tRaiva = texto(this, LARGURA / 2, 0, 'Cada vez que corre do seu canto, fica mais brabo e passa a querer com jogo pior. Quando quer, desabafa.', LETRA_MIN, PALETA.cinza, {
      
      align: 'center',
      wordWrap: { width: LARGURA - 160 },
    });
    const altRegra = tRegra ? Math.max(88, tRegra.height + 28) : 0;
    const yRaiva = 350 + (tRegra ? altRegra + 24 : 0) + tRaiva.height / 2;
    const tFama = this.fama
      ? texto(this, LARGURA / 2, 0, `Você tem fama de trucador (${this.fama} de ${FAMA_MAXIMA}): ele acredita menos no seu truco, paga mais para ver e retruca mais.`, LETRA_MIN, PALETA.tinta, {
          fontStyle: 'bold',
          align: 'center',
          wordWrap: { width: LARGURA - 160 },
        })
      : null;
    const yFama = yRaiva + tRaiva.height / 2 + 16 + (tFama ? tFama.height / 2 : 0);
    const fimDaFama = tFama ? yFama + tFama.height / 2 : yRaiva + tRaiva.height / 2;
    // Dois montes: a conta em teste é explicada na primeira mesa da corrida.
    const tMontes =
      corrida.doisMontes && corrida.pago === 1 && corrida.tipoMesa === 'peao'
        ? texto(this, LARGURA / 2, 0, 'Conta em teste, Dois montes: o Lastro e a Gana se juntam a mesa toda, e a Glória é um vezes o outro. Perdeu a mão com truco querido, 1/5 da Gana do monte vai embora por nível.', LETRA_MIN, PALETA.tinta, {
            fontStyle: 'bold',
            align: 'center',
            wordWrap: { width: LARGURA - 160 },
          })
        : null;
    const yMontes = fimDaFama + 20 + (tMontes ? tMontes.height / 2 : 0);
    const fimDoTexto = tMontes ? yMontes + tMontes.height / 2 : fimDaFama;
    const alt = Math.max(chefe ? 640 : 560, fimDoTexto + 140);
    const { cont, topo } = this.abrir(alt, 90);
    const frase = chefe ? CHEFES[chefe].nemesis : undefined;
    const estilo = chefe
      ? frase
        ? `Seu nêmesis. ${frase}.`
        : CHEFES[chefe].assombracao
        ? 'Assombração: o chefe do pago'
        : 'Patrão: o chefe do pago'
      : corrida.tipoMesa === 'peao'
        ? 'Canta só com jogo bom e quase não blefa'
        : corrida.tipoMesa === 'capataz'
          ? 'Blefa bastante e sobe o truco fácil'
          : 'Joga bem e blefa na hora certa';
    const retrato = this.chaveRetrato();
    if (retrato) cont.add(this.add.image(LARGURA / 2, topo - 10, retrato).setDisplaySize(170, 170));
    cont.add(texto(this, LARGURA / 2, topo + 96, `Pago ${corrida.pago} de ${TOTAL_PAGOS}`, LETRA_MIN, PALETA.cinza, { fontStyle: 'bold' }));
    cont.add(cabecalho(this, LARGURA / 2, topo + 142, chefe ? CHEFES[chefe].nome : `Mesa ${nomesDoAdversario(corrida).do}`, chefe && CHEFES[chefe].nome.length > 23 ? 44 : 50, PALETA.tinta));
    const tEstilo = texto(this, LARGURA / 2, topo + 192, estilo, LETRA_MIN, frase ? PALETA.coloradoEscuro : PALETA.cinza, frase ? { fontStyle: 'bold' } : {});
    caber(tEstilo, LARGURA - 120);
    cont.add(tEstilo);
    // Meta e limite em dois selos, no lugar da frase comprida.
    const ys = topo + 280;
    cont.add(criarSelo(this, LARGURA / 2 - 157, ys, 308, 'gloria', String(mesa.metaGloria), 'Glória para vencer', PALETA.tinta, LETRA_MIN));
    cont.add(criarSelo(this, LARGURA / 2 + 157, ys, 308, 'tentos', String(mesa.alvoAdversario), this.textos.perde, PALETA.coloradoEscuro, LETRA_MIN));
    if (tRegra) {
      const y0 = topo + 350;
      const g = this.add.graphics();
      desenharQuadro(g, 70, y0, LARGURA - 140, altRegra, CORES.colorado);
      cont.add(g);
      cont.add(tRegra.setY(y0 + altRegra / 2));
    }
    cont.add(tRaiva.setY(topo + yRaiva));
    if (tFama) cont.add(tFama.setY(topo + yFama));
    if (tMontes) cont.add(tMontes.setY(topo + yMontes));
    const yb = topo + alt - 82;
    const sentar = () => {
      this.fecharPainel();
      this.proximaMao();
    };
    cont.add(criarBotao(this, LARGURA / 2, yb, 300, 86, 'Sentar à mesa', CORES.principal, sentar));
  }

  // ---------- Menu ----------

  /** Para o relógio da cena: o adversário não joga com um painel aberto. */
  protected pausar(sim: boolean) {
    this.time.paused = sim;
  }

  /** Pausa o relógio da cena (o adversário não joga) enquanto o menu está aberto. */
  protected abrirMenu() {
    if (this.painel) return;
    this.pausar(true);
    const voltar = () => {
      this.pausar(false);
      if (this.mao) this.desenhar();
    };
    const itens: ItemMenu[] = [
      { rotulo: 'Continuar', cor: CORES.principal, acao: voltar },
      { rotulo: 'Lista de cartas', acao: () => { this.pausar(false); this.mostrarForcaDasCartas(); } },
      { rotulo: 'Como jogar', acao: () => mostrarComoJogar(this, () => this.abrirMenuDepois()) },
      { rotulo: 'Configurações', acao: () => mostrarConfiguracoes(this, () => this.abrirMenuDepois()) },
      itemReportarBug(this, () => this.abrirMenuDepois()),
    ];
    if (config.ferramentasDeTeste && !this.corrida.emDupla) itens.push({ rotulo: 'Ferramentas de teste', acao: () => this.mostrarFerramentas() });
    itens.push(...this.itensDoMenu(voltar), this.itemDeSair());
    mostrarListaDeBotoes(this, 'Menu', itens);
  }

  /** O que só um modo de jogo tem no menu. */
  protected itensDoMenu(_voltar: () => void): ItemMenu[] {
    // A corrida já se salva a cada lance: voltar ao início não a apaga.
    // Solta o relógio antes de sair: o Phaser não faz isso, e a próxima mesa começaria parada.
    return [{ rotulo: 'Voltar ao início', acao: () => (this.pausar(false), this.scene.start('inicio')) }];
  }
  protected itemDeSair(): ItemMenu {
    return {
      rotulo: 'Abandonar corrida',
      discreto: true,
      acao: () =>
        confirmar(this, 'Abandonar esta corrida? Ela não poderá ser continuada.', 'Abandonar', () => {
          registrarCorrida(this.corrida, 'abandonada');
          apagarCorrida();
          this.pausar(false);
          this.scene.start('inicio');
        }, () => this.abrirMenuDepois()),
    };
  }

  protected abrirMenuDepois() {
    this.pausar(false);
    this.abrirMenu();
  }

  /** Atalhos para testar: só aparecem com o "Modo de teste" ligado, que fica escondido. */
  protected mostrarFerramentas() {
    const c = this.corrida;
    // O nêmesis tem botão próprio: aqui só os chefes de pago.
    const ids: IdChefe[] = [...PATROES, ...ASSOMBRACOES];
    const nemesisAqui = c.nemesis?.pago === c.pago ? c.nemesis.id : null;
    const chefeDoPago = c.chefes[c.pago - 1]!;
    const recomecar = () => {
      this.pausar(false);
      salvarCorrida(c);
      this.scene.restart({ corrida: c });
    };
    mostrarListaDeBotoes(
      this,
      'Ferramentas de teste',
      [
        {
          rotulo: '+20 pila',
          acao: () => {
            this.solo!.ganharPila(20);
            salvarMesa(this.solo!);
            this.abrirMenuDepois();
          },
        },
        {
          rotulo: 'Vencer esta mesa agora',
          cor: CORES.principal,
          acao: () => {
            this.pausar(false);
            this.mesa.gloria = Math.max(this.mesa.gloria, this.mesa.metaGloria);
            this.fimDaMesa();
          },
        },
        {
          rotulo: 'Perder esta mesa agora',
          cor: CORES.colorado,
          acao: () => {
            this.pausar(false);
            this.mesa.tentosAdversario = this.mesa.alvoAdversario;
            this.fimDaMesa();
          },
        },
        {
          rotulo: `Chefe do pago: ${CHEFES[chefeDoPago].nome} (trocar)`,
          acao: () => {
            c.chefes[c.pago - 1] = ids[(ids.indexOf(chefeDoPago) + 1) % ids.length]!;
            if (c.tipoMesa === 'patrao') recomecar();
            else this.abrirMenuDepois();
          },
        },
        {
          rotulo: nemesisAqui ? `Nêmesis: ${CHEFES[nemesisAqui].nome} (trocar)` : 'Ir para o nêmesis neste pago',
          acao: () => {
            const id = nemesisAqui ? NEMESES[(NEMESES.indexOf(nemesisAqui) + 1) % NEMESES.length]! : escolherNemesis(c);
            c.nemesis = { id, pago: c.pago };
            c.mesaIndice = 1;
            recomecar();
          },
        },
        {
          rotulo: 'Ir para a mesa do Patrão',
          acao: () => {
            c.mesaIndice = 2;
            recomecar();
          },
        },
        {
          rotulo: `Avançar para o pago ${Math.min(TOTAL_PAGOS, c.pago + 1)}`,
          acao: () => {
            c.pago = Math.min(TOTAL_PAGOS, c.pago + 1);
            recomecar();
          },
        },
        { rotulo: 'Voltar', cor: CORES.neutro, acao: () => this.abrirMenuDepois() },
      ],
      'Para testar mais rápido. Desligue em Configurações.',
    );
  }

  /** Nas aulas de truco, as cartas e a lista não mostram os números da corrida. */
  protected get trucoNormal(): boolean {
    return false;
  }

  /** Tabela de força, com a mão do jogador destacada e avisos do que muda nesta mesa. */
  protected mostrarForcaDasCartas(depois?: () => void) {
    this.pausar(true);
    const notas: string[] = [];
    if (this.corrida.amuletosAtivos.some((a) => a.id === 'ferradura_torta')) notas.push('Ferradura Torta: os 4 empatam com os 3.');
    if (this.corrida.amuletosAtivos.some((a) => a.id === 'sete_irmaos')) notas.push('Sete Irmãos: seus 7 de copas e de paus ficam logo acima do 3.');
    if (this.corrida.amuletosAtivos.some((a) => a.id === 'cola_de_sapateiro')) notas.push('Cola de Sapateiro: sua carta empata com a um degrau acima.');
    if (this.mesa.avisoDaMao?.includes('Lua cheia')) notas.push('Lua cheia: nesta mão a ordem está invertida!');
    if (this.corrida.chefeDaRegra === 'juiz_de_paz') notas.push('Juiz de Paz: a parda é dele.');
    const minhas = this.mao.cartasNaMao(0).filter((c) => !this.mao.semNumero.has(c));
    this.painel = this.add.container(0, 0); // marca que há painel aberto
    mostrarOrdemDasCartas(this, minhas, notas, () => {
      this.painel?.destroy();
      this.painel = null;
      this.pausar(false);
      this.desenhar();
      depois?.();
    }, this.trucoNormal);
  }

  protected quemFoi(e: Evento & { jogador: Jogador }): string {
    return e.jogador === 0 ? 'Você' : this.adv.curto;
  }

  /** Linhas do histórico de uma mão, em ordem. `atual` diz se é a mão em jogo (cartas viradas ficam escondidas). */
  protected linhasDaMao(mao: LeituraDaMao, atual: boolean): string[] {
    const quem = (e: Evento & { jogador: Jogador }) => this.quemFoi(e);
    const linhas: string[] = [];
    const poncho = this.corrida.amuletosAtivos.some((a) => a.id === 'poncho_velho');
    const viradas = atual ? this.cartasViradas() : [];
    // Mão que já acabou: mostra o que cada um tinha, para conferir as jogadas do adversário.
    if (mao.terminada) {
      linhas.push(`Você tinha: ${mao.cartasIniciais[0].map(nomeCarta).join(', ')}`);
      linhas.push(`${this.adv.curto} tinha: ${mao.cartasIniciais[1].map(nomeCarta).join(', ')}`);
      linhas.push(`${mao.mao === 0 ? 'Você era' : `${this.adv.curto} era`} mão.`);
      linhas.push('');
    }
    for (const e of mao.eventos) {
      if (e.tipo === 'cantou') linhas.push(`${quem(e)}: ${NOME_CANTO[e.canto]}!`);
      else if (e.tipo === 'quis') linhas.push(`${quem(e)}: Quero.`);
      else if (e.tipo === 'nao_quis') linhas.push(`${quem(e)}: Não quero.`);
      else if (e.tipo === 'foi_ao_baralho') linhas.push(`${quem(e)} foi ao baralho.`);
      else if (e.tipo === 'jogou') linhas.push(`${quem(e)} jogou ${viradas.includes(e.carta) ? 'uma carta virada' : nomeCarta(e.carta)}.`);
      else if (e.tipo === 'saci') linhas.push(`  O Saci trocou ${nomeCarta(e.sai)} por ${nomeCarta(e.entra)}.`);
      else if (e.tipo === 'vaza') linhas.push(`  ${e.indice + 1}ª vaza: ${e.vencedor === null ? 'parda' : e.vencedor === 0 ? this.textos.vazaSua : this.adv.do}`);
      else if (e.tipo === 'pontos') {
        // Poncho Velho: o "não quero" rende só metade (arredondada para baixo) ao adversário.
        const naoQuero = ['truco_nao_querido', 'envido_nao_querido', 'contraflor_nao_querida'].includes(e.motivo);
        if (poncho && e.jogador === 1 && naoQuero) {
          const leva = e.pontos - Math.ceil(e.pontos / 2);
          linhas.push(`  ${quem(e)} +${leva} (${NOME_MOTIVO[e.motivo]}: eram ${e.pontos}, o Poncho Velho cortou pela metade)`);
        } else {
          const d = atual ? this.disputa(e.motivo) : null;
          const placar = d ? `, ${this.nos} ${d[0]} × ${d[1]} ${this.eles}` : '';
          linhas.push(`  ${quem(e)} +${e.pontos} (${NOME_MOTIVO[e.motivo]}${placar})`);
        }
      }
    }
    return linhas;
  }

  /** O que aconteceu nas mãos desta mesa, em ordem. Abre na mão atual; as setas voltam às anteriores. */
  protected mostrarHistorico(indice?: number) {
    const maos: LeituraDaMao[] = this.mesa.historico.map((h) => h.mao);
    if (this.mao && !maos.includes(this.mao)) maos.push(this.mao);
    const i = Math.max(0, Math.min(maos.length - 1, indice ?? maos.length - 1));
    const mao = maos[i];
    const linhas = mao ? this.linhasDaMao(mao, mao === this.mao) : [];
    const { cont, topo } = this.abrir(1000);
    const titulo = maos.length > 1 ? `Histórico · mão ${i + 1} de ${maos.length}` : 'Histórico da mão';
    cont.add(cabecalho(this, LARGURA / 2, topo + 60, titulo, maos.length > 1 ? 34 : 40, PALETA.tinta));
    const ultimas = linhas.slice(-24);
    cont.add(
      texto(this, 70, topo + 120, ultimas.join('\n') || 'Nada ainda.', LETRA_MIN, PALETA.tinta, { lineSpacing: 4, wordWrap: { width: LARGURA - 140 } }).setOrigin(0, 0),
    );
    const y = topo + 920;
    if (i > 0) cont.add(criarBotao(this, 130, y, 190, TOQUE_MIN, '◀ Anterior', CORES.neutro, () => this.mostrarHistorico(i - 1)));
    if (i < maos.length - 1) cont.add(criarBotao(this, LARGURA - 130, y, 190, TOQUE_MIN, 'Próxima ▶', CORES.neutro, () => this.mostrarHistorico(i + 1)));
    cont.add(
      criarBotao(this, LARGURA / 2, y, 200, TOQUE_MIN, 'Fechar', CORES.neutro, () => {
        this.fecharPainel();
        this.desenhar();
      }),
    );
  }

  protected mostrarRegraDoChefe() {
    const chefe = this.corrida.chefeAtual;
    if (!chefe) return;
    const frase = CHEFES[chefe].nemesis;
    // O nêmesis ganha uma linha a mais, com o que ouviu falar.
    const extra = frase ? 60 : 0;
    const { cont, topo } = this.abrir(400 + extra);
    cont.add(cabecalho(this, LARGURA / 2, topo + 80, CHEFES[chefe].nome, 42, PALETA.tinta));
    if (frase) cont.add(texto(this, LARGURA / 2, topo + 134, `Seu nêmesis. ${frase}.`, 22, PALETA.tinta, { fontStyle: 'bold' }));
    cont.add(texto(this, LARGURA / 2, topo + 180 + extra, regraDoChefe(this.corrida, chefe), 28, PALETA.coloradoEscuro, { fontStyle: 'bold', align: 'center', wordWrap: { width: 560 } }));
    cont.add(
      criarBotao(this, LARGURA / 2, topo + 320 + extra, 240, TOQUE_MIN, 'Fechar', CORES.neutro, () => {
        this.fecharPainel();
        this.desenhar();
      }),
    );
  }

  protected mostrarAmuleto(i: number) {
    const a = this.corrida.amuletos[i];
    if (!a || this.painel) return;
    const def = definicao(a.id);
    // A descrição pode ter várias linhas: o painel cresce com ela.
    const desc = texto(this, LARGURA / 2, 0, descricaoAmuleto(def.descricao, a.acabamento), 26, PALETA.tinta, { align: 'center', wordWrap: { width: 560 } }).setOrigin(0.5, 0);
    const alt = Math.max(420, 230 + desc.height + 130);
    const { cont, topo } = this.abrir(alt);
    cont.add(criarFichaAmuleto(this, LARGURA / 2, topo + 70, 36, def.nome, def.raridade, '', a.acabamento));
    cont.add(cabecalho(this, LARGURA / 2, topo + 145, def.nome, 38, PALETA.tinta));
    cont.add(texto(this, LARGURA / 2, topo + 188, rotuloAmuleto(def.raridade, a.acabamento), 22, PALETA.cinza));
    cont.add(desc.setY(topo + 222));
    cont.add(
      criarBotao(this, LARGURA / 2, topo + alt - 66, 240, TOQUE_MIN, 'Fechar', CORES.neutro, () => {
        this.fecharPainel();
        this.desenhar();
      }),
    );
  }

  // ---------- Pontuação animada ----------

  protected esperar(ms: number): Promise<void> {
    return new Promise((ok) => this.time.delayedCall(this.acelerar ? Math.min(ms, 90) : ms * fatorEspera(), ok));
  }

  /** Texto que sobe e some, para mostrar de onde veio cada ponto. */
  protected subir(x: number, y: number, msg: string, cor: string, tamanho = 30) {
    const t = texto(this, x, y, msg, tamanho, cor, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 6, align: 'center', wordWrap: { width: 600 } }).setDepth(90);
    // Se outra mensagem ainda está no mesmo lugar, esta sai logo abaixo dela.
    this.subindo = this.subindo.filter((o) => o.active);
    // (Mede pelo tamanho final: as outras ainda podem estar crescendo.)
    const caixa = (o: Phaser.GameObjects.Text) => new Phaser.Geom.Rectangle(o.x - o.width / 2, o.y - o.height / 2, o.width, o.height);
    for (let tentativa = 0; tentativa < 6; tentativa++) {
      const bate = this.subindo.find((o) => Phaser.Geom.Rectangle.Overlaps(caixa(o), caixa(t)));
      if (!bate) break;
      t.y = bate.y + bate.height / 2 + t.height / 2 + 4;
    }
    y = t.y;
    this.subindo.push(t);
    t.setScale(0.5);
    this.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, delay: this.acelerar ? 150 : 750 * fatorEspera(), duration: 450, onComplete: () => t.destroy() });
  }

  /** Brilho rápido em volta de algo que pontuou. */
  protected brilhar(x: number, y: number, larg: number, alt: number, redondo = false) {
    const g = this.add.graphics().setDepth(85);
    if (redondo) g.lineStyle(7, CORES.papel).strokeCircle(x, y, larg / 2);
    else contorno(g, 7, CORES.papel, x - larg / 2, y - alt / 2, larg, alt);
    this.tweens.add({ targets: g, alpha: 0, delay: 250, duration: 500, onComplete: () => g.destroy() });
  }

  /** Grão de milho (para a contagem). */
  protected criarFicha(cor: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics().setDepth(92);
    const grao = (r: number) => [[-6, 8], [-9, 2], [-8, -5], [-3, -11], [3, -11], [8, -5], [9, 2], [6, 8], [0, 11]].map(([x, y]) => ({ x: x! * r, y: y! * r }));
    g.fillStyle(CORES.tinta).fillPoints(vetores(grao(1.35)), true);
    g.fillStyle(cor).fillPoints(vetores(grao(1)), true);
    return g;
  }

  /**
   * Fichas voando em arco de `de` até `para`, uma atrás da outra. A caixa de destino
   * pisca a cada chegada. Devolve em quantos ms a última chega.
   */
  protected fichas(de: { x: number; y: number }, para: { x: number; y: number }, n: number, cor: number): number {
    const rapido = this.acelerar;
    const dur = rapido ? 140 : 520 * fatorEspera();
    const intervalo = rapido ? 15 : 55 * fatorEspera();
    for (let k = 0; k < n; k++) {
      const f = this.criarFicha(cor);
      const x0 = de.x + Phaser.Math.Between(-30, 30);
      const y0 = de.y + Phaser.Math.Between(-30, 30);
      const x2 = para.x + Phaser.Math.Between(-14, 14);
      const y2 = para.y + Phaser.Math.Between(-8, 8);
      // Ponto de controle do arco: para o lado e para cima.
      const cx = (x0 + x2) / 2 + Phaser.Math.Between(-140, 140);
      const cy = Math.min(y0, y2) - Phaser.Math.Between(60, 160);
      f.setPosition(x0, y0).setScale(0.2);
      this.tweens.addCounter({
        from: 0,
        to: 1,
        delay: k * intervalo,
        duration: dur,
        ease: 'Sine.easeIn',
        onUpdate: (tw) => {
          const t = tw.getValue() ?? 1;
          const u = 1 - t;
          f.setPosition(u * u * x0 + 2 * u * t * cx + t * t * x2, u * u * y0 + 2 * u * t * cy + t * t * y2);
          f.setScale(t < 0.2 ? 0.2 + t * 5 : 1 - (t - 0.2) * 0.35);
          f.setAngle(t * 540);
        },
        onComplete: () => {
          f.destroy();
          // Faísca na chegada.
          const c = this.add.circle(x2, y2, 10, CORES.papel, 0.8).setDepth(93);
          this.tweens.add({ targets: c, scale: 2.4, alpha: 0, duration: 220, onComplete: () => c.destroy() });
        },
      });
    }
    return (n - 1) * intervalo + dur;
  }

  /** O total da mão no meio da mesa: sobe girando, estoura e voa para o placar. */
  protected async mostrarTotal(gloria: number) {
    const cx = this.L.total.x;
    const cy = this.L.total.y;
    const f = this.acelerar ? 0.25 : fatorEspera();
    const grande = gloria >= this.mesa.metaGloria * 0.25;
    const sombra = this.add.rectangle(TELA_L / 2, TELA_A / 2, LARG_FUNDO, TELA_A, CORES.tinta, 0).setDepth(86);
    this.tweens.add({ targets: sombra, fillAlpha: 0.6, duration: 200 });
    // Marca de fogo atrás do número, com a volta cortada à goiva.
    const marca = this.add.graphics({ x: cx, y: cy + 20 }).setDepth(87);
    marca.fillStyle(CORES.papel).fillCircle(0, 0, 222);
    marca.fillStyle(CORES.colorado).fillCircle(0, 0, 212);
    marca.fillStyle(CORES.papel);
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      const p = (d: number, da: number) => ({ x: Math.cos(a + da) * d, y: Math.sin(a + da) * d });
      marca.fillPoints(vetores([p(198, -0.03), p(178 - (k % 3) * 8, 0), p(198, 0.03)]), true);
    }
    marca.setScale(0);
    const chamas = fogoNoTotal(this, marca, 212, gloria, this.mesa.metaGloria)?.setDepth(86);
    this.tweens.add({ targets: marca, scale: 1, duration: 400 * f, ease: 'Back.easeOut' });
    const giro = this.tweens.add({ targets: marca, angle: 360, duration: 9000, repeat: -1 });
    const num = cabecalho(this, cx, cy, '+0', 150, PALETA.papel, {
      stroke: PALETA.tinta,
      strokeThickness: 14,
    })
      .setDepth(89)
      .setScale(0.4);
    const sub = texto(this, cx, cy + 118, 'de Glória', 34, PALETA.papel, { stroke: PALETA.tinta, strokeThickness: 6 }).setDepth(89).setAlpha(0);
    // Sobe rolando, com um tranco a cada dezena.
    let ultimo = 0;
    const subida = Math.min(1400, 500 + gloria * 3) * f;
    this.tiquesDaConta(subida, Math.min(24, gloria));
    await new Promise<void>((ok) =>
      this.tweens.addCounter({
        from: 0,
        to: gloria,
        duration: subida,
        ease: 'Cubic.easeOut',
        onUpdate: (tw) => {
          const v = Math.round(tw.getValue() ?? gloria);
          num.setText(`+${v}`);
          num.setScale(0.4 + 0.6 * (v / Math.max(1, gloria)));
          if (Math.floor(v / 10) !== Math.floor(ultimo / 10)) num.setAngle(Phaser.Math.Between(-4, 4));
          ultimo = v;
        },
        onComplete: () => {
          num.setText(`+${gloria}`).setAngle(0);
          ok();
        },
      }),
    );
    // Estouro: o número incha, fichas para todo lado e a mesa treme se foi grande.
    this.tweens.add({ targets: num, scale: { from: 1.3, to: 1 }, duration: 320, ease: 'Back.easeOut' });
    this.tweens.add({ targets: sub, alpha: 1, duration: 200 });
    const cores = [CORES.campo, CORES.papel, CORES.colorado];
    for (let k = 0; k < 18; k++) {
      const fi = this.criarFicha(cores[k % cores.length]!).setPosition(cx, cy).setDepth(88);
      const a = (k / 18) * Math.PI * 2 + Math.random() * 0.2;
      const d = Phaser.Math.Between(170, 300);
      this.tweens.add({ targets: fi, x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, angle: 720, alpha: 0, scale: 0.5, duration: 700, ease: 'Cubic.easeOut', onComplete: () => fi.destroy() });
    }
    if (grande) this.cameras.main.shake(260, 0.008);
    const fecha = this.mesa.gloria >= this.mesa.metaGloria;
    if (fecha) {
      tocar('meta');
      vibrar([40, 60, 40, 60, 120]);
    } else tocar('fecho');
    if (fecha) {
      const meta = cabecalho(this, cx, cy - 120, 'Meta batida!', 52, PALETA.papel, { stroke: PALETA.tinta, strokeThickness: 8 }).setDepth(89).setScale(0);
      this.tweens.add({ targets: meta, scale: 1, duration: 300, ease: 'Back.easeOut' });
      this.tweens.add({ targets: meta, alpha: 0, delay: 900 * f, duration: 300, onComplete: () => meta.destroy() });
    }
    await this.esperar(fecha ? 1100 : 750);
    // Voa para o placar de cima, já sem o fogo.
    chamas?.destroy();
    this.tweens.add({ targets: [marca, sub, sombra], alpha: 0, duration: 250 });
    await new Promise<void>((ok) =>
      this.tweens.add({ targets: num, x: this.L.gloriaHud.x, y: this.L.gloriaHud.y, scale: 0.28, duration: this.acelerar ? 150 : 420, ease: 'Cubic.easeIn', onComplete: () => ok() }),
    );
    giro.stop();
    for (const o of [marca, num, sub, sombra]) o.destroy();
  }

  /** Os tiques de um número que sobe em `ms` e freia no fim (como o `Cubic.easeOut` da animação). */
  private tiquesDaConta(ms: number, quantos: number, atraso = 0) {
    for (let i = 0; i < quantos; i++) tocar('ponto', { atraso: atraso + ms * (1 - Math.cbrt(1 - i / quantos)) });
  }

  /**
   * Monta a Glória da mão na frente do jogador, passo a passo: cada carta soma o lastro,
   * cada canto e amuleto acende, os contadores sobem e no fim a barra enche.
   * Tocar na tela acelera.
   */
  protected async animarPontuacao(resumo: ResumoGloria, gloriaAntes = this.mesa.gloria - resumo.gloria) {
    const passos = resumo.passos ?? [];
    const { montes } = resumo;
    // Em Dois montes, uma mão sem nenhum ponto ainda pode ter levado Gana na parada.
    if (passos.length === 0 && !montes?.perdida) {
      this.mostrarResumo(resumo);
      return;
    }
    this.acelerar = false;
    this.gloriaExibida = gloriaAntes;
    this.montesExibidos = montes?.antes ?? null;
    this.desenhar();

    // Toque em qualquer lugar acelera.
    const pegaToque = this.add.rectangle(TELA_L / 2, TELA_A / 2, LARG_FUNDO, TELA_A, CORES.tinta, 0.001).setDepth(79).setInteractive();
    pegaToque.on('pointerup', () => (this.acelerar = true));

    // Placar da conta: (Lastro + 20 × Tentos) × Gana.
    const placar = this.add.container(0, 0).setDepth(80);
    // Em pé, a altura pode mudar no meio da conta (a barra do navegador): o placar segue preso no pé.
    const alturaNoComeco = TELA_A;
    const seguirOPe = () => placar.setY(D || PAISAGEM ? 0 : TELA_A - alturaNoComeco);
    this.events.on('tela', seguirOPe);
    placar.once('destroy', () => this.events.off('tela', seguirOPe));
    // Em pé: faixa embaixo com as caixas lado a lado. Deitada: coluna à direita, uma embaixo da outra.
    const D = PAISAGEM;
    const fundo = this.add.graphics();
    // Em pé, presa no pé da tela.
    const yc = TELA_A - 244;
    const area = D ? { x: 1010, y: 40, l: 262, a: 640 } : { x: 16, y: yc, l: LARGURA - 32, a: 226 };
    recorte(fundo, CORES.tinta, area.x, area.y, area.l, area.a);
    contorno(fundo, 4, CORES.papel, area.x, area.y, area.l, area.a);
    placar.add(fundo);
    // O fogo das mãos muito altas entra aqui, atrás das caixas e das letras.
    const camadaDoFogo = this.add.container(0, 0);
    placar.add(camadaDoFogo);
    const legenda = texto(this, D ? 1141 : LARGURA / 2, D ? 86 : yc + 38, 'Contando a Glória...', D ? 21 : 27, PALETA.cinzaClaro, { align: 'center', wordWrap: { width: area.l - 20 } });
    placar.add(legenda);
    const posCaixa = D
      ? [{ x: 1141, y: 140 }, { x: 1141, y: 330 }, { x: 1141, y: 520 }]
      : [{ x: 130, y: yc + 80 }, { x: LARGURA / 2, y: yc + 80 }, { x: LARGURA - 130, y: yc + 80 }];
    const caixa = (k: number, rotulo: string, cor: number) => {
      const { x, y } = posCaixa[k]!;
      const g = this.add.graphics();
      recorte(g, cor, x - 95, y, 190, 100);
      contorno(g, 3, CORES.papel, x - 95, y, 190, 100);
      const r = texto(this, x, y + 20, rotulo, D ? 18 : LETRA_MIN, corDaLetra(cor));
      const v = texto(this, x, y + 66, '0', 44, corDaLetra(cor), { fontStyle: 'bold' });
      const cont = this.add.container(0, 0, [g, r, v]);
      placar.add(cont);
      return { cont, r, v };
    };
    const cLastro = caixa(0, 'Lastro', CORES.neutro);
    const cTentos = caixa(1, `Tentos × ${GLORIA_POR_TENTO}`, CORES.apoio);
    const cGana = caixa(2, 'Gana', CORES.colorado);
    const [vLastro, vTentos, vGana] = [cLastro.v, cTentos.v, cGana.v];
    vGana.setText('1');
    const mais = texto(this, D ? 1141 : 245, D ? 285 : yc + 130, '+', 36, PALETA.papel, { fontStyle: 'bold' });
    const vezes = texto(this, D ? 1141 : LARGURA - 245, D ? 475 : yc + 130, '×', 36, PALETA.papel, { fontStyle: 'bold' });
    placar.add([mais, vezes]);
    const fogo = new FogoDoPlacar(this, this.mesa.metaGloria, posCaixa.map((c) => ({ ...c, larg: 190, alt: 100 })), [legenda, mais, vezes]);
    camadaDoFogo.add(fogo.g);
    const pulsar = (t: Phaser.GameObjects.Text) => {
      t.setScale(1.3);
      this.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Cubic.easeOut' });
    };
    const ALVO = {
      lastro: { x: posCaixa[0]!.x, y: posCaixa[0]!.y + 50 },
      tentos: { x: posCaixa[1]!.x, y: posCaixa[1]!.y + 50 },
      gana: { x: posCaixa[2]!.x, y: posCaixa[2]!.y + 50 },
    };
    const COR_FICHA = { lastro: CORES.campo, tentos: CORES.papel, gana: CORES.colorado };
    /** O número rola do valor antigo ao novo depois que as fichas chegam. */
    const rolar = (t: Phaser.GameObjects.Text, de: number, ate: number, atraso: number, fmt = (v: number) => String(Math.round(v))) => {
      const dur = this.acelerar ? 80 : 320 * fatorEspera();
      this.tiquesDaConta(dur, this.acelerar ? 1 : Math.min(5, Math.ceil(Math.abs(ate - de))), this.acelerar ? 0 : atraso);
      this.tweens.addCounter({
        from: de,
        to: ate,
        delay: this.acelerar ? 0 : atraso,
        duration: dur,
        ease: 'Cubic.easeOut',
        onStart: () => {
          pulsar(t);
          fogo.mostrar(parcial);
        },
        onUpdate: (tw) => t.setText(fmt(tw.getValue() ?? ate)),
        onComplete: () => t.setText(fmt(ate)),
      });
    };
    const fmtGana = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

    let antes = { lastro: 0, gana: 1, tentos: 0 };
    /** Glória da mão até o passo atual. */
    let parcial = 0;
    for (const [i, p] of passos.entries()) {
      // Cada efeito desce um degrau da escala de Shepard, que roda sem fim (as variações se revezam).
      tocar('conta');
      // De onde veio o ponto.
      const L = this.L;
      let origem = { x: L.centro, y: L.ySubir + 20 };
      let quebra: Promise<void> | null = null;
      if (p.quebrou) {
        quebra = this.quebrarCarta(p.quebrou, `${p.nome}\n${p.texto}`);
      } else if (p.vaza !== undefined) {
        const x = L.xVaza(p.vaza);
        origem = { x: x + L.dxMinha, y: L.yVazaMinha };
        this.brilhar(x + L.dxMinha, L.yVazaMinha, L.largVaza * 1.1, L.largVaza * 1.55);
        this.subir(x, L.yVazaMinha - 10, p.nome ? `${p.nome}\n${p.texto}` : p.texto, p.origem === 'pila' ? PALETA.papel : PALETA.papel, p.nome ? 22 : 30);
      } else if (p.origem === 'amuleto') {
        const i = this.corrida.amuletos.findIndex((a) => a.id === p.idAmuleto);
        const pa = this.posAmuleto(Math.max(0, i));
        if (i < 0) {
          // Amuleto que já se desfez (Breve): o aviso sobe no meio.
          this.subir(L.centro, L.ySubir, `${p.nome}: ${p.texto}`, PALETA.papel, 26);
        } else {
          origem = { x: pa.x, y: pa.y };
          this.brilhar(pa.x, pa.y, pa.r * 2.5, pa.r * 2.5, true);
          this.subir(Math.max(170, Math.min(TELA_L - 170, pa.x)), L.ySubirAmuleto, `${p.nome}: ${p.texto}`, PALETA.papel, 26);
        }
      } else if (p.origem === 'vitoria') {
        this.subir(L.centro, L.ySubir, `Mão vencida!  ${p.texto}`, PALETA.papel, 34);
      } else if (p.origem === 'tentos') {
        this.subir(L.centro, D ? L.ySubir + 60 : TELA_A - 284, p.texto, PALETA.papel, 28);
      } else if (p.origem === 'canto') {
        const titulo = p.nome ?? NOME_CONQUISTA[p.canto!];
        this.subir(L.centro, L.ySubir, `${titulo}!${p.texto.includes('Gana') || p.nome ? `  ${p.texto}` : ''}`, PALETA.coloradoClaro, 34);
      } else if (p.origem === 'benzedura') {
        this.subir(L.centro, L.ySubir, `Benzedura de ${NOME_BENZEDURA[p.benzedura!]}\n${p.texto}`, PALETA.papel, 28);
      } else {
        this.subir(L.centro, L.ySubir, `${p.nome ?? ''}: ${p.texto}`, p.origem === 'chefe' ? PALETA.coloradoClaro : PALETA.papel, 28);
      }
      if (p.afundou) this.afundarCarta(p.afundou);
      parcial = (p.lastro + GLORIA_POR_TENTO * p.tentos) * p.gana;
      // Fichas voam até a caixa e o número rola quando elas chegam.
      let chegada = 0;
      if (p.lastro !== antes.lastro) {
        const n = Math.min(8, Math.max(1, Math.ceil(Math.abs(p.lastro - antes.lastro) / 4)));
        chegada = this.fichas(origem, ALVO.lastro, n, COR_FICHA.lastro);
        rolar(vLastro, antes.lastro, p.lastro, chegada);
      }
      if (p.tentos !== antes.tentos) {
        const n = Math.min(8, Math.max(2, (p.tentos - antes.tentos) * 2));
        chegada = this.fichas(origem, ALVO.tentos, n, COR_FICHA.tentos);
        rolar(vTentos, antes.tentos * GLORIA_POR_TENTO, p.tentos * GLORIA_POR_TENTO, chegada);
      }
      if (p.gana !== antes.gana) {
        const n = Math.min(8, Math.max(2, Math.round((p.gana - antes.gana) * 4)));
        chegada = this.fichas(origem, ALVO.gana, n, COR_FICHA.gana);
        rolar(vGana, antes.gana, p.gana, chegada, fmtGana);
      }
      antes = p;
      // A quebra manda no tempo do passo dela.
      await (quebra ?? this.esperar(Math.max(p.afundou ? 1250 : 650, chegada / Math.max(0.5, fatorEspera()) + 300)));
    }

    // O total: número grande no meio da mesa, subindo, com raios atrás.
    legenda.setText(montes ? `Lastro da mesa${D ? '\n' : ' '}× Gana da mesa` : '(Lastro + Tentos) × Gana').setColor(PALETA.papel);
    if (montes) {
      // As caixas mudam de lugar: o fogo da mão sai antes, e volta no total se couber.
      fogo.g.destroy();
      // Sobram as duas caixas dos montes, com o × no meio delas.
      cTentos.cont.setVisible(false);
      mais.setVisible(false);
      vezes.setPosition(D ? 1141 : LARGURA / 2, D ? 360 : TELA_A - 114);
      // Deitada, a caixa da Gana sobe para o aviso da parada caber embaixo dela.
      if (D) cGana.cont.y = -40;
      cLastro.r.setText('Lastro da mesa');
      cGana.r.setText('Gana da mesa');
      await this.mostrarMontes(placar, montes, { lastro: vLastro, gana: vGana });
    }
    await this.esperar(250);
    if (!montes || resumo.gloria > 0) await this.mostrarTotal(resumo.gloria);
    else if (resumo.gloria < 0) await this.mostrarQueda(resumo.gloria);
    await this.depoisDaMinhaConta();
    this.gloriaExibida = null;
    this.desenhar();
    this.brilhar(this.L.barraHud.x, this.L.barraHud.y, this.L.barraHud.l, 34);
    await this.esperar(500);
    placar.destroy();
    pegaToque.destroy();
    this.mostrarResumo(resumo);
  }

  /**
   * A carta de Vidro trinca e estoura: onde ela está, se ainda está na mesa; senão (guardada ou
   * do canto), aparece grande no meio da mesa. Termina quando os cacos somem.
   */
  private quebrarCarta(c: Carta, aviso: string): Promise<void> {
    const { L } = this;
    const naMesa = this.cartasDasVazas.get(c);
    const emVaza = naMesa?.visible ? naMesa : null;
    const lugar = emVaza
      ? { x: emVaza.x, y: emVaza.y, larg: L.largVaza * emVaza.scaleX, angulo: emVaza.angle }
      : { x: L.centro, y: (L.yVazaDele + L.yVazaMinha) / 2, larg: PAISAGEM ? 180 : 220, angulo: 0 };
    this.quebradas.add(c);
    emVaza?.setVisible(false);
    this.subir(lugar.x, lugar.y - lugar.larg * 0.725 - 36, aviso, PALETA.papel, emVaza ? 24 : 30);
    this.vidro?.destruir();
    this.vidro = new CartaDeVidro(this, c, lugar, !emVaza);
    return this.vidro.quebrar(1300 * fatorEspera(), () => this.acelerar);
  }

  private afundarCarta(c: Carta) {
    const agora = () => this.cartasDasVazas.get(c);
    const carta = agora();
    if (carta) this.visagens.afundar({ x: carta.x, y: carta.y }, this.L.largVaza, 1500 * (this.acelerar ? 0.4 : fatorEspera()), agora, () => (this.afundada = c));
  }

  /** Linha a mais embaixo da Glória, no resumo da mão. */
  protected linhaDaGloria(): string {
    return '';
  }
  protected async depoisDaMinhaConta(): Promise<void> {}

  protected mostrarResumo(resumo: ResumoGloria) {
    const mao = this.mao;
    const mesa = this.mesa;
    const titulo = mao.vencedor === 0 ? this.textos.maoSua : mao.vencedor === 1 ? `Mão ${this.adv.do}` : 'Fim da mão';

    // Tentos da mão numa linha por jogador: "Você +5 · envido, truco não querido".
    const pontos = mao.eventos.filter((e): e is Extract<Evento, { tipo: 'pontos' }> => e.tipo === 'pontos');
    const linha = (j: Jogador) => {
      const meus = pontos.filter((e) => e.jogador === j);
      if (meus.length === 0) return null;
      const total = meus.reduce((t, e) => t + e.pontos, 0);
      const motivo = (e: (typeof meus)[number]) => {
        const d = this.disputa(e.motivo);
        return d ? `${NOME_MOTIVO[e.motivo]} (${d[0]} × ${d[1]})` : NOME_MOTIVO[e.motivo];
      };
      return `${j === 0 ? this.nos : this.eles} +${total}  ·  ${meus.map(motivo).join(', ')}`;
    };
    const linhas = [linha(0), linha(1)].filter((l): l is string => l !== null);
    // Muitos motivos quebram em mais linhas: o resto do painel desce junto.
    const tLinhas = texto(this, LARGURA / 2, 0, linhas.join('\n') || 'Ninguém marcou tentos', 24, PALETA.cinza, { align: 'center', lineSpacing: 4, wordWrap: { width: 580 } }).setOrigin(0.5, 0);
    const extra = Math.max(0, tLinhas.height - 64);
    // A linha da parada perdida (Dois montes) pede um vão a mais.
    const vaoDaParada = resumo.montes?.perdida ? 24 : 0;
    const alt = 720 + extra + vaoDaParada;
    const { cont, topo: topoPainel } = this.abrir(alt);
    cont.add(cabecalho(this, LARGURA / 2, topoPainel + 58, titulo, 46, mao.vencedor === 1 ? PALETA.coloradoEscuro : PALETA.tinta));
    cont.add(tLinhas.setY(topoPainel + 92));
    const topo = topoPainel + extra;

    // Cartas do adversário, menores.
    const yc = topo + 250;
    const blefes = blefesDe(mao, 0);
    const sobreAsCartas = blefes.length
      ? `Blefe ${blefes.map((b) => `no ${b}`).join(' e ')}! Com estas cartas dava para ganhar de você`
      : `Cartas ${this.adv.do}`;
    cont.add(texto(this, LARGURA / 2, yc - 82, sobreAsCartas, LETRA_MIN, blefes.length ? PALETA.coloradoEscuro : PALETA.cinza, { fontStyle: 'bold', align: 'center', wordWrap: { width: 600 } }));
    this.cartasDoResumo(cont, yc);

    // Glória da mão, grande, com a conta pequena embaixo.
    const yg = topo + 400;
    const total = resumo.gloria < 0 ? `−${-resumo.gloria}` : `+${resumo.gloria}`;
    cont.add(cabecalho(this, LARGURA / 2, yg, total, 64, resumo.gloria > 0 ? PALETA.tinta : resumo.gloria < 0 ? PALETA.coloradoEscuro : PALETA.cinza));
    const { montes } = resumo;
    const conta = montes
      ? `montes: ${montes.depois.lastro} × ${comVirgula(Math.max(1, montes.depois.gana))}`
      : `(${resumo.lastro} + ${GLORIA_POR_TENTO} × ${resumo.tentos}) × ${String(resumo.gana).replace('.', ',')}`;
    cont.add(texto(this, LARGURA / 2, yg + 50, `de Glória  ·  ${conta}`, LETRA_MIN, PALETA.cinza));
    if (montes?.perdida) {
      cont.add(texto(this, LARGURA / 2, yg + 76, `Parada perdida: −${comVirgula(montes.perdida)} de Gana`, LETRA_MIN, PALETA.coloradoEscuro, { fontStyle: 'bold' }));
    }

    const daDupla = this.linhaDaGloria();
    if (daDupla) cont.add(texto(this, LARGURA / 2, yg + 80, daDupla, LETRA_MIN, PALETA.tinta, { fontStyle: 'bold' }));

    // Como está a mesa: barra da meta e tentos do adversário.
    const yp = topo + 520 + vaoDaParada;
    const g = this.add.graphics();
    cont.add(g);
    cont.add(texto(this, 80, yp - 24, 'Glória', LETRA_MIN, PALETA.cinza).setOrigin(0, 0.5));
    cont.add(texto(this, LARGURA - 80, yp - 24, `${mesa.gloria} / ${mesa.metaGloria}`, LETRA_MIN, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(1, 0.5));
    desenharBarra(g, 80, yp - 6, LARGURA - 160, 14, mesa.gloria / mesa.metaGloria, CORES.colorado);
    cont.add(texto(this, 80, yp + 32, `Tentos ${this.adv.do}`, LETRA_MIN, PALETA.cinza).setOrigin(0, 0.5));
    cont.add(texto(this, LARGURA - 80, yp + 32, `${mesa.tentosAdversario} / ${mesa.alvoAdversario}`, LETRA_MIN, PALETA.coloradoEscuro, { fontStyle: 'bold' }).setOrigin(1, 0.5));
    desenharBarra(g, 80, yp + 50, LARGURA - 160, 14, mesa.tentosAdversario / mesa.alvoAdversario, CORES.colorado);

    cont.add(
      criarBotao(this, LARGURA / 2, topoPainel + alt - 74, 300, 86, 'Continuar', CORES.principal, () => {
        this.fecharPainel();
        this.ocupado = false;
        this.depoisDoResumo();
      }),
    );
  }

  protected cartasDoResumo(cont: Phaser.GameObjects.Container, y: number) {
    this.mao.cartasIniciais[1].forEach((c, i) => cont.add(criarCarta(this, c, LARGURA / 2 + (i - 1) * 104, y, 88)));
  }

  protected depoisDoResumo() {
    if (this.mesa.resultado) this.fimDaMesa();
    else this.proximaMao();
  }

  protected fimDaMesa() {
    this.corrida.concluirMesa();
    this.mostrarFimDaMesa();
  }

  protected mostrarFimDaMesa() {
    const corrida = this.corrida;
    this.desenhar();
    const abertos = corrida.emDupla ? [] : conferirNaTrilha(corrida);
    if (corrida.fase === 'recompensa') {
      salvarCorrida(corrida);
      this.mostrarRecompensa();
    } else {
      registrarCorrida(corrida, corrida.fase === 'vitoria' ? 'vitoria' : 'derrota');
      if (!corrida.emDupla) apagarCorrida();
      tocar(corrida.fase === 'vitoria' ? 'meta' : 'derrota');
      this.mostrarFimDaCorrida();
    }
    if (!abertos.length) return;
    // O que a trilha abriu aparece por cima do fim da mesa, e continua lá se a tela girar.
    const semAviso = this.refazerFim!;
    let aviso: Phaser.GameObjects.Container;
    const avisar = () => (aviso = mostrarAbertos(this, abertos, () => (this.refazerFim = semAviso)));
    avisar();
    this.refazerFim = () => {
      const refazer = this.refazerFim;
      aviso.destroy();
      semAviso();
      this.refazerFim = refazer;
      avisar();
    };
  }

  protected mostrarRecompensa() {
    this.refazerFim = () => this.mostrarRecompensa();
    const r = this.corrida.ultimaRecompensa!;
    const c = this.corrida;
    const linhas: LinhaFim[] = (
      [
        [`Vitória sobre ${this.adv.o.replace(/^./, (m) => m.toLowerCase())}`, r.mesa],
        ['Mates não usados', r.mates],
        ['Folga no placar', r.folga],
        [`Juros (1 a cada ${c.jurosACada} pila)`, r.juros],
        ['Amuletos', r.amuletos],
        ['Cartas com marca de Ouro', r.marcas ?? 0],
        ['Multas do Bolicheiro', r.multas ?? 0],
        ['Tranca do Bolicho', r.tranca ?? 0],
        ['Mãe do Ouro (em dobro)', r.dobro ?? 0],
      ] as [string, number][]
    )
      .filter(([, v]) => v !== 0)
      .map(([rotulo, valor]) => ({ rotulo, valor, sinal: true }));
    this.fecharPainel();
    this.painel = mostrarTelaFim(this, {
      tipo: 'mesa',
      titulo: 'Mesa vencida!',
      subtitulo: `Pago ${c.pago}  ·  ${this.mesa.gloria} de Glória (meta ${this.mesa.metaGloria})`,
      retrato: this.chaveRetrato(),
      nomeRetrato: this.nomeAdv,
      tituloLista: 'Pagamento',
      linhas,
      frase: r.ganhos?.join(' '),
      pila: { ganho: r.total, antes: c.pila - r.total, depois: c.pila },
      botao: {
        rotulo: 'Ir ao Bolicho',
        cor: CORES.apoio,
        aoTocar: () => {
          this.corrida.irAoBolicho();
          salvarCorrida(this.corrida);
          this.scene.start('bolicho', { corrida: this.corrida });
        },
      },
    });
  }

  protected botaoDoFim(): { rotulo: string; cor: number; aoTocar: () => void } {
    return { rotulo: 'Nova corrida', cor: CORES.principal, aoTocar: () => this.scene.start('inicio') };
  }

  protected mostrarFimDaCorrida() {
    this.refazerFim = () => this.mostrarFimDaCorrida();
    const c = this.corrida;
    const venceu = c.fase === 'vitoria';
    const melhor = Math.max(0, ...c.diario.mesas.map((m) => m.maiorMao));
    const linhas: LinhaFim[] = [
      venceu ? { rotulo: 'Pagos vencidos', fixo: `${TOTAL_PAGOS} de ${TOTAL_PAGOS}` } : { rotulo: 'Chegou ao pago', fixo: `${c.pago} de ${TOTAL_PAGOS}` },
      { rotulo: 'Mesas vencidas', valor: c.mesasVencidas },
      { rotulo: 'Glória total', valor: c.gloriaTotal },
      { rotulo: 'Melhor mão', valor: melhor },
    ];
    this.fecharPainel();
    this.painel = mostrarTelaFim(this, {
      tipo: venceu ? 'campeao' : 'derrota',
      titulo: venceu ? 'Campeão do pampa!' : 'Fim da corrida',
      subtitulo: venceu ? `${this.textos.campeao} os ${TOTAL_PAGOS} pagos!` : `${this.adv.o} fechou ${this.mesa.alvoAdversario} tentos`,
      retrato: this.retratoDaMesa(),
      nomeRetrato: nomesDoAdversario(c).curto,
      tituloLista: venceu ? 'A corrida' : 'Até onde você foi',
      linhas,
      frase: venceu
        ? 'Teu nome vai correr de bolicho em bolicho.'
        : 'Amanhã tem mais carteado. Quem perde uma, ganha outra.',
      botao: this.botaoDoFim(),
    });
  }
}

/** Botões de jogada: Q, W, E, R… de cima para baixo (Voltar/Cancelar também com Esc). */
const LETRAS_MESA = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i'];
function teclasDaMesa(rotulo: string, i: number): string[] {
  return [LETRAS_MESA[i] ?? '', ...teclasDoRotulo(rotulo)].filter(Boolean);
}
