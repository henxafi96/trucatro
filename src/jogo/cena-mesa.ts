import Phaser from 'phaser';
import { botDaMesa } from '../ia/bot';
import {
  type Acao,
  type Canto,
  type Carta,
  type Corrida,
  type Evento,
  type Jogador,
  type Mao,
  type Mesa,
  type ResumoGloria,
  CHEFES,
  type IdChefe,
  NOME_MALA,
  GLORIA_POR_TENTO,
  calcularGloria,
  TOTAL_PAGOS,
  chaveAcao,
  definicao,
  nomeCarta,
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
} from './desenho';
import { desenharCouro, desenharFeltro, desenharMadeira, fundoFixo } from './cenario';
import { config, esperaBot, fatorEspera } from './configuracoes';
import { confirmar, type ItemMenu, mostrarComoJogar, mostrarConfiguracoes, mostrarListaDeBotoes } from './menu';
import { avisar, mostrarMala, mostrarOrdemDasCartas } from './paineis';
import { apagarCorrida, salvarCorrida } from './salvar';
import { registrarCorrida } from './registro';
import { type LinhaFim, mostrarTelaFim } from './fim';
import { NOME_BENZIVEL, NOME_CANTO, NOME_MOTIVO, NOME_RARIDADE, type NomesAdversario, nomesDoAdversario } from './textos';

export { ALTURA, LARGURA };


/** Posição horizontal de cada vaza na mesa (a coluna da esquerda fica para o quadro "Nesta mão"). */
const xVaza = (i: number) => 196 + i * 196;
/** Onde fica o monte (as cartas saem e voltam para cá). */
const MONTE = { x: 656, y: 318 };
/** Intervalo entre uma carta e outra ao dar as cartas (ms). */
const TEMPO_DAR = 90;
/** Cor dos botões e balões de flor. */
const COR_FLOR = 0x2f6b5a;

export class CenaMesa extends Phaser.Scene {
  private corrida!: Corrida;
  private mesa!: Mesa;
  private mao!: Mao;
  private eventosLidos = 0;
  private ocupado = false;
  private camada!: Phaser.GameObjects.Container;
  private painel: Phaser.GameObjects.Container | null = null;
  private ultimaJogada: { jogador: Jogador; vaza: number } | null = null;
  /** Cartas escolhidas para trocar com mate; `null` = fora do modo de troca. */
  private selecaoTroca: Carta[] | null = null;
  private bot!: ReturnType<typeof botDaMesa>;
  /** Glória mostrada no placar durante a animação (antes de somar a mão). */
  private gloriaExibida: number | null = null;
  /** O jogador tocou na tela para acelerar a animação da pontuação. */
  private acelerar = false;
  /** Gana da mão em andamento na última vez que a tela foi desenhada, para comemorar quando sobe. */
  private ganaAnterior = 1;
  private quadroNestaMao: Phaser.GameObjects.Container | null = null;
  private adv!: NomesAdversario;
  /** Desenhar a mão nova saindo do monte. */
  private distribuindo = false;
  /** Onde cada carta na mão estava no último desenho, para a jogada sair dali. */
  private posicoes = new Map<Carta, { x: number; y: number; escala: number; dele: boolean }>();
  /** Quantas vazas já foram destacadas (as novas ganham animação). */
  private vazasDestacadas = 0;
  /** O botão "Envido…" foi aberto e mostra os três envidos. */
  private envidoAberto = false;
  /** Cartas na mesa no último desenho, para recolher no fim da mão. */
  private cartasNaMesa: Phaser.GameObjects.Container[] = [];

  constructor() {
    super('mesa');
  }

  init(dados: { corrida: Corrida }) {
    this.corrida = dados.corrida;
    this.painel = null;
    this.ocupado = false;
    this.selecaoTroca = null;
  }

  create() {
    this.desenharFundo();
    this.camada = this.add.container(0, 0);
    if (this.corrida.fase === 'prenda') {
      this.mostrarPrendas();
      return;
    }
    this.mesa = this.corrida.iniciarMesa();
    this.bot = botDaMesa(this.corrida.tipoMesa, this.corrida.chefeAtual);
    this.adv = nomesDoAdversario(this.corrida);
    salvarCorrida(this.corrida);
    this.mostrarAbertura();
  }

  /** Textura do retrato do adversário desta mesa (chefe ou tipo de mesa). */
  private chaveRetrato(): string | null {
    const id = this.corrida.chefeAtual ?? this.corrida.tipoMesa;
    const chave = `retrato-${id}`;
    return this.textures.exists(chave) ? chave : null;
  }

  private get nomeAdv(): string {
    return this.adv.curto;
  }

  // ---------- Fluxo ----------

  private proximaMao() {
    // Recolhe as cartas da mão anterior para o monte antes de dar as novas.
    const velhas = this.cartasNaMesa.filter((c) => c.active);
    this.cartasNaMesa = [];
    if (velhas.length) {
      this.ocupado = true;
      for (const c of velhas) {
        this.camada.remove(c);
        this.add.existing(c);
        this.tweens.add({ targets: c, x: MONTE.x, y: MONTE.y, scale: 0.5, angle: 90, alpha: 0, duration: 320 * fatorEspera(), ease: 'Cubic.easeIn', onComplete: () => c.destroy() });
      }
      this.time.delayedCall(340 * fatorEspera(), () => this.darCartas());
      return;
    }
    this.darCartas();
  }

  private darCartas() {
    this.mao = this.mesa.novaMao();
    this.eventosLidos = 0;
    this.ganaAnterior = 1;
    this.ultimaJogada = null;
    this.selecaoTroca = null;
    this.vazasDestacadas = 0;
    this.posicoes.clear();
    this.ocupado = true;
    this.distribuindo = true;
    this.desenhar();
    this.distribuindo = false;
    this.time.delayedCall(TEMPO_DAR * 6 * fatorEspera() + 250, () => {
      this.ocupado = false;
      this.depoisDeDar();
    });
  }

  private depoisDeDar() {
    this.desenhar();
    if (this.mesa.avisoDaMao) {
      // Assombração mexeu nesta mão: avisa antes de o bot jogar.
      avisar(this, this.mesa.avisoDaMao, 640, 2600);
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

  private aplicar(acao: Acao) {
    if (this.mao.terminada) return;
    this.envidoAberto = false;
    this.selecaoTroca = null;
    this.mao.aplicar(acao);
    this.processarEventos();
  }

  private processarEventos() {
    const novos = this.mao.eventos.slice(this.eventosLidos);
    this.eventosLidos = this.mao.eventos.length;
    this.ultimaJogada = null;
    for (const e of novos) this.reagir(e);
    const ganhou = this.cantoQueSubiuAGana();
    if (this.mao.terminada) {
      this.ocupado = true;
      this.desenhar();
      this.time.delayedCall(1100 * fatorEspera(), () => void this.animarPontuacao());
    } else {
      this.desenhar();
      this.agendarBot();
    }
    if (ganhou) this.comemorarGana(ganhou.texto, ganhou.gana);
  }

  /** Se a Gana da mão subiu desde o último desenho (canto vencido), devolve o que comemorar. */
  private cantoQueSubiuAGana(): { texto: string; gana: number } | null {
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
  private comemorarGana(titulo: string, gana: number) {
    this.subir(LARGURA / 2, 470, `${titulo}\nEsta mão agora vale Gana ×${String(gana).replace('.', ',')}`, '#ffd76a', 32);
    const q = this.quadroNestaMao;
    if (q) {
      q.setScale(1.25);
      this.tweens.add({ targets: q, scale: 1, duration: 450, ease: 'Back.easeOut' });
    }
  }

  private agendarBot() {
    if (this.mao.terminada || this.mao.quemDecide !== 1) return;
    this.ocupado = true;
    this.desenhar();
    this.time.delayedCall(esperaBot(), () => {
      this.ocupado = false;
      this.aplicar(this.bot(this.mao));
    });
  }

  private reagir(e: Evento) {
    switch (e.tipo) {
      case 'cantou':
        this.balao(e.jogador, `${NOME_CANTO[e.canto]}!`, true, e.canto);
        this.cameras.main.shake(140, 0.004);
        break;
      case 'quis':
        this.balao(e.jogador, 'Quero!');
        break;
      case 'nao_quis':
        this.balao(e.jogador, 'Não quero.');
        break;
      case 'foi_ao_baralho':
        this.balao(e.jogador, 'Vou ao baralho.');
        break;
      case 'jogou':
        this.ultimaJogada = { jogador: e.jogador, vaza: this.mao.vazas.findIndex((v) => v.cartas[e.jogador] === e.carta) };
        break;
      case 'pontos':
        this.flutuar(e.jogador, `+${e.pontos} ${NOME_MOTIVO[e.motivo]}`);
        break;
      default:
        break;
    }
  }

  // ---------- Desenho ----------

  private desenharFundo() {
    // Tampo de madeira, o feltro por cima e faixas de couro no placar e nos botões.
    fundoFixo(this, 'fundo-mesa', (g) => {
      desenharMadeira(g, 0, 0, LARGURA, ALTURA, CORES.madeira, false, 110);
      desenharFeltro(g, 16, 176, LARGURA - 32, 620, 40);
      desenharCouro(g, 0, 0, LARGURA, 160, false, true);
      desenharCouro(g, 0, 1060, LARGURA, ALTURA - 1060, true, false);
    });
  }

  private desenhar() {
    this.camada.removeAll(true);
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => {
      this.camada.add(o);
      return o;
    };
    const { mesa, mao, corrida } = this;

    // Placar.
    const tentosAdv = mesa.maoAtual === mao ? mesa.tentosAdversarioAoVivo : mesa.tentosAdversario;
    const g = add(this.add.graphics());
    add(texto(this, 30, 30, `Pago ${corrida.pago}  ·  ${this.adv.o}`, 22, '#c9a227', { fontStyle: 'bold' }).setOrigin(0, 0.5));
    // Pila como moeda.
    g.fillStyle(0x8a5a08).fillCircle(LARGURA - 200, 30, 14);
    g.fillStyle(0xe8b923).fillCircle(LARGURA - 200, 29, 12);
    add(texto(this, LARGURA - 180, 30, String(corrida.pila), 26, '#ffd76a', { fontStyle: 'bold' }).setOrigin(0, 0.5));
    add(criarBotao(this, LARGURA - 62, 30, 104, 50, 'Menu', CORES.couro, () => this.abrirMenu()));
    // Prévia da Glória desta mão (antes dos amuletos, que contam no fim).
    let previa = '';
    this.quadroNestaMao = null;
    if (mesa.maoAtual === mao && this.gloriaExibida === null) {
      const g0 = calcularGloria(mao, 0, mesa.niveis);
      if (g0.gloria > 0) previa = `+${g0.gloria} nesta mão`;
      this.quadroNestaMao = add(this.criarQuadroNestaMao(g0.lastro, g0.tentos, g0.gana));
    }
    const gloria = this.gloriaExibida ?? mesa.gloria;
    add(texto(this, 30, 76, 'Glória', 22, '#e8dcb5').setOrigin(0, 0.5));
    if (previa) add(texto(this, 112, 76, previa, 20, '#9fe09a', { fontStyle: 'italic' }).setOrigin(0, 0.5));
    add(texto(this, LARGURA - 30, 76, `${gloria} / ${mesa.metaGloria}`, 26, '#ffd76a', { fontStyle: 'bold' }).setOrigin(1, 0.5));
    desenharBarra(g, 30, 96, LARGURA - 60, 16, gloria / mesa.metaGloria, CORES.ouro);
    // Tentos do adversário como marcas: cada bolinha cheia é um tento dele.
    add(texto(this, 30, 136, `Tentos ${this.adv.do}`, 20, '#e8dcb5').setOrigin(0, 0.5));
    const alvo = mesa.alvoAdversario;
    const passo = Math.min(32, 400 / alvo);
    for (let i = 0; i < alvo; i++) {
      const x = LARGURA - 30 - 9 - (alvo - 1 - i) * passo;
      g.fillStyle(0x000000, 0.45).fillCircle(x, 136, 10);
      if (i < tentosAdv) g.fillStyle(0xc4453a).fillCircle(x, 136, 8);
      else g.lineStyle(1.5, 0xe8dcb5, 0.25).strokeCircle(x, 136, 8);
    }

    // Amuletos (toque para ver o que fazem).
    const ativos = corrida.amuletosAtivos;
    corrida.amuletos.forEach((a, i) => {
      const def = definicao(a.id);
      const ficha = add(criarFichaAmuleto(this, 52 + i * 62, 212, 24, def.nome, def.raridade, a.estado ? `+${a.estado}` : ''));
      if (!ativos.includes(a)) ficha.setAlpha(0.3); // o Domador desligou
      ficha.setInteractive({ useHandCursor: true });
      ficha.on('pointerup', () => this.mostrarAmuleto(i));
    });
    const chefe = corrida.chefeAtual;
    // Consulta rápida: força das cartas, histórico e regra do chefe.
    // Atalhos redondos, com legenda pequena.
    const atalhos: { rotulo: string; desenho: Parameters<typeof criarAtalho>[4]; cor: number; acao: () => void }[] = [
      { rotulo: 'Cartas', desenho: 'cartas', cor: CORES.azul, acao: () => this.mostrarForcaDasCartas() },
      { rotulo: 'Histórico', desenho: 'lista', cor: CORES.couro, acao: () => this.mostrarHistorico() },
    ];
    if (chefe) atalhos.push({ rotulo: 'Regra', desenho: 'aviso', cor: CORES.vermelho, acao: () => this.mostrarRegraDoChefe() });
    atalhos.forEach((a, i) => {
      const x = LARGURA - 50 - (atalhos.length - 1 - i) * 70;
      add(criarAtalho(this, x, 206, a.rotulo, a.desenho, a.cor, () => {
        if (!this.painel) a.acao();
      }));
    });
    if (mao.nivelTruco > 1) {
      const gv = add(this.add.graphics());
      gv.fillStyle(CORES.vermelho).fillRoundedRect(22, 396, 104, 40, 20);
      gv.lineStyle(2, 0xffd76a).strokeRoundedRect(22, 396, 104, 40, 20);
      add(texto(this, 74, 416, `vale ${mao.nivelTruco}`, 22, '#ffd76a', { fontStyle: 'bold' }));
    }

    // Cartas do adversário (o Rádio de Pilha mostra a primeira).
    const dele = mao.cartasNaMao(1);
    const revelada = corrida.revelaCarta ? mao.cartasIniciais[1][0] : undefined;
    // Monte: algumas cartas de costas, levemente desalinhadas.
    for (let k = 0; k < 3; k++) add(criarVerso(this, MONTE.x - k * 2, MONTE.y - k * 3, 62).setAngle(k * 3 - 3));
    this.cartasNaMesa = [];
    const novasPosicoes = new Map<Carta, { x: number; y: number; escala: number; dele: boolean }>();
    dele.forEach((c, i) => {
      const x = LARGURA / 2 + (i - (dele.length - 1) / 2) * 100;
      const carta = add(c === revelada ? criarCarta(this, c, x, 292, 86) : criarVerso(this, x, 292, 86));
      novasPosicoes.set(c, { x, y: 292, escala: 86 / 120, dele: true });
      if (this.distribuindo) this.voarDoMonte(carta, x, 292, (mao.mao === 1 ? 2 * i : 2 * i + 1) * TEMPO_DAR);
    });
    const retrato = this.chaveRetrato();
    if (retrato) add(this.add.image(74, 296, retrato).setDisplaySize(84, 84));
    add(texto(this, 74, 352, this.nomeAdv, 19, CORES.textoClaro, { fontStyle: 'bold', stroke: '#16241a', strokeThickness: 4 }));
    if (mao.mao === 1) add(texto(this, 74, 374, 'é mão', 16, '#c9a227', { fontStyle: 'italic' }));

    // Vazas na mesa.
    mao.vazas.forEach((vaza, i) => {
      const x = xVaza(i);
      for (const j of [1, 0] as Jogador[]) {
        const c = vaza.cartas[j];
        if (!c) continue;
        const y = j === 1 ? 456 : 650;
        const resolvida = vaza.vencedor !== undefined;
        const nova = resolvida && i >= this.vazasDestacadas;
        const venceu = resolvida && vaza.vencedor === j;
        if (venceu) {
          // Moldura dourada na carta que levou a vaza.
          const brilho = add(this.add.graphics());
          brilho.lineStyle(5, 0xffd76a, 0.9).strokeRoundedRect(x - 64, y - 91, 128, 182, 14);
          if (nova) {
            brilho.setAlpha(0);
            this.tweens.add({ targets: brilho, alpha: 1, delay: 300, duration: 250 });
          }
        }
        const carta = add(criarCarta(this, c, x, y, 120));
        this.cartasNaMesa.push(carta);
        const alvoAlfa = resolvida && !venceu ? (vaza.vencedor === null ? 0.85 : 0.5) : 1;
        const jogadaAgora = this.ultimaJogada && this.ultimaJogada.jogador === j && this.ultimaJogada.vaza === i;
        if (jogadaAgora) {
          // A carta sai de onde estava (na mão ou com o adversário) e desliza até a vaza.
          const origem = this.posicoes.get(c) ?? { x, y: j === 1 ? 292 : 930, escala: j === 1 ? 0.7 : 1.4, dele: j === 1 };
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
        const marca = vaza.vencedor === null ? 'parda' : vaza.vencedor === 0 ? 'sua' : this.adv.do;
        const cor = vaza.vencedor === 0 ? '#9fe09a' : vaza.vencedor === 1 ? '#f0a0a0' : '#e8dcb5';
        const rotulo = add(texto(this, x, 553, marca, 20, cor, { fontStyle: 'bold', stroke: '#16241a', strokeThickness: 4 }));
        if (i >= this.vazasDestacadas) {
          rotulo.setScale(0);
          this.tweens.add({ targets: rotulo, scale: 1, delay: 350, duration: 220, ease: 'Back.easeOut' });
        }
      }
    });
    this.vazasDestacadas = mao.vazas.filter((v) => v.vencedor !== undefined).length;

    // Informações do jogador.
    const escondida = corrida.escondeCartas;
    let info = mao.temFlorDe(0) ? `Você tem flor (${mao.pontosFlorDe(0)})` : mao.semEnvido ? 'Sem envido' : `Seu envido: ${mao.pontosEnvidoDe(0)}`;
    if (escondida) info = mao.temFlorDe(0) ? 'Você tem flor (?)' : mao.semEnvido ? 'Sem envido' : 'Seu envido: ?';
    add(texto(this, LARGURA / 2, 772, `${info}${mao.mao === 0 ? '  ·  você é mão' : ''}`, 21, '#e8dcb5'));
    if (mesa.avisoDaMao && mesa.maoAtual === mao) {
      add(texto(this, LARGURA / 2, 740, mesa.avisoDaMao, 19, '#f0a0a0', { fontStyle: 'bold', align: 'center', wordWrap: { width: 640 } }));
    }

    // Mão do jogador.
    const vezMinha = !this.ocupado && !this.painel && !mao.terminada && mao.quemDecide === 0;
    const acoes = vezMinha ? mao.acoesValidas() : [];
    const podeJogar = new Set(acoes.filter((a) => a.tipo === 'jogar').map(chaveAcao));
    const trocando = this.selecaoTroca;
    // Durante a contagem da Glória, a mão sai da frente do placar.
    const minhasAgora = this.gloriaExibida === null ? mao.cartasNaMao(0) : [];
    minhasAgora.forEach((c, i) => {
      const x = LARGURA / 2 + (i - (minhasAgora.length - 1) / 2) * 196;
      const marcada = trocando?.includes(c) ?? false;
      const y = marcada ? 912 : 930;
      const carta = add(criarCarta(this, c, x, y, 172, { escondida }));
      novasPosicoes.set(c, { x, y, escala: 172 / 120, dele: false });
      if (this.distribuindo) this.voarDoMonte(carta, x, y, (mao.mao === 0 ? 2 * i : 2 * i + 1) * TEMPO_DAR);
      if (marcada) {
        const borda = add(this.add.graphics());
        borda.lineStyle(6, 0xffd76a).strokeRoundedRect(x - 90, y - 129, 180, 258, 16);
        borda.setDepth(1);
      }
      if (trocando && vezMinha) {
        carta.setInteractive({ useHandCursor: true });
        carta.on('pointerup', () => this.alternarTroca(c));
        return;
      }
      const acao: Acao = { tipo: 'jogar', carta: c };
      if (podeJogar.has(chaveAcao(acao))) {
        carta.setInteractive({ useHandCursor: true });
        carta.on('pointerup', () => this.aplicar(acao));
      }
    });

    this.posicoes = novasPosicoes;

    // Botões.
    type Botao = { rotulo: string; cor: number; acao: () => void };
    let botoes: Botao[];
    if (trocando && vezMinha) {
      botoes = [
        {
          rotulo: trocando.length ? `Trocar ${trocando.length}` : 'Escolha até 2',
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
            a.tipo === 'ir_ao_baralho' && config.confirmarBaralho
              ? () =>
                  confirmar(this, `Ir ao baralho? ${this.adv.o} leva ${mao.nivelTruco} tento${mao.nivelTruco > 1 ? 's' : ''}.`, 'Ir ao baralho', () =>
                    this.aplicar(a),
                  )
              : () => this.aplicar(a),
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
        botoes.unshift({ rotulo: `Mate (${mesa.mates})`, cor: CORES.bronze, acao: () => this.iniciarTroca() });
      }
    }
    const colunas = 4;
    const largB = 160;
    botoes.forEach((b, i) => {
      const col = i % colunas;
      const lin = Math.floor(i / colunas);
      const noLinha = Math.min(colunas, botoes.length - lin * colunas);
      const x = LARGURA / 2 + (col - (noLinha - 1) / 2) * (largB + 12);
      add(criarBotao(this, x, 1120 + lin * 96, largB, 78, b.rotulo, b.cor, b.acao));
    });
    if (trocando && vezMinha) {
      add(texto(this, LARGURA / 2, 1066, 'Toque nas cartas que quer trocar', 20, '#e8dcb5', { fontStyle: 'italic' }).setOrigin(0.5, 0));
    } else if (botoes.length === 0 && !mao.terminada) {
      const aguardando = mao.quemDecide === 1 ? `${this.adv.o} está pensando...` : 'Toque numa carta para jogar';
      add(texto(this, LARGURA / 2, 1160, aguardando, 24, '#b8ad8f', { fontStyle: 'italic' }));
    }
  }

  /** Quadro fixo à esquerda da mesa: quanto a mão em andamento já vale para você. */
  private criarQuadroNestaMao(_lastro: number, _tentos: number, gana: number): Phaser.GameObjects.Container {
    // Medalhão da Gana da mão: quanto a Glória desta mão vai ser multiplicada.
    const cont = this.add.container(74, 560);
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


  private rotuloBotao(a: Acao): { rotulo: string; cor: number } {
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

  // ---------- Mates ----------

  private iniciarTroca() {
    this.selecaoTroca = [];
    this.desenhar();
  }
  private cancelarTroca() {
    this.selecaoTroca = null;
    this.desenhar();
  }
  private alternarTroca(c: Carta) {
    const sel = this.selecaoTroca;
    if (!sel) return;
    const i = sel.indexOf(c);
    if (i >= 0) sel.splice(i, 1);
    else if (sel.length < 2) sel.push(c);
    this.desenhar();
  }
  private confirmarTroca() {
    const sel = this.selecaoTroca;
    if (!sel || sel.length === 0) return;
    this.mesa.trocarCartas(sel);
    this.selecaoTroca = null;
    this.balao(0, 'Um mate e cartas novas!');
    this.desenhar();
  }

  // ---------- Efeitos ----------

  /** Carta que sai do monte e vai para o lugar dela, girando. */
  private voarDoMonte(carta: Phaser.GameObjects.Container, x: number, y: number, atraso: number) {
    const escala = carta.scale;
    carta.setPosition(MONTE.x, MONTE.y).setScale(0.45).setAngle(-30).setAlpha(0);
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

  private balao(j: Jogador, fala: string, grande = false, canto?: Canto) {
    const y = j === 1 ? 380 : 822;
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
    const cont = this.add.container(LARGURA / 2, y, [g, t]).setDepth(50).setScale(0.6);
    this.tweens.add({ targets: cont, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: cont, alpha: 0, delay: 1400, duration: 300, onComplete: () => cont.destroy() });
  }

  private flutuar(j: Jogador, msg: string) {
    const y = j === 1 ? 200 : 860;
    const t = texto(this, LARGURA / 2, y, msg, 30, j === 0 ? '#9fe09a' : '#f0a0a0', {
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 5,
    }).setDepth(60);
    this.tweens.add({ targets: t, y: y - 60, alpha: 0, delay: 900, duration: 900, onComplete: () => t.destroy() });
  }

  // ---------- Painéis ----------

  private abrir(alt: number) {
    this.fecharPainel();
    const p = abrirPainel(this, alt);
    this.painel = p.cont;
    return p;
  }

  private fecharPainel() {
    this.painel?.destroy();
    this.painel = null;
  }

  private mostrarAbertura() {
    const { corrida, mesa } = this;
    const chefe = corrida.chefeAtual;
    const pular = corrida.podePularCapataz;
    const alt = chefe ? 640 : pular ? 530 : 480;
    const { cont, topo } = this.abrir(alt);
    const estilo = chefe
      ? CHEFES[chefe].assombracao
        ? 'Assombração do último pago'
        : 'Patrão: o chefe do pago'
      : corrida.tipoMesa === 'peao'
        ? 'Canta só com jogo bom e quase não blefa'
        : corrida.tipoMesa === 'capataz'
          ? 'Blefa bastante e sobe o truco fácil'
          : 'Joga bem e blefa na hora certa';
    const retrato = this.chaveRetrato();
    if (retrato) cont.add(this.add.image(LARGURA / 2, topo - 10, retrato).setDisplaySize(170, 170));
    cont.add(texto(this, LARGURA / 2, topo + 96, `PAGO ${corrida.pago} DE ${TOTAL_PAGOS}`, 18, '#7a5a2a', { fontStyle: 'bold', letterSpacing: 3 }));
    cont.add(cabecalho(this, LARGURA / 2, topo + 142, chefe ? CHEFES[chefe].nome : `Mesa ${this.adv.do}`, 50, CORES.tinta));
    cont.add(texto(this, LARGURA / 2, topo + 192, estilo, 22, '#7a5a2a', { fontStyle: 'italic' }));
    // Meta e limite em dois selos, no lugar da frase comprida.
    const ys = topo + 280;
    cont.add(criarSelo(this, LARGURA / 2 - 148, ys, 280, 'gloria', String(mesa.metaGloria), 'Glória para vencer', '#8a6408'));
    cont.add(criarSelo(this, LARGURA / 2 + 148, ys, 280, 'tentos', String(mesa.alvoAdversario), 'tentos e você perde', '#9b2a2a'));
    if (chefe) {
      const yr = topo + 400;
      const g = this.add.graphics();
      g.fillStyle(0x9b2a2a, 0.08).fillRoundedRect(70, yr - 44, LARGURA - 140, 88, 16);
      g.lineStyle(2, 0x9b2a2a, 0.6).strokeRoundedRect(70, yr - 44, LARGURA - 140, 88, 16);
      cont.add(g);
      cont.add(texto(this, LARGURA / 2, yr, CHEFES[chefe].regra, 24, '#9b2a2a', { fontStyle: 'bold', align: 'center', wordWrap: { width: LARGURA - 180 } }));
    }
    const yb = topo + alt - (pular ? 110 : 90);
    const sentar = () => {
      this.fecharPainel();
      this.proximaMao();
    };
    if (pular) {
      cont.add(criarBotao(this, LARGURA / 2 - 150, yb, 270, 86, 'Sentar à mesa', CORES.erva, sentar));
      cont.add(
        criarBotao(this, LARGURA / 2 + 150, yb, 270, 86, 'Pular mesa', CORES.bronze, () => {
          corrida.pularCapataz();
          salvarCorrida(corrida);
          this.fecharPainel();
          this.mostrarPrendas();
        }),
      );
      cont.add(texto(this, LARGURA / 2 + 150, yb + 60, 'ganha prenda, sem Bolicho', 17, '#7a5a2a', { fontStyle: 'italic' }));
    } else {
      cont.add(criarBotao(this, LARGURA / 2, yb, 300, 86, 'Sentar à mesa', CORES.erva, sentar));
    }
  }

  // ---------- Menu ----------

  /** Pausa o relógio da cena (o adversário não joga) enquanto o menu está aberto. */
  private abrirMenu() {
    if (this.painel) return;
    this.time.paused = true;
    const voltar = () => {
      this.time.paused = false;
      if (this.mao) this.desenhar();
    };
    const itens: ItemMenu[] = [
      { rotulo: 'Continuar', cor: CORES.erva, acao: voltar },
      { rotulo: 'Lista de cartas', acao: () => { this.time.paused = false; this.mostrarForcaDasCartas(); } },
      { rotulo: 'Como jogar', acao: () => mostrarComoJogar(this, () => this.abrirMenuDepois()) },
      { rotulo: 'Configurações', acao: () => mostrarConfiguracoes(this, () => this.abrirMenuDepois()) },
    ];
    if (config.modoTeste) itens.push({ rotulo: 'Ferramentas de teste', acao: () => this.mostrarFerramentas() });
    itens.push({
      rotulo: 'Abandonar corrida',
      discreto: true,
      acao: () =>
        confirmar(this, 'Abandonar esta corrida? Ela não poderá ser continuada.', 'Abandonar', () => {
          registrarCorrida(this.corrida, 'abandonada');
          apagarCorrida();
          this.time.paused = false;
          this.scene.start('inicio');
        }, () => this.abrirMenuDepois()),
    });
    mostrarListaDeBotoes(this, 'Menu', itens);
  }

  private abrirMenuDepois() {
    this.time.paused = false;
    this.abrirMenu();
  }

  /** Atalhos para testar: só aparecem com o "Modo de teste" ligado. */
  private mostrarFerramentas() {
    const c = this.corrida;
    const ids = Object.keys(CHEFES) as IdChefe[];
    const chefeDoPago = c.chefes[c.pago - 1]!;
    const recomecar = () => {
      this.time.paused = false;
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
            this.time.paused = false;
            this.mesa.gloria = Math.max(this.mesa.gloria, this.mesa.metaGloria);
            this.fimDaMesa();
          },
        },
        {
          rotulo: 'Perder esta mesa agora',
          cor: CORES.vermelho,
          acao: () => {
            this.time.paused = false;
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
  private mostrarForcaDasCartas() {
    this.time.paused = true;
    const notas: string[] = [];
    if (this.corrida.amuletosAtivos.some((a) => a.id === 'ferradura_torta')) notas.push('Ferradura Torta: os 4 empatam com os 3.');
    if (this.mesa.avisoDaMao?.includes('Lua cheia')) notas.push('Lua cheia: nesta mão a ordem está invertida!');
    if (this.corrida.chefeAtual === 'juiz_de_paz') notas.push('Juiz de Paz: a parda é dele.');
    const minhas = this.corrida.escondeCartas ? [] : this.mao.cartasNaMao(0);
    this.painel = this.add.container(0, 0); // marca que há painel aberto
    mostrarOrdemDasCartas(this, minhas, notas, () => {
      this.painel?.destroy();
      this.painel = null;
      this.time.paused = false;
      this.desenhar();
    });
  }

  /** O que aconteceu nesta mão, em ordem. */
  private mostrarHistorico() {
    const mao = this.mao;
    const quem = (j: Jogador) => (j === 0 ? 'Você' : this.adv.curto);
    const linhas: string[] = [];
    for (const e of mao.eventos) {
      if (e.tipo === 'cantou') linhas.push(`${quem(e.jogador)}: ${NOME_CANTO[e.canto]}!`);
      else if (e.tipo === 'quis') linhas.push(`${quem(e.jogador)}: Quero.`);
      else if (e.tipo === 'nao_quis') linhas.push(`${quem(e.jogador)}: Não quero.`);
      else if (e.tipo === 'foi_ao_baralho') linhas.push(`${quem(e.jogador)} foi ao baralho.`);
      else if (e.tipo === 'jogou') linhas.push(`${quem(e.jogador)} jogou ${nomeCarta(e.carta)}.`);
      else if (e.tipo === 'vaza') linhas.push(`  → ${e.indice + 1}ª vaza: ${e.vencedor === null ? 'parda' : e.vencedor === 0 ? 'sua' : this.adv.do}`);
      else if (e.tipo === 'pontos') linhas.push(`  → ${quem(e.jogador)} +${e.pontos} (${NOME_MOTIVO[e.motivo]})`);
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

  private mostrarRegraDoChefe() {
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

  /** Prendas por pular o Capataz. */
  private mostrarPrendas() {
    const corrida = this.corrida;
    const { cont, topo } = this.abrir(860);
    cont.add(cabecalho(this, LARGURA / 2, topo + 70, 'Prenda', 50, CORES.tinta));
    cont.add(texto(this, LARGURA / 2, topo + 130, 'Você pulou o Capataz. Escolha uma:', 26, '#7a5a2a', { fontStyle: 'italic' }));
    const seguir = () => {
      salvarCorrida(corrida);
      this.scene.restart({ corrida });
    };
    corrida.prendas.forEach((p, i) => {
      const y = topo + 250 + i * 170;
      const [titulo, detalhe] =
        p.tipo === 'mala'
          ? [`${NOME_MALA[p.mala]} de graça`, 'Abra e escolha 1 de 3.']
          : p.tipo === 'benzedura'
            ? [`Benzedura: ${NOME_BENZIVEL[p.alvo]}`, `Sobe para o nível ${(corrida.niveis[p.alvo] ?? 1) + 1}.`]
            : [`+${p.valor} pila`, 'Dinheiro na guaiaca.'];
      cont.add(
        criarBotao(this, LARGURA / 2, y, 520, 90, titulo, p.tipo === 'pila' ? CORES.bronze : p.tipo === 'mala' ? 0x6b4423 : CORES.azul, () => {
          corrida.escolherPrenda(i);
          salvarCorrida(corrida);
          this.fecharPainel();
          if (corrida.malaAberta) mostrarMala(this, corrida, seguir);
          else seguir();
        }),
      );
      cont.add(texto(this, LARGURA / 2, y + 66, detalhe, 20, '#7a5a2a'));
    });
    if (corrida.prendas.length === 0 && corrida.malaAberta) {
      // Voltou de um save com a mala da prenda aberta.
      this.fecharPainel();
      mostrarMala(this, corrida, seguir);
    }
  }

  private mostrarAmuleto(i: number) {
    const a = this.corrida.amuletos[i];
    if (!a || this.painel) return;
    const def = definicao(a.id);
    const { cont, topo } = this.abrir(420);
    cont.add(criarFichaAmuleto(this, LARGURA / 2, topo + 70, 36, def.nome, def.raridade));
    cont.add(cabecalho(this, LARGURA / 2, topo + 145, def.nome, 38, CORES.tinta));
    cont.add(texto(this, LARGURA / 2, topo + 185, NOME_RARIDADE[def.raridade]!, 22, '#7a5a2a', { fontStyle: 'italic' }));
    cont.add(texto(this, LARGURA / 2, topo + 250, def.descricao, 26, CORES.tinta, { align: 'center', wordWrap: { width: 560 } }));
    cont.add(
      criarBotao(this, LARGURA / 2, topo + 355, 240, 76, 'Fechar', CORES.couroClaro, () => {
        this.fecharPainel();
        this.desenhar();
      }),
    );
  }

  // ---------- Pontuação animada ----------

  private esperar(ms: number): Promise<void> {
    return new Promise((ok) => this.time.delayedCall(this.acelerar ? Math.min(ms, 90) : ms * fatorEspera(), ok));
  }

  /** Texto que sobe e some, para mostrar de onde veio cada ponto. */
  private subir(x: number, y: number, msg: string, cor: string, tamanho = 30) {
    const t = texto(this, x, y, msg, tamanho, cor, { fontStyle: 'bold', stroke: '#000000', strokeThickness: 6, align: 'center', wordWrap: { width: 600 } })
      .setDepth(90)
      .setScale(0.5);
    this.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, delay: this.acelerar ? 150 : 750 * fatorEspera(), duration: 450, onComplete: () => t.destroy() });
  }

  /** Brilho rápido em volta de algo que pontuou. */
  private brilhar(x: number, y: number, larg: number, alt: number, redondo = false) {
    const g = this.add.graphics().setDepth(85);
    g.lineStyle(6, 0xffd76a, 1);
    if (redondo) g.strokeCircle(x, y, larg / 2);
    else g.strokeRoundedRect(x - larg / 2, y - alt / 2, larg, alt, 12);
    this.tweens.add({ targets: g, alpha: 0, delay: 250, duration: 500, onComplete: () => g.destroy() });
  }

  /** Ficha de truco (para a contagem): disco com borda listrada. */
  private criarFicha(cor: number): Phaser.GameObjects.Graphics {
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
  private fichas(de: { x: number; y: number }, para: { x: number; y: number }, n: number, cor: number): number {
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
  private async mostrarTotal(gloria: number) {
    const cx = LARGURA / 2;
    const cy = 560;
    const f = this.acelerar ? 0.25 : fatorEspera();
    const grande = gloria >= this.mesa.metaGloria * 0.25;
    const sombra = this.add.rectangle(cx, ALTURA / 2, LARGURA, ALTURA, 0x000000, 0).setDepth(86);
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
    const sub = texto(this, cx, cy + 96, 'de Glória', 34, '#f4ead2', { fontStyle: 'italic', stroke: '#000000', strokeThickness: 6 }).setDepth(89).setAlpha(0);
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
      this.tweens.add({ targets: num, x: LARGURA - 110, y: 76, scale: 0.28, duration: this.acelerar ? 150 : 420, ease: 'Cubic.easeIn', onComplete: () => ok() }),
    );
    giro.stop();
    for (const o of [raios, num, sub, sombra]) o.destroy();
  }

  /**
   * Monta a Glória da mão na frente do jogador, passo a passo: cada carta soma o lastro,
   * cada canto e amuleto acende, os contadores sobem e no fim a barra enche.
   * Tocar na tela acelera.
   */
  private async animarPontuacao() {
    const resumo: ResumoGloria = this.mesa.encerrarMao();
    const passos = resumo.passos ?? [];
    if (passos.length === 0) {
      this.mostrarResumo(resumo);
      return;
    }
    this.acelerar = false;
    this.gloriaExibida = this.mesa.gloria - resumo.gloria;
    this.desenhar();

    // Toque em qualquer lugar acelera.
    const pegaToque = this.add.rectangle(LARGURA / 2, ALTURA / 2, LARGURA, ALTURA, 0x000000, 0.001).setDepth(79).setInteractive();
    pegaToque.on('pointerup', () => (this.acelerar = true));

    // Placar da conta: (Lastro + 20 × Tentos) × Gana.
    const placar = this.add.container(0, 0).setDepth(80);
    const fundo = this.add.graphics();
    fundo.fillStyle(0x0d1610, 0.92).fillRoundedRect(16, 1040, LARGURA - 32, 226, 24);
    fundo.lineStyle(3, CORES.ouro, 0.8).strokeRoundedRect(16, 1040, LARGURA - 32, 226, 24);
    placar.add(fundo);
    const legenda = texto(this, LARGURA / 2, 1078, 'Contando a Glória...', 24, '#e8dcb5', { fontStyle: 'italic' });
    placar.add(legenda);
    const caixa = (x: number, rotulo: string, cor: number) => {
      const g = this.add.graphics();
      g.fillStyle(cor).fillRoundedRect(x - 95, 1120, 190, 100, 18);
      g.lineStyle(3, 0xffffff, 0.3).strokeRoundedRect(x - 95, 1120, 190, 100, 18);
      const r = texto(this, x, 1140, rotulo, 18, '#f4ead2');
      const v = texto(this, x, 1186, '0', 44, '#ffffff', { fontStyle: 'bold' });
      const cont = this.add.container(0, 0, [g, r, v]);
      placar.add(cont);
      return v;
    };
    const vLastro = caixa(130, 'Lastro', CORES.azul);
    const vTentos = caixa(LARGURA / 2, `Tentos × ${GLORIA_POR_TENTO}`, 0x5a4a2a);
    const vGana = caixa(LARGURA - 130, 'Gana', CORES.vermelho);
    vGana.setText('1');
    placar.add(texto(this, 245, 1170, '+', 36, '#f4ead2', { fontStyle: 'bold' }));
    placar.add(texto(this, LARGURA - 245, 1170, '×', 36, '#f4ead2', { fontStyle: 'bold' }));
    const pulsar = (t: Phaser.GameObjects.Text) => {
      t.setScale(1.45);
      this.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Cubic.easeOut' });
    };
    const ALVO = { lastro: { x: 130, y: 1170 }, tentos: { x: LARGURA / 2, y: 1170 }, gana: { x: LARGURA - 130, y: 1170 } };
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
      let origem = { x: LARGURA / 2, y: 540 };
      if (p.vaza !== undefined) {
        const x = xVaza(p.vaza);
        origem = { x, y: 650 };
        this.brilhar(x, 650, 132, 186);
        this.subir(x, 640, p.nome ? `${p.nome}\n${p.texto}` : p.texto, p.origem === 'pila' ? '#ffd76a' : '#9fd0ff', p.nome ? 22 : 30);
      } else if (p.origem === 'amuleto') {
        const i = this.corrida.amuletos.findIndex((a) => a.id === p.idAmuleto);
        const x = 52 + Math.max(0, i) * 62;
        origem = { x, y: 212 };
        this.brilhar(x, 212, 60, 60, true);
        this.subir(Math.max(170, Math.min(LARGURA - 170, x)), 290, `${p.nome}: ${p.texto}`, '#ffd76a', 26);
      } else if (p.origem === 'vitoria') {
        this.subir(LARGURA / 2, 520, `Mão vencida!  ${p.texto}`, '#9fe09a', 34);
      } else if (p.origem === 'tentos') {
        this.subir(LARGURA / 2, 1000, p.texto, '#f4ead2', 28);
      } else if (p.origem === 'canto') {
        this.subir(LARGURA / 2, 520, `${NOME_BENZIVEL[p.canto!]}!${p.texto.includes('Gana') ? `  ${p.texto}` : ''}`, '#ff9f9f', 34);
      } else if (p.origem === 'benzedura') {
        this.subir(LARGURA / 2, 520, `Benzedura de ${NOME_BENZIVEL[p.canto!]}\n${p.texto}`, '#ffd76a', 28);
      } else {
        this.subir(LARGURA / 2, 520, `${p.nome ?? ''}: ${p.texto}`, p.origem === 'chefe' ? '#ff9f9f' : '#ffd76a', 28);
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
    this.gloriaExibida = null;
    this.desenhar();
    this.brilhar(LARGURA / 2, 99, LARGURA - 50, 34);
    await this.esperar(500);
    placar.destroy();
    pegaToque.destroy();
    this.mostrarResumo(resumo);
  }

  private mostrarResumo(resumo: ResumoGloria) {
    const mao = this.mao;
    const mesa = this.mesa;
    const alt = 720;
    const { cont, topo } = this.abrir(alt);
    const titulo = mao.vencedor === 0 ? 'Mão sua!' : mao.vencedor === 1 ? `Mão ${this.adv.do}` : 'Fim da mão';
    cont.add(cabecalho(this, LARGURA / 2, topo + 58, titulo, 46, mao.vencedor === 1 ? '#9b2a2a' : CORES.tinta));

    // Tentos da mão numa linha por jogador: "Você +5 · envido, truco não querido".
    const pontos = mao.eventos.filter((e): e is Extract<Evento, { tipo: 'pontos' }> => e.tipo === 'pontos');
    const linha = (j: Jogador) => {
      const meus = pontos.filter((e) => e.jogador === j);
      if (meus.length === 0) return null;
      const total = meus.reduce((t, e) => t + e.pontos, 0);
      return `${j === 0 ? 'Você' : this.nomeAdv} +${total}  ·  ${meus.map((e) => NOME_MOTIVO[e.motivo]).join(', ')}`;
    };
    const linhas = [linha(0), linha(1)].filter((l): l is string => l !== null);
    cont.add(texto(this, LARGURA / 2, topo + 120, linhas.join('\n') || 'Ninguém marcou tentos', 22, '#5a4030', { align: 'center', lineSpacing: 4 }));

    // Cartas do adversário, menores.
    const yc = topo + 250;
    cont.add(texto(this, LARGURA / 2, yc - 82, `CARTAS ${this.adv.do.toUpperCase()}`, 16, '#7a5a2a', { fontStyle: 'bold', letterSpacing: 2 }));
    mao.cartasIniciais[1].forEach((c, i) => cont.add(criarCarta(this, c, LARGURA / 2 + (i - 1) * 104, yc, 88)));

    // Glória da mão, grande, com a conta pequena embaixo.
    const yg = topo + 400;
    cont.add(cabecalho(this, LARGURA / 2, yg, `+${resumo.gloria}`, 64, resumo.gloria > 0 ? '#8a6408' : '#7a5a2a'));
    cont.add(
      texto(this, LARGURA / 2, yg + 50, `de Glória  ·  (${resumo.lastro} + ${GLORIA_POR_TENTO} × ${resumo.tentos}) × ${String(resumo.gana).replace('.', ',')}`, 20, '#7a5a2a', {
        fontStyle: 'italic',
      }),
    );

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
      criarBotao(this, LARGURA / 2, topo + alt - 74, 300, 86, 'Continuar', CORES.erva, () => {
        this.fecharPainel();
        this.ocupado = false;
        if (this.mesa.resultado) this.fimDaMesa();
        else this.proximaMao();
      }),
    );
  }

  private fimDaMesa() {
    const corrida = this.corrida;
    corrida.concluirMesa();
    this.desenhar();
    if (corrida.fase === 'recompensa') {
      salvarCorrida(corrida);
      this.mostrarRecompensa();
    } else {
      registrarCorrida(corrida, corrida.fase === 'vitoria' ? 'vitoria' : 'derrota');
      apagarCorrida();
      this.mostrarFimDaCorrida();
    }
  }

  private mostrarRecompensa() {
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

  private mostrarFimDaCorrida() {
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
      subtitulo: venceu ? `Você venceu os ${TOTAL_PAGOS} pagos!` : `${this.adv.o} fechou ${this.mesa.alvoAdversario} tentos`,
      retrato: this.chaveRetrato(),
      nomeRetrato: this.nomeAdv,
      tituloLista: venceu ? 'A corrida' : 'Até onde você foi',
      linhas,
      frase: venceu
        ? 'Teu nome vai correr de bolicho em bolicho.'
        : 'Amanhã tem mais carteado. Quem perde uma, ganha outra.',
      botao: { rotulo: 'Nova corrida', cor: CORES.erva, aoTocar: () => this.scene.start('inicio') },
    });
  }
}
