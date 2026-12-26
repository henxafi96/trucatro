import Phaser from 'phaser';
import { botDaMesa } from '../ia/bot';
import {
  type Acao,
  type Canto,
  type Carta,
  type Corrida,
  type Evento,
  type Jogador,
  type LeituraDaMao,
  type Mao,
  type Mesa,
  type MotivoPontos,
  type ResumoGloria,
  CHEFES,
  LEITOES,
  LEITOES_NO_COMECO,
  type IdChefe,
  GLORIA_POR_TENTO,
  calcularGloria,
  TOTAL_PAGOS,
  definicao,
  CAUSOS,
  leitoesSoltos,
  nomeCarta,
  textoDoEstado,
  RAIVA_MAXIMA,
} from '../regras';
import {
  ALTURA,
  CORES,
  LARGURA,
  abrirPainel,
  criarBotao,
  criarCarta,
  criarFichaAmuleto,
  criarVerso,
  criarAtalho,
  desenharBarra,
  texto,
  cabecalho,
  criarSelo,
  tom,
  PAISAGEM,
  TELA_A,
  TELA_L,
  LARG_FUNDO,
  SOBRA_X,
  aoGirar,
  seloTecla,
  teclasDoRotulo,
} from './desenho';
import { atalho, temMouse } from './teclado';
import { desenharCouro, desenharFeltro, desenharMadeira, fundoFixo } from './cenario';
import { config, esperaBot, fatorEspera } from './configuracoes';
import { confirmar, type ItemMenu, mostrarComoJogar, mostrarConfiguracoes, mostrarListaDeBotoes } from './menu';
import { avisar, criarFichaCauso, mostrarOrdemDasCartas } from './paineis';
import { apagarCorrida, salvarCorrida } from './salvar';
import { registrarCorrida } from './registro';
import { type LinhaFim, mostrarTelaFim } from './fim';
import { NOME_BENZIVEL, NOME_CANTO, NOME_MOTIVO, type NomesAdversario, descricaoAmuleto, nomesDoAdversario, rotuloAmuleto } from './textos';

export { ALTURA, LARGURA };


/**
 * Onde fica cada coisa na mesa. Em pé: placar em cima, botões embaixo. Deitada: placar
 * numa coluna à esquerda, a mesa no meio e os botões (e a contagem da Glória) à direita.
 */
export function layoutMesa(deitada: boolean) {
  if (!deitada) {
    return {
      centro: LARGURA / 2,
      xVaza: (i: number) => 196 + i * 196,
      monte: { x: 656, y: 322 },
      yDele: 316,
      largDele: 76,
      passoDele: 92,
      yVazaDele: 456,
      yVazaMinha: 642,
      yRotuloVaza: 549,
      largVaza: 104,
      /** Quanto a minha carta fica ao lado do centro da vaza (em dupla, o parceiro divide o lugar). */
      dxMinha: 0,
      yAviso: 770,
      yMinha: 930,
      largMinha: 172,
      passoMinha: 196,
      retrato: { x: 74, y: 312 },
      vale: { x: 74, y: 446 },
      gana: { x: 74, y: 560 },
      yBalao: [822, 380] as const,
      yFlutuar: [860, 340] as const,
      ySubir: 520,
      yGanaSubir: 470,
      yAvisoMao: 640,
      total: { x: 360, y: 560 },
      gloriaHud: { x: LARGURA - 110, y: 76 },
      barraHud: { x: LARGURA / 2, y: 99, l: LARGURA - 50 },
      // Os amuletos vão da esquerda até perto dos atalhos; com muitos, ficam mais juntos.
      amuleto: (i: number, n: number) => {
        const passo = Math.min(60, 290 / Math.max(1, n - 1));
        return { x: 46 + i * passo, y: 206, r: Math.min(24, passo / 2 - 2) };
      },
      ySubirAmuleto: 290,
      atalho: (i: number, n: number) => ({ x: LARGURA - 58 - (n - 1 - i) * 84, y: 204 }),
      info: { x: LARGURA / 2, y: 742, origem: 0.5, larg: 640 },
    };
  }
  return {
    centro: 648,
    xVaza: (i: number) => 468 + i * 180,
    monte: { x: 924, y: 96 },
    yDele: 82,
    largDele: 76,
    passoDele: 92,
    yVazaDele: 228,
    yVazaMinha: 414,
    yRotuloVaza: 322,
    largVaza: 100,
    dxMinha: 0,
    yAviso: 150,
    yMinha: 612,
    largMinha: 140,
    passoMinha: 164,
    retrato: { x: 388, y: 74 },
    vale: { x: 846, y: 82 },
    gana: { x: 150, y: 632 },
    yBalao: [452, 190] as const,
    yFlutuar: [470, 150] as const,
    ySubir: 300,
    yGanaSubir: 300,
    yAvisoMao: 360,
    total: { x: 648, y: 330 },
    gloriaHud: { x: 220, y: 136 },
    barraHud: { x: 150, y: 156, l: 280 },
    // Coluna da esquerda: até cinco amuletos numa linha; com mais, menores e até sete por linha.
    amuleto: (i: number, n: number) =>
      n <= 5 ? { x: 40 + i * 56, y: 298, r: 22 } : { x: 34 + (i % 7) * 40, y: 298 + Math.floor(i / 7) * 46, r: 18 },
    ySubirAmuleto: 350,
    atalho: (i: number, _n: number) => ({ x: 40 + i * 74, y: 400 }),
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
export const COR_FLOR = 0x2f6b5a;

export class CenaMesa extends Phaser.Scene {
  protected corrida!: Corrida;
  protected mesa!: Mesa;
  /** A mão pelos olhos deste jogador: é por ela que a tela lê tudo. */
  protected mao!: LeituraDaMao;
  /** A mão que o jogador e o bot jogam (a dupla joga por outro caminho). */
  private emJogo!: Mao;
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
  /** O jogador tocou na tela para acelerar a animação da pontuação. */
  protected acelerar = false;
  /** Gana da mão em andamento na última vez que a tela foi desenhada, para comemorar quando sobe. */
  protected ganaAnterior = 1;
  protected quadroNestaMao: Phaser.GameObjects.Container | null = null;
  protected adv!: NomesAdversario;
  /** Desenhar a mão nova saindo do monte. */
  protected distribuindo = false;
  /** Onde cada carta na mão estava no último desenho, para a jogada sair dali. */
  protected posicoes = new Map<Carta, PosicaoCarta>();
  /** Quantas vazas já foram destacadas (as novas ganham animação). */
  protected vazasDestacadas = 0;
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
  protected fundo: Phaser.GameObjects.Image | null = null;
  /** Tela de fim aberta (vitória/derrota): é refeita quando a tela gira. */
  protected refazerFim: (() => void) | null = null;

  constructor(chave = 'mesa') {
    super(chave);
  }

  protected layout(): LayoutMesa {
    return layoutMesa(PAISAGEM);
  }

  init(dados: { corrida: Corrida }) {
    this.corrida = dados.corrida;
    this.fundo = null;
    this.refazerFim = null;
    this.L = this.layout();
    this.painel = null;
    this.ocupado = false;
    this.selecaoTroca = null;
    this.selecaoCauso = null;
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
    this.comecar();
  }

  /** Senta à mesa e mostra quem é o adversário. */
  protected comecar() {
    this.mesa = this.corrida.iniciarMesa();
    this.bot = botDaMesa(this.corrida.tipoMesa, this.corrida.chefeAtual, this.corrida.adversarioMedroso);
    salvarCorrida(this.corrida);
    this.mostrarAbertura();
  }

  /** Textura do retrato do adversário desta mesa (chefe ou tipo de mesa). */
  protected chaveRetrato(): string | null {
    const id = this.corrida.chefeAtual ?? this.corrida.tipoMesa;
    const chave = `retrato-${id}`;
    return this.textures.exists(chave) ? chave : null;
  }

  protected get nomeAdv(): string {
    return this.adv.curto;
  }

  /** A tela girou: refaz o fundo e a mesa nas posições novas, sem perder a partida. */
  protected girar() {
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
    this.mao = this.emJogo = this.mesa.novaMao();
    this.mostrarMaoNova(6);
  }

  /** Mostra a mão que acabou de ser dada, com `cartas` saindo do monte. */
  protected mostrarMaoNova(cartas: number) {
    this.eventosLidos = 0;
    this.ganaAnterior = 1;
    this.ultimaJogada = null;
    this.selecaoTroca = null;
    this.selecaoCauso = null;
    this.vazasDestacadas = 0;
    this.posicoes.clear();
    this.viradasNaTela.clear();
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
      avisar(this, this.mesa.avisoDaMao, this.L.yAvisoMao, 2600);
      this.ocupado = true;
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

  protected aplicar(acao: Acao) {
    if (this.mao.terminada) return;
    this.envidoAberto = false;
    this.selecaoTroca = null;
    this.selecaoCauso = null;
    this.emJogo.aplicar(acao);
    this.processarEventos();
  }

  protected processarEventos() {
    const novos = this.mao.eventos.slice(this.eventosLidos);
    this.eventosLidos = this.mao.eventos.length;
    this.ultimaJogada = null;
    for (const e of novos) this.reagir(e);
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

  /** Mão terminada: conta a Glória. */
  protected fecharMao() {
    void this.animarPontuacao(this.mesa.encerrarMao());
  }

  /** Se a Gana da mão subiu desde o último desenho (canto vencido), devolve o que comemorar. */
  protected cantoQueSubiuAGana(): { texto: string; gana: number } | null {
    const g0 = calcularGloria(this.mao, 0, this.mesa.niveis);
    if (g0.gana <= this.ganaAnterior) return null;
    this.ganaAnterior = g0.gana;
    // O último passo que mexeu na Gana diz o motivo.
    const passos = g0.passos ?? [];
    let motivo: (typeof passos)[number] | undefined;
    passos.forEach((p, i) => {
      if (p.gana !== (i > 0 ? passos[i - 1]!.gana : 1)) motivo = p;
    });
    if (this.mao.terminada) return null; // no fim da mão, a contagem animada já mostra tudo
    const texto =
      motivo?.origem === 'canto' && motivo.canto
        ? `${NOME_BENZIVEL[motivo.canto]} ganho!`
        : motivo?.origem === 'benzedura' && motivo.canto
          ? `Benzedura de ${NOME_BENZIVEL[motivo.canto]}!`
          : `${motivo?.nome ?? 'Gana'}!`;
    return { texto, gana: g0.gana };
  }

  /** Comemoração quando um canto vencido aumenta o multiplicador da mão. */
  protected comemorarGana(titulo: string, gana: number) {
    this.subir(this.L.centro, this.L.yGanaSubir, `${titulo}\nEsta mão agora vale Gana ×${String(gana).replace('.', ',')}`, '#ffd76a', 32);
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
        this.bot(this.emJogo, Math.random, {
          tentosFaltando: mesa.alvoAdversario - mesa.tentosAdversarioAoVivo,
          progressoDoJogador: mesa.gloria / mesa.metaGloria,
          raiva: mesa.raiva,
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
          this.subir(this.L.retrato.x + 92, this.L.retrato.y + 40, `Raiva ${this.mesa.raiva}/${RAIVA_MAXIMA}`, '#f0a0a0', 22);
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
    // Tampo de madeira, o feltro por cima e faixas de couro no placar e nos botões.
    this.fundo?.destroy();
    this.fundo = fundoFixo(this, 'fundo-mesa', (g) => {
      if (PAISAGEM) {
        // O fundo vai até as bordas da tela larga; o desenho de 1280 começa em SOBRA_X.
        const s = SOBRA_X;
        desenharMadeira(g, 0, 0, LARG_FUNDO, TELA_A, CORES.madeira, false, 110);
        desenharFeltro(g, s + 312, 14, 676, 692, 40);
        desenharCouro(g, 0, 0, s + 298, TELA_A, false, false);
        desenharCouro(g, s + 1002, 0, LARG_FUNDO - s - 1002, TELA_A, false, false);
        return;
      }
      desenharMadeira(g, 0, 0, LARGURA, ALTURA, CORES.madeira, false, 110);
      desenharFeltro(g, 16, 176, LARGURA - 32, 620, 40);
      desenharCouro(g, 0, 0, LARGURA, 160, false, true);
      desenharCouro(g, 0, 1060, LARGURA, ALTURA - 1060, true, false);
    }).setDepth(-10);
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

    // Placar.
    const tentosAdv = mesa.maoAtual === mao ? mesa.tentosAdversarioAoVivo : mesa.tentosAdversario;
    const g = add(this.add.graphics());
    add(texto(this, D ? 20 : 30, D ? 32 : 30, `Pago ${corrida.pago}  ·  ${this.adv.o}`, 22, '#c9a227', { fontStyle: 'bold' }).setOrigin(0, 0.5));
    // Pila como moeda.
    const moeda = D ? { x: 34, y: 82 } : { x: LARGURA - 200, y: 30 };
    g.fillStyle(0x8a5a08).fillCircle(moeda.x, moeda.y, 14);
    g.fillStyle(0xe8b923).fillCircle(moeda.x, moeda.y - 1, 12);
    add(texto(this, moeda.x + 20, moeda.y, String(corrida.pila), 26, '#ffd76a', { fontStyle: 'bold' }).setOrigin(0, 0.5));
    add(criarBotao(this, D ? 228 : LARGURA - 62, D ? 82 : 30, 104, 50, 'Menu', CORES.couro, () => this.abrirMenu()));
    // Prévia da Glória desta mão (antes dos amuletos, que contam no fim).
    let previa = '';
    this.quadroNestaMao = null;
    if (mesa.maoAtual === mao && this.gloriaExibida === null) {
      const g0 = calcularGloria(mao, 0, mesa.niveis);
      if (g0.gloria > 0) previa = `+${g0.gloria} nesta mão`;
      this.quadroNestaMao = add(this.criarQuadroNestaMao(g0.lastro, g0.tentos, g0.gana));
    }
    const gloria = this.gloriaExibida ?? mesa.gloria;
    const hud = D ? { x0: 20, x1: 280, yG: 136, yBarra: 152, yPrevia: 186, yT: 222, yPips: 254 } : { x0: 30, x1: LARGURA - 30, yG: 76, yBarra: 96, yPrevia: 76, yT: 136, yPips: 136 };
    add(texto(this, hud.x0, hud.yG, 'Glória', 22, '#e8dcb5').setOrigin(0, 0.5));
    if (previa) add(texto(this, D ? hud.x0 : 112, hud.yPrevia, previa, 20, '#9fe09a', { fontStyle: 'italic' }).setOrigin(0, 0.5));
    add(texto(this, hud.x1, hud.yG, `${gloria} / ${mesa.metaGloria}`, 26, '#ffd76a', { fontStyle: 'bold' }).setOrigin(1, 0.5));
    desenharBarra(g, hud.x0, hud.yBarra, hud.x1 - hud.x0, 16, gloria / mesa.metaGloria, CORES.ouro);
    // Tentos do adversário como marcas: cada bolinha cheia é um tento dele.
    add(texto(this, hud.x0, hud.yT, `Tentos ${this.adv.do}`, 20, '#e8dcb5').setOrigin(0, 0.5));
    const alvo = mesa.alvoAdversario;
    const passo = D ? Math.min(22, 250 / alvo) : Math.min(32, 400 / alvo);
    for (let i = 0; i < alvo; i++) {
      const x = D ? hud.x0 + 9 + i * passo : LARGURA - 30 - 9 - (alvo - 1 - i) * passo;
      const r = D ? 8 : 10;
      g.fillStyle(0x000000, 0.45).fillCircle(x, hud.yPips, r);
      if (i < tentosAdv) g.fillStyle(0xc4453a).fillCircle(x, hud.yPips, r - 2);
      else g.lineStyle(1.5, 0xe8dcb5, 0.25).strokeCircle(x, hud.yPips, r - 2);
    }

    // Amuletos (toque para ver o que fazem).
    const ativos = corrida.amuletosAtivos;
    corrida.amuletos.forEach((a, i) => {
      const def = definicao(a.id);
      const pa = L.amuleto(i, corrida.amuletos.length);
      const ficha = add(criarFichaAmuleto(this, pa.x, pa.y, pa.r, def.nome, def.raridade, textoDoEstado(a), a.acabamento));
      if (!ativos.includes(a)) ficha.setAlpha(0.3); // o Domador desligou
      ficha.setInteractive({ useHandCursor: true });
      ficha.on('pointerup', () => this.mostrarAmuleto(i));
    });
    const chefe = corrida.chefeAtual;
    // Consulta rápida: força das cartas, histórico e regra do chefe.
    // Atalhos redondos, com legenda pequena.
    const atalhos: AtalhoMesa[] = [
      { rotulo: 'Cartas', desenho: 'cartas', cor: CORES.azul, acao: () => this.mostrarForcaDasCartas() },
      { rotulo: 'Histórico', desenho: 'lista', cor: CORES.couro, acao: () => this.mostrarHistorico() },
    ];
    if (chefe) atalhos.push({ rotulo: 'Regra', desenho: 'aviso', cor: CORES.vermelho, acao: () => this.mostrarRegraDoChefe() });
    if (corrida.causos.length) {
      atalhos.push({ rotulo: `Causos (${corrida.causos.length})`, desenho: 'causo', cor: 0x8a5a2a, acao: () => this.mostrarCausos() });
    }
    atalhos.push(...this.atalhosExtras());
    const desce = this.desceAmuletos;
    atalhos.forEach((a, i) => {
      const pa = L.atalho(i, atalhos.length);
      add(criarAtalho(this, pa.x, pa.y + desce, a.rotulo, a.desenho, a.cor, () => {
        if (!this.painel) a.acao();
      }, ['z', 'x', 'c', 'v', 'g'][i]));
    });
    if (mao.nivelTruco > 1) {
      const gv = add(this.add.graphics());
      gv.fillStyle(CORES.vermelho).fillRoundedRect(L.vale.x - 52, L.vale.y - 20, 104, 40, 20);
      gv.lineStyle(2, 0xffd76a).strokeRoundedRect(L.vale.x - 52, L.vale.y - 20, 104, 40, 20);
      add(texto(this, L.vale.x, L.vale.y, `vale ${mao.nivelTruco}`, 22, '#ffd76a', { fontStyle: 'bold' }));
    }

    this.cartasNaMesa = [];
    const novasPosicoes = new Map<Carta, PosicaoCarta>();
    this.desenharAdversario(novasPosicoes);
    this.desenharVazas();
    this.vazasDestacadas = mao.vazas.filter((v) => v.vencedor !== undefined).length;
    this.desenharInfo();

    // Mão do jogador.
    const escondida = corrida.escondeCartas;
    const vezMinha = !this.ocupado && !this.painel && this.podeMexer();
    const acoes = vezMinha ? this.acoesAgora() : [];
    const podeJogar = new Set(acoes.flatMap((a) => (a.tipo === 'jogar' ? [a.carta] : [])));
    const trocando = this.selecaoTroca ?? this.selecaoCauso?.cartas ?? null;
    const comCauso = !!this.selecaoCauso;
    // Durante a contagem da Glória, a mão sai da frente do placar.
    const minhasAgora = this.gloriaExibida === null ? mao.cartasNaMao(0) : [];
    minhasAgora.forEach((c, i) => {
      const x = L.centro + (i - (minhasAgora.length - 1) / 2) * L.passoMinha;
      const marcada = trocando?.includes(c) ?? false;
      const y = marcada ? L.yMinha - 18 : L.yMinha;
      const lm = L.largMinha;
      const carta = add(criarCarta(this, c, x, y, lm, { escondida }));
      novasPosicoes.set(c, { x, y, escala: lm / 120, dele: false });
      if (this.distribuindo) this.voarDoMonte(carta, x, y, (mao.mao === 0 ? 2 * i : 2 * i + 1) * TEMPO_DAR);
      if (c === mao.cartaPresa) carta.add(this.faixaDaCarona(lm));
      if (marcada) {
        const borda = add(this.add.graphics());
        borda.lineStyle(6, 0xffd76a).strokeRoundedRect(x - lm / 2 - 4, y - lm * 0.725 - 4, lm + 8, lm * 1.45 + 8, 16);
        borda.setDepth(1);
        // Com causo, a ordem da escolha importa (Lavadeira, Boiúna): mostra o número.
        if (comCauso && trocando!.length > 1) {
          const n = trocando!.indexOf(c) + 1;
          const sel = add(this.add.graphics()).setDepth(2);
          sel.fillStyle(0xffd76a).fillCircle(x + lm / 2 - 6, y - lm * 0.725 + 6, 16);
          add(texto(this, x + lm / 2 - 6, y - lm * 0.725 + 6, String(n), 20, '#3b2616', { fontStyle: 'bold' }).setDepth(3));
        }
      }
      // No computador: a carta sobe com o mouse por cima e as teclas 1, 2 e 3 jogam (ou marcam).
      const tecla = String(i + 1);
      const tocavel = (aoTocar: () => void) => {
        carta.setInteractive({ useHandCursor: true });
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
      if (podeJogar.has(c)) tocavel(() => this.aplicar(acao));
    });

    this.posicoes = novasPosicoes;

    // Botões.
    let botoes: BotaoMesa[];
    if (comCauso && vezMinha) {
      const sel = this.selecaoCauso!;
      const def = CAUSOS[corrida.causos[sel.i]!];
      const pode = corrida.podeUsarCauso(sel.i, this.indicesNaMao(sel.cartas));
      botoes = [
        { rotulo: pode ? 'Usar' : `Escolha ${def.minimo === def.cartas ? def.cartas : `${def.minimo} a ${def.cartas}`}`, cor: pode ? CORES.erva : CORES.couro, acao: () => this.confirmarCauso() },
        { rotulo: 'Cancelar', cor: CORES.couroClaro, acao: () => ((this.selecaoCauso = null), this.desenhar()) },
      ];
    } else if (trocando && vezMinha) {
      botoes = [
        {
          rotulo: trocando.length ? `Trocar ${trocando.length}` : `Escolha até ${this.mesa.limiteTroca}`,
          cor: trocando.length ? CORES.erva : CORES.couro,
          acao: () => this.confirmarTroca(),
        },
        { rotulo: 'Cancelar', cor: CORES.couroClaro, acao: () => this.cancelarTroca() },
      ];
    } else {
      botoes = acoes
        .filter((a) => a.tipo !== 'jogar')
        .map((a) => ({
          ...this.rotuloBotao(a),
          acao:
            a.tipo === 'ir_ao_baralho' ? () => this.irAoBaralho(a) : () => this.aplicar(a),
        }));
      // Os envidos ficam juntos num botão só quando é você quem começa o canto.
      const ehEnvido = (a: Acao) => a.tipo === 'cantar' && a.canto.includes('envido');
      const envidos = acoes.filter(ehEnvido);
      if (mao.pendente === null && envidos.length > 1) {
        if (this.envidoAberto) {
          botoes = botoes.filter((_, i) => ehEnvido(acoes.filter((a) => a.tipo !== 'jogar')[i]!));
          botoes.push({ rotulo: 'Voltar', cor: CORES.couroClaro, acao: () => ((this.envidoAberto = false), this.desenhar()) });
        } else {
          const lista = acoes.filter((a) => a.tipo !== 'jogar');
          const primeiro = lista.findIndex(ehEnvido);
          botoes = botoes.filter((_, i) => !ehEnvido(lista[i]!));
          botoes.splice(primeiro, 0, { rotulo: 'Envido…', cor: CORES.azul, acao: () => ((this.envidoAberto = true), this.desenhar()) });
        }
      }
      if (vezMinha && mao.pendente === null && mesa.podeTrocar() && !this.envidoAberto) {
        botoes.unshift({ rotulo: mesa.trocasGratis > 0 ? `Mate (${mesa.mates} +1 grátis)` : `Mate (${mesa.mates})`, cor: CORES.bronze, acao: () => this.iniciarTroca() });
      }
    }
    botoes = this.ajustarBotoes(botoes, vezMinha);
    if (D) {
      // Deitada: uma coluna de botões à direita, centralizada na altura.
      const passoB = Math.min(84, 600 / Math.max(1, botoes.length));
      const y0 = TELA_A / 2 - ((botoes.length - 1) * passoB) / 2;
      botoes.forEach((b, i) => add(criarBotao(this, 1141, y0 + i * passoB, 250, Math.min(72, passoB - 10), b.rotulo, b.cor, b.acao, teclasDaMesa(b.rotulo, i))));
    } else {
      const colunas = 4;
      const largB = 160;
      botoes.forEach((b, i) => {
        const col = i % colunas;
        const lin = Math.floor(i / colunas);
        const noLinha = Math.min(colunas, botoes.length - lin * colunas);
        const x = LARGURA / 2 + (col - (noLinha - 1) / 2) * (largB + 12);
        add(criarBotao(this, x, 1120 + lin * 96, largB, 78, b.rotulo, b.cor, b.acao, teclasDaMesa(b.rotulo, i)));
      });
    }
    const colB = D ? { x: 1141, yDica: 40, yEspera: TELA_A / 2, larg: 240 } : { x: LARGURA / 2, yDica: 742, yEspera: 1160, larg: 640 };
    if (trocando && vezMinha) {
      const dica = comCauso ? (CAUSOS[corrida.causos[this.selecaoCauso!.i]!].dica ?? '') : 'Toque nas cartas que quer trocar';
      add(texto(this, colB.x, colB.yDica, dica, 20, '#e8dcb5', { fontStyle: 'italic', align: 'center', wordWrap: { width: colB.larg } }).setOrigin(0.5, D ? 0 : 0.5));
    } else if (botoes.length === 0 && !mao.terminada) {
      const aguardando = this.textoDeEspera();
      add(texto(this, colB.x, colB.yEspera, aguardando, D ? 22 : 24, '#b8ad8f', { fontStyle: 'italic', align: 'center', wordWrap: { width: colB.larg } }));
    }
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
    if (!config.confirmarBaralho) return this.aplicar(a);
    confirmar(this, `Ir ao baralho? ${this.adv.o} leva ${nivelTruco} tento${nivelTruco > 1 ? 's' : ''}.`, 'Ir ao baralho', () => this.aplicar(a));
  }

  /** Cartas, retrato e raiva do adversário. */
  protected desenharAdversario(novasPosicoes: Map<Carta, PosicaoCarta>) {
    const { L, mao, corrida } = this;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => this.por(o);
    // Cartas do adversário (o Rádio de Pilha mostra a primeira).
    const dele = mao.cartasNaMao(1);
    const revelada = corrida.revelaCarta ? mao.cartasIniciais[1][0] : undefined;
    const espiada = corrida.cartaEspiada(mao);
    // Monte: algumas cartas de costas, levemente desalinhadas.
    for (let k = 0; k < 3; k++) add(criarVerso(this, L.monte.x - k * 2, L.monte.y - k * 3, 62).setAngle(k * 3 - 3));
    dele.forEach((c, i) => {
      const x = L.centro + (i - (dele.length - 1) / 2) * L.passoDele;
      const carta = add(c === revelada || c === espiada ? criarCarta(this, c, x, L.yDele, L.largDele) : criarVerso(this, x, L.yDele, L.largDele));
      novasPosicoes.set(c, { x, y: L.yDele, escala: L.largDele / 120, dele: true });
      if (this.distribuindo) this.voarDoMonte(carta, x, L.yDele, (mao.mao === 1 ? 2 * i : 2 * i + 1) * TEMPO_DAR);
    });
    const retrato = this.chaveRetrato();
    if (retrato) add(this.add.image(L.retrato.x, L.retrato.y, retrato).setDisplaySize(84, 84));
    add(texto(this, L.retrato.x, L.retrato.y + 56, this.nomeAdv, 19, CORES.textoClaro, { fontStyle: 'bold', stroke: '#16241a', strokeThickness: 4 }));
    if (mao.mao === 1) add(texto(this, L.retrato.x, L.retrato.y + 82, 'é mão', 16, '#c9a227', { fontStyle: 'italic' }));
    this.desenharRaiva(L.retrato.x + 92, L.retrato.y);
  }

  /** Raiva: sobe quando ele corre dos seus cantos, desce quando ele quer. */
  protected desenharRaiva(xr: number, y: number) {
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => this.por(o);
    const raiva = this.mesa.raiva;
    add(texto(this, xr, y - 14, 'raiva', 16, raiva ? '#f0a0a0' : '#8f9a8a', { fontStyle: 'bold', stroke: '#16241a', strokeThickness: 4 }));
    for (let k = 0; k < RAIVA_MAXIMA; k++) {
      const pip = add(this.add.graphics());
      const px = xr + (k - (RAIVA_MAXIMA - 1) / 2) * 20;
      if (k < raiva) pip.fillStyle(0xe0452c).fillCircle(px, y + 12, 7);
      pip.lineStyle(2, k < raiva ? 0xffd76a : 0x8f9a8a).strokeCircle(px, y + 12, 7);
    }

  }

  /** A Noiva da Serra pegou carona nesta carta: uma faixa diz que ela ainda não pode sair. */
  private faixaDaCarona(larg: number): Phaser.GameObjects.Container {
    const alt = Math.round(larg * 0.19);
    const g = this.add.graphics();
    g.fillStyle(CORES.papel).fillRect(-larg / 2, -alt / 2, larg, alt);
    g.lineStyle(2, CORES.vermelho).strokeRect(-larg / 2, -alt / 2, larg, alt);
    return this.add.container(0, larg * 0.3, [g, texto(this, 0, 0, 'carona', Math.round(alt * 0.72), CORES.tinta, { fontStyle: 'bold' })]);
  }

  /** Cartas do adversário que estão viradas na mesa (Fantasma Tropeiro), menos as que um amuleto ou causo já mostrou. */
  protected cartasViradas(): readonly Carta[] {
    const { mao, corrida } = this;
    const revelada = corrida.revelaCarta ? mao.cartasIniciais[1][0] : undefined;
    const espiada = corrida.cartaEspiada(mao);
    return mao.cartasViradas.filter((c) => c !== revelada && c !== espiada);
  }

  /** Desenha uma carta de vaza: de costas se está virada, e virando se acabou de ser revelada. */
  protected cartaDaVaza(c: Carta, x: number, y: number, larg: number): Phaser.GameObjects.Container {
    if (this.cartasViradas().includes(c)) {
      this.viradasNaTela.add(c);
      return this.por(criarVerso(this, x, y, larg));
    }
    const carta = this.por(criarCarta(this, c, x, y, larg));
    if (this.viradasNaTela.delete(c)) {
      carta.scaleX = 0.01;
      this.tweens.add({ targets: carta, scaleX: 1, duration: 260, ease: 'Cubic.easeOut' });
    }
    return carta;
  }
  private viradasNaTela = new Set<Carta>();

  /** O que o chefe fez nesta mão ou, com a Porca, quantos leitões já estão soltos. */
  protected avisoDoChefe(): string | null {
    const { mesa, mao, corrida } = this;
    if (corrida.chefeAtual === 'porca_dos_sete_leitoes') {
      const maos = mesa.historico.map((h) => h.mao);
      if (!maos.includes(mao)) maos.push(mao);
      return `Leitões soltos: ${(LEITOES_NO_COMECO + leitoesSoltos(maos)) % LEITOES} de ${LEITOES}`;
    }
    return mesa.maoAtual === mao ? mesa.avisoDaMao : null;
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
        const nova = resolvida && i >= this.vazasDestacadas;
        const venceu = resolvida && vaza.vencedor === j;
        if (venceu) {
          // Moldura dourada na carta que levou a vaza.
          const brilho = add(this.add.graphics());
          brilho.lineStyle(5, 0xffd76a, 0.9).strokeRoundedRect(x - lv / 2 - 4, y - av / 2 - 4, lv + 8, av + 8, 14);
          if (nova) {
            brilho.setAlpha(0);
            this.tweens.add({ targets: brilho, alpha: 1, delay: 300, duration: 250 });
          }
        }
        const carta = this.cartaDaVaza(c, x, y, lv);
        this.cartasNaMesa.push(carta);
        const alvoAlfa = resolvida && !venceu ? (vaza.vencedor === null ? 0.85 : 0.5) : 1;
        const jogadaAgora = this.ultimaJogada && this.ultimaJogada.jogador === j && this.ultimaJogada.vaza === i;
        if (jogadaAgora) {
          // A carta sai de onde estava (na mão ou com o adversário) e desliza até a vaza.
          const origem = this.posicoes.get(c) ?? { x, y: j === 1 ? L.yDele : L.yMinha, escala: j === 1 ? 0.7 : 1.4, dele: j === 1 };
          carta.setPosition(origem.x, origem.y).setScale(origem.escala);
          if (origem.dele) carta.scaleX = 0.01; // vira enquanto vem
          carta.setAngle(j === 1 ? -8 : 8);
          this.tweens.add({ targets: carta, x, y, scaleX: 1, scaleY: 1, angle: 0, duration: 300, ease: 'Cubic.easeOut' });
        }
        if (nova && alvoAlfa < 1) {
          this.tweens.add({ targets: carta, alpha: alvoAlfa, delay: 350, duration: 300 });
        } else carta.setAlpha(alvoAlfa);
        if (nova && venceu) {
          this.tweens.add({ targets: carta, scale: 1.12, delay: 300, duration: 160, yoyo: true, ease: 'Quad.easeOut' });
        }
      }
      if (vaza.vencedor !== undefined) {
        const marca = vaza.vencedor === null ? 'parda' : vaza.vencedor === 0 ? this.textos.vazaSua : this.adv.do;
        const cor = vaza.vencedor === 0 ? '#9fe09a' : vaza.vencedor === 1 ? '#f0a0a0' : '#e8dcb5';
        const rotulo = add(texto(this, x, L.yRotuloVaza, marca, 20, cor, { fontStyle: 'bold', stroke: '#16241a', strokeThickness: 4 }));
        if (i >= this.vazasDestacadas) {
          rotulo.setScale(0);
          this.tweens.add({ targets: rotulo, scale: 1, delay: 350, duration: 220, ease: 'Back.easeOut' });
        }
      }
    });
  }

  /** Deitada, uma segunda linha de amuletos empurra os atalhos e o envido para baixo. */
  protected get desceAmuletos(): number {
    const n = this.corrida.amuletos.length;
    return PAISAGEM && n > 7 ? (Math.ceil(n / 7) - 1) * 46 : 0;
  }

  /** Os pontos de envido ou flor do jogador e o aviso desta mão. */
  protected desenharInfo() {
    const { L, mao, corrida } = this;
    const D = PAISAGEM;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => this.por(o);
    const escondida = corrida.escondeCartas;
    let info = mao.temFlorDe(0) ? `Você tem flor (${mao.pontosFlorDe(0)})` : mao.semEnvido ? 'Sem envido' : `Seu envido: ${mao.pontosEnvidoDe(0)}`;
    if (escondida) info = mao.temFlorDe(0) ? 'Você tem flor (?)' : mao.semEnvido ? 'Sem envido' : 'Seu envido: ?';
    const revelado = corrida.revelaEnvido && !mao.semEnvido ? `${this.adv.curto}: ${mao.temFlorDe(1) ? `flor ${mao.pontosFlorDe(1)}` : `envido ${mao.pontosEnvidoDe(1)}`}` : null;
    // Em pé, a dica da troca (ou do causo) aparece no lugar desta linha.
    const trocandoAgora = !D && !!(this.selecaoTroca ?? this.selecaoCauso) && this.podeMexer();
    if (!trocandoAgora) {
      // Em pé, uma linha embaixo da mesa; deitada, na coluna da esquerda, longe das cartas.
      const partes = [info, ...(revelado ? [revelado] : []), ...(mao.mao === 0 ? ['você é mão'] : [])];
      const pi = L.info;
      add(
        texto(this, pi.x, pi.y + this.desceAmuletos, D ? partes.join('\n') : partes.join('  ·  '), 21, '#e8dcb5', { lineSpacing: 4, wordWrap: { width: pi.larg } }).setOrigin(pi.origem, D ? 0 : 0.5),
      );
    }
    const aviso = this.avisoDoChefe();
    if (aviso) {
      add(texto(this, L.centro, L.yAviso, aviso, D ? 17 : 19, '#f0a0a0', { fontStyle: 'bold', align: 'center', wordWrap: { width: D ? 600 : 640 } }));
    }
  }

  /** Quadro fixo à esquerda da mesa: quanto a mão em andamento já vale para você. */
  protected criarQuadroNestaMao(_lastro: number, _tentos: number, gana: number): Phaser.GameObjects.Container {
    // Medalhão da Gana da mão: quanto a Glória desta mão vai ser multiplicada.
    const cont = this.add.container(this.L.gana.x, this.L.gana.y);
    const turbinada = gana > 1;
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35).fillCircle(2, 4, 50);
    g.fillStyle(turbinada ? 0x6b1f1f : 0x0d1610, 0.9).fillCircle(0, 0, 50);
    g.lineStyle(turbinada ? 4 : 2, turbinada ? 0xffd76a : 0xffffff, turbinada ? 1 : 0.3).strokeCircle(0, 0, 50);
    cont.add(g);
    cont.add(texto(this, 0, -26, 'Gana', 17, turbinada ? '#ffd76a' : '#e8dcb5', { fontStyle: 'italic' }));
    cont.add(texto(this, 0, 10, `×${String(gana).replace('.', ',')}`, turbinada ? 38 : 32, turbinada ? '#ffd76a' : '#f4ead2', { fontStyle: 'bold' }));
    cont.setSize(100, 100);
    return cont;
  }


  protected rotuloBotao(a: Acao): { rotulo: string; cor: number } {
    switch (a.tipo) {
      case 'cantar':
        return {
          rotulo: NOME_CANTO[a.canto],
          cor: a.canto.includes('flor') ? COR_FLOR : ['truco', 'retruco', 'vale_quatro'].includes(a.canto) ? CORES.vermelho : CORES.azul,
        };
      case 'quero':
        return { rotulo: 'Quero', cor: CORES.erva };
      case 'nao_quero':
        return { rotulo: 'Não quero', cor: CORES.couroClaro };
      case 'ir_ao_baralho':
        return { rotulo: 'Ir ao baralho', cor: CORES.couro };
      default:
        return { rotulo: '', cor: 0 };
    }
  }

  // ---------- Causos ----------

  protected indicesNaMao(cartas: readonly Carta[]): number[] {
    const naMao = this.mao.cartasNaMao(0);
    return cartas.map((c) => naMao.indexOf(c));
  }

  /** Lista dos causos do jogador, com o botão de usar cada um. */
  protected mostrarCausos() {
    const c = this.corrida;
    const n = c.causos.length;
    if (!n) return;
    // Cada causo ocupa a altura do seu texto, com o botão logo abaixo.
    const blocos = c.causos.map((id) => {
      const def = CAUSOS[id];
      const nome = texto(this, 190, 0, def.nome, 25, CORES.tinta, { fontStyle: 'bold', wordWrap: { width: 470 } }).setOrigin(0, 0);
      const desc = texto(this, 190, 0, def.descricao, 19, CORES.tinta, { wordWrap: { width: 470 } }).setOrigin(0, 0);
      const altBloco = Math.max(210, 20 + nome.height + 8 + desc.height + 86);
      return { nome, desc, altBloco };
    });
    const alt = 190 + blocos.reduce((t, b) => t + b.altBloco + 20, 0);
    const { cont, topo } = this.abrir(alt);
    cont.add(cabecalho(this, LARGURA / 2, topo + 56, 'Seus causos', 38, CORES.tinta));
    let yBloco = topo + 100;
    c.causos.forEach((id, i) => {
      const def = CAUSOS[id];
      const { nome, desc, altBloco } = blocos[i]!;
      const y = yBloco;
      yBloco += altBloco + 20;
      const g = this.add.graphics();
      g.fillStyle(CORES.papelSombra).fillRoundedRect(50, y, LARGURA - 100, altBloco, 18);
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
        criarBotao(this, LARGURA / 2 + 60, y + altBloco - 40, 300, 56, rotulo, pode ? CORES.erva : 0x6b6158, () => {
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
    });
    cont.add(
      criarBotao(this, LARGURA / 2, topo + alt - 50, 240, 64, 'Fechar', CORES.couroClaro, () => {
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
      if (id === 'ferreiro' && sel.cartas.length) avisar(this, 'A mais forte do naipe não sobe. Escolha outra carta.');
      else if (id === 'payador' && sel.cartas.length) avisar(this, 'O 4 não desce. Escolha outra carta.');
      return;
    }
    this.selecaoCauso = null;
    this.usarCauso(sel.i, indices);
  }

  protected usarCauso(i: number, indices: number[]) {
    const def = CAUSOS[this.corrida.causos[i]!];
    const resultado = this.corrida.usarCauso(i, indices);
    salvarCorrida(this.corrida);
    avisar(this, `${def.nome}: ${resultado}`);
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
    this.mesa.trocarCartas(sel);
    this.selecaoTroca = null;
    this.balao(0, gratis ? 'A vela do Negrinho trouxe carta nova!' : 'Um mate e cartas novas!');
    this.desenhar();
  }

  // ---------- Efeitos ----------

  /** Carta que sai do monte e vai para o lugar dela, girando. */
  protected voarDoMonte(carta: Phaser.GameObjects.Container, x: number, y: number, atraso: number) {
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
    const t = texto(this, 0, 0, fala, grande ? 40 : 32, CORES.tinta, { fontStyle: 'bold' });
    const larg = t.width + 48;
    const alt = t.height + 24;
    // A borda diz o tipo do canto: vermelho truco, azul envido, verde flor.
    const borda = !canto ? CORES.ouro : canto.includes('envido') ? CORES.azul : canto.includes('flor') ? COR_FLOR : CORES.vermelho;
    const g = this.add.graphics();
    // Ponta do balão apontando para quem falou.
    const py = j === 1 ? -alt / 2 : alt / 2;
    const dir = j === 1 ? -1 : 1;
    g.fillStyle(0x000000, 0.3).fillRoundedRect(-larg / 2 + 4, -alt / 2 + 6, larg, alt, 18);
    g.fillStyle(CORES.papel).fillTriangle(-16, py, 16, py, 0, py + dir * 22);
    g.lineStyle(4, borda).lineBetween(-16, py, 0, py + dir * 22).lineBetween(16, py, 0, py + dir * 22);
    g.fillStyle(CORES.papel).fillRoundedRect(-larg / 2, -alt / 2, larg, alt, 18);
    g.lineStyle(4, borda).strokeRoundedRect(-larg / 2, -alt / 2, larg, alt, 18);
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

  protected readonly textos = { maoSua: 'Mão sua!', vazaSua: 'sua', campeao: 'Você venceu' };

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
    const cor = ehFlor ? COR_FLOR : CORES.azul;
    const titulo = ehFlor ? 'FLOR' : 'ENVIDO';
    const empate = meu === dele ? this.textoDoEmpate(vencedor) : '';
    const yP = empate ? 0 : 14;
    const tTitulo = texto(this, 0, yP - 44, titulo, 18, '#7a5a2a', { fontStyle: 'bold', letterSpacing: 3 });
    const tPlacar = texto(this, 0, yP, `${this.nos} ${meu}  ×  ${dele} ${this.eles}`, 38, CORES.tinta, { fontStyle: 'bold' });
    const tEmpate = texto(this, 0, 42, empate, 18, '#7a5a2a', { fontStyle: 'italic' });
    const larg = Math.max(tPlacar.width, tEmpate.width) + 64;
    const alt = empate ? 150 : 116;
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.3).fillRoundedRect(-larg / 2 + 4, -alt / 2 + 6, larg, alt, 18);
    g.fillStyle(CORES.papel).fillRoundedRect(-larg / 2, -alt / 2, larg, alt, 18);
    g.lineStyle(4, cor).strokeRoundedRect(-larg / 2, -alt / 2, larg, alt, 18);
    // Sublinha os pontos de quem levou.
    const meio = tPlacar.width / 2;
    g.lineStyle(4, vencedor === 0 ? 0x4a8a3a : CORES.vermelho);
    if (vencedor === 0) g.lineBetween(-meio, yP + 24, -meio + tPlacar.width * 0.42, yP + 24);
    else g.lineBetween(meio - tPlacar.width * 0.42, yP + 24, meio, yP + 24);
    const y = (this.L.yBalao[0] + this.L.yBalao[1]) / 2;
    const cont = this.add.container(this.L.centro, y, [g, tTitulo, tPlacar, tEmpate]).setDepth(55).setScale(0.6);
    this.tweens.add({ targets: cont, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.tweens.add({ targets: cont, alpha: 0, delay: 2600 * fatorEspera(), duration: 300, onComplete: () => cont.destroy() });
  }

  protected flutuar(j: Jogador, msg: string) {
    const y = this.L.yFlutuar[j];
    const t = texto(this, this.L.centro, y, msg, 30, j === 0 ? '#9fe09a' : '#f0a0a0', {
      fontStyle: 'bold',
      stroke: '#000000',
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
    // Textos que mudam de tamanho (regra do chefe, "Texto maior") medidos antes de montar o painel.
    const tRegra = chefe ? texto(this, LARGURA / 2, 0, CHEFES[chefe].regra, 24, '#9b2a2a', { fontStyle: 'bold', align: 'center', wordWrap: { width: LARGURA - 180 } }) : null;
    const tRaiva = texto(this, LARGURA / 2, 0, 'Cada vez que corre do seu canto, fica mais brabo e passa a querer com jogo pior. Quando quer, desabafa.', 20, '#7a5a2a', {
      fontStyle: 'italic',
      align: 'center',
      wordWrap: { width: LARGURA - 160 },
    });
    const altRegra = tRegra ? Math.max(88, tRegra.height + 28) : 0;
    const yRaiva = 350 + (tRegra ? altRegra + 24 : 0) + tRaiva.height / 2;
    const alt = Math.max(chefe ? 640 : 560, yRaiva + tRaiva.height / 2 + 140);
    const { cont, topo } = this.abrir(alt, 90);
    const estilo = chefe
      ? CHEFES[chefe].assombracao
        ? 'Assombração: o chefe do pago'
        : 'Patrão: o chefe do pago'
      : corrida.tipoMesa === 'peao'
        ? 'Canta só com jogo bom e quase não blefa'
        : corrida.tipoMesa === 'capataz'
          ? 'Blefa bastante e sobe o truco fácil'
          : 'Joga bem e blefa na hora certa';
    const retrato = this.chaveRetrato();
    if (retrato) cont.add(this.add.image(LARGURA / 2, topo - 10, retrato).setDisplaySize(170, 170));
    cont.add(texto(this, LARGURA / 2, topo + 96, `PAGO ${corrida.pago} DE ${TOTAL_PAGOS}`, 18, '#7a5a2a', { fontStyle: 'bold', letterSpacing: 3 }));
    cont.add(cabecalho(this, LARGURA / 2, topo + 142, chefe ? CHEFES[chefe].nome : `Mesa ${nomesDoAdversario(corrida).do}`, chefe && CHEFES[chefe].nome.length > 23 ? 44 : 50, CORES.tinta));
    cont.add(texto(this, LARGURA / 2, topo + 192, estilo, 22, '#7a5a2a', { fontStyle: 'italic' }));
    // Meta e limite em dois selos, no lugar da frase comprida.
    const ys = topo + 280;
    cont.add(criarSelo(this, LARGURA / 2 - 148, ys, 280, 'gloria', String(mesa.metaGloria), 'Glória para vencer', '#8a6408'));
    cont.add(criarSelo(this, LARGURA / 2 + 148, ys, 280, 'tentos', String(mesa.alvoAdversario), 'tentos e você perde', '#9b2a2a'));
    if (tRegra) {
      const y0 = topo + 350;
      const g = this.add.graphics();
      g.fillStyle(0x9b2a2a, 0.08).fillRoundedRect(70, y0, LARGURA - 140, altRegra, 16);
      g.lineStyle(2, 0x9b2a2a, 0.6).strokeRoundedRect(70, y0, LARGURA - 140, altRegra, 16);
      cont.add(g);
      cont.add(tRegra.setY(y0 + altRegra / 2));
    }
    cont.add(tRaiva.setY(topo + yRaiva));
    const yb = topo + alt - 82;
    const sentar = () => {
      this.fecharPainel();
      this.proximaMao();
    };
    cont.add(criarBotao(this, LARGURA / 2, yb, 300, 86, 'Sentar à mesa', CORES.erva, sentar));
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
      { rotulo: 'Continuar', cor: CORES.erva, acao: voltar },
      { rotulo: 'Lista de cartas', acao: () => { this.pausar(false); this.mostrarForcaDasCartas(); } },
      { rotulo: 'Como jogar', acao: () => mostrarComoJogar(this, () => this.abrirMenuDepois()) },
      { rotulo: 'Configurações', acao: () => mostrarConfiguracoes(this, () => this.abrirMenuDepois()) },
    ];
    if (config.modoTeste && !this.corrida.emDupla) itens.push({ rotulo: 'Ferramentas de teste', acao: () => this.mostrarFerramentas() });
    itens.push(this.itemDeSair());
    mostrarListaDeBotoes(this, 'Menu', itens);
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

  /** Atalhos para testar: só aparecem com o "Modo de teste" ligado. */
  protected mostrarFerramentas() {
    const c = this.corrida;
    const ids = Object.keys(CHEFES) as IdChefe[];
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
            c.pila += 20;
            salvarCorrida(c);
            this.abrirMenuDepois();
          },
        },
        {
          rotulo: 'Vencer esta mesa agora',
          cor: CORES.erva,
          acao: () => {
            this.pausar(false);
            this.mesa.gloria = Math.max(this.mesa.gloria, this.mesa.metaGloria);
            this.fimDaMesa();
          },
        },
        {
          rotulo: 'Perder esta mesa agora',
          cor: CORES.vermelho,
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
        { rotulo: 'Voltar', cor: CORES.couroClaro, acao: () => this.abrirMenuDepois() },
      ],
      'Para testar mais rápido. Desligue em Configurações.',
    );
  }

  /** Tabela de força, com a mão do jogador destacada e avisos do que muda nesta mesa. */
  protected mostrarForcaDasCartas() {
    this.pausar(true);
    const notas: string[] = [];
    if (this.corrida.amuletosAtivos.some((a) => a.id === 'ferradura_torta')) notas.push('Ferradura Torta: os 4 empatam com os 3.');
    if (this.mesa.avisoDaMao?.includes('Lua cheia')) notas.push('Lua cheia: nesta mão a ordem está invertida!');
    if (this.corrida.chefeAtual === 'juiz_de_paz') notas.push('Juiz de Paz: a parda é dele.');
    const minhas = this.corrida.escondeCartas ? [] : this.mao.cartasNaMao(0);
    this.painel = this.add.container(0, 0); // marca que há painel aberto
    mostrarOrdemDasCartas(this, minhas, notas, () => {
      this.painel?.destroy();
      this.painel = null;
      this.pausar(false);
      this.desenhar();
    });
  }

  protected quemFoi(e: Evento & { jogador: Jogador }): string {
    return e.jogador === 0 ? 'Você' : this.adv.curto;
  }

  /** O que aconteceu nesta mão, em ordem. */
  protected mostrarHistorico() {
    const mao = this.mao;
    const quem = (e: Evento & { jogador: Jogador }) => this.quemFoi(e);
    const linhas: string[] = [];
    const poncho = this.corrida.amuletosAtivos.some((a) => a.id === 'poncho_velho');
    for (const e of mao.eventos) {
      if (e.tipo === 'cantou') linhas.push(`${quem(e)}: ${NOME_CANTO[e.canto]}!`);
      else if (e.tipo === 'quis') linhas.push(`${quem(e)}: Quero.`);
      else if (e.tipo === 'nao_quis') linhas.push(`${quem(e)}: Não quero.`);
      else if (e.tipo === 'foi_ao_baralho') linhas.push(`${quem(e)} foi ao baralho.`);
      else if (e.tipo === 'jogou') linhas.push(`${quem(e)} jogou ${this.cartasViradas().includes(e.carta) ? 'uma carta virada' : nomeCarta(e.carta)}.`);
      else if (e.tipo === 'saci') linhas.push(`  O Saci trocou ${nomeCarta(e.sai)} por ${nomeCarta(e.entra)}.`);
      else if (e.tipo === 'vaza') linhas.push(`  → ${e.indice + 1}ª vaza: ${e.vencedor === null ? 'parda' : e.vencedor === 0 ? this.textos.vazaSua : this.adv.do}`);
      else if (e.tipo === 'pontos') {
        // Poncho Velho: o "não quero" rende só metade (arredondada para baixo) ao adversário.
        const naoQuero = ['truco_nao_querido', 'envido_nao_querido', 'contraflor_nao_querida'].includes(e.motivo);
        if (poncho && e.jogador === 1 && naoQuero) {
          const leva = e.pontos - Math.ceil(e.pontos / 2);
          linhas.push(`  → ${quem(e)} +${leva} (${NOME_MOTIVO[e.motivo]}: eram ${e.pontos}, o Poncho Velho cortou pela metade)`);
        } else {
          const d = this.disputa(e.motivo);
          const placar = d ? `, ${this.nos} ${d[0]} × ${d[1]} ${this.eles}` : '';
          linhas.push(`  → ${quem(e)} +${e.pontos} (${NOME_MOTIVO[e.motivo]}${placar})`);
        }
      }
    }
    const { cont, topo } = this.abrir(1000);
    cont.add(cabecalho(this, LARGURA / 2, topo + 60, 'Histórico da mão', 40, CORES.tinta));
    const ultimas = linhas.slice(-22);
    cont.add(
      texto(this, 70, topo + 120, ultimas.join('\n') || 'Nada ainda.', 22, CORES.tinta, { lineSpacing: 4, wordWrap: { width: LARGURA - 140 } }).setOrigin(0, 0),
    );
    cont.add(
      criarBotao(this, LARGURA / 2, topo + 920, 240, 76, 'Fechar', CORES.couroClaro, () => {
        this.fecharPainel();
        this.desenhar();
      }),
    );
  }

  protected mostrarRegraDoChefe() {
    const chefe = this.corrida.chefeAtual;
    if (!chefe) return;
    const { cont, topo } = this.abrir(400);
    cont.add(cabecalho(this, LARGURA / 2, topo + 80, CHEFES[chefe].nome, 42, CORES.tinta));
    cont.add(texto(this, LARGURA / 2, topo + 180, CHEFES[chefe].regra, 28, '#9b2a2a', { fontStyle: 'bold', align: 'center', wordWrap: { width: 560 } }));
    cont.add(
      criarBotao(this, LARGURA / 2, topo + 320, 240, 76, 'Fechar', CORES.couroClaro, () => {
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
    const desc = texto(this, LARGURA / 2, 0, descricaoAmuleto(def.descricao, a.acabamento), 26, CORES.tinta, { align: 'center', wordWrap: { width: 560 } }).setOrigin(0.5, 0);
    const alt = Math.max(420, 230 + desc.height + 130);
    const { cont, topo } = this.abrir(alt);
    cont.add(criarFichaAmuleto(this, LARGURA / 2, topo + 70, 36, def.nome, def.raridade, '', a.acabamento));
    cont.add(cabecalho(this, LARGURA / 2, topo + 145, def.nome, 38, CORES.tinta));
    cont.add(texto(this, LARGURA / 2, topo + 188, rotuloAmuleto(def.raridade, a.acabamento), 22, '#7a5a2a', { fontStyle: 'italic' }));
    cont.add(desc.setY(topo + 222));
    cont.add(
      criarBotao(this, LARGURA / 2, topo + alt - 66, 240, 76, 'Fechar', CORES.couroClaro, () => {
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
    const t = texto(this, x, y, msg, tamanho, cor, { fontStyle: 'bold', stroke: '#000000', strokeThickness: 6, align: 'center', wordWrap: { width: 600 } }).setDepth(90);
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
    g.lineStyle(6, 0xffd76a, 1);
    if (redondo) g.strokeCircle(x, y, larg / 2);
    else g.strokeRoundedRect(x - larg / 2, y - alt / 2, larg, alt, 12);
    this.tweens.add({ targets: g, alpha: 0, delay: 250, duration: 500, onComplete: () => g.destroy() });
  }

  /** Ficha de truco (para a contagem): disco com borda listrada. */
  protected criarFicha(cor: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics().setDepth(92);
    g.fillStyle(0x000000, 0.35).fillCircle(1, 3, 13);
    g.fillStyle(cor).fillCircle(0, 0, 13);
    g.lineStyle(3, 0xffffff, 0.85);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      g.beginPath();
      g.arc(0, 0, 11.5, a, a + 0.42);
      g.strokePath();
    }
    g.fillStyle(tom(cor, 0.25)).fillCircle(0, 0, 7);
    g.lineStyle(1.5, 0xffffff, 0.5).strokeCircle(0, 0, 7);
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
          const c = this.add.circle(x2, y2, 10, 0xffffff, 0.8).setDepth(93);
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
    const sombra = this.add.rectangle(TELA_L / 2, TELA_A / 2, LARG_FUNDO, TELA_A, 0x000000, 0).setDepth(86);
    this.tweens.add({ targets: sombra, fillAlpha: 0.45, duration: 200 });
    // Raios de sol girando atrás do número.
    const raios = this.add.graphics({ x: cx, y: cy }).setDepth(87);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      raios.fillStyle(k % 2 ? 0xffd76a : 0xffb030, 0.22);
      raios.fillTriangle(0, 0, Math.cos(a - 0.12) * 330, Math.sin(a - 0.12) * 330, Math.cos(a + 0.12) * 330, Math.sin(a + 0.12) * 330);
    }
    raios.setScale(0);
    this.tweens.add({ targets: raios, scale: 1, duration: 400 * f, ease: 'Back.easeOut' });
    const giro = this.tweens.add({ targets: raios, angle: 360, duration: 9000, repeat: -1 });
    const num = cabecalho(this, cx, cy, '+0', 150, '#ffd76a', {
      stroke: '#3a1f08',
      strokeThickness: 12,
      shadow: { offsetX: 0, offsetY: 6, color: '#000000', blur: 10, fill: true },
    })
      .setDepth(89)
      .setScale(0.4);
    const sub = texto(this, cx, cy + 118, 'de Glória', 34, '#f4ead2', { fontStyle: 'italic', stroke: '#000000', strokeThickness: 6 }).setDepth(89).setAlpha(0);
    // Sobe rolando, com um tranco a cada dezena.
    let ultimo = 0;
    await new Promise<void>((ok) =>
      this.tweens.addCounter({
        from: 0,
        to: gloria,
        duration: Math.min(1400, 500 + gloria * 3) * f,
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
    const cores = [0x3a78b0, 0xc9a227, 0xc4453a, 0xffd76a];
    for (let k = 0; k < 18; k++) {
      const fi = this.criarFicha(cores[k % cores.length]!).setPosition(cx, cy).setDepth(88);
      const a = (k / 18) * Math.PI * 2 + Math.random() * 0.2;
      const d = Phaser.Math.Between(170, 300);
      this.tweens.add({ targets: fi, x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, angle: 720, alpha: 0, scale: 0.5, duration: 700, ease: 'Cubic.easeOut', onComplete: () => fi.destroy() });
    }
    if (grande) this.cameras.main.shake(260, 0.008);
    const fecha = this.mesa.gloria >= this.mesa.metaGloria;
    if (fecha) {
      const meta = cabecalho(this, cx, cy - 120, 'Meta batida!', 52, '#9fe09a', { stroke: '#0d1610', strokeThickness: 8 }).setDepth(89).setScale(0);
      this.tweens.add({ targets: meta, scale: 1, duration: 300, ease: 'Back.easeOut' });
      this.tweens.add({ targets: meta, alpha: 0, delay: 900 * f, duration: 300, onComplete: () => meta.destroy() });
    }
    await this.esperar(fecha ? 1100 : 750);
    // Voa para o placar de cima.
    this.tweens.add({ targets: [raios, sub, sombra], alpha: 0, duration: 250 });
    await new Promise<void>((ok) =>
      this.tweens.add({ targets: num, x: this.L.gloriaHud.x, y: this.L.gloriaHud.y, scale: 0.28, duration: this.acelerar ? 150 : 420, ease: 'Cubic.easeIn', onComplete: () => ok() }),
    );
    giro.stop();
    for (const o of [raios, num, sub, sombra]) o.destroy();
  }

  /**
   * Monta a Glória da mão na frente do jogador, passo a passo: cada carta soma o lastro,
   * cada canto e amuleto acende, os contadores sobem e no fim a barra enche.
   * Tocar na tela acelera.
   */
  protected async animarPontuacao(resumo: ResumoGloria, gloriaAntes = this.mesa.gloria - resumo.gloria) {
    const passos = resumo.passos ?? [];
    if (passos.length === 0) {
      this.mostrarResumo(resumo);
      return;
    }
    this.acelerar = false;
    this.gloriaExibida = gloriaAntes;
    this.desenhar();

    // Toque em qualquer lugar acelera.
    const pegaToque = this.add.rectangle(TELA_L / 2, TELA_A / 2, LARG_FUNDO, TELA_A, 0x000000, 0.001).setDepth(79).setInteractive();
    pegaToque.on('pointerup', () => (this.acelerar = true));

    // Placar da conta: (Lastro + 20 × Tentos) × Gana.
    const placar = this.add.container(0, 0).setDepth(80);
    // Em pé: faixa embaixo com as caixas lado a lado. Deitada: coluna à direita, uma embaixo da outra.
    const D = PAISAGEM;
    const fundo = this.add.graphics();
    const area = D ? { x: 1010, y: 40, l: 262, a: 640 } : { x: 16, y: 1040, l: LARGURA - 32, a: 226 };
    fundo.fillStyle(0x0d1610, 0.92).fillRoundedRect(area.x, area.y, area.l, area.a, 24);
    fundo.lineStyle(3, CORES.ouro, 0.8).strokeRoundedRect(area.x, area.y, area.l, area.a, 24);
    placar.add(fundo);
    const legenda = texto(this, D ? 1141 : LARGURA / 2, D ? 86 : 1078, 'Contando a Glória...', D ? 21 : 24, '#e8dcb5', { fontStyle: 'italic', align: 'center', wordWrap: { width: area.l - 20 } });
    placar.add(legenda);
    const posCaixa = D
      ? [{ x: 1141, y: 140 }, { x: 1141, y: 330 }, { x: 1141, y: 520 }]
      : [{ x: 130, y: 1120 }, { x: LARGURA / 2, y: 1120 }, { x: LARGURA - 130, y: 1120 }];
    const caixa = (k: number, rotulo: string, cor: number) => {
      const { x, y } = posCaixa[k]!;
      const g = this.add.graphics();
      g.fillStyle(cor).fillRoundedRect(x - 95, y, 190, 100, 18);
      g.lineStyle(3, 0xffffff, 0.3).strokeRoundedRect(x - 95, y, 190, 100, 18);
      const r = texto(this, x, y + 16, rotulo, 18, '#f4ead2');
      const v = texto(this, x, y + 66, '0', 44, '#ffffff', { fontStyle: 'bold' });
      const cont = this.add.container(0, 0, [g, r, v]);
      placar.add(cont);
      return v;
    };
    const vLastro = caixa(0, 'Lastro', CORES.azul);
    const vTentos = caixa(1, `Tentos × ${GLORIA_POR_TENTO}`, 0x5a4a2a);
    const vGana = caixa(2, 'Gana', CORES.vermelho);
    vGana.setText('1');
    placar.add(texto(this, D ? 1141 : 245, D ? 285 : 1170, '+', 36, '#f4ead2', { fontStyle: 'bold' }));
    placar.add(texto(this, D ? 1141 : LARGURA - 245, D ? 475 : 1170, '×', 36, '#f4ead2', { fontStyle: 'bold' }));
    const pulsar = (t: Phaser.GameObjects.Text) => {
      t.setScale(1.3);
      this.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Cubic.easeOut' });
    };
    const ALVO = {
      lastro: { x: posCaixa[0]!.x, y: posCaixa[0]!.y + 50 },
      tentos: { x: posCaixa[1]!.x, y: posCaixa[1]!.y + 50 },
      gana: { x: posCaixa[2]!.x, y: posCaixa[2]!.y + 50 },
    };
    const COR_FICHA = { lastro: 0x3a78b0, tentos: 0xc9a227, gana: 0xc4453a };
    /** O número rola do valor antigo ao novo depois que as fichas chegam. */
    const rolar = (t: Phaser.GameObjects.Text, de: number, ate: number, atraso: number, fmt = (v: number) => String(Math.round(v))) => {
      const dur = this.acelerar ? 80 : 320 * fatorEspera();
      this.tweens.addCounter({
        from: de,
        to: ate,
        delay: this.acelerar ? 0 : atraso,
        duration: dur,
        ease: 'Cubic.easeOut',
        onStart: () => pulsar(t),
        onUpdate: (tw) => t.setText(fmt(tw.getValue() ?? ate)),
        onComplete: () => t.setText(fmt(ate)),
      });
    };
    const fmtGana = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

    let antes = { lastro: 0, gana: 1, tentos: 0 };
    for (const p of passos) {
      // De onde veio o ponto.
      const L = this.L;
      let origem = { x: L.centro, y: L.ySubir + 20 };
      if (p.vaza !== undefined) {
        const x = L.xVaza(p.vaza);
        origem = { x: x + L.dxMinha, y: L.yVazaMinha };
        this.brilhar(x + L.dxMinha, L.yVazaMinha, L.largVaza * 1.1, L.largVaza * 1.55);
        this.subir(x, L.yVazaMinha - 10, p.nome ? `${p.nome}\n${p.texto}` : p.texto, p.origem === 'pila' ? '#ffd76a' : '#9fd0ff', p.nome ? 22 : 30);
      } else if (p.origem === 'amuleto') {
        const i = this.corrida.amuletos.findIndex((a) => a.id === p.idAmuleto);
        const pa = L.amuleto(Math.max(0, i), this.corrida.amuletos.length);
        origem = { x: pa.x, y: pa.y };
        this.brilhar(pa.x, pa.y, pa.r * 2.5, pa.r * 2.5, true);
        this.subir(Math.max(170, Math.min(TELA_L - 170, pa.x)), L.ySubirAmuleto, `${p.nome}: ${p.texto}`, '#ffd76a', 26);
      } else if (p.origem === 'vitoria') {
        this.subir(L.centro, L.ySubir, `Mão vencida!  ${p.texto}`, '#9fe09a', 34);
      } else if (p.origem === 'tentos') {
        this.subir(L.centro, D ? L.ySubir + 60 : 1000, p.texto, '#f4ead2', 28);
      } else if (p.origem === 'canto') {
        const titulo = p.nome ?? NOME_BENZIVEL[p.canto!];
        this.subir(L.centro, L.ySubir, `${titulo}!${p.texto.includes('Gana') || p.nome ? `  ${p.texto}` : ''}`, '#ff9f9f', 34);
      } else if (p.origem === 'benzedura') {
        this.subir(L.centro, L.ySubir, `Benzedura de ${NOME_BENZIVEL[p.canto!]}\n${p.texto}`, '#ffd76a', 28);
      } else {
        this.subir(L.centro, L.ySubir, `${p.nome ?? ''}: ${p.texto}`, p.origem === 'chefe' ? '#ff9f9f' : '#ffd76a', 28);
      }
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
      await this.esperar(Math.max(650, chegada / Math.max(0.5, fatorEspera()) + 300));
    }

    // O total: número grande no meio da mesa, subindo, com raios atrás.
    legenda.setText('(Lastro + Tentos) × Gana').setColor('#ffd76a');
    await this.esperar(250);
    await this.mostrarTotal(resumo.gloria);
    await this.depoisDaMinhaConta();
    this.gloriaExibida = null;
    this.desenhar();
    this.brilhar(this.L.barraHud.x, this.L.barraHud.y, this.L.barraHud.l, 34);
    await this.esperar(500);
    placar.destroy();
    pegaToque.destroy();
    this.mostrarResumo(resumo);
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
    const tLinhas = texto(this, LARGURA / 2, 0, linhas.join('\n') || 'Ninguém marcou tentos', 22, '#5a4030', { align: 'center', lineSpacing: 4, wordWrap: { width: 580 } }).setOrigin(0.5, 0);
    const extra = Math.max(0, tLinhas.height - 64);
    const alt = 720 + extra;
    const { cont, topo: topoPainel } = this.abrir(alt);
    cont.add(cabecalho(this, LARGURA / 2, topoPainel + 58, titulo, 46, mao.vencedor === 1 ? '#9b2a2a' : CORES.tinta));
    cont.add(tLinhas.setY(topoPainel + 92));
    const topo = topoPainel + extra;

    // Cartas do adversário, menores.
    const yc = topo + 250;
    cont.add(texto(this, LARGURA / 2, yc - 82, `CARTAS ${this.adv.do.toUpperCase()}`, 16, '#7a5a2a', { fontStyle: 'bold', letterSpacing: 2 }));
    this.cartasDoResumo(cont, yc);

    // Glória da mão, grande, com a conta pequena embaixo.
    const yg = topo + 400;
    cont.add(cabecalho(this, LARGURA / 2, yg, `+${resumo.gloria}`, 64, resumo.gloria > 0 ? '#8a6408' : '#7a5a2a'));
    cont.add(
      texto(this, LARGURA / 2, yg + 50, `de Glória  ·  (${resumo.lastro} + ${GLORIA_POR_TENTO} × ${resumo.tentos}) × ${String(resumo.gana).replace('.', ',')}`, 20, '#7a5a2a', {
        fontStyle: 'italic',
      }),
    );

    const daDupla = this.linhaDaGloria();
    if (daDupla) cont.add(texto(this, LARGURA / 2, yg + 76, daDupla, 19, '#4a6b2a', { fontStyle: 'bold' }));

    // Como está a mesa: barra da meta e tentos do adversário.
    const yp = topo + 520;
    const g = this.add.graphics();
    cont.add(g);
    cont.add(texto(this, 80, yp - 22, 'Glória', 19, '#5a4030').setOrigin(0, 0.5));
    cont.add(texto(this, LARGURA - 80, yp - 22, `${mesa.gloria} / ${mesa.metaGloria}`, 19, '#8a6408', { fontStyle: 'bold' }).setOrigin(1, 0.5));
    desenharBarra(g, 80, yp - 6, LARGURA - 160, 14, mesa.gloria / mesa.metaGloria, CORES.ouro);
    cont.add(texto(this, 80, yp + 34, `Tentos ${this.adv.do}`, 19, '#5a4030').setOrigin(0, 0.5));
    cont.add(texto(this, LARGURA - 80, yp + 34, `${mesa.tentosAdversario} / ${mesa.alvoAdversario}`, 19, '#9b2a2a', { fontStyle: 'bold' }).setOrigin(1, 0.5));
    desenharBarra(g, 80, yp + 50, LARGURA - 160, 14, mesa.tentosAdversario / mesa.alvoAdversario, 0xc4453a);

    cont.add(
      criarBotao(this, LARGURA / 2, topoPainel + alt - 74, 300, 86, 'Continuar', CORES.erva, () => {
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
    if (corrida.fase === 'recompensa') {
      salvarCorrida(corrida);
      this.mostrarRecompensa();
    } else {
      registrarCorrida(corrida, corrida.fase === 'vitoria' ? 'vitoria' : 'derrota');
      if (!corrida.emDupla) apagarCorrida();
      this.mostrarFimDaCorrida();
    }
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
        ['Juros (1 a cada 5 pila)', r.juros],
        ['Amuletos', r.amuletos],
        ['Cartas com marca de Ouro', r.marcas ?? 0],
        ['Multas do Bolicheiro', r.multas ?? 0],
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
      pila: { ganho: r.total, antes: c.pila - r.total, depois: c.pila },
      botao: {
        rotulo: 'Ir ao Bolicho',
        cor: CORES.bronze,
        aoTocar: () => {
          this.corrida.irAoBolicho();
          salvarCorrida(this.corrida);
          this.scene.start('bolicho', { corrida: this.corrida });
        },
      },
    });
  }

  protected botaoDoFim(): { rotulo: string; cor: number; aoTocar: () => void } {
    return { rotulo: 'Nova corrida', cor: CORES.erva, aoTocar: () => this.scene.start('inicio') };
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
      retrato: this.chaveRetrato(),
      nomeRetrato: this.nomeAdv,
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
