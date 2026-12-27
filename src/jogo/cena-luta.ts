import Phaser from 'phaser';
import { AnimacaoDaMesa } from './animacao-mesa';
import type { Bot } from '../ia/bot';
import { type Lutador, TORRE, botDoLutador, sortearTreino } from '../ia/torre';
import type { MotivoFechada } from '../rede/sala';
import { type Acao, Luta, type Canto, type Carta, type Evento, type Jogador, type LeituraDaMao, type Mao, type MotivoPontos, chaveAcao, nomeCarta, outro } from '../regras';
import { RETRATOS_DA_TORRE } from '../versus/retratos';
import type { Subida } from '../versus/torneio';
import { criarRetrato } from './cena-versus';
import { cabecalhoDaTela, fundoFixo } from './cenario';
import { config, esperaBot, fatorEspera } from './configuracoes';
import {
  ALTURA,
  CORES,
  LARGURA,
  LARG_FUNDO,
  PAISAGEM,
  SOBRA_X,
  TELA_A,
  TELA_L,
  TOQUE_MIN,
  abrirPainel,
  aoGirar,
  cabecalho,
  criarAtalho,
  criarBotao,
  criarCarta,
  criarVerso,
  encaixarRotulo,
  entre,
  seloTecla,
  teclasDoRotulo,
  texto,
} from './desenho';
import { type LinhaFim, mostrarTelaFim } from './fim';
import { type ItemMenu, confirmar, mostrarComoJogar, mostrarConfiguracoes, mostrarListaDeBotoes } from './menu';
import { avisar, mostrarOrdemDasCartas } from './paineis';
import { carregarPerfil, carregarRecorde, conferirRetratos, salvarRecorde, salvarSubida } from './salvar-versus';
import type { SessaoOnline } from './sessao-online';
import type { SessaoRank } from './sessao-rank';
import { esperaAtual } from './espera';
import { itemReportarBug } from './recado';
import { PARTIDAS_POR_DIA_COM_O_MESMO } from '../rankeado/elo';
import { Conversa, abaDeFalas } from './falas';
import { fundoDaMesa, somDoEvento, tocar } from './som';
import { atalho, temMouse } from './teclado';
import { comToque } from './toque-iphone';
import { NOME_CANTO, NOME_MOTIVO } from './textos';
import { contorno, recorte, tento } from './gravura';
import { PALETA } from './paleta';
import { contarModo, contarPrimeira } from './uso';

/** Alturas em pé que acompanham a tela. */
const altBotaoEmPe = (linhas: number) => (linhas > 1 ? entre(84, 98) : entre(98, 116));
const VAO_BOTOES = 10;
const PE_DA_TELA = 24;

/**
 * Em pé, de cima para baixo: placar, atalhos, adversário, vazas, envido, a mão e os botões. A mão
 * sobe quando os botões pedem duas linhas; a mesa de cima fica parada.
 */
function layoutEmPe(linhas: number) {
  const largMinha = Math.min(209, entre(180, 209));
  const largDele = Math.min(108, entre(90, 104));
  const altMinha = largMinha * 1.45;
  const yDele = entre(398, 428);
  const botoesAltos = 2 * altBotaoEmPe(2) + VAO_BOTOES;
  const botoes = linhas > 1 ? botoesAltos : altBotaoEmPe(1);
  const yMinha = TELA_A - PE_DA_TELA - botoes - 14 - altMinha / 2;
  const yInfo = yMinha - altMinha / 2 - 38;
  // As vazas cabem entre o adversário e o envido mesmo com as duas linhas de botões.
  const topo = yDele + largDele * 0.725 + 6;
  const fundo = TELA_A - PE_DA_TELA - botoesAltos - 14 - altMinha - 74;
  const largVaza = Math.min(112, Math.floor((fundo - topo - 18) / 2.9));
  const meio = (topo + fundo) / 2;
  return {
    centro: LARGURA / 2,
    xVaza: (i: number) => 164 + i * 196,
    monte: { x: 664, y: meio },
    yDele,
    largDele,
    passoDele: largDele + 8,
    yVazaDele: meio - largVaza * 0.725 - 9,
    yVazaMinha: meio + largVaza * 0.725 + 9,
    largVaza,
    yInfo,
    yMinha,
    largMinha,
    passoMinha: largMinha + 14,
    vale: { x: 76, y: entre(248, 262) },
    yBalao: { eu: yInfo, ele: yDele + 110 },
    yFlutuar: { eu: yInfo - 80, ele: yDele + 200 },
    yLigacao: meio,
    botoes: { x: LARGURA / 2, yEspera: TELA_A - PE_DA_TELA - altBotaoEmPe(1) / 2, larg: 640 },
  };
}

/** Onde fica cada coisa. Deitada: placares numa coluna à esquerda. `linhas` é quantas os botões ocupam em pé. */
function layoutLuta(deitada: boolean, linhas = 1) {
  if (!deitada) return layoutEmPe(linhas);
  return {
    centro: 648,
    xVaza: (i: number) => 468 + i * 180,
    monte: { x: 924, y: 96 },
    yDele: 82,
    largDele: 76,
    passoDele: 92,
    yVazaDele: 232,
    yVazaMinha: 410,
    largVaza: 100,
    yInfo: 492,
    yMinha: 612,
    largMinha: 140,
    passoMinha: 164,
    vale: { x: 388, y: 60 },
    yBalao: { eu: 452, ele: 190 },
    yFlutuar: { eu: 388, ele: 254 },
    yLigacao: 322,
    botoes: { x: 1141, yEspera: TELA_A / 2, larg: 240 },
  };
}

const TEMPO_DAR = 90;
/** Quando a contagem da vez aparece no rankeado. */
const AVISO_DO_TEMPO_MS = 20_000;
const COR_FLOR = CORES.campo;
const TECLAS_BOTOES = ['q', 'w', 'e', 'r', 't', 'y'];

/** `treino`: o jogo rápido contra a máquina de quem espera na fila; não guarda nada. */
type Dados = { subida: Subida } | { treino: Lutador } | { sessao: SessaoOnline } | { rank: SessaoRank };

/** O que a tela lê de uma luta: a `Luta` jogada neste aparelho ou a `LutaContada` pelo servidor. */
interface LutaNaTela {
  semente: number | string;
  lances: readonly unknown[];
  mao: LeituraDaMao;
  vencedor: Jogador | null;
  placar: [number, number];
  partida: { alvo: number; historico: readonly LeituraDaMao[] };
  proximaMao(): LeituraDaMao;
}
type Lado = 'eu' | 'ele';

/** Como chamar o adversário: "O Peão", "do Peão", "Peão"; um amigo não leva artigo. */
interface Nomes {
  o: string;
  do: string;
  curto: string;
}

/** Uma luta do versus: truco normal contra a máquina (torre ou jogo rápido) ou contra outro aparelho. */
export class CenaLuta extends Phaser.Scene {
  private dados!: Dados;
  private luta!: LutaNaTela;
  /** A mão na tela. O outro aparelho pode já estar na próxima; esta só muda no "Continuar". */
  private mao!: LeituraDaMao;
  private eu: Jogador = 0;
  private bot: Bot | null = null;
  private L = layoutLuta(false);
  private fundo: Phaser.GameObjects.Container | null = null;
  private camada!: Phaser.GameObjects.Container;
  private painel: Phaser.GameObjects.Container | null = null;
  private eventosLidos = 0;
  private ocupado = false;
  private distribuindo = false;
  private envidoAberto = false;
  private ultimaJogada: { jogador: Jogador; vaza: number } | null = null;
  private vazasDestacadas = 0;
  private readonly animacao = new AnimacaoDaMesa(this);
  private posicoes = new Map<Carta, { x: number; y: number; escala: number; dele: boolean }>();
  private refazerFim: (() => void) | null = null;
  private contagem: Phaser.GameObjects.Text | null = null;
  private cobrou = 0;
  private conversa = new Conversa(this);
  /** O outro saiu ou a sala fechou: não há mais com quem jogar. */
  private acabouSala: MotivoFechada | null = null;

  constructor() {
    super('luta');
  }

  private get sessao(): SessaoOnline | null {
    return 'sessao' in this.dados ? this.dados.sessao : null;
  }
  /** Partida valendo elo, com o servidor no comando. */
  private get rank(): SessaoRank | null {
    return 'rank' in this.dados ? this.dados.rank : null;
  }
  private get subida(): Subida | null {
    return 'subida' in this.dados ? this.dados.subida : null;
  }
  private get treino(): Lutador | null {
    return 'treino' in this.dados ? this.dados.treino : null;
  }
  /** Do outro lado há uma pessoa: o jogo não para e o blefe dela é segredo. */
  private get contraGente(): boolean {
    return !this.subida && !this.treino;
  }
  /** A luta da torre fica guardada; o jogo rápido, não. Quem chama da fila precisa saber. */
  get naTorre(): boolean {
    return !!this.subida;
  }
  get noJogoRapido(): boolean {
    return !!this.treino;
  }
  private get ele(): Jogador {
    return outro(this.eu);
  }
  private get nomes(): Nomes {
    if (this.contraGente) {
      const nome = (this.rank?.luta.adversario ?? this.sessao?.duelo.adversario)?.nome ?? 'Adversário';
      return { o: nome, do: `de ${nome}`, curto: nome };
    }
    const nome = this.lutador.nome;
    return { o: nome, do: `${nome.startsWith('A ') ? 'da' : 'do'} ${nome.slice(2)}`, curto: nome.slice(2) };
  }
  private get lutador(): Lutador {
    return this.treino ?? TORRE[this.andar] ?? TORRE[this.subida!.andar]!;
  }
  private andar = 0;
  private retratoDe(l: Lado): string {
    if (l === 'eu') return carregarPerfil().retrato;
    return this.contraGente ? ((this.rank?.luta.adversario ?? this.sessao?.duelo.adversario)?.retrato ?? 'peao') : this.lutador.id;
  }

  init(dados: Dados) {
    this.dados = dados;
    this.L = layoutLuta(PAISAGEM);
    this.fundo = null;
    this.painel = null;
    this.refazerFim = null;
    this.acabouSala = null;
    this.contagem = null;
    this.bot = null;
    this.eu = 0;
    this.conversa = new Conversa(this);
    this.time.paused = false;
  }

  create() {
    aoGirar(this, () => this.girar());
    this.desenharFundo();
    fundoDaMesa(this);
    this.camada = this.add.container(0, 0);
    if ('subida' in this.dados) {
      const s = this.dados.subida;
      this.andar = s.andar;
      this.luta = s.lutar(crypto.getRandomValues(new Uint32Array(1))[0]!);
      this.bot = botDoLutador(TORRE[s.andar]!);
      salvarSubida(s);
    } else if ('treino' in this.dados) {
      this.luta = new Luta(crypto.getRandomValues(new Uint32Array(1))[0]!);
      this.bot = botDoLutador(this.dados.treino);
    } else if ('rank' in this.dados) {
      const { rank } = this.dados;
      this.luta = rank.luta;
      this.eu = rank.luta.eu;
      rank.ouvir({ aoLance: () => this.chegouLance(), aoMudar: () => this.desenharSePuder(), aoFala: (i) => this.ouvirFala(i) });
      this.events.once('shutdown', () => rank.fechar());
    } else {
      const s = this.dados.sessao;
      this.luta = s.duelo.luta!;
      this.eu = s.duelo.eu;
      s.ouvir({
        aoTrocarLuta: () => this.trocarLuta(),
        aoLance: () => this.chegouLance(),
        aoFala: (i) => this.ouvirFala(i),
        aoMudar: () => (this.refazerFim ? this.refazerFim() : this.desenharSePuder()),
        aoEstado: (estado, motivo) => {
          if (estado === 'fechada') this.acabouSala = motivo ?? 'saiu';
          if (this.refazerFim) this.refazerFim();
          else if (estado === 'fechada') this.avisarFimDaSala();
          else this.desenharSePuder();
        },
      });
      this.events.once('shutdown', () => s.ouvir(null));
    }
    // O treino da fila não conta como modo, mas é mesa de verdade.
    if (!this.treino) contarModo(this.subida ? 'torre' : this.rank ? 'rapida' : 'amigos');
    contarPrimeira('sentou');
    this.comecar();
  }

  /** Apresentação "VS" e as cartas. Uma luta retomada entra direto na mão em que parou. */
  private comecar() {
    this.fecharPainel();
    this.refazerFim = null;
    this.time.removeAllEvents();
    this.mao = this.luta.mao;
    this.zerarMao();
    if (this.luta.vencedor !== null) {
      this.fimDaLuta();
      return;
    }
    const nova = this.luta.lances.length === 0;
    this.ocupado = true;
    this.desenhar();
    this.mostrarVersus(() => {
      if (nova) this.darCartas();
      else {
        // Retomada: o que já passou não é narrado de novo.
        this.eventosLidos = this.mao.eventos.length;
        this.ocupado = false;
        if (this.mao.terminada) this.continuar();
        else this.seguir();
      }
    });
  }

  private zerarMao() {
    this.eventosLidos = 0;
    this.ultimaJogada = null;
    this.vazasDestacadas = this.luta.lances.length ? this.mao.vazas.filter((v) => v.vencedor !== undefined).length : 0;
    this.envidoAberto = false;
    this.distribuindo = false;
    this.posicoes.clear();
  }

  private girar() {
    this.L = layoutLuta(PAISAGEM);
    this.desenharFundo();
    if (this.refazerFim) {
      this.refazerFim();
      return;
    }
    this.desenhar();
  }

  private desenharSePuder() {
    if (!this.refazerFim) this.desenhar();
  }

  // ---------- Fluxo ----------

  private darCartas() {
    this.zerarMao();
    this.vazasDestacadas = 0;
    this.ocupado = true;
    this.distribuindo = true;
    this.desenhar();
    this.distribuindo = false;
    this.time.delayedCall(TEMPO_DAR * 6 * fatorEspera() + 250, () => {
      this.ocupado = false;
      this.seguir();
    });
  }

  /** Mostra o que já aconteceu na mão e passa a vez para quem decide. */
  private seguir() {
    if (this.mao.eventos.length > this.eventosLidos) this.processarEventos();
    else {
      this.desenhar();
      this.agendarBot();
    }
  }

  /** Lance deste aparelho. */
  private aplicar(acao: Acao) {
    if (this.ocupado || this.mao !== this.luta.mao || this.mao.terminada || this.mao.quemDecide !== this.eu) return;
    this.envidoAberto = false;
    if (this.rank) {
      // O lance só aparece quando o servidor confirmar.
      this.rank.jogar(acao);
      this.desenhar();
      return;
    }
    if (this.sessao) this.sessao.jogar(acao);
    else this.aplicarNaMaquina(acao);
    this.processarEventos();
  }

  private aplicarNaMaquina(acao: Acao) {
    // Contra a máquina, a luta é sempre uma `Luta` deste aparelho; só a da torre é guardada.
    (this.luta as Luta).aplicar(acao);
    if (this.subida) salvarSubida(this.subida);
  }

  /** O outro aparelho jogou. Se a tela ainda está na mão anterior, o lance espera o "Continuar". */
  private chegouLance() {
    const fim = this.rank?.luta.fim;
    if (fim && fim.motivo !== 'placar') {
      // Acabou no meio da mão: tempo esgotado ou desistência.
      if (this.refazerFim) return;
      this.time.removeAllEvents();
      this.fecharPainel();
      this.desenhar();
      this.fimDaLuta();
      return;
    }
    // Este lance pode ser justamente o que terminou a mão da tela: o que manda é ter evento novo nela.
    if (this.ocupado || this.mao.eventos.length === this.eventosLidos) return;
    this.processarEventos();
  }

  /** O estado inteiro mudou (revanche ou volta de uma queda). */
  private trocarLuta() {
    const nova = this.sessao!.duelo.luta!;
    const outraLuta = nova.semente !== this.luta.semente;
    this.luta = nova;
    if (outraLuta) {
      this.comecar();
      return;
    }
    // Mesma luta, com lances que chegaram na volta: segue da posição nova.
    if (this.refazerFim) return;
    this.time.removeAllEvents();
    this.fecharPainel();
    this.mao = nova.mao;
    this.zerarMao();
    this.eventosLidos = this.mao.eventos.length;
    this.ocupado = false;
    if (this.mao.terminada) this.fimDaMao();
    else this.seguir();
  }

  private processarEventos() {
    const novos = this.mao.eventos.slice(this.eventosLidos);
    this.eventosLidos = this.mao.eventos.length;
    this.ultimaJogada = null;
    for (const e of novos) {
      this.reagir(e);
      somDoEvento(e, e.tipo === 'vaza' ? e.vencedor === this.eu : 'jogador' in e && e.jogador === this.eu, this.retratoDe('ele'));
    }
    if (this.mao.terminada) this.fimDaMao();
    else {
      this.desenhar();
      this.agendarBot();
    }
  }

  private fimDaMao() {
    this.ocupado = true;
    this.desenhar();
    this.time.delayedCall(1500 * fatorEspera(), () => {
      this.fecharPainel();
      this.mostrarResumo();
    });
  }

  private agendarBot() {
    const { bot } = this;
    if (!bot || this.mao.terminada || this.mao.quemDecide === this.eu) return;
    this.ocupado = true;
    this.desenhar();
    this.time.delayedCall(esperaBot(), () => {
      this.ocupado = false;
      const placar = this.luta.placar;
      const alvo = this.luta.partida.alvo;
      this.aplicarNaMaquina(bot(this.mao as Mao, Math.random, { tentosFaltando: alvo - placar[this.ele], progressoDoJogador: placar[this.eu] / alvo }));
      this.processarEventos();
    });
  }

  /** Depois do resumo: próxima mão ou fim da luta. */
  private continuar() {
    this.fecharPainel();
    this.ocupado = false;
    // O outro aparelho pode estar mais de uma mão na frente: aqui elas passam uma por uma.
    const { historico } = this.luta.partida;
    const seguinte = historico[historico.indexOf(this.mao) + 1];
    if (seguinte) this.mao = seguinte;
    else if (this.luta.vencedor !== null) {
      this.fimDaLuta();
      return;
    } else this.mao = this.luta.mao === this.mao ? this.luta.proximaMao() : this.luta.mao;
    this.darCartas();
  }

  private reagir(e: Evento) {
    if (!('jogador' in e)) return;
    const lado: Lado = e.jogador === this.eu ? 'eu' : 'ele';
    switch (e.tipo) {
      case 'cantou':
        this.balao(lado, `${NOME_CANTO[e.canto]}!`, e.canto);
        this.cameras.main.shake(140, 0.004);
        break;
      case 'quis':
        this.balao(lado, 'Quero!');
        break;
      case 'nao_quis':
        this.balao(lado, 'Não quero.');
        break;
      case 'foi_ao_baralho':
        this.balao(lado, 'Vou ao baralho.');
        break;
      case 'jogou':
        this.ultimaJogada = { jogador: e.jogador, vaza: this.mao.vazas.findIndex((v) => v.cartas[e.jogador] === e.carta) };
        break;
      case 'pontos': {
        this.flutuar(lado, `+${e.pontos} ${NOME_MOTIVO[e.motivo]}`);
        const d = this.disputa(e.motivo);
        if (d) this.mostrarDisputa(e.motivo, d, lado);
        break;
      }
    }
  }

  // ---------- Desenho ----------

  private desenharFundo() {
    this.fundo?.destroy();
    this.fundo = fundoFixo(this, 'mesa').setDepth(-10);
  }

  private desenhar() {
    if (!this.mao) return;
    this.camada.removeAll(true);
    const { mao } = this;
    const D = PAISAGEM;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => {
      this.camada.add(o);
      return o;
    };
    // Os botões vêm antes: em pé, a altura da mão depende de quantos são.
    const vezMinha = !this.ocupado && !this.painel && !mao.terminada && mao.quemDecide === this.eu && !this.acabouSala;
    const acoes = vezMinha ? mao.acoesValidas() : [];
    const botoes = this.botoesDe(acoes);
    this.L = layoutLuta(D, botoes.length > 4 ? 2 : 1);
    const { L } = this;
    this.desenharPlacar(add);

    if (mao.nivelTruco > 1) {
      const gv = add(this.add.graphics());
      const [lv, av] = D ? [104, 40] : [128, 56];
      recorte(gv, CORES.colorado, L.vale.x - lv / 2, L.vale.y - av / 2, lv, av);
      contorno(gv, 2, CORES.papel, L.vale.x - lv / 2, L.vale.y - av / 2, lv, av);
      add(texto(this, L.vale.x, L.vale.y, `vale ${mao.nivelTruco}`, D ? 22 : 28, PALETA.papel, { fontStyle: 'bold' }));
    }

    // Monte e cartas do adversário.
    for (let k = 0; k < 3; k++) add(criarVerso(this, L.monte.x - k * 2, L.monte.y - k * 3, D ? 62 : 66).setAngle(k * 3 - 3));
    const novas: typeof this.posicoes = new Map();
    const dele = mao.cartasNaMao(this.ele);
    dele.forEach((c, i) => {
      // Em pé, as cartas dele encostam à direita do retrato e do nome.
      const x = D ? L.centro + (i - (dele.length - 1) / 2) * L.passoDele : LARGURA - 16 - L.largDele / 2 - (dele.length - 1 - i) * L.passoDele;
      const verso = add(criarVerso(this, x, L.yDele, L.largDele));
      novas.set(c, { x, y: L.yDele, escala: L.largDele / 120, dele: true });
      if (this.distribuindo) this.voarDoMonte(verso, x, L.yDele, (mao.mao === this.ele ? 2 * i : 2 * i + 1) * TEMPO_DAR);
    });

    this.desenharVazas(add);

    // Informações e mão do jogador.
    const info = mao.temFlorDe(this.eu) ? `Você tem flor (${mao.pontosFlorDe(this.eu)})` : `Seu envido: ${mao.pontosEnvidoDe(this.eu)}`;
    const quemE = `${mao.mao === this.eu ? 'você' : this.nomes.curto} é mão`;
    if (D) add(texto(this, L.centro, L.yInfo, `${info}  ·  ${quemE}`, 21, PALETA.cinzaClaro));
    else {
      add(texto(this, L.centro, L.yInfo - 16, quemE[0]!.toUpperCase() + quemE.slice(1), 28, PALETA.papel, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 6 }));
      add(texto(this, L.centro, L.yInfo + 18, info, 28, PALETA.papel, { stroke: PALETA.tinta, strokeThickness: 6 }));
    }
    const podeJogar = new Set(acoes.filter((a) => a.tipo === 'jogar').map(chaveAcao));
    const minhas = mao.cartasNaMao(this.eu);
    minhas.forEach((c, i) => {
      const x = L.centro + (i - (minhas.length - 1) / 2) * L.passoMinha;
      const y = L.yMinha;
      const lm = L.largMinha;
      const carta = add(criarCarta(this, c, x, y, lm, { trucoNormal: true }));
      novas.set(c, { x, y, escala: lm / 120, dele: false });
      if (this.distribuindo) this.voarDoMonte(carta, x, y, (mao.mao === this.eu ? 2 * i : 2 * i + 1) * TEMPO_DAR);
      const acao: Acao = { tipo: 'jogar', carta: c };
      if (!podeJogar.has(chaveAcao(acao))) return;
      const jogar = () => this.aplicar(acao);
      const tecla = String(i + 1);
      comToque(carta).setInteractive({ useHandCursor: true });
      carta.on('pointerup', jogar);
      carta.on('pointerover', (p: Phaser.Input.Pointer) => {
        if (!p.wasTouch) carta.y = y - 14;
      });
      carta.on('pointerout', () => (carta.y = y));
      atalho(carta, [tecla], jogar);
      if (temMouse()) carta.add(seloTecla(this, lm / 2 + 10, -lm * 0.725 - 10, tecla));
    });
    this.posicoes = novas;
    this.desenharBotoes(add, botoes, vezMinha);
    this.desenharLigacao(add);

    const atalhos = [
      { rotulo: 'Cartas', desenho: 'cartas' as const, cor: CORES.neutro, tecla: 'z', acao: () => this.mostrarForca() },
      { rotulo: 'Histórico', desenho: 'lista' as const, cor: CORES.neutro, tecla: 'x', acao: () => this.mostrarHistorico() },
      ...(this.contraGente ? [{ rotulo: 'Falar', desenho: 'causo' as const, cor: CORES.principal, tecla: 'c', acao: () => this.escolherFala() }] : []),
    ];
    atalhos.forEach((a, i) => {
      const { x, y } = D ? { x: 46 + i * 80, y: 610 } : { x: LARGURA - 58 - (atalhos.length - 1 - i) * 112, y: L.vale.y };
      const botao = criarAtalho(this, 0, 0, a.rotulo, a.desenho, a.cor, () => {
        if (!this.painel) a.acao();
      }, a.tecla);
      // O atalho padrão é pequeno para o dedo: cresce aqui, com a legenda junto.
      add(this.add.container(x, y, [botao]).setScale(D ? 1.2 : 1.5));
    });
  }

  /** Os dois frente a frente: retrato, nome e a barra de 12 tentos de cada um. */
  private desenharPlacar(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T) {
    if (!PAISAGEM) return this.desenharPlacarEmPe(add);
    const placar = this.placarNaTela();
    const alvo = this.luta.partida.alvo;
    const nome = { eu: carregarPerfil().nome || 'Você', ele: this.nomes.curto };
    const vez = this.mao.terminada ? null : this.mao.quemDecide === this.eu ? 'eu' : 'ele';
    const g = add(this.add.graphics());
    for (const l of ['eu', 'ele'] as Lado[]) {
      const pts = Math.min(alvo, placar[l]);
      const cor = l === 'eu' ? CORES.papel : CORES.colorado;
      const py = l === 'ele' ? 142 : 322;
      add(criarRetrato(this, this.retratoDe(l), 56, py, 38, vez === l ? CORES.colorado : CORES.papel));
      add(texto(this, 106, py - 16, nome[l], nome[l].length > 11 ? 20 : 24, PALETA.papel, { fontStyle: 'bold' }).setOrigin(0, 0.5));
      // Um gomo por tento.
      const gomo = 262 / alvo;
      for (let i = 0; i < alvo; i++) tento(g, 18 + i * gomo + gomo / 2, py + 61, Math.min(11, gomo * 0.55), i < pts, true, cor);
      add(cabecalho(this, 280, py - 8, String(pts), 46, PALETA.papel).setOrigin(1, 0.5));
    }
    add(texto(this, 18, 36, this.ondeEstou(), 20, PALETA.papel, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    add(criarBotao(this, 236, 454, 112, 60, 'Menu', CORES.neutro, () => this.abrirMenu()));
    add(texto(this, 18, 454, `Até ${alvo} tentos`, 19, PALETA.cinzaClaro).setOrigin(0, 0.5));
  }

  private ondeEstou(): string {
    if (this.sessao) {
      const v = this.sessao.duelo.vitorias;
      return `Sala ${this.sessao.sala.codigo}${v[0] + v[1] ? `  ·  lutas ${v[this.eu]} × ${v[this.ele]}` : ''}`;
    }
    if (this.rank) return this.rank.luta.vale ? `Valendo elo  ·  ${this.nomes.curto}: ${this.rank.luta.adversario.elo}` : 'Partida sem valer elo';
    return `${this.treino ? 'Jogo rápido' : `Torre  ·  andar ${this.andar + 1} de ${TORRE.length}`}${esperaAtual() ? '  ·  na fila' : ''}`;
  }

  /** Em pé: onde estou e o Menu, uma linha de tentos para cada um e o adversário junto das cartas. */
  private desenharPlacarEmPe(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T) {
    const { L } = this;
    const placar = this.placarNaTela();
    const alvo = this.luta.partida.alvo;
    const nome = { eu: carregarPerfil().nome || 'Você', ele: this.nomes.curto };
    const vez = this.mao.terminada ? null : this.mao.quemDecide === this.eu ? 'eu' : 'ele';
    const g = add(this.add.graphics());
    cabecalhoDaTela(g, -SOBRA_X, LARG_FUNDO, 204);
    add(texto(this, 24, 50, this.ondeEstou(), 27, PALETA.papel, { fontStyle: 'bold', wordWrap: { width: 510 } }).setOrigin(0, 0.5));
    add(criarBotao(this, LARGURA - 88, 50, 152, TOQUE_MIN, 'Menu', CORES.neutro, () => this.abrirMenu()));
    (['eu', 'ele'] as Lado[]).forEach((l, i) => {
      const y = 126 + i * 48;
      const pts = Math.min(alvo, placar[l]);
      // A marca colorada diz de quem é a vez.
      if (vez === l) g.fillStyle(CORES.colorado).fillRect(6, y - 18, 10, 36);
      const t = add(texto(this, 24, y, nome[l], 28, PALETA.papel, { fontStyle: 'bold' }).setOrigin(0, 0.5));
      encaixarRotulo(t, 226, 48);
      const gomo = 360 / alvo;
      for (let k = 0; k < alvo; k++) tento(g, 262 + k * gomo + gomo / 2, y, Math.min(13, gomo * 0.55), k < pts, true, l === 'eu' ? CORES.papel : CORES.colorado);
      add(cabecalho(this, LARGURA - 20, y, String(pts), 46, PALETA.papel).setOrigin(1, 0.5));
    });
    const r = entre(54, 62);
    add(criarRetrato(this, this.retratoDe('ele'), 20 + r, L.yDele, r, vez === 'ele' ? CORES.colorado : CORES.papel));
    const x = 20 + 2 * r + 16;
    const t = add(texto(this, x, L.yDele, nome.ele, 30, PALETA.papel, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 6 }).setOrigin(0, 0.5));
    encaixarRotulo(t, LARGURA - 16 - 3 * L.passoDele - x, 60);
  }

  /** O placar da mão que está na tela (o outro aparelho pode já ter seguido em frente). */
  private placarNaTela(): Record<Lado, number> {
    const { partida } = this.luta;
    const fechadas = partida.historico;
    const k = fechadas.indexOf(this.mao);
    const maos = k >= 0 ? fechadas.slice(0, k + 1) : [...fechadas, this.mao];
    const soma = (j: Jogador) => maos.reduce((s, m) => s + m.pontos[j], 0);
    return { eu: soma(this.eu), ele: soma(this.ele) };
  }

  private desenharVazas(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T) {
    const { L, mao } = this;
    const lv = L.largVaza;
    const av = lv * 1.45;
    mao.vazas.forEach((vaza, i) => {
      const x = L.xVaza(i);
      const resolvida = vaza.vencedor !== undefined;
      const nova = this.animacao.destacando(vaza, resolvida && i >= this.vazasDestacadas);
      for (const j of [this.ele, this.eu]) {
        const c = vaza.cartas[j];
        if (!c) continue;
        const y = j === this.ele ? L.yVazaDele : L.yVazaMinha;
        const venceu = resolvida && vaza.vencedor === j;
        if (venceu) {
          const brilho = add(this.add.graphics());
          contorno(brilho, 8, CORES.colorado, x - lv / 2 - 4, y - av / 2 - 4, lv + 8, av + 8);
          if (nova) {
            brilho.setAlpha(0);
            this.animacao.destacar(brilho, { alpha: 1 }, { delay: 300, duration: 250 });
          }
        }
        const carta = add(criarCarta(this, c, x, y, lv, { trucoNormal: true }));
        const alfa = resolvida && !venceu ? (vaza.vencedor === null ? 0.85 : 0.5) : 1;
        if (this.ultimaJogada?.jogador === j && this.ultimaJogada.vaza === i) {
          // Sai de onde estava (na mão ou com o adversário) e desliza até a vaza.
          const dele = j === this.ele;
          const de = this.posicoes.get(c) ?? { x, y: dele ? L.yDele : L.yMinha, escala: dele ? 0.7 : 1.4, dele };
          this.animacao.voar(this.ultimaJogada, carta, de, { x, y }, dele ? -8 : 8);
        }
        if (nova && alfa < 1) this.animacao.destacar(carta, { alpha: alfa }, { delay: 350, duration: 300 });
        else carta.setAlpha(alfa);
      }
      if (!resolvida) return;
      const marca = vaza.vencedor === null ? 'parda' : vaza.vencedor === this.eu ? 'sua' : this.nomes.do;
      const cor = vaza.vencedor === null ? PALETA.cinzaClaro : vaza.vencedor === this.eu ? PALETA.papel : PALETA.coloradoClaro;
      const rotulo = add(texto(this, x, (L.yVazaDele + L.yVazaMinha) / 2, marca, PAISAGEM ? (marca.length > 13 ? 18 : 20) : marca.length > 13 ? 22 : 26, cor, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 4 }));
      if (nova) {
        rotulo.setScale(0);
        this.animacao.destacar(rotulo, { scale: 1 }, { delay: 350, duration: 220, ease: 'Back.easeOut' });
      }
    });
    this.vazasDestacadas = mao.vazas.filter((v) => v.vencedor !== undefined).length;
  }

  private botoesDe(acoes: Acao[]) {
    const { mao } = this;
    const lista = acoes.filter((a) => a.tipo !== 'jogar');
    type Botao = { rotulo: string; cor: number; acao: () => void };
    const botaoDe = (a: Acao): Botao => ({
      ...rotuloDaAcao(a),
      acao:
        a.tipo === 'ir_ao_baralho' && config.confirmarBaralho
          ? () => confirmar(this, `Ir ao baralho? ${this.nomes.o} leva ${mao.nivelTruco} tento${mao.nivelTruco > 1 ? 's' : ''}.`, 'Ir ao baralho', () => this.aplicar(a))
          : () => this.aplicar(a),
    });
    const ehEnvido = (a: Acao) => a.tipo === 'cantar' && a.canto.includes('envido');
    // Quem começa o canto vê os envidos juntos num botão só.
    const agrupa = mao.pendente === null && lista.filter(ehEnvido).length > 1;
    let botoes: Botao[];
    if (agrupa && this.envidoAberto) {
      botoes = [...lista.filter(ehEnvido).map(botaoDe), { rotulo: 'Voltar', cor: CORES.neutro, acao: () => ((this.envidoAberto = false), this.desenhar()) }];
    } else if (agrupa) {
      botoes = lista.filter((a) => !ehEnvido(a)).map(botaoDe);
      botoes.splice(lista.findIndex(ehEnvido), 0, { rotulo: 'Envido…', cor: CORES.neutro, acao: () => ((this.envidoAberto = true), this.desenhar()) });
    } else botoes = lista.map(botaoDe);
    return botoes;
  }

  private desenharBotoes(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T, botoes: { rotulo: string; cor: number; acao: () => void }[], vezMinha: boolean) {
    const { L, mao } = this;
    const linhas = botoes.length > 4 ? 2 : 1;
    const porLinha = Math.ceil(botoes.length / linhas);
    const alt = altBotaoEmPe(linhas);
    botoes.forEach((b, i) => {
      const teclas = [...new Set([TECLAS_BOTOES[i]!, ...teclasDoRotulo(b.rotulo)])];
      if (PAISAGEM) {
        const passo = Math.min(84, 600 / botoes.length);
        const y0 = TELA_A / 2 - ((botoes.length - 1) * passo) / 2;
        add(comToque(criarBotao(this, L.botoes.x, y0 + i * passo, 250, Math.min(72, passo - 10), b.rotulo, b.cor, b.acao, teclas)));
      } else {
        const lin = Math.floor(i / porLinha);
        const naLinha = Math.min(porLinha, botoes.length - lin * porLinha);
        const larg = (LARGURA - 32 - VAO_BOTOES * (porLinha - 1)) / porLinha;
        const x = LARGURA / 2 + ((i % porLinha) - (naLinha - 1) / 2) * (larg + VAO_BOTOES);
        const y = TELA_A - PE_DA_TELA - (linhas - lin) * (alt + VAO_BOTOES) + VAO_BOTOES + alt / 2;
        add(comToque(criarBotao(this, x, y, larg, alt, b.rotulo, b.cor, b.acao, teclas)));
      }
    });
    if (!botoes.length && !mao.terminada && !vezMinha && mao.quemDecide === this.ele) {
      const espera = this.contraGente ? `Vez ${this.nomes.do}...` : `${this.nomes.o} está pensando...`;
      add(texto(this, L.botoes.x, L.botoes.yEspera, espera, PAISAGEM ? 22 : 30, PAISAGEM ? PALETA.cinzaClaro : PALETA.tinta, { fontStyle: PAISAGEM ? 'normal' : 'bold', align: 'center', wordWrap: { width: L.botoes.larg } }));
    }
  }

  /** Faixa no meio da mesa quando a ligação com o amigo cai. */
  private desenharLigacao(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T) {
    const s = this.sessao;
    const falta = this.rank ? (this.rank.semSinal ? 'Sem sinal. Tentando de novo...' : this.rank.recusa) : s && s.sala.estado !== 'ligada' && !this.acabouSala ? `Sem sinal ${this.nomes.do}. Religando...` : null;
    if (!falta) return;
    const t = texto(this, this.L.centro, this.L.yLigacao, falta, PAISAGEM ? 24 : 28, PALETA.papel, { fontStyle: 'bold', align: 'center', wordWrap: { width: 600 } });
    const g = add(this.add.graphics());
    const h = t.height + 20;
    recorte(g, CORES.tinta, t.x - t.width / 2 - 24, t.y - h / 2, t.width + 48, h);
    contorno(g, 2, CORES.papel, t.x - t.width / 2 - 24, t.y - h / 2, t.width + 48, h);
    add(t);
  }

  // ---------- Efeitos ----------

  private voarDoMonte(carta: Phaser.GameObjects.Container, x: number, y: number, atraso: number) {
    tocar('dar', { atraso: atraso * fatorEspera() });
    const escala = carta.scale;
    carta.setPosition(this.L.monte.x, this.L.monte.y).setScale(0.45).setAngle(-30).setAlpha(0);
    this.tweens.add({ targets: carta, x, y, scale: escala, angle: 0, alpha: 1, delay: atraso * fatorEspera(), duration: 260 * fatorEspera(), ease: 'Cubic.easeOut' });
  }

  private balao(lado: Lado, fala: string, canto?: Canto) {
    const t = texto(this, 0, 0, fala, canto ? 40 : 32, PALETA.tinta, { fontStyle: 'bold' });
    const larg = t.width + 48;
    const alt = t.height + 24;
    const borda = !canto ? CORES.tinta : canto.includes('envido') ? CORES.tinta : canto.includes('flor') ? COR_FLOR : CORES.colorado;
    const dir = lado === 'ele' ? -1 : 1;
    const py = (dir * alt) / 2;
    const g = this.add.graphics();
    recorte(g, CORES.tinta, -larg / 2 + 4, -alt / 2 + 6, larg, alt);
    recorte(g, CORES.papel, -larg / 2, -alt / 2, larg, alt);
    contorno(g, 4, borda, -larg / 2, -alt / 2, larg, alt);
    g.fillStyle(CORES.papel).fillTriangle(-16, py - dir * 3, 16, py - dir * 3, 0, py + dir * 22);
    g.lineStyle(4, borda).lineBetween(-16, py, 0, py + dir * 22).lineBetween(16, py, 0, py + dir * 22);
    const cont = this.add.container(this.L.centro, this.L.yBalao[lado], [g, t]).setDepth(50).setScale(0.6);
    this.tweens.add({ targets: cont, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: cont, alpha: 0, delay: 1400, duration: 300, onComplete: () => cont.destroy() });
  }

  // ---------- Falas prontas ----------

  private escolherFala() {
    this.conversa.abrir([
      abaDeFalas(`Falar com ${this.nomes.curto}`, (i) => {
        (this.rank ?? this.sessao?.duelo)?.falar(i);
        this.mostrarFala('eu', i);
      }),
    ]);
  }
  private ouvirFala(i: number) {
    if (!this.refazerFim && this.conversa.aceita(this.ele, i)) this.mostrarFala('ele', i);
  }
  private mostrarFala(lado: Lado, i: number) {
    this.conversa.mostrar(lado === 'eu' ? this.eu : this.ele, i, { x: this.L.centro, y: this.L.yBalao[lado] }, lado === 'eu' ? 1 : -1);
  }

  private flutuar(lado: Lado, msg: string) {
    const y = this.L.yFlutuar[lado];
    const t = texto(this, this.L.centro, y, msg, 30, lado === 'eu' ? PALETA.papel : PALETA.coloradoClaro, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 5 }).setDepth(60);
    this.tweens.add({ targets: t, y: y - 60, alpha: 0, delay: 900, duration: 900, onComplete: () => t.destroy() });
  }

  /** Envido ou flor querido: os pontos de cada um. */
  private disputa(motivo: MotivoPontos): Record<Lado, number> | null {
    const { mao } = this;
    if (motivo === 'envido') return { eu: mao.pontosEnvidoDe(this.eu), ele: mao.pontosEnvidoDe(this.ele) };
    if (motivo === 'flor_contra_flor' || motivo === 'contraflor') return { eu: mao.pontosFlorDe(this.eu), ele: mao.pontosFlorDe(this.ele) };
    return null;
  }

  private mostrarDisputa(motivo: MotivoPontos, d: Record<Lado, number>, venceu: Lado) {
    const ehFlor = motivo !== 'envido';
    const empate = d.eu === d.ele ? `empate: leva ${venceu === 'eu' ? 'você' : this.nomes.curto}, que é mão` : '';
    const yP = empate ? 0 : 14;
    const tTitulo = texto(this, 0, yP - 44, ehFlor ? 'Flor' : 'Envido', 22, PALETA.cinza, { fontStyle: 'bold' });
    const tPlacar = texto(this, 0, yP, `Você ${d.eu}  ×  ${d.ele} ${this.nomes.curto}`, 38, PALETA.tinta, { fontStyle: 'bold' });
    const tEmpate = texto(this, 0, 42, empate, 22, PALETA.cinza);
    const larg = Math.max(tPlacar.width, tEmpate.width) + 64;
    const alt = empate ? 150 : 116;
    const g = this.add.graphics();
    recorte(g, CORES.tinta, -larg / 2 + 4, -alt / 2 + 6, larg, alt);
    recorte(g, CORES.papel, -larg / 2, -alt / 2, larg, alt);
    contorno(g, 4, venceu === 'eu' ? CORES.campo : CORES.colorado, -larg / 2, -alt / 2, larg, alt);
    const cont = this.add.container(this.L.centro, (this.L.yBalao.eu + this.L.yBalao.ele) / 2, [g, tTitulo, tPlacar, tEmpate]).setDepth(55).setScale(0.6);
    this.tweens.add({ targets: cont, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.tweens.add({ targets: cont, alpha: 0, delay: 2600 * fatorEspera(), duration: 300, onComplete: () => cont.destroy() });
  }

  /** Entrada da luta: os dois retratos entram pelos lados e o "VS" bate no meio. Tocar pula. */
  private mostrarVersus(aoFim: () => void) {
    const D = PAISAGEM;
    const cx = TELA_L / 2;
    const cy = TELA_A / 2;
    const cont = this.add.container(0, 0).setDepth(110);
    cont.add(fundoFixo(this, 'noite'));
    const raio = D ? 150 : 140;
    const lado = (l: Lado) => {
      const s = l === 'eu' ? -1 : 1;
      const x = D ? cx + s * 340 : cx + s * 130;
      const y = D ? cy - 40 : cy - s * 310;
      const r = criarRetrato(this, this.retratoDe(l), 0, 0, raio, l === 'eu' ? CORES.papel : CORES.colorado);
      const nome = l === 'eu' ? carregarPerfil().nome || 'Você' : this.nomes.o;
      const n = cabecalho(this, 0, raio + 42, nome, 44, PALETA.papel, { stroke: PALETA.tinta, strokeThickness: 12 });
      const c = this.add.container(x + s * TELA_L, y, [r, n]);
      cont.add(c);
      this.tweens.add({ targets: c, x, duration: 420, ease: 'Cubic.easeOut' });
    };
    lado('eu');
    lado('ele');
    const vs = cabecalho(this, cx, D ? cy - 40 : cy, 'VS', 150, PALETA.papel, { stroke: PALETA.colorado, strokeThickness: 20 }).setScale(4).setAlpha(0);
    cont.add(vs);
    this.tweens.add({ targets: vs, scale: 1, alpha: 1, delay: 420, duration: 260, ease: 'Cubic.easeIn', onComplete: () => this.cameras.main.shake(200, 0.01) });
    const linha = this.rank ? `Elo ${this.rank.luta.adversario.elo}${this.rank.luta.vale ? '' : '  ·  sem valer'}` : this.sessao ? `Sala ${this.sessao.sala.codigo}` : this.treino ? 'Jogo rápido' : `Andar ${this.andar + 1} de ${TORRE.length}`;
    cont.add(texto(this, cx, D ? 60 : 90, linha, 30, PALETA.papel, { stroke: PALETA.tinta, strokeThickness: 8, fontStyle: 'bold' }));
    if (!this.contraGente) cont.add(texto(this, cx, TELA_A - (D ? 60 : 84), this.lutador.estilo, 26, PALETA.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: TELA_L - 100 } }));
    let acabou = false;
    const fim = () => {
      if (acabou || !cont.active) return;
      acabou = true;
      this.painel = null;
      this.tweens.add({ targets: cont, alpha: 0, duration: 220, onComplete: () => cont.destroy() });
      aoFim();
    };
    const toque = this.add.rectangle(cx, cy, LARG_FUNDO, TELA_A, CORES.tinta, 0.001).setInteractive();
    toque.on('pointerup', fim);
    atalho(toque, ['enter', ' '], fim);
    cont.add(toque);
    this.painel = cont;
    const relogio = this.time.delayedCall(2600, fim);
    cont.once('destroy', () => {
      relogio.remove(false);
      if (this.painel === cont) this.painel = null;
    });
  }

  // ---------- Painéis ----------

  private fecharPainel() {
    this.painel?.destroy();
    this.painel = null;
  }

  private abrir(alt: number) {
    this.fecharPainel();
    const p = abrirPainel(this, alt);
    this.painel = p.cont;
    return p;
  }

  private mostrarResumo() {
    const { mao, nomes } = this;
    const alt = 640;
    const { cont, topo } = this.abrir(alt);
    const pts = { eu: mao.pontos[this.eu], ele: mao.pontos[this.ele] };
    const minha = mao.vencedor !== null ? mao.vencedor === this.eu : pts.eu > pts.ele;
    cont.add(cabecalho(this, LARGURA / 2, topo + 58, minha ? 'Mão sua!' : `Mão ${nomes.do}`, 46, minha ? PALETA.tinta : PALETA.coloradoEscuro));
    const pontos = mao.eventos.filter((e): e is Extract<Evento, { tipo: 'pontos' }> => e.tipo === 'pontos');
    const linha = (l: Lado) => {
      const meus = pontos.filter((e) => (e.jogador === this.eu ? 'eu' : 'ele') === l);
      if (!meus.length) return null;
      const motivos = meus.map((e) => {
        const d = this.disputa(e.motivo);
        return d ? `${NOME_MOTIVO[e.motivo]} (${d.eu} × ${d.ele})` : NOME_MOTIVO[e.motivo];
      });
      return `${l === 'eu' ? 'Você' : nomes.curto} +${pts[l]}  ·  ${motivos.join(', ')}`;
    };
    cont.add(texto(this, LARGURA / 2, topo + 124, [linha('eu'), linha('ele')].filter(Boolean).join('\n'), 22, PALETA.cinza, { align: 'center', lineSpacing: 4, wordWrap: { width: 580 } }));

    // Contra um amigo, carta que não foi jogada fica escondida: o blefe é segredo de quem blefou.
    const yc = topo + 270;
    cont.add(texto(this, LARGURA / 2, yc - 88, `Cartas ${nomes.do}`, 22, PALETA.cinza, { fontStyle: 'bold' }));
    const jogadas = mao.vazas.map((v) => v.cartas[this.ele]);
    mao.cartasIniciais[this.ele].forEach((c, i) => {
      const x = LARGURA / 2 + (i - 1) * 112;
      cont.add(!this.contraGente || jogadas.includes(c) ? criarCarta(this, c, x, yc, 96, { trucoNormal: true }) : criarVerso(this, x, yc, 96));
    });

    const placar = this.placarNaTela();
    const alvo = this.luta.partida.alvo;
    cont.add(cabecalho(this, LARGURA / 2, topo + 420, `${Math.min(alvo, placar.eu)}  ×  ${Math.min(alvo, placar.ele)}`, 68, PALETA.tinta));
    cont.add(texto(this, LARGURA / 2 - 110, topo + 420, 'Você', 24, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(1, 0.5));
    cont.add(texto(this, LARGURA / 2 + 110, topo + 420, nomes.curto, 24, PALETA.coloradoEscuro, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    cont.add(texto(this, LARGURA / 2, topo + 470, `até ${alvo} tentos`, 22, PALETA.cinza));
    cont.add(criarBotao(this, LARGURA / 2, topo + alt - 80, 300, 86, 'Continuar', CORES.principal, () => this.continuar()));
  }

  private abrirMenu() {
    if (this.painel) return;
    // Contra um amigo o jogo não para; contra a máquina, sim.
    this.time.paused = !this.contraGente;
    const voltar = () => {
      this.time.paused = false;
      this.desenhar();
    };
    const itens: ItemMenu[] = [
      { rotulo: 'Continuar', cor: CORES.principal, acao: voltar },
      { rotulo: 'Como jogar', acao: () => mostrarComoJogar(this, voltar) },
      { rotulo: 'Configurações', acao: () => mostrarConfiguracoes(this, voltar) },
      ...(this.contraGente ? [this.conversa.itemDoMenu(voltar)] : []),
      itemReportarBug(this, voltar),
    ];
    if (this.rank) {
      const { rank } = this;
      const desistir = () => void rank.desistir().catch((e: Error) => (avisar(this, e.message), voltar()));
      itens.push({ rotulo: 'Desistir da partida', discreto: true, acao: () => confirmar(this, 'Desistir agora conta como derrota. Tem certeza?', 'Desistir', desistir, voltar) });
    } else if (this.sessao) {
      itens.push({ rotulo: 'Sair da sala', discreto: true, acao: () => confirmar(this, `Sair da sala? A luta com ${this.nomes.curto} acaba aqui.`, 'Sair', () => this.sairDaSala(), voltar) });
    } else if (this.treino) {
      itens.push({ rotulo: esperaAtual() ? 'Voltar à fila' : 'Sair do jogo', acao: () => this.voltarAFila() });
    } else {
      itens.push({ rotulo: 'Voltar à torre', acao: () => this.irParaTorre(false) });
    }
    const nota = this.rank ? 'O tempo da sua vez continua correndo.' : this.sessao ? '' : this.subida ? 'A luta fica salva neste aparelho.' : esperaAtual() ? 'Você continua na fila. Este jogo não fica guardado.' : 'Este jogo não fica guardado.';
    mostrarListaDeBotoes(this, 'Menu', itens, nota);
  }

  private mostrarForca() {
    const marca = this.add.container(0, 0); // só para constar que há painel aberto
    this.painel = marca;
    mostrarOrdemDasCartas(this, this.mao.cartasNaMao(this.eu), [], () => {
      // Enquanto a lista estava aberta, a mão pode ter acabado e o resumo entrado no lugar.
      if (this.painel === marca) this.fecharPainel();
      this.desenhar();
    }, true);
  }

  private mostrarHistorico() {
    const { mao, nomes } = this;
    const quem = (j: Jogador) => (j === this.eu ? 'Você' : nomes.curto);
    const linhas: string[] = [];
    for (const e of mao.eventos) {
      if (e.tipo === 'cantou') linhas.push(`${quem(e.jogador)}: ${NOME_CANTO[e.canto]}!`);
      else if (e.tipo === 'quis') linhas.push(`${quem(e.jogador)}: Quero.`);
      else if (e.tipo === 'nao_quis') linhas.push(`${quem(e.jogador)}: Não quero.`);
      else if (e.tipo === 'foi_ao_baralho') linhas.push(`${quem(e.jogador)} foi ao baralho.`);
      else if (e.tipo === 'jogou') linhas.push(`${quem(e.jogador)} jogou ${nomeCarta(e.carta)}.`);
      else if (e.tipo === 'vaza') linhas.push(`  ${e.indice + 1}ª vaza: ${e.vencedor === null ? 'parda' : e.vencedor === this.eu ? 'sua' : nomes.do}`);
      else if (e.tipo === 'pontos') {
        const d = this.disputa(e.motivo);
        linhas.push(`  ${quem(e.jogador)} +${e.pontos} (${NOME_MOTIVO[e.motivo]}${d ? `, Você ${d.eu} × ${d.ele} ${nomes.curto}` : ''})`);
      }
    }
    const { cont, topo } = this.abrir(1000);
    cont.add(cabecalho(this, LARGURA / 2, topo + 60, 'Histórico da mão', 40, PALETA.tinta));
    cont.add(texto(this, 70, topo + 120, linhas.slice(-22).join('\n') || 'Nada ainda.', 22, PALETA.tinta, { lineSpacing: 4, wordWrap: { width: LARGURA - 140 } }).setOrigin(0, 0));
    cont.add(criarBotao(this, LARGURA / 2, topo + 920, 240, TOQUE_MIN, 'Fechar', CORES.neutro, () => (this.fecharPainel(), this.desenhar())));
  }

  // ---------- Fim ----------

  private irParaTorre(subiu: boolean, caiuDe = 0) {
    this.time.paused = false;
    this.scene.start('torre', { subiu, caiuDe });
  }

  /** Volta à Partida rápida sem sair da fila: lá a espera continua aparecendo. */
  private voltarAFila() {
    this.time.paused = false;
    this.scene.start('rapida', {});
  }

  private sairDaSala() {
    this.sessao?.sair();
    this.scene.start('inicio');
  }

  private avisarFimDaSala() {
    this.fecharPainel();
    this.desenhar();
    const { cont, topo } = this.abrir(360);
    cont.add(texto(this, LARGURA / 2, topo + 120, `${this.nomes.o} saiu da sala. A luta acabou.`, 30, PALETA.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: 540 } }));
    cont.add(criarBotao(this, LARGURA / 2, topo + 260, 300, 84, 'Continuar', CORES.principal, () => this.sairDaSala()));
  }

  private fimDaLuta() {
    contarPrimeira('terminou');
    const venci = this.luta.vencedor === this.eu;
    tocar(venci ? 'meta' : 'derrota');
    const placar = this.placarNaTela();
    const alvo = this.luta.partida.alvo;
    const maos = this.luta.partida.historico;
    const cantosDe = (j: Jogador) => maos.reduce((s, m) => s + m.cantosVencidos.filter((c) => c.jogador === j).length, 0);
    const linhas: LinhaFim[] = [
      { rotulo: 'Placar', fixo: `${Math.min(alvo, placar.eu)} × ${Math.min(alvo, placar.ele)}` },
      { rotulo: 'Mãos jogadas', valor: maos.length },
      { rotulo: 'Cantos que você levou', valor: cantosDe(this.eu) },
      { rotulo: `Cantos ${this.nomes.do}`, valor: cantosDe(this.ele) },
    ];
    const base = {
      subtitulo: venci && placar.ele === 0 ? 'Lavada! O outro não fez nem um tento.' : `Placar final: ${Math.min(alvo, placar.eu)} × ${Math.min(alvo, placar.ele)}`,
      retrato: this.texturaRetrato(venci ? 'eu' : 'ele'),
      nomeRetrato: venci ? carregarPerfil().nome || 'Você' : this.nomes.curto,
      tituloLista: 'A luta',
      linhas,
    };
    if (this.rank) {
      this.refazerFim = () => this.mostrarFimRank(venci, base, true);
      this.mostrarFimRank(venci, base, false);
      return;
    }
    if (this.sessao) {
      this.refazerFim = () => this.mostrarFimOnline(venci, base, true);
      this.mostrarFimOnline(venci, base, false);
      return;
    }
    if (this.treino) {
      const { id } = this.treino;
      const mostrar = (semAnimacao: boolean) => {
        this.fecharPainel();
        const naFila = !!esperaAtual();
        this.painel = mostrarTelaFim(this, {
          ...base,
          semAnimacao,
          tipo: venci ? 'mesa' : 'derrota',
          titulo: venci ? 'Vitória!' : 'Derrota',
          frase: naFila ? 'Você continua na fila.' : undefined,
          botao: { rotulo: 'Jogar outra', cor: CORES.principal, aoTocar: () => this.scene.start('luta', { treino: sortearTreino(Math.random(), id) }) },
          outro: { rotulo: naFila ? 'Voltar à fila' : 'Voltar', cor: CORES.neutro, aoTocar: () => this.voltarAFila() },
        });
      };
      this.refazerFim = () => mostrar(true);
      mostrar(false);
      return;
    }
    const s = this.subida!;
    const andar = s.andar;
    const fichas = s.fichas;
    const aberto = conferirRetratos();
    const novos = venci ? RETRATOS_DA_TORRE[andar]!.filter((id) => !aberto(id)) : [];
    s.concluir();
    const caiu = !venci && fichas === 0;
    const restam = s.fichas === 0 ? 'Era a última.' : s.fichas === 1 ? 'Resta 1.' : `Restam ${s.fichas}.`;
    linhas.push({ rotulo: 'Andar da torre', fixo: `${andar + 1} de ${TORRE.length}` });
    const campeao = s.campeao;
    if (campeao) {
      const recorde = carregarRecorde();
      if (recorde === null || s.totalQuedas < recorde) salvarRecorde(s.totalQuedas);
      linhas.push({ rotulo: 'Derrotas na torre', valor: s.totalQuedas });
    }
    salvarSubida(s);
    const proximo = TORRE[s.andar];
    this.refazerFim = () => {
      this.fecharPainel();
      this.painel = mostrarTelaFim(this, {
        ...base,
        tipo: campeao ? 'campeao' : venci ? 'mesa' : 'derrota',
        titulo: campeao ? 'Campeão da torre!' : venci ? 'Vitória!' : 'Derrota',
        frase: campeao ? undefined : venci ? `${s.fichas > fichas ? 'Ganhou uma ficha! ' : ''}Próximo: ${proximo!.nome}. ${proximo!.estilo}` : caiu ? `Acabaram as fichas. ${andar ? 'Você volta ao primeiro andar' : 'Você recomeça a subida'}, com ${s.fichas} novas.` : `Ficha gasta: você segue no andar ${andar + 1}. ${restam}`,
        retratosNovos: novos,
        botao: { rotulo: campeao ? 'Ver a torre' : venci ? 'Subir' : 'Voltar à torre', cor: venci ? CORES.principal : CORES.neutro, aoTocar: () => this.irParaTorre(venci, caiu ? andar : 0) },
      });
    };
    this.refazerFim();
  }

  private texturaRetrato(l: Lado): string | null {
    const chave = `retrato-${this.retratoDe(l)}`;
    return this.textures.exists(chave) ? chave : null;
  }

  private mostrarFimRank(venci: boolean, base: { subtitulo: string; retrato: string | null; nomeRetrato: string; tituloLista: string; linhas: LinhaFim[] }, semAnimacao: boolean) {
    const { luta } = this.rank!;
    const fim = luta.fim!;
    const { o } = this.nomes;
    const como =
      fim.motivo === 'tempo' ? (venci ? `${o} ficou parado e perdeu por tempo.` : 'Você ficou 1 minuto parado e perdeu por tempo.') : fim.motivo === 'desistiu' ? (venci ? `${o} desistiu.` : 'Você desistiu.') : '';
    const elo: LinhaFim[] = luta.vale ? [{ rotulo: 'Pontos de elo', valor: fim.delta, sinal: true }, { rotulo: 'Seu elo agora', valor: fim.elo }] : [];
    const limite = luta.vale ? '' : `Só ${PARTIDAS_POR_DIA_COM_O_MESMO} partidas por dia com a mesma pessoa valem elo.`;
    this.fecharPainel();
    this.painel = mostrarTelaFim(this, {
      ...base,
      // "Lavada" só quando a partida foi jogada até o fim.
      subtitulo: como || base.subtitulo,
      semAnimacao,
      tipo: venci ? 'mesa' : 'derrota',
      titulo: venci ? 'Vitória!' : 'Derrota',
      linhas: [...elo, ...base.linhas],
      frase: limite || (venci ? 'Bora outra?' : 'Vai deixar assim?'),
      botao: { rotulo: 'Procurar outra', cor: CORES.principal, aoTocar: () => this.scene.start('rapida', { procurar: true }) },
    });
    this.painel.add(this.botaoSair(() => this.scene.start('rapida', {})));
  }

  private botaoSair(acao: () => void) {
    return PAISAGEM ? criarBotao(this, 84, 40, 136, 60, 'Sair', CORES.neutro, acao, ['escape']) : criarBotao(this, 92, 50, 160, TOQUE_MIN, 'Sair', CORES.neutro, acao, ['escape']);
  }

  /** Contagem dos últimos segundos da vez, por cima de tudo. */
  override update() {
    const luta = this.rank?.luta;
    const falta = luta && !luta.fim && this.mao ? luta.prazo - Date.now() : Infinity;
    if (falta > AVISO_DO_TEMPO_MS) {
      this.contagem?.destroy();
      this.contagem = null;
      return;
    }
    if (falta < -2500 && Date.now() - this.cobrou > 3000) {
      this.cobrou = Date.now();
      void this.rank!.perguntar();
    }
    const s = Math.max(0, Math.ceil(falta / 1000));
    const minha = luta!.mao.quemDecide === this.eu;
    const msg = minha ? `Sua vez! ${s} s` : `${this.nomes.curto}: ${s} s`;
    this.contagem ??= texto(this, 0, 0, '', 28, PALETA.papel, { fontStyle: 'bold', padding: { x: 18, y: 8 } }).setDepth(150);
    const [x, y] = PAISAGEM ? [1141, 40] : [264, this.L.vale.y];
    if (this.contagem.text !== msg) this.contagem.setText(msg).setBackgroundColor(minha ? PALETA.colorado : PALETA.tinta);
    this.contagem.setPosition(x, y).setScale(PAISAGEM ? 1 : Math.min(1, 244 / this.contagem.width));
  }

  private mostrarFimOnline(venci: boolean, base: { subtitulo: string; retrato: string | null; nomeRetrato: string; tituloLista: string; linhas: LinhaFim[] }, semAnimacao: boolean) {
    const { duelo } = this.sessao!;
    const v = duelo.placarDaSala;
    const euQuero = duelo.querRevanche[this.eu];
    const eleQuer = duelo.querRevanche[this.ele];
    this.fecharPainel();
    const fechou = this.acabouSala !== null;
    this.painel = mostrarTelaFim(this, {
      ...base,
      semAnimacao,
      tipo: venci ? 'mesa' : 'derrota',
      titulo: venci ? 'Vitória!' : 'Derrota',
      linhas: [...base.linhas, { rotulo: 'Lutas nesta sala', fixo: `${v[this.eu]} × ${v[this.ele]}` }],
      frase: fechou ? `${this.nomes.o} saiu da sala.` : euQuero ? `Esperando ${this.nomes.curto} aceitar a revanche...` : eleQuer ? `${this.nomes.o} quer revanche!` : venci ? 'Dá a revanche?' : 'Vai deixar assim?',
      botao: fechou || euQuero ? { rotulo: 'Sair da sala', cor: CORES.neutro, aoTocar: () => this.sairDaSala() } : { rotulo: 'Revanche', cor: CORES.principal, aoTocar: () => (duelo.pedirRevanche(), this.refazerFim?.()) },
    });
    if (fechou || euQuero) return;
    this.painel.add(this.botaoSair(() => this.sairDaSala()));
    if (eleQuer) avisar(this, `${this.nomes.o} quer revanche!`, 420);
  }
}

export function rotuloDaAcao(a: Acao): { rotulo: string; cor: number } {
  switch (a.tipo) {
    case 'cantar':
      return { rotulo: NOME_CANTO[a.canto], cor: a.canto.includes('flor') ? COR_FLOR : a.canto.includes('envido') ? CORES.tinta : CORES.colorado };
    case 'quero':
      return { rotulo: 'Quero', cor: CORES.principal };
    case 'nao_quero':
      return { rotulo: 'Não quero', cor: CORES.neutro };
    default:
      return { rotulo: 'Ir ao baralho', cor: CORES.neutro };
  }
}
