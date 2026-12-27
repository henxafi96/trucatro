import Phaser from 'phaser';
import type { MotivoFechada } from '../rede/sala';
import {
  type Acao,
  type Assento,
  type Canto,
  type Carta,
  type Evento,
  type EventoDupla,
  type Jogador,
  LutaEquipes,
  type Mao,
  type MaoDupla,
  type MotivoPontos,
  Testa,
  chaveAcao,
  equipeDe,
  nomeCarta,
  outro,
  parceirosDe,
  rodaDesde,
  testaDe,
} from '../regras';
import { rotuloDaAcao } from './cena-luta';
import { medidasEmPe } from './cena-mesa';
import { Conversa, abaDeFalas, abaDeRecados } from './falas';
import { type LugarNaMesa, RECADOS, disposicao } from './cena-mesa-dupla';
import { FORMATO } from './cena-sala-equipes';
import { criarRetrato } from './cena-versus';
import { fundoFixo } from './cenario';
import { config, fatorEspera } from './configuracoes';
import { CORES, LARGURA, LARG_FUNDO, PAISAGEM, TELA_A, TELA_L, LETRA_MIN, TOQUE_MIN, abrirPainel, aoGirar, cabecalho, criarAtalho, criarBotao, criarCarta, criarVerso, entre, seloTecla, teclasDoRotulo, texto } from './desenho';
import { type LinhaFim, mostrarTelaFim } from './fim';
import { contorno, recorte, tento } from './gravura';
import { type ItemMenu, confirmar, mostrarComoJogar, mostrarConfiguracoes, mostrarListaDeBotoes } from './menu';
import { avisar, mostrarOrdemDasCartas } from './paineis';
import { PALETA } from './paleta';
import type { SessaoEquipes } from './sessao-equipes';
import { fundoDaMesa, somDoEvento, tocar } from './som';
import { atalho, temMouse } from './teclado';
import { NOME_CANTO, NOME_MOTIVO } from './textos';
import { comToque } from './toque-iphone';
import { contarModo, contarPrimeira } from './uso';

/** Onde fica cada coisa. Os lugares da roda vêm de `disposicao`, a mesma da mesa em dupla e em trio. */
function layout(deitada: boolean, trio: boolean, testa: boolean) {
  if (!deitada) {
    // Na testa, os quadros dos parceiros ficam embaixo dos botões.
    const m = medidasEmPe(testa ? 100 : 0);
    const largMinha = Math.round(m.altMao / 1.45);
    const yAdv = entre(382, 480);
    // As vazas ficam entre quem está em cima e o que há em cima da minha mão.
    const de = yAdv + (testa ? 100 : trio ? 122 : 74);
    const ate = testa ? m.topoMao - 56 : m.topoMao - 120;
    const [min, max] = testa ? [80, 116] : trio ? [66, 76] : [80, 96];
    const largVaza = Math.max(min, Math.min(max, Math.floor((ate - de - 30) / 2.9)));
    const meio = Math.round((de + ate) / 2);
    const dy = 15 + largVaza * 0.725;
    const xVaza = testa ? (i: number) => 164 + i * 196 : trio ? (i: number) => 122 + i * 208 : (i: number) => 224 + i * 170;
    return {
      em: m,
      xVaza,
      yVazaDele: meio - dy,
      yVazaMinha: meio + dy,
      largVaza,
      centro: LARGURA / 2,
      centroMinha: LARGURA / 2,
      yMinha: m.baseMao - m.altMao / 2,
      largMinha,
      passoMinha: largMinha + 18,
      atalho: (i: number) => ({ x: LARGURA - 59 - (2 - i) * 108, y: entre(236, 310) }),
      monte: trio && !testa ? { x: 684, y: meio } : { x: testa ? 650 : LARGURA / 2, y: testa ? meio : yAdv },
      vale: testa ? { x: 80, y: meio } : trio ? { x: 76, y: yAdv + 92 } : { x: 70, y: meio },
      yBalao: m.topoMao - 80,
      yFlutuar: { nos: meio + dy + 40, eles: meio - dy },
      meio,
      frente: { x: 90, y: yAdv, raio: 52, cartas: { x: 436, y: yAdv, passo: 107, larg: 95 } },
      botoes: { x: LARGURA / 2, y: m.yBotoes, larg: 640 },
    };
  }
  const vaza = testa
    ? { xVaza: (i: number) => 500 + i * 150, yVazaDele: 206, yVazaMinha: 346, largVaza: 78 }
    : trio
      ? { xVaza: (i: number) => 442 + i * 208, yVazaDele: 204, yVazaMinha: 364, largVaza: 66 }
      : { xVaza: (i: number) => 484 + i * 166, yVazaDele: 212, yVazaMinha: 368, largVaza: 76 };
  return {
    ...vaza,
    em: medidasEmPe(),
    centro: 650,
    centroMinha: 648,
    yMinha: 612,
    largMinha: 140,
    passoMinha: 164,
    atalho: (i: number) => ({ x: 46 + i * 84, y: 640 }),
    monte: { x: 650, y: 290 },
    vale: { x: 160, y: 544 },
    yBalao: 440,
    yFlutuar: { nos: 430, eles: 180 },
    meio: testa ? 276 : 290,
    frente: { x: 520, y: 70, raio: 42, cartas: { x: 620, y: 74, passo: 72, larg: 60 } },
    botoes: { x: 1141, y: TELA_A / 2, larg: 250 },
  };
}

const TEMPO_DAR = 90;
const TECLAS_BOTOES = ['q', 'w', 'e', 'r', 't', 'y'];
/** Com tantos lances na fila (voltou de uma queda, demorou no resumo), a tela alcança os outros mais depressa. */
const FILA_LONGA = 4;

type Lado = 'nos' | 'eles';
type Por = <T extends Phaser.GameObjects.GameObject>(o: T) => T;

/**
 * Uma luta entre duas equipes de pessoas, 2x2 ou 3x3 com testa.
 *
 * A luta de verdade está em `sessao.equipes.luta` e pode estar na frente. A tela tem a sua própria
 * cópia (`luta`) e mostra um lance de cada vez, até alcançar. Só dá para jogar com as duas iguais.
 */
export class CenaLutaEquipes extends Phaser.Scene {
  private sessao!: SessaoEquipes;
  private luta!: LutaEquipes;
  private L = layout(false, false, false);
  private fundo: Phaser.GameObjects.Container | null = null;
  private camada!: Phaser.GameObjects.Container;
  private painel: Phaser.GameObjects.Container | null = null;
  /** Mostrando algo: nenhum lance novo entra na tela. */
  private ocupado = false;
  private distribuindo = false;
  private envidoAberto = false;
  private ultimaCarta: { lugar: Assento; vaza: number } | null = null;
  private vazasDestacadas = 0;
  private posicoes = new Map<string, { x: number; y: number; escala: number; coberta: boolean }>();
  private refazerFim: (() => void) | null = null;
  private acabouSala: MotivoFechada | null = null;
  /** A pergunta do parceiro sobre ir ao baralho, enquanto está aberta. */
  private pergunta: { momento: string; cont: Phaser.GameObjects.Container } | null = null;

  private conversa = new Conversa(this);

  constructor() {
    super('luta-equipes');
  }

  init(dados: { sessao: SessaoEquipes }) {
    this.sessao = dados.sessao;
    this.fundo = null;
    this.painel = null;
    this.refazerFim = null;
    this.acabouSala = null;
    this.pergunta = null;
    this.conversa = new Conversa(this);
  }

  create() {
    aoGirar(this, () => this.girar());
    this.desenharFundo();
    fundoDaMesa(this);
    this.camada = this.add.container(0, 0);
    const s = this.sessao;
    s.ouvir({
      aoTrocarLuta: () => this.trocarLuta(),
      aoLance: () => this.andar(),
      aoMudar: () => this.mudou(),
      aoRecado: (de, i) => RECADOS[i] && !this.refazerFim && this.balao(de, RECADOS[i]),
      aoFala: (de, i) => this.ouvirFala(de, i),
      aoRecusarBaralho: (de) => !this.refazerFim && this.balao(de, 'Não, vamos jogar!'),
      aoEstado: (estado, motivo) => {
        if (estado === 'fechada') {
          this.acabouSala = motivo ?? 'saiu';
          // Com a luta decidida, a tela do fim é que conta que a sala fechou.
          if (!this.refazerFim && this.luta.vencedor === null) return this.avisarFimDaSala();
        }
        this.mudou();
      },
    });
    this.events.once('shutdown', () => s.ouvir(null));
    contarModo('equipes');
    contarPrimeira('sentou');
    this.comecar();
  }

  // ---------- Quem é quem ----------

  private get equipes() {
    return this.sessao.equipes;
  }
  private get eu(): Assento {
    return this.equipes.meuLugar;
  }
  private get minha(): Jogador {
    return equipeDe(this.eu);
  }
  private get trio(): boolean {
    return this.luta.n === 6;
  }
  private get testa(): Testa | null {
    return this.luta.mao instanceof Testa ? this.luta.mao : null;
  }
  /** Onde eu jogo: a mão de todos ou o meu duelo. */
  private get mao(): Mao | MaoDupla {
    const m = this.luta.mao;
    return m instanceof Testa ? m.dueloDe(this.eu) : m;
  }
  private get frente(): Assento {
    return testaDe(this.eu);
  }
  private ladoDe(equipe: Jogador): Lado {
    return equipe === this.minha ? 'nos' : 'eles';
  }
  private nomeDe(a: Assento): string {
    return a === this.eu ? 'Você' : (this.equipes.perfilDe(a)?.nome ?? '…');
  }
  private nomesDaEquipe(l: Lado): string {
    const e = l === 'nos' ? this.minha : outro(this.minha);
    return rodaDesde(this.eu, this.luta.n).filter((a) => equipeDe(a) === e).map((a) => this.nomeDe(a)).join(', ');
  }
  private cartasDe(a: Assento): readonly Carta[] {
    const m = this.luta.mao;
    return m instanceof Testa ? m.dueloDe(a).cartasNaMao(equipeDe(a)) : m.cartasNaMao(a);
  }
  private ehMao(a: Assento): boolean {
    const m = this.luta.mao;
    return m instanceof Testa ? m.dueloDe(a).mao === equipeDe(a) : m.mao === a;
  }
  /** Quem foi, num evento da mão que está na tela. */
  private autor(e: Evento & { jogador: Jogador }): Assento {
    const { assento } = e as EventoDupla;
    return assento ?? (e.jogador === this.minha ? this.eu : this.frente);
  }
  /** A tela já mostrou tudo o que aconteceu. */
  private get emDia(): boolean {
    return this.luta.lances.length === this.equipes.luta?.lances.length;
  }

  // ---------- Fluxo ----------

  private comecar() {
    this.fecharPainel();
    this.refazerFim = null;
    this.time.removeAllEvents();
    this.luta = LutaEquipes.deDados(this.equipes.luta!.paraDados());
    this.zerarMao();
    this.vazasDestacadas = this.vazasFechadas();
    if (this.luta.vencedor !== null) return this.fimDaLuta();
    const nova = this.luta.lances.length === 0;
    this.ocupado = true;
    this.desenhar();
    this.mostrarVersus(() => {
      if (nova) return this.darCartas();
      this.ocupado = false;
      if (this.luta.mao.terminada) this.proximaMao();
      else this.andar();
    });
  }

  private zerarMao() {
    this.L = layout(PAISAGEM, this.trio, !!this.testa);
    this.ultimaCarta = null;
    this.vazasDestacadas = 0;
    this.envidoAberto = false;
    this.distribuindo = false;
    this.posicoes.clear();
  }
  private vazasFechadas(): number {
    return this.mao.vazas.filter((v) => v.vencedor !== undefined).length;
  }

  private proximaMao() {
    this.luta.proximaMao();
    this.darCartas();
  }

  private darCartas() {
    this.zerarMao();
    this.ocupado = true;
    this.distribuindo = true;
    this.desenhar();
    this.distribuindo = false;
    if (this.testa) avisar(this, `Testa: você contra ${this.nomeDe(this.frente)}`, this.L.meio, 1800);
    else if (this.trio) avisar(this, 'Mão de seis: todos juntos', this.L.meio, 1500);
    this.esperar(TEMPO_DAR * (this.testa ? 6 : this.luta.n * 3) + 300);
  }

  /** Fica ocupada por um instante, para a animação aparecer, e segue. */
  private esperar(ms: number) {
    this.ocupado = true;
    this.time.delayedCall(ms * fatorEspera(), () => {
      this.ocupado = false;
      this.andar();
    });
  }

  /** Mostra o próximo lance que falta na tela; sem nenhum, é a vez de alguém. */
  private andar(): void {
    if (this.ocupado || this.refazerFim) return;
    const feitos = this.luta.lances.length;
    const fila = this.equipes.luta?.lances.slice(feitos) ?? [];
    const lance = fila[0];
    if (!lance) {
      this.desenhar();
      return this.conferirPergunta();
    }
    const antes = this.mao.eventos.length;
    this.luta.aplicar(lance.lugar, lance.acao);
    const novos = this.mao.eventos.slice(antes);
    this.ultimaCarta = null;
    this.envidoAberto = false;
    this.fecharPergunta();
    for (const e of novos) {
      this.reagir(e);
      somDoEvento(e, e.tipo === 'vaza' ? e.vencedor === this.minha : 'jogador' in e && this.autor(e) === this.eu, 'jogador' in e ? (this.equipes.perfilDe(this.autor(e))?.retrato ?? null) : null);
    }
    if (this.luta.mao.terminada) return this.fimDaMao();
    this.desenhar();
    // O lance foi do duelo de um parceiro: só o resumo dele mudou.
    if (!novos.length) return this.andar();
    this.esperar((lance.acao.tipo === 'jogar' ? 420 : 750) * (fila.length > FILA_LONGA ? 0.4 : 1));
  }

  private jogar(acao: Acao) {
    if (!this.possoJogar()) return;
    this.envidoAberto = false;
    this.equipes.jogar(acao);
    // O anfitrião já mostrou o lance; os outros esperam a confirmação dele.
    if (!this.ocupado) this.desenhar();
  }

  private possoJogar(): boolean {
    const { mao } = this.luta;
    return !this.ocupado && !this.painel && !mao.terminada && this.emDia && this.sessao.ligada && !this.equipes.esperandoConfirmacao && this.luta.decidem.includes(this.eu);
  }

  /** Nome, revanche, ligação, baralho: algo mudou fora da mão. */
  private mudou() {
    if (this.refazerFim) return this.refazerFim();
    if (this.ocupado) return;
    this.desenhar();
    this.conferirPergunta();
  }

  /** O anfitrião mandou a luta inteira: outra luta, a volta de uma queda ou a sala de espera. */
  private trocarLuta() {
    const nova = this.equipes.luta;
    if (!nova) return void this.scene.start('sala-equipes', { sessao: this.sessao });
    if (nova.semente !== this.luta.semente || nova.lances.length < this.luta.lances.length) return this.comecar();
    this.andar();
  }

  private fimDaMao() {
    this.ocupado = true;
    this.desenhar();
    this.time.delayedCall(1700 * fatorEspera(), () => this.mostrarResumo());
  }

  private continuar() {
    this.fecharPainel();
    this.ocupado = false;
    if (this.luta.vencedor !== null) this.fimDaLuta();
    else this.proximaMao();
  }

  private girar() {
    this.L = layout(PAISAGEM, this.trio, !!this.testa);
    this.desenharFundo();
    if (this.refazerFim) this.refazerFim();
    else this.desenhar();
  }

  private reagir(e: Evento) {
    if (!('jogador' in e)) return;
    switch (e.tipo) {
      case 'cantou':
        this.balao(this.autor(e), `${NOME_CANTO[e.canto]}!`, e.canto);
        this.cameras.main.shake(140, 0.004);
        break;
      case 'quis':
        this.balao(this.autor(e), 'Quero!');
        break;
      case 'nao_quis':
        this.balao(this.autor(e), 'Não quero.');
        break;
      case 'foi_ao_baralho':
        this.balao(this.autor(e), 'Vou ao baralho.');
        break;
      case 'jogou': {
        const lugar = this.autor(e);
        this.ultimaCarta = { lugar, vaza: this.vazas().findIndex((v) => v.cartas.get(lugar) === e.carta) };
        break;
      }
      case 'pontos': {
        const lado = this.ladoDe(e.jogador);
        this.flutuar(lado, `+${e.pontos} ${NOME_MOTIVO[e.motivo]}`);
        const d = this.disputa(this.mao, e.motivo);
        if (d) this.mostrarDisputa(e.motivo, d, lado);
        break;
      }
    }
  }

  // ---------- Ir ao baralho e recados ----------

  private irAoBaralho() {
    const { nivelTruco } = this.mao;
    const tentos = `${nivelTruco} tento${nivelTruco > 1 ? 's' : ''}`;
    if (this.testa) {
      const ir = () => this.equipes.pedirBaralho(true);
      if (!config.confirmarBaralho) return ir();
      return confirmar(this, `Ir ao baralho entrega só o seu duelo: eles levam ${tentos}.`, 'Ir ao baralho', ir);
    }
    confirmar(this, `Ir ao baralho entrega a mão ${FORMATO[this.luta.n].nossa}: eles levam ${tentos}. Perguntar ${this.trio ? 'aos parceiros' : 'ao parceiro'}?`, 'Perguntar', () => this.equipes.pedirBaralho(false));
  }

  /** Um parceiro quer ir ao baralho: pergunta quando a tela estiver em dia. */
  private conferirPergunta() {
    const p = this.equipes.pedidoDeBaralho;
    if (this.pergunta && this.pergunta.momento !== p?.momento) this.fecharPergunta();
    if (!p || this.pergunta || this.painel || !this.emDia) return;
    const { nivelTruco } = this.mao;
    const responder = (sim: boolean) => () => {
      this.pergunta = null;
      this.equipes.responderBaralho(sim);
    };
    const cont = confirmar(this, `${this.nomeDe(p.de)} quer ir ao baralho. ${this.trio ? 'Se todos toparem' : 'Se você topar'}, eles levam ${nivelTruco} tento${nivelTruco > 1 ? 's' : ''}.`, 'Topo', responder(true), responder(false), 'Não, vamos jogar');
    this.pergunta = { momento: p.momento, cont };
  }
  private fecharPergunta() {
    this.pergunta?.cont.destroy();
    this.pergunta = null;
  }

  private escolherFala() {
    const paraTodos = abaDeFalas(this.testa ? 'Falar' : 'Para todos', (i) => {
      this.equipes.falar(i);
      this.mostrarFala(this.eu, i);
    });
    const combinar = abaDeRecados(this.trio ? 'Só parceiros' : 'Só parceiro', RECADOS, (i) => {
      this.equipes.mandarRecado(i);
      this.balao(this.eu, RECADOS[i]!);
    });
    // Na testa não se combina nada: cada um joga o seu duelo.
    this.conversa.abrir(this.testa ? [paraTodos] : [paraTodos, combinar]);
  }
  private ouvirFala(de: Assento, i: number) {
    // Na testa só aparecem na tela quem está na minha frente e os meus parceiros.
    const naTela = !this.testa || de === this.frente || equipeDe(de) === this.minha;
    if (!this.refazerFim && naTela && this.conversa.aceita(de, i)) this.mostrarFala(de, i);
  }
  private mostrarFala(a: Assento, i: number) {
    const dele = this.ladoDe(equipeDe(a)) === 'eles';
    let onde = this.lugarDoBalao(a);
    if (this.testa && !dele && a !== this.eu) {
      const q = this.quadroDoDuelo(a);
      onde = { x: q.x + 38, y: q.y - 54 };
    }
    this.conversa.mostrar(a, i, onde, dele ? -1 : 1);
  }

  // ---------- Desenho ----------

  private desenharFundo() {
    this.fundo?.destroy();
    this.fundo = fundoFixo(this, 'mesa').setDepth(-10);
  }

  private desenhar() {
    this.camada.removeAll(true);
    const por: Por = (o) => {
      this.camada.add(o);
      return o;
    };
    const novas: typeof this.posicoes = new Map();
    this.desenharPlacar(por);
    this.desenharOutros(por, novas);
    this.desenharVazas(por);
    const vezMinha = this.possoJogar();
    const acoes = vezMinha ? this.luta.acoesValidas(this.eu) : [];
    const botoes = this.botoesDaVez(acoes);
    this.desenharMinhas(por, acoes, novas, botoes.length);
    this.posicoes = novas;
    this.desenharBotoes(por, botoes);
    this.desenharLigacao(por);
    this.desenharAtalhos(por);
  }

  /** Os tentos das duas equipes. Em pé, lado a lado em cima; deitada, na coluna da esquerda. */
  private desenharPlacar(por: Por) {
    const D = PAISAGEM;
    const { alvo, n } = this.luta;
    const placar = this.luta.placarAoVivo;
    const g = por(this.add.graphics());
    const yNos = entre(34, 46);
    if (!D) {
      const fim = yNos + 138;
      g.fillStyle(CORES.tinta).fillRect(0, 0, LARGURA, fim);
      g.fillStyle(CORES.campo).fillRect(0, fim, LARGURA, 5);
    }
    for (const l of ['nos', 'eles'] as Lado[]) {
      const espelho = !D && l === 'eles';
      const pts = Math.min(alvo, placar[l === 'nos' ? this.minha : outro(this.minha)]);
      const larg = D ? 286 : 310;
      const x0 = D ? 18 : l === 'nos' ? 20 : LARGURA - 20 - larg;
      const y = D ? (l === 'eles' ? 96 : 290) : yNos;
      const borda = espelho ? x0 + larg : x0;
      const origem = espelho ? 1 : 0;
      por(texto(this, borda, y, l === 'nos' ? 'Nós' : 'Eles', D ? 28 : 33, l === 'nos' ? PALETA.papel : PALETA.coloradoClaro, { fontStyle: 'bold' }).setOrigin(origem, 0.5));
      const nomes = por(texto(this, borda, y + 34, this.nomesDaEquipe(l), D ? 18 : LETRA_MIN, PALETA.cinzaClaro).setOrigin(origem, 0.5));
      // Até a letra mínima ele encolhe; o que sobrar dos nomes compridos também.
      nomes.setScale(Math.min(1, larg / nomes.width));
      // Duas fileiras: em trio, a testa acaba quando alguém enche a primeira.
      const fileira = alvo / 2;
      const gomo = larg / fileira;
      const raio = Math.min(11, gomo / 2 - 1);
      for (let i = 0; i < alvo; i++) {
        const k = i % fileira;
        const x = espelho ? x0 + larg - (k + 1) * gomo : x0 + k * gomo;
        const yt = y + (D ? 64 : 70) + (i < fileira ? 0 : D ? 28 : 28);
        tento(g, x + gomo / 2, yt, raio, i < pts, true, l === 'nos' ? CORES.papel : CORES.colorado);
      }
      por(cabecalho(this, D ? x0 + larg : l === 'nos' ? 304 : 416, D ? y - 4 : y, String(pts), D ? 48 : 56, PALETA.papel).setOrigin(D ? 1 : 0.5, 0.5));
    }
    const v = this.equipes.estado.vitorias;
    const onde = `Sala ${this.sessao.sala.codigo}${v[0] + v[1] ? `  ·  lutas ${v[this.minha]} × ${v[outro(this.minha)]}` : ''}`;
    // Em pé, a sala, a fase e o Menu dividem a linha com os atalhos.
    const yF = this.L.atalho(0).y;
    const tOnde = por(texto(this, D ? 18 : 20, D ? 36 : yF - 16, onde, D ? 20 : LETRA_MIN, PALETA.papel, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    por(D
      ? criarBotao(this, 248, 454, 112, 60, 'Menu', CORES.neutro, () => this.abrirMenu())
      : criarBotao(this, 322, yF, 130, TOQUE_MIN, 'Menu', CORES.neutro, () => this.abrirMenu()));
    const fase = n === 4 ? `Até ${alvo} tentos` : `${this.testa ? 'Testa' : 'Mão de seis'}, até ${alvo}`;
    const tFase = por(texto(this, D ? 18 : 20, D ? 454 : yF + 16, fase, D ? 20 : LETRA_MIN, PALETA.cinzaClaro).setOrigin(0, 0.5));
    if (D) tFase.setScale(Math.min(1, 164 / tFase.width));
    else for (const t of [tOnde, tFase]) t.setScale(Math.min(1, 228 / t.width));
    const { nivelTruco } = this.mao;
    if (nivelTruco > 1) {
      const { x, y } = this.L.vale;
      const gv = por(this.add.graphics());
      const [lv, av] = PAISAGEM ? [104, 40] : [132, 48];
      recorte(gv, CORES.colorado, x - lv / 2, y - av / 2, lv, av);
      contorno(gv, 2, CORES.papel, x - lv / 2, y - av / 2, lv, av);
      por(texto(this, x, y, `vale ${nivelTruco}`, PAISAGEM ? 22 : 29, PALETA.papel, { fontStyle: 'bold' }));
    }
  }

  /** Em que coluna fica o lugar `a`, em relação a mim: -1 à esquerda, 0 no meio, 1 à direita. */
  private coluna(a: Assento): -1 | 0 | 1 {
    const { n } = this.luta;
    const passo = (a - this.eu + n) % n;
    if (n === 4) return passo === 0 || passo === 1 ? 1 : -1;
    return passo === 0 || passo === 3 ? 0 : passo < 3 ? 1 : -1;
  }
  private lugarDe(a: Assento): LugarNaMesa {
    const d = disposicao(PAISAGEM, this.trio);
    const c = this.coluna(a);
    if (this.ladoDe(equipeDe(a)) === 'nos') return c === 1 ? d.parceiros.direita : d.parceiros.esquerda;
    return c === 0 ? d.adversarios.meio! : c === 1 ? d.adversarios.direita : d.adversarios.esquerda;
  }

  private desenharOutros(por: Por, novas: typeof this.posicoes) {
    const { L, testa } = this;
    const naVez = this.luta.mao.terminada ? [] : this.luta.decidem;
    const { raioAdversario } = disposicao(PAISAGEM, this.trio);
    for (const a of rodaDesde(this.eu, this.luta.n).slice(1)) {
      const dele = this.ladoDe(equipeDe(a)) === 'eles';
      // Na testa só importa quem está na minha frente; dos parceiros, como vai o duelo.
      if (testa && !dele) {
        this.desenharDuelo(por, testa, a);
        continue;
      }
      if (testa && a !== this.frente) continue;
      const { x, y, cartas, raio } = testa ? L.frente : { ...this.lugarDe(a), raio: dele ? raioAdversario : 32 };
      this.cartasDe(a).forEach((c, i) => {
        const cx = cartas.x + i * cartas.passo;
        const verso = por(criarVerso(this, cx, cartas.y, cartas.larg));
        novas.set(this.chave(a, c), { x: cx, y: cartas.y, escala: cartas.larg / 120, coberta: true });
        if (this.distribuindo) this.voarDoMonte(verso, cx, cartas.y, this.ordemDaCarta(a, i));
      });
      this.desenharPessoa(por, a, x, y, raio, naVez.includes(a));
    }
  }
  private chave(a: Assento, c: Carta): string {
    return `${a}-${c.naipe}-${c.numero}`;
  }
  /** As cartas saem do monte uma por pessoa, a partir do mão. */
  private ordemDaCarta(a: Assento, i: number): number {
    const m = this.luta.mao;
    if (m instanceof Testa) return (this.ehMao(a) ? 2 * i : 2 * i + 1) * TEMPO_DAR;
    return (m.n * i + ((a - m.mao + m.n) % m.n)) * TEMPO_DAR;
  }

  private desenharPessoa(por: Por, a: Assento, x: number, y: number, raio: number, vez: boolean) {
    const longe = this.sessao.ausentes.includes(a);
    por(criarRetrato(this, this.equipes.perfilDe(a)?.retrato ?? 'peao', x, y, raio, vez ? CORES.colorado : CORES.papel)).setAlpha(longe ? 0.4 : 1);
    if (vez) contorno(por(this.add.graphics()), 5, CORES.colorado, x - raio - 5, y - raio - 5, raio * 2 + 10, raio * 2 + 10);
    const nome = `${this.nomeDe(a)}${longe ? ' · sem sinal' : this.ehMao(a) ? ' · mão' : ''}`;
    const t = por(texto(this, x, y + raio + (PAISAGEM ? 16 : 18), nome, PAISAGEM ? 18 : LETRA_MIN, longe ? PALETA.coloradoClaro : PALETA.papel, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 4 }));
    // Nomes compridos nos cantos não saem do feltro.
    const [min, max] = PAISAGEM ? [322, 978] : [14, LARGURA - 14];
    // Em trio os nomes são vizinhos: o comprido encolhe.
    if (this.trio && !this.testa && !PAISAGEM) t.setScale(Math.min(1, 226 / t.width));
    t.x = Phaser.Math.Clamp(x, min + t.displayWidth / 2, max - t.displayWidth / 2);
  }

  /** Na testa, onde fica o quadro do duelo de um parceiro. */
  private quadroDoDuelo(a: Assento) {
    const direita = this.coluna(a) === 1;
    if (PAISAGEM) return { x: direita ? 758 : 326, y: 428, larg: 216, alt: 84 };
    return { x: direita ? 368 : 14, y: TELA_A - 116, larg: 338, alt: 92 };
  }

  /** Como vai o duelo de um parceiro na testa: contra quem, as vazas e os tentos. */
  private desenharDuelo(por: Por, testa: Testa, a: Assento) {
    const D = PAISAGEM;
    const d = testa.dueloDe(a);
    const { x, y, larg, alt } = this.quadroDoDuelo(a);
    const g = por(this.add.graphics());
    recorte(g, CORES.papel, x, y, larg, alt);
    por(criarRetrato(this, this.equipes.perfilDe(a)?.retrato ?? 'peao', x + 38, y + 38, 26));
    const xt = x + 76;
    const cabe = (t: Phaser.GameObjects.Text) => por(t.setOrigin(0, 0.5).setScale(Math.min(1, (larg - 84) / t.width)));
    const [l1, l2, l3] = D ? [16, 40, 66] : [18, 46, 74];
    cabe(texto(this, xt, y + l1, this.nomeDe(a), D ? 18 : LETRA_MIN, PALETA.tinta, { fontStyle: 'bold' }));
    cabe(texto(this, xt, y + l2, `contra ${this.nomeDe(testaDe(a))}`, D ? 18 : LETRA_MIN, PALETA.cinza));
    const meus = d.pontos[equipeDe(a)];
    const deles = d.pontos[outro(equipeDe(a))];
    const situacao = this.sessao.ausentes.includes(a) ? 'sem sinal' : d.terminada ? `fez ${meus}, levou ${deles}` : d.nivelTruco > 1 ? `vale ${d.nivelTruco}` : 'jogando';
    const t = cabe(texto(this, xt, y + l3, situacao, D ? 18 : LETRA_MIN, d.terminada ? PALETA.coloradoEscuro : PALETA.tinta, { fontStyle: d.terminada ? 'bold' : 'normal' }));
    if (d.terminada) return;
    d.vazas.forEach((v, i) => {
      if (v.vencedor === undefined) return;
      const cor = v.vencedor === null ? CORES.cinza : v.vencedor === equipeDe(a) ? CORES.campo : CORES.colorado;
      const vx = t.x + t.displayWidth + 14 + i * 18;
      g.fillStyle(CORES.tinta).fillRect(vx - 7, y + l3 - 9, 14, 18);
      g.fillStyle(cor).fillRect(vx - 5, y + l3 - 7, 10, 14);
    });
  }

  /** As vazas da mão na tela, com a carta de cada lugar na ordem em que saíram. */
  private vazas(): { cartas: Map<Assento, Carta>; vencedor?: Jogador | null; ganhou?: Assento | null }[] {
    const m = this.luta.mao;
    const de = (ordem: Assento[], carta: (a: Assento) => Carta | null) =>
      new Map(ordem.flatMap((a): [Assento, Carta][] => { const c = carta(a); return c ? [[a, c]] : []; }));
    if (!(m instanceof Testa)) return m.vazas.map((v) => ({ cartas: de(rodaDesde(v.primeiro, m.n), (a) => v.cartas[a]), vencedor: v.vencedor, ganhou: v.ganhou }));
    return m.dueloDe(this.eu).vazas.map((v) => {
      const lugar = (j: Jogador) => (j === this.minha ? this.eu : this.frente);
      return { cartas: de([lugar(v.primeiro), lugar(outro(v.primeiro))], (a) => v.cartas[equipeDe(a)]), vencedor: v.vencedor, ganhou: v.vencedor == null ? null : lugar(v.vencedor) };
    });
  }

  private desenharVazas(por: Por) {
    const { L } = this;
    const lv = L.largVaza;
    const av = lv * 1.45;
    const { passoVaza } = disposicao(PAISAGEM, this.trio);
    const vazas = this.vazas();
    vazas.forEach((vaza, i) => {
      const resolvida = vaza.vencedor !== undefined;
      const nova = resolvida && i >= this.vazasDestacadas;
      for (const [a, c] of vaza.cartas) {
        // Na dupla são duas colunas, uma de cada lado do centro; no trio, três; na testa, uma.
        const x = L.xVaza(i) + (this.testa ? 0 : this.coluna(a) * (this.trio ? passoVaza : passoVaza / 2));
        const y = this.ladoDe(equipeDe(a)) === 'eles' ? L.yVazaDele : L.yVazaMinha;
        const matou = resolvida && vaza.ganhou === a;
        if (matou) {
          const brilho = por(this.add.graphics());
          contorno(brilho, 7, CORES.colorado, x - lv / 2 - 3, y - av / 2 - 3, lv + 6, av + 6);
          if (nova) {
            brilho.setAlpha(0);
            this.tweens.add({ targets: brilho, alpha: 1, delay: 300, duration: 250 });
          }
        }
        const carta = por(criarCarta(this, c, x, y, lv, { trucoNormal: true }));
        const alfa = !resolvida || matou ? 1 : vaza.vencedor === equipeDe(a) || vaza.vencedor === null ? 0.85 : 0.5;
        if (this.ultimaCarta?.lugar === a && this.ultimaCarta.vaza === i) {
          const de = this.posicoes.get(this.chave(a, c)) ?? { x, y: L.yMinha, escala: 1, coberta: a !== this.eu };
          carta.setPosition(de.x, de.y).setScale(de.coberta ? 0.01 : de.escala, de.escala);
          this.tweens.add({ targets: carta, x, y, scaleX: 1, scaleY: 1, duration: 300, ease: 'Cubic.easeOut' });
        }
        if (nova && alfa < 1) this.tweens.add({ targets: carta, alpha: alfa, delay: 350, duration: 300 });
        else carta.setAlpha(alfa);
      }
      if (!resolvida) return;
      const lado = vaza.vencedor == null ? null : this.ladoDe(vaza.vencedor);
      const marca = lado === null ? 'parda' : lado === 'nos' ? (this.testa ? 'sua' : 'nossa') : this.testa ? 'perdida' : 'deles';
      const cor = lado === null ? PALETA.cinzaClaro : lado === 'nos' ? PALETA.papel : PALETA.coloradoClaro;
      const rotulo = por(texto(this, L.xVaza(i), (L.yVazaDele + L.yVazaMinha) / 2, marca, PAISAGEM ? 19 : 26, cor, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 4 }));
      if (nova) {
        rotulo.setScale(0);
        this.tweens.add({ targets: rotulo, scale: 1, delay: 350, duration: 220, ease: 'Back.easeOut' });
      }
    });
    this.vazasDestacadas = this.vazasFechadas();
    // A próxima vez que desenhar, a carta já chegou.
    this.ultimaCarta = null;
  }

  private meusPontos(qual: 'envido' | 'flor'): number {
    const m = this.luta.mao;
    if (m instanceof Testa) {
      const d = m.dueloDe(this.eu);
      return qual === 'envido' ? d.pontosEnvidoDe(this.minha) : d.pontosFlorDe(this.minha);
    }
    return qual === 'envido' ? m.pontosEnvidoDe(this.eu) : m.pontosFlorDe(this.eu);
  }

  private desenharMinhas(por: Por, acoes: Acao[], novas: typeof this.posicoes, botoes: number) {
    const { L } = this;
    const flor = this.meusPontos('flor');
    const linhas = [flor ? `Você tem flor (${flor})` : `Seu envido: ${this.meusPontos('envido')}`, ...(this.ehMao(this.eu) ? ['você é mão'] : [])];
    const { info } = disposicao(PAISAGEM, this.trio);
    const cor = acoes.length ? PALETA.papel : PALETA.cinzaClaro;
    const fontStyle = acoes.length ? 'bold' : 'normal';
    if (PAISAGEM) {
      // Na testa os quadros dos parceiros ocupam os lados: a linha fica no meio, estreita.
      const onde = this.testa ? { x: L.centro, y: 470 } : info;
      por(texto(this, onde.x, onde.y, linhas.join(this.trio ? '\n' : '  ·  '), 20, cor, { align: 'center', fontStyle }));
    } else {
      // Em pé, logo acima das cartas.
      const x = this.testa || this.trio ? L.centro : info.x;
      por(texto(this, x, L.em.topoMao - 8, linhas.join(this.trio && !this.testa ? '\n' : '  ·  '), LETRA_MIN, cor, { align: 'center', fontStyle, stroke: PALETA.tinta, strokeThickness: 4 }).setOrigin(0.5, 1));
    }

    const podeJogar = new Set(acoes.filter((a) => a.tipo === 'jogar').map(chaveAcao));
    const minhas = this.cartasDe(this.eu);
    // Com duas linhas de botões, em pé, as cartas encolhem.
    let { largMinha: lm, passoMinha, yMinha: y } = L;
    if (!PAISAGEM && botoes > 4) {
      const altB = Math.min(92, L.em.altBotao);
      const base = TELA_A - 24 - L.em.rodape - altB * 2 - 24;
      lm = Math.round(Math.min(lm, (base - L.em.topoMao) / 1.45));
      passoMinha = lm + 18;
      y = base - (lm * 1.45) / 2;
    }
    minhas.forEach((c, i) => {
      const x = L.centroMinha + (i - (minhas.length - 1) / 2) * passoMinha;
      const carta = por(criarCarta(this, c, x, y, lm, { trucoNormal: true }));
      novas.set(this.chave(this.eu, c), { x, y, escala: lm / 120, coberta: false });
      if (this.distribuindo) this.voarDoMonte(carta, x, y, this.ordemDaCarta(this.eu, i));
      const acao: Acao = { tipo: 'jogar', carta: c };
      if (!podeJogar.has(chaveAcao(acao))) return;
      const jogar = () => this.jogar(acao);
      const tecla = String(i + 1);
      comToque(carta).setInteractive({ useHandCursor: true });
      carta.on('pointerup', jogar);
      carta.on('pointerover', (p: Phaser.Input.Pointer) => {
        if (!p.wasTouch) carta.y = y - 14;
      });
      carta.on('pointerout', () => (carta.y = y));
      atalho(carta, [tecla], jogar);
      if (temMouse()) carta.add(seloTecla(this, lm / 2 + 6, -lm * 0.725 - 10, tecla));
    });
  }

  private botoesDaVez(acoes: Acao[]): { rotulo: string; cor: number; acao: () => void }[] {
    type Botao = { rotulo: string; cor: number; acao: () => void };
    const lista = acoes.filter((a) => a.tipo !== 'jogar');
    const botaoDe = (a: Acao): Botao => ({ ...rotuloDaAcao(a), acao: a.tipo === 'ir_ao_baralho' ? () => this.irAoBaralho() : () => this.jogar(a) });
    const ehEnvido = (a: Acao) => a.tipo === 'cantar' && a.canto.includes('envido');
    // Quem começa o canto vê os envidos juntos num botão só.
    const agrupa = this.mao.pendente === null && lista.filter(ehEnvido).length > 1;
    const alternar = (aberto: boolean) => () => {
      this.envidoAberto = aberto;
      this.desenhar();
    };
    let botoes: Botao[];
    if (agrupa && this.envidoAberto) botoes = [...lista.filter(ehEnvido).map(botaoDe), { rotulo: 'Voltar', cor: CORES.neutro, acao: alternar(false) }];
    else if (agrupa) {
      botoes = lista.filter((a) => !ehEnvido(a)).map(botaoDe);
      botoes.splice(lista.findIndex(ehEnvido), 0, { rotulo: 'Envido…', cor: CORES.neutro, acao: alternar(true) });
    } else botoes = lista.map(botaoDe);
    return botoes;
  }

  private desenharBotoes(por: Por, botoes: ReturnType<CenaLutaEquipes['botoesDaVez']>) {
    const { L } = this;
    botoes.forEach((b, i) => {
      const teclas = [...new Set([TECLAS_BOTOES[i]!, ...teclasDoRotulo(b.rotulo)])];
      if (PAISAGEM) {
        const passo = Math.min(84, 600 / botoes.length);
        const y0 = TELA_A / 2 - ((botoes.length - 1) * passo) / 2;
        por(comToque(criarBotao(this, L.botoes.x, y0 + i * passo, 250, Math.min(72, passo - 10), b.rotulo, b.cor, b.acao, teclas)));
      } else {
        const lin = Math.floor(i / 4);
        const linhas = Math.ceil(botoes.length / 4);
        const naLinha = Math.min(4, botoes.length - lin * 4);
        const altB = linhas > 1 ? Math.min(92, L.em.altBotao) : L.em.altBotao;
        const y = TELA_A - 24 - L.em.rodape - altB / 2 - (linhas - 1 - lin) * (altB + 12);
        por(comToque(criarBotao(this, LARGURA / 2 + ((i % 4) - (naLinha - 1) / 2) * 176, y, 166, altB, b.rotulo, b.cor, b.acao, teclas)));
      }
    });
    if (botoes.length || this.luta.mao.terminada) return;
    por(texto(this, L.botoes.x, L.botoes.y, this.textoDeEspera(), PAISAGEM ? 22 : 27, PAISAGEM ? PALETA.cinzaClaro : PALETA.tinta, { fontStyle: PAISAGEM ? 'normal' : 'bold', align: 'center', wordWrap: { width: L.botoes.larg } }));
  }

  private textoDeEspera(): string {
    if (this.ocupado || !this.sessao.ligada) return '';
    if (this.testa && this.mao.terminada) return 'Seu duelo acabou. Esperando os outros…';
    const quem = this.luta.decidem;
    if (quem.includes(this.eu)) return '';
    if (this.testa) return `Vez de ${this.nomeDe(this.frente)}…`;
    return quem.length === 1 ? `Vez de ${this.nomeDe(quem[0]!)}…` : `Vez ${this.ladoDe(equipeDe(quem[0]!)) === 'nos' ? 'dos seus parceiros' : 'deles'} responderem…`;
  }

  private desenharAtalhos(por: Por) {
    const atalhos = [
      { rotulo: 'Cartas', desenho: 'cartas' as const, cor: CORES.neutro, tecla: 'z', acao: () => this.mostrarForca() },
      { rotulo: 'Histórico', desenho: 'lista' as const, cor: CORES.neutro, tecla: 'x', acao: () => this.mostrarHistorico() },
      { rotulo: 'Falar', desenho: 'causo' as const, cor: CORES.principal, tecla: 'c', acao: () => this.escolherFala() },
    ];
    atalhos.forEach((a, i) => {
      const { x, y } = this.L.atalho(i);
      por(
        criarAtalho(this, x, y, a.rotulo, a.desenho, a.cor, () => {
          if (!this.painel) a.acao();
        }, a.tecla, PAISAGEM ? { letra: 18 } : { r: 38, letra: LETRA_MIN, largRotulo: 104 }),
      );
    });
  }

  /** Faixa no meio da mesa enquanto alguém está sem ligação, ou enquanto espero os parceiros sobre o baralho. */
  private desenharLigacao(por: Por) {
    if (this.acabouSala) return;
    let msg = '';
    if (!this.sessao.ligada) {
      const nomes = this.sessao.ausentes.map((a) => this.nomeDe(a));
      msg = nomes.length ? `Sem sinal de ${nomes.join(' e ')}. Esperando voltar...` : 'Sem sinal. Religando...';
    } else if (this.equipes.esperandoBaralho) msg = this.trio ? 'Esperando a resposta dos parceiros...' : 'Esperando a resposta do parceiro...';
    if (!msg) return;
    const t = texto(this, this.L.centro, this.L.meio, msg, 23, PALETA.papel, { fontStyle: 'bold', align: 'center', wordWrap: { width: 560 } });
    const g = por(this.add.graphics());
    const alt = t.height + 26;
    recorte(g, CORES.tinta, t.x - t.width / 2 - 24, t.y - alt / 2, t.width + 48, alt);
    contorno(g, 2, CORES.papel, t.x - t.width / 2 - 24, t.y - alt / 2, t.width + 48, alt);
    por(t);
  }

  // ---------- Efeitos ----------

  private voarDoMonte(carta: Phaser.GameObjects.Container, x: number, y: number, atraso: number) {
    tocar('dar', { atraso: atraso * fatorEspera() });
    const escala = carta.scale;
    carta.setPosition(this.L.monte.x, this.L.monte.y).setScale(0.45).setAngle(-30).setAlpha(0);
    this.tweens.add({ targets: carta, x, y, scale: escala, angle: 0, alpha: 1, delay: atraso * fatorEspera(), duration: 260 * fatorEspera(), ease: 'Cubic.easeOut' });
  }

  private lugarDoBalao(a: Assento): { x: number; y: number } {
    const { frente, centro, yBalao } = this.L;
    // Na testa, um recado de parceiro não existe: fala quem está no meu duelo.
    if (this.testa) return { x: centro, y: a === this.eu ? yBalao : frente.y + 110 };
    return a === this.eu ? disposicao(PAISAGEM, this.trio).meuBalao : this.lugarDe(a).balao;
  }

  private balao(a: Assento, fala: string, canto?: Canto) {
    const dele = this.ladoDe(equipeDe(a)) === 'eles';
    const onde = this.lugarDoBalao(a);
    const t = texto(this, 0, 0, fala, canto ? 38 : 28, PALETA.tinta, { fontStyle: 'bold' });
    const larg = t.width + 44;
    const alt = t.height + 22;
    const borda = canto?.includes('flor') ? CORES.campo : canto && !canto.includes('envido') ? CORES.colorado : CORES.tinta;
    const dir = dele ? -1 : 1;
    const py = (dir * alt) / 2;
    const g = this.add.graphics();
    recorte(g, CORES.tinta, -larg / 2 + 4, -alt / 2 + 6, larg, alt);
    recorte(g, CORES.papel, -larg / 2, -alt / 2, larg, alt);
    contorno(g, 4, borda, -larg / 2, -alt / 2, larg, alt);
    g.fillStyle(CORES.papel).fillTriangle(-16, py - dir * 3, 16, py - dir * 3, 0, py + dir * 20);
    g.lineStyle(4, borda).lineBetween(-16, py, 0, py + dir * 20).lineBetween(16, py, 0, py + dir * 20);
    const [min, max] = PAISAGEM ? [326, 974] : [12, LARGURA - 12];
    const cont = this.add.container(Phaser.Math.Clamp(onde.x, min + larg / 2, max - larg / 2), onde.y, [g, t]).setDepth(50).setScale(0.6);
    this.tweens.add({ targets: cont, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: cont, alpha: 0, delay: 1500, duration: 300, onComplete: () => cont.destroy() });
  }

  private flutuar(lado: Lado, msg: string) {
    const y = this.L.yFlutuar[lado];
    const t = texto(this, this.L.centro, y, msg, 30, lado === 'nos' ? PALETA.papel : PALETA.coloradoClaro, { fontStyle: 'bold', stroke: PALETA.tinta, strokeThickness: 5 }).setDepth(60);
    this.tweens.add({ targets: t, y: y - 60, alpha: 0, delay: 900, duration: 900, onComplete: () => t.destroy() });
  }

  /** Envido ou flor querido: os pontos de cada lado. Na mão de todos vale o maior da equipe. */
  private disputa(mao: Mao | MaoDupla, motivo: MotivoPontos): Record<Lado, number> | null {
    const qual = motivo === 'envido' ? 'envido' : motivo === 'flor_contra_flor' || motivo === 'contraflor' ? 'flor' : null;
    if (!qual) return null;
    const de = (e: Jogador) => ('melhorDaEquipe' in mao ? mao.melhorDaEquipe(e, qual).pontos : qual === 'envido' ? mao.pontosEnvidoDe(e) : mao.pontosFlorDe(e));
    return { nos: de(this.minha), eles: de(outro(this.minha)) };
  }

  private mostrarDisputa(motivo: MotivoPontos, d: Record<Lado, number>, venceu: Lado) {
    const [nos, eles] = this.testa ? ['Você', this.nomeDe(this.frente)] : ['Nós', 'Eles'];
    const empate = d.nos === d.eles ? `empate: ${this.testa ? 'leva quem é mão' : 'leva quem está mais perto do mão'}` : '';
    const yP = empate ? 0 : 14;
    const tTitulo = texto(this, 0, yP - 44, motivo === 'envido' ? 'Envido' : 'Flor', 18, PALETA.cinza, { fontStyle: 'bold' });
    const tPlacar = texto(this, 0, yP, `${nos} ${d.nos}  ×  ${d.eles} ${eles}`, 38, PALETA.tinta, { fontStyle: 'bold' });
    const tEmpate = texto(this, 0, 42, empate, 18, PALETA.cinza);
    const larg = Math.max(tPlacar.width, tEmpate.width) + 64;
    const alt = empate ? 150 : 116;
    const g = this.add.graphics();
    recorte(g, CORES.tinta, -larg / 2 + 4, -alt / 2 + 6, larg, alt);
    recorte(g, CORES.papel, -larg / 2, -alt / 2, larg, alt);
    contorno(g, 4, venceu === 'nos' ? CORES.campo : CORES.colorado, -larg / 2, -alt / 2, larg, alt);
    const cont = this.add.container(this.L.centro, this.L.meio, [g, tTitulo, tPlacar, tEmpate]).setDepth(55).setScale(0.6);
    this.tweens.add({ targets: cont, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.tweens.add({ targets: cont, alpha: 0, delay: 2600 * fatorEspera(), duration: 300, onComplete: () => cont.destroy() });
  }

  /** Entrada da luta: uma equipe entra de cada lado e o "VS" bate no meio. Tocar pula. */
  private mostrarVersus(aoFim: () => void) {
    const D = PAISAGEM;
    const cx = TELA_L / 2;
    const cy = TELA_A / 2;
    const cont = this.add.container(0, 0).setDepth(110);
    cont.add(fundoFixo(this, 'noite'));
    const raio = this.trio ? 78 : 96;
    const passo = raio * 2 + 44;
    for (const l of ['nos', 'eles'] as Lado[]) {
      const s = l === 'nos' ? -1 : 1;
      const lugares = rodaDesde(this.eu, this.luta.n).filter((a) => this.ladoDe(equipeDe(a)) === l);
      const grupo = this.add.container(s * TELA_L, 0);
      lugares.forEach((a, i) => {
        const desvio = (i - (lugares.length - 1) / 2) * passo;
        const x = D ? cx + s * 330 : cx + desvio;
        const y = D ? cy - 14 + desvio : cy - s * 300;
        grupo.add(criarRetrato(this, this.equipes.perfilDe(a)?.retrato ?? 'peao', x, y, raio, l === 'nos' ? CORES.papel : CORES.colorado));
        const nome = cabecalho(this, x, y + raio + 20, this.nomeDe(a), 26, PALETA.papel, { stroke: PALETA.tinta, strokeThickness: 9 });
        nome.setScale(Math.min(1, (passo - 6) / nome.width));
        grupo.add(nome);
      });
      cont.add(grupo);
      this.tweens.add({ targets: grupo, x: 0, duration: 420, ease: 'Cubic.easeOut' });
    }
    const vs = cabecalho(this, cx, cy, 'VS', 150, PALETA.papel, { stroke: PALETA.colorado, strokeThickness: 20 }).setScale(4).setAlpha(0);
    cont.add(vs);
    this.tweens.add({ targets: vs, scale: 1, alpha: 1, delay: 420, duration: 260, ease: 'Cubic.easeIn', onComplete: () => this.cameras.main.shake(200, 0.01) });
    cont.add(texto(this, cx, D ? 40 : 90, `${FORMATO[this.luta.n].titulo}  ·  até ${this.luta.alvo} tentos`, 28, PALETA.papel, { stroke: PALETA.tinta, strokeThickness: 8, fontStyle: 'bold' }));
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
    const relogio = this.time.delayedCall(2800, fim);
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
    this.fecharPergunta();
    const { luta, testa } = this;
    const pontos = luta.mao.pontos;
    const [nossos, deles] = [pontos[this.minha], pontos[outro(this.minha)]];
    const nossa = nossos > deles;
    const { cont, topo } = this.abrir(640);
    const cx = LARGURA / 2;
    const titulo = testa ? 'Fim da testa' : nossa ? 'Mão nossa!' : 'Mão deles';
    cont.add(cabecalho(this, cx, topo + 58, titulo, 46, nossa ? PALETA.tinta : PALETA.coloradoEscuro));
    if (testa) this.resumoDaTesta(cont, topo, testa);
    else this.resumoDaMao(cont, topo, luta.mao as MaoDupla);
    const { alvo, placar } = luta;
    const y = topo + 450;
    cont.add(cabecalho(this, cx, y, `${Math.min(alvo, placar[this.minha])}  ×  ${Math.min(alvo, placar[outro(this.minha)])}`, 64, PALETA.tinta));
    cont.add(texto(this, cx - 120, y, 'Nós', 24, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(1, 0.5));
    cont.add(texto(this, cx + 120, y, 'Eles', 24, PALETA.coloradoEscuro, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    cont.add(criarBotao(this, cx, topo + 560, 300, 84, 'Continuar', CORES.principal, () => this.continuar()));
  }

  /** De onde vieram os tentos e as cartas que cada um mostrou. As que não saíram continuam escondidas. */
  private resumoDaMao(cont: Phaser.GameObjects.Container, topo: number, mao: MaoDupla) {
    const cx = LARGURA / 2;
    const pontos = mao.eventos.filter((e): e is Extract<Evento, { tipo: 'pontos' }> => e.tipo === 'pontos');
    const linhas = pontos.map((e) => {
      const d = this.disputa(mao, e.motivo);
      return `${this.ladoDe(e.jogador) === 'nos' ? 'Nós' : 'Eles'} +${e.pontos}  ·  ${NOME_MOTIVO[e.motivo]}${d ? ` (${d.nos} × ${d.eles})` : ''}`;
    });
    cont.add(texto(this, cx, topo + 132, linhas.join('\n'), LETRA_MIN, PALETA.cinza, { align: 'center', lineSpacing: 2 }));
    const eles = rodaDesde(this.eu, mao.n).filter((a) => this.ladoDe(equipeDe(a)) === 'eles');
    const [entre, passo, larg] = this.trio ? [200, 56, 52] : [290, 82, 76];
    const jogadas = mao.vazas.flatMap((v) => v.cartas.filter(Boolean));
    eles.forEach((a, i) => {
      const x = cx + (i - (eles.length - 1) / 2) * entre;
      const nome = texto(this, x, topo + 222, `Cartas de ${this.nomeDe(a)}`, LETRA_MIN, PALETA.cinza, { fontStyle: 'bold' });
      cont.add(nome.setScale(Math.min(1, (entre - 10) / nome.width)));
      mao.cartasIniciais[a].forEach((c, k) => {
        const xc = x + (k - 1) * passo;
        cont.add(jogadas.includes(c) ? criarCarta(this, c, xc, topo + 312, larg, { trucoNormal: true }) : criarVerso(this, xc, topo + 312, larg));
      });
    });
  }

  /** Um duelo por linha, o meu primeiro. */
  private resumoDaTesta(cont: Phaser.GameObjects.Container, topo: number, testa: Testa) {
    const g = this.add.graphics();
    cont.add(g);
    [this.eu, ...parceirosDe(this.eu, 6)].forEach((a, i) => {
      const y = topo + 148 + i * 92;
      const d = testa.dueloDe(a);
      const [meus, deles] = [d.pontos[equipeDe(a)], d.pontos[outro(equipeDe(a))]];
      recorte(g, a === this.eu ? CORES.campo : CORES.papelSombra, 64, y - 40, LARGURA - 128, 80);
      const lado = (b: Assento, dir: -1 | 1) => {
        const x = LARGURA / 2 + dir * 258;
        cont.add(criarRetrato(this, this.equipes.perfilDe(b)?.retrato ?? 'peao', x, y, 28));
        const t = texto(this, x - dir * 40, y, this.nomeDe(b), 24, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(dir === -1 ? 0 : 1, 0.5);
        cont.add(t.setScale(Math.min(1, 150 / t.width)));
      };
      lado(a, -1);
      lado(testaDe(a), 1);
      cont.add(cabecalho(this, LARGURA / 2, y, `${meus} × ${deles}`, 34, meus >= deles ? PALETA.tinta : PALETA.coloradoEscuro));
    });
  }

  private abrirMenu() {
    if (this.painel) return;
    const voltar = () => this.mudou();
    const itens: ItemMenu[] = [
      { rotulo: 'Continuar', cor: CORES.principal, acao: voltar },
      { rotulo: 'Como jogar', acao: () => mostrarComoJogar(this, voltar) },
      { rotulo: 'Configurações', acao: () => mostrarConfiguracoes(this, voltar) },
      this.conversa.itemDoMenu(voltar),
      { rotulo: 'Sair da sala', discreto: true, acao: () => confirmar(this, 'Sair da sala? A luta acaba para todos.', 'Sair', () => this.sairDaSala(), voltar) },
    ];
    mostrarListaDeBotoes(this, 'Menu', itens, 'A mesa continua enquanto você olha o menu.');
  }

  private mostrarForca() {
    mostrarOrdemDasCartas(this, this.cartasDe(this.eu), [], () => this.mudou(), true);
  }

  private mostrarHistorico() {
    const { mao } = this;
    const linhas: string[] = [];
    for (const e of mao.eventos) {
      if (e.tipo === 'vaza') linhas.push(`  ${e.indice + 1}ª vaza: ${e.vencedor === null ? 'parda' : this.ladoDe(e.vencedor) === 'nos' ? 'nossa' : 'deles'}`);
      else if (!('jogador' in e)) continue;
      else if (e.tipo === 'pontos') {
        const d = this.disputa(mao, e.motivo);
        linhas.push(`  ${this.ladoDe(e.jogador) === 'nos' ? 'Nós' : 'Eles'} +${e.pontos} (${NOME_MOTIVO[e.motivo]}${d ? `, ${d.nos} × ${d.eles}` : ''})`);
      } else {
        const quem = this.nomeDe(this.autor(e));
        if (e.tipo === 'cantou') linhas.push(`${quem}: ${NOME_CANTO[e.canto]}!`);
        else if (e.tipo === 'quis') linhas.push(`${quem}: Quero.`);
        else if (e.tipo === 'nao_quis') linhas.push(`${quem}: Não quero.`);
        else if (e.tipo === 'foi_ao_baralho') linhas.push(`${quem} foi ao baralho.`);
        else if (e.tipo === 'jogou') linhas.push(`${quem} jogou ${nomeCarta(e.carta)}.`);
      }
    }
    const { cont, topo } = abrirPainel(this, 1060);
    cont.add(cabecalho(this, LARGURA / 2, topo + 60, this.testa ? 'Histórico do seu duelo' : 'Histórico da mão', 38, PALETA.tinta));
    cont.add(texto(this, 70, topo + 110, linhas.slice(-28).join('\n') || 'Nada ainda.', LETRA_MIN, PALETA.tinta, { lineSpacing: 2, wordWrap: { width: LARGURA - 140 } }).setOrigin(0, 0));
    cont.add(criarBotao(this, LARGURA / 2, topo + 996, 240, TOQUE_MIN, 'Fechar', CORES.neutro, () => cont.destroy()));
  }

  // ---------- Fim ----------

  private sairDaSala() {
    this.sessao.sair();
    this.scene.start('amigos');
  }

  private avisarFimDaSala() {
    this.time.removeAllEvents();
    this.ocupado = true;
    this.fecharPergunta();
    this.desenhar();
    const { cont, topo } = this.abrir(360);
    cont.setDepth(150);
    const msg = this.acabouSala === 'saiu' ? 'Alguém saiu da sala. A luta acabou.' : 'A ligação com a sala se perdeu.';
    cont.add(texto(this, LARGURA / 2, topo + 120, msg, 30, PALETA.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: 540 } }));
    cont.add(criarBotao(this, LARGURA / 2, topo + 260, 300, 84, 'Continuar', CORES.principal, () => this.sairDaSala()));
  }

  private fimDaLuta() {
    contarPrimeira('terminou');
    const { luta, minha } = this;
    const venci = luta.vencedor === minha;
    tocar(venci ? 'meta' : 'derrota');
    const placar = `${Math.min(luta.alvo, luta.placar[minha])} × ${Math.min(luta.alvo, luta.placar[outro(minha)])}`;
    const maos = luta.historico.flatMap((m): readonly (Mao | MaoDupla)[] => (m instanceof Testa ? m.duelos : [m]));
    const cantos = (e: Jogador) => maos.reduce((s, m) => s + m.cantosVencidos.filter((c) => c.jogador === e).length, 0);
    const linhas: LinhaFim[] = [
      { rotulo: 'Placar', fixo: placar },
      { rotulo: 'Mãos jogadas', valor: luta.historico.length },
      { rotulo: 'Cantos que vocês levaram', valor: cantos(minha) },
      { rotulo: 'Cantos deles', valor: cantos(outro(minha)) },
    ];
    let semAnimacao = false;
    this.refazerFim = () => {
      this.mostrarFim(venci, placar, linhas, semAnimacao);
      semAnimacao = true;
    };
    this.refazerFim();
  }

  private mostrarFim(venci: boolean, placar: string, linhas: LinhaFim[], semAnimacao: boolean) {
    const { equipes } = this;
    const v = equipes.placarDaSala;
    const { revanche } = equipes.estado;
    const n = this.luta.n;
    const euQuero = revanche.includes(equipes.eu);
    const fechou = this.acabouSala !== null;
    const faltam = n - revanche.length;
    const chave = `retrato-${equipes.perfilDe(venci ? this.eu : ((this.eu + 1) % n) as Assento)?.retrato ?? 'peao'}`;
    this.fecharPainel();
    this.camada.removeAll(true);
    this.painel = mostrarTelaFim(this, {
      semAnimacao,
      tipo: venci ? 'mesa' : 'derrota',
      titulo: venci ? 'Vitória!' : 'Derrota',
      subtitulo: `Placar final: ${placar}`,
      retrato: this.textures.exists(chave) ? chave : null,
      nomeRetrato: this.nomesDaEquipe(venci ? 'nos' : 'eles'),
      tituloLista: 'A luta',
      linhas: [...linhas, { rotulo: 'Lutas nesta sala', fixo: `${v[this.minha]} × ${v[outro(this.minha)]}` }],
      frase: fechou
        ? 'Alguém saiu da sala.'
        : !this.sessao.ligada
          ? 'Alguém está sem sinal. Esperando voltar...'
          : revanche.length
            ? `Revanche: ${n - faltam} de ${n} ${n - faltam > 1 ? 'querem' : 'quer'}.${euQuero ? ' Esperando os outros...' : ''}`
            : venci
              ? 'Dão a revanche?'
              : 'Vão deixar assim?',
      botao: fechou || euQuero ? { rotulo: 'Sair da sala', cor: CORES.neutro, aoTocar: () => this.sairDaSala() } : { rotulo: 'Revanche', cor: CORES.principal, aoTocar: () => equipes.pedirRevanche() },
    });
    if (fechou) return;
    const [yB, altB] = PAISAGEM ? [42, 60] : [48, TOQUE_MIN];
    if (!euQuero) this.painel.add(criarBotao(this, 84, yB, 136, altB, 'Sair', CORES.neutro, () => this.sairDaSala(), ['escape']));
    if (this.sessao.anfitriao) this.painel.add(criarBotao(this, TELA_L - (PAISAGEM ? 144 : 114), yB, PAISAGEM ? 256 : 204, altB, 'Mudar as equipes', CORES.neutro, () => equipes.mudarEquipes(), ['m']));
  }
}
