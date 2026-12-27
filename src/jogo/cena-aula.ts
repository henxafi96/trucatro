import Phaser from 'phaser';
import {
  AULAS,
  type Acao,
  type AlvoDaAula,
  type Aula,
  AulaEmAndamento,
  type Carta,
  type Curso,
  NOME_CURSO,
  acaoDaAula,
  aulasDo,
  cartaDaAula,
  mesmaCarta,
} from '../regras';
import { CenaBolicho } from './cena-bolicho';
import { type AtalhoMesa, type BotaoMesa, CenaMesa, type LayoutMesa, layoutMesa } from './cena-mesa';
import { fundoFixo } from './cenario';
import { esperaBot, fatorEspera } from './configuracoes';
import { ALTURA, CORES, LARGURA, LARG_FUNDO, PAISAGEM, TELA_A, TELA_L, TOQUE_MIN, abrirPainel, aoGirar, cabecalho, criarBotao, criarVerso, desenharFolha, entre, texto } from './desenho';
import { contorno, recorte, tento } from './gravura';
import { mostrarComoJogar, mostrarListaDeBotoes } from './menu';
import { PALETA } from './paleta';
import { naoGuardar } from './salvar';
import { contarModo } from './uso';
import { aulasFeitas, marcarAula } from './salvar-aulas';
import { tocar } from './som';
import { registrarPainel } from './teclado';
import { NOME_CANTO, nomesDoAdversario } from './textos';

/** Quem dá a aula de cada curso (retratos de public/retratos). */
const MESTRE: Record<Curso, { retrato: string; nome: string }> = {
  truco: { retrato: 'professora', nome: 'Professora' },
  corrida: { retrato: 'bolicheiro', nome: 'Bolicheiro' },
};

interface Area {
  x: number;
  y: number;
  larg: number;
  alt: number;
}

/** A fala do mestre: retrato, texto e os botões embaixo. Cresce com o texto. */
function criarCaixa(
  cena: Phaser.Scene,
  curso: Curso,
  onde: { x: number; y: number; larg: number },
  fala: string,
  erro: string,
  botoes: { rotulo: string; acao: () => void }[],
  medidas: { letra?: number; botao?: number } = {},
): Phaser.GameObjects.Container {
  const { x, y, larg } = onde;
  const cont = cena.add.container(0, 0);
  const g = cena.add.graphics();
  cont.add(g);
  const estreita = larg < 400;
  const lado = estreita ? 64 : 92;
  const mestre = MESTRE[curso];
  const chave = `retrato-${mestre.retrato}`;
  if (cena.textures.exists(chave)) cont.add(cena.add.image(x + 16 + lado / 2, y + 16 + lado / 2, chave).setDisplaySize(lado, lado));
  if (estreita) cont.add(texto(cena, x + lado + 28, y + 16 + lado / 2, mestre.nome, 22, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(0, 0.5));
  // Estreita (deitada), o texto vai embaixo do retrato; larga, ao lado.
  const tx = estreita ? x + 18 : x + lado + 32;
  const ty = estreita ? y + lado + 26 : y + 16;
  const lt = x + larg - 18 - tx;
  const t = texto(cena, tx, ty, erro || fala, medidas.letra ?? (estreita ? 20 : 23), erro ? PALETA.coloradoEscuro : PALETA.tinta, { wordWrap: { width: lt }, lineSpacing: 2, fontStyle: erro ? 'bold' : 'normal' }).setOrigin(0, 0);
  cont.add(t);
  let fim = Math.max(ty + t.height, y + 16 + lado) + 16;
  if (botoes.length) {
    const alt = medidas.botao ?? 58;
    if (estreita) {
      botoes.forEach((b, i) => cont.add(criarBotao(cena, x + larg / 2, fim + alt / 2 + i * (alt + 12), larg - 40, alt, b.rotulo, botoes.length > 1 ? CORES.neutro : CORES.principal, b.acao)));
      fim += botoes.length * (alt + 12) + 8;
    } else {
      const lb = botoes.length > 1 ? (larg - 36 - 12 * (botoes.length - 1)) / botoes.length : 220;
      botoes.forEach((b, i) => cont.add(criarBotao(cena, x + larg - 18 - lb / 2 - (botoes.length - 1 - i) * (lb + 12), fim + alt / 2, lb, alt, b.rotulo, botoes.length > 1 ? CORES.neutro : CORES.principal, b.acao)));
      fim += alt + 20;
    }
  }
  desenharFolha(g, x, y, larg, fim - y);
  return cont;
}

/** Moldura colorada que pulsa em volta do que a aula está mostrando. */
function criarDestaque(cena: Phaser.Scene, a: Area): Phaser.GameObjects.Container {
  const g = cena.add.graphics();
  contorno(g, 12, CORES.papel, -a.larg / 2, -a.alt / 2, a.larg, a.alt);
  contorno(g, 7, CORES.colorado, -a.larg / 2, -a.alt / 2, a.larg, a.alt);
  const cont = cena.add.container(a.x + a.larg / 2, a.y + a.alt / 2, [g]).setDepth(60);
  cena.tweens.add({ targets: cont, scaleX: 1 + 10 / a.larg, scaleY: 1 + 10 / a.alt, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  return cont;
}

/** Fim da aula: a próxima do curso ou, na última, o jogo de verdade. */
function mostrarFim(cena: Phaser.Scene, aula: Aula): Phaser.GameObjects.Container {
  marcarAula(aula.id);
  const lista = aulasDo(aula.curso);
  const k = lista.indexOf(aula);
  const proxima = lista[k + 1];
  const { cont, topo } = abrirPainel(cena, 560);
  cont.add(cabecalho(cena, LARGURA / 2, topo + 84, proxima ? 'Aula feita!' : 'Curso completo!', 52, PALETA.tinta));
  const jogo = aula.curso === 'truco' ? 'Agora é jogar uma luta de verdade, ou aprender a corrida assombrada.' : 'Agora é começar a sua primeira corrida.';
  cont.add(texto(cena, LARGURA / 2, topo + 160, proxima ? `Próxima: ${proxima.titulo}. ${proxima.resumo}` : jogo, 25, PALETA.cinza, { align: 'center', wordWrap: { width: 540 } }));
  const seguir = proxima
    ? { rotulo: 'Próxima aula', acao: () => abrirAula(cena, proxima) }
    : aula.curso === 'truco'
      ? { rotulo: 'Subir a torre', acao: () => cena.scene.start('torre', {}) }
      : { rotulo: 'Ir para o começo', acao: () => cena.scene.start('inicio') };
  cont.add(criarBotao(cena, LARGURA / 2, topo + 270, 400, 86, seguir.rotulo, CORES.principal, seguir.acao, ['enter']));
  cont.add(criarBotao(cena, LARGURA / 2, topo + 374, 400, 70, 'Repetir esta', CORES.neutro, () => abrirAula(cena, aula)));
  cont.add(criarBotao(cena, LARGURA / 2, topo + 468, 400, 70, 'Lista de aulas', CORES.neutro, () => cena.scene.start('aulas', { curso: aula.curso }), ['escape']));
  return cont;
}

function abrirAula(cena: Phaser.Scene, aula: Aula) {
  const andamento = new AulaEmAndamento(aula);
  naoGuardar(andamento.corrida);
  contarModo('aulas');
  cena.scene.start(aula.noBolicho ? 'aula-bolicho' : 'aula', { andamento });
}

function menuDaAula(cena: Phaser.Scene, aula: Aula, voltar: () => void) {
  mostrarListaDeBotoes(cena, 'Menu', [
    { rotulo: 'Continuar', cor: CORES.principal, acao: voltar },
    { rotulo: 'Como jogar', acao: () => mostrarComoJogar(cena, voltar) },
    { rotulo: 'Começar a aula de novo', acao: () => (cena.time.paused = false, abrirAula(cena, aula)) },
    { rotulo: 'Sair da aula', acao: () => (cena.time.paused = false, cena.scene.start('aulas', { curso: aula.curso })) },
  ]);
}

/** A lista de aulas, com as já feitas marcadas. */
export class CenaAulas extends Phaser.Scene {
  private curso: Curso | null = null;

  constructor() {
    super('aulas');
  }

  init(dados: { curso?: Curso }) {
    this.curso = dados.curso ?? null;
  }

  create() {
    aoGirar(this, () => this.scene.restart({ curso: this.curso ?? undefined }));
    fundoFixo(this, 'noite');
    const D = PAISAGEM;
    cabecalho(this, D ? 40 : 30, D ? 50 : 60, 'Aprender a jogar', D ? 46 : 48, PALETA.papel, { stroke: PALETA.tinta, strokeThickness: 8 }).setOrigin(0, 0.5);
    criarBotao(this, TELA_L - 90, D ? 50 : 60, 140, 58, 'Voltar', CORES.neutro, () => this.scene.start('inicio'));
    const feitas = aulasFeitas();
    // A próxima aula por fazer, do curso pedido ou do primeiro que ainda tem aula, fica em destaque.
    const proxima = (this.curso ? aulasDo(this.curso) : AULAS).find((a) => !feitas.has(a.id));
    let y = D ? 130 : 150;
    (['truco', 'corrida'] as const).forEach((curso, k) => {
      const x = D ? 40 + k * 610 : 30;
      const larg = D ? 590 : 660;
      if (D) y = 130;
      const aulas = aulasDo(curso);
      const n = aulas.filter((a) => feitas.has(a.id)).length;
      const g = this.add.graphics();
      recorte(g, CORES.tinta, x, y - 26, larg, 52);
      texto(this, x + 18, y, NOME_CURSO[curso], 26, PALETA.papel, { fontStyle: 'bold' }).setOrigin(0, 0.5);
      texto(this, x + larg - 18, y, `${n} de ${aulas.length}`, 21, PALETA.cinzaClaro).setOrigin(1, 0.5);
      y += 40;
      aulas.forEach((a, i) => {
        const alt = 112;
        const cor = a === proxima ? CORES.papel : CORES.papelSombra;
        const gc = this.add.graphics();
        desenharFolha(gc, x, y, larg, alt, cor);
        cabecalho(this, x + 44, y + alt / 2, String(i + 1), 46, PALETA.coloradoEscuro);
        texto(this, x + 88, y + 34, a.titulo, 25, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(0, 0.5);
        texto(this, x + 88, y + 54, a.resumo, 19, PALETA.tinta, { wordWrap: { width: larg - 270 } }).setOrigin(0, 0);
        criarBotao(this, x + larg - 88, y + alt / 2, 144, 64, feitas.has(a.id) ? 'Repetir' : 'Começar', a === proxima ? CORES.principal : CORES.neutro, () => abrirAula(this, a), a === proxima ? ['enter'] : []);
        y += alt + 16;
      });
      y += 44;
    });
  }
}

/** A mesa de uma aula: a mesma tela do jogo, com as cartas e os lances combinados no roteiro. */
export class CenaAula extends CenaMesa {
  private andamento!: AulaEmAndamento;
  private caixa: Phaser.GameObjects.Container | null = null;
  private destaque: Phaser.GameObjects.Container | null = null;
  /** O mestre está falando ou esperando o aluno (e não há animação no meio). */
  private falando = false;
  private erro = '';

  constructor() {
    super('aula');
  }

  private get aula(): Aula {
    return this.andamento.aula;
  }
  private get deTruco(): boolean {
    return this.aula.curso === 'truco';
  }
  protected override get trucoNormal(): boolean {
    return this.deTruco;
  }

  /** A fala do mestre precisa de lugar: em pé, uma faixa embaixo do placar; deitada, a coluna da esquerda. */
  protected override layout(): LayoutMesa {
    const L = layoutMesa(PAISAGEM);
    if (PAISAGEM) {
      return {
        ...L,
        amuleto: () => ({ x: 950, y: 290, r: 32 }),
        ySubirAmuleto: 350,
        atalho: () => ({ x: 950, y: 186 }),
        gana: { x: 950, y: 404 },
        info: { x: 896, y: 470, origem: 0, larg: 112 },
      };
    }
    // Em pé, o placar é mais baixo e a mão um pouco menor, para a fala do mestre caber em cima.
    const em = {
      ...L.em,
      cab: { yTit: entre(44, 52), yGloria: entre(102, 116), yBarra: entre(118, 136), altBarra: 22, yTentos: entre(160, 184), fim: entre(182, 210) },
    };
    const largMinha = Math.min(L.largMinha, entre(150, 204));
    const altMao = Math.round(largMinha * 1.45);
    const topoMao = em.baseMao - altMao;
    const yDele = entre(568, 636);
    const largDele = Math.min(84, entre(60, 76));
    const de = yDele + Math.round(largDele * 0.73) + 12;
    const ate = topoMao - 80;
    const largVaza = Math.max(68, Math.min(116, Math.floor((ate - de - 22) / 2.9)));
    const meio = Math.round((de + ate) / 2);
    const dy = 11 + largVaza * 0.725;
    const tamRetrato = Math.min(121, entre(96, 112));
    return {
      ...L,
      em,
      largMinha,
      passoMinha: largMinha + 18,
      yMinha: em.baseMao - altMao / 2,
      monte: { x: 390, y: yDele },
      largMonte: 56,
      yDele,
      largDele,
      passoDele: largDele + 12,
      centroDele: LARGURA - 22 - (largDele + 12) - largDele / 2,
      retrato: { x: 29 + tamRetrato / 2, y: yDele },
      tamRetrato,
      largVaza,
      yVazaDele: meio - dy,
      yVazaMinha: meio + dy,
      yRotuloVaza: meio,
      yAviso: topoMao - 6,
      vale: { x: 90, y: meio - 94 },
      gana: { x: 90, y: meio },
      rGana: Math.min(72, entre(60, 68)),
      yBalao: [topoMao - 80, yDele + 90],
      yFlutuar: [meio + dy + 40, meio - dy],
      ySubir: meio,
      yGanaSubir: meio - 40,
      yAvisoMao: meio,
      total: { x: LARGURA / 2, y: meio },
      lua: { ...L.lua, y: meio - 50, horizonte: topoMao + 80 },
      corredor: { ...L.corredor, y: topoMao - 6 },
      gloriaHud: { x: LARGURA - 130, y: em.cab.yGloria },
      barraHud: { x: LARGURA / 2, y: em.cab.yBarra + 11, l: LARGURA - 58 },
      amuleto: () => ({ x: 650, y: meio - 62, r: 36 }),
      ySubirAmuleto: meio,
      atalho: () => ({ x: 650, y: meio + 30 }),
      info: { ...L.info, y: topoMao - 6 },
    };
  }

  override init(dados: { andamento: AulaEmAndamento } & Parameters<CenaMesa['init']>[0]) {
    this.andamento = dados.andamento;
    super.init({ corrida: dados.andamento.corrida });
    this.caixa = null;
    this.destaque = null;
    this.falando = false;
    this.erro = '';
    this.gloriaExibida = null;
    this.envidoAberto = false;
    this.time.paused = false;
  }

  protected override comecar() {
    this.mesa = this.andamento.mesa;
    this.adv = nomesDoAdversario(this.corrida);
    this.seguir();
  }

  protected override girar() {
    super.girar();
    if (this.falando) this.mostrarPasso();
  }

  // ---------- Roteiro ----------

  /** Faz o passo de agora: uns esperam o aluno, outros andam sozinhos. */
  private seguir() {
    const p = this.andamento.passo;
    this.erro = '';
    this.calar();
    if (!p) {
      this.desenhar();
      tocar('meta');
      this.painel = mostrarFim(this, this.aula);
      return;
    }
    switch (p.tipo) {
      case 'cartas':
        this.proximaMao();
        return;
      case 'dele':
        this.ocupado = true;
        this.desenhar();
        this.time.delayedCall(esperaBot(), () => this.fazerLance());
        return;
      case 'conta':
        this.ocupado = true;
        this.desenhar();
        void this.animarPontuacao(this.andamento.contar());
        return;
      default:
        this.ocupado = false;
        this.falando = true;
        this.desenhar();
        this.mostrarPasso();
    }
  }

  private proximo() {
    this.andamento.avancar();
    this.seguir();
  }

  private fazerLance() {
    this.andamento.fazerLance();
    this.processarEventos();
  }

  private calar() {
    this.falando = false;
    this.caixa?.destroy();
    this.caixa = null;
  }

  private mostrarPasso() {
    const p = this.andamento.passo;
    this.caixa?.destroy();
    this.caixa = null;
    if (!p || !('texto' in p)) return;
    const botoes =
      p.tipo === 'fala'
        ? [{ rotulo: 'Continuar', acao: () => this.proximo() }]
        : p.tipo === 'pergunta'
          ? p.opcoes.map((rotulo, i) => ({ rotulo, acao: () => (i === p.certa ? this.proximo() : this.corrigir(p.seErrar)) }))
          : [];
    const yTopo = PAISAGEM ? 276 : this.L.em.cab.fim + 14;
    const medidas = PAISAGEM ? { botao: 60 } : { letra: 25, botao: TOQUE_MIN };
    this.caixa = criarCaixa(this, this.aula.curso, PAISAGEM ? { x: 14, y: yTopo, larg: 300 } : { x: 16, y: yTopo, larg: 688 }, p.texto, this.erro, botoes, medidas).setDepth(70);
  }

  /** O aluno tentou outra coisa: o mestre explica, e a resposta certa fica destacada. */
  private corrigir(motivo: string) {
    this.erro = motivo;
    this.cameras.main.shake(120, 0.003);
    this.desenhar();
    this.mostrarPasso();
  }

  // ---------- Fluxo da mesa, comandado pelo roteiro ----------

  protected override darCartas() {
    this.mao = this.andamento.darCartas();
    this.mostrarMaoNova(6);
  }
  protected override depoisDeDar() {
    this.seguir();
  }
  protected override agendarBot() {}
  protected override fecharMao() {}

  protected override aplicar(acao: Acao) {
    const p = this.andamento.passo;
    if (!this.falando || !p) return;
    if (this.andamento.ehOLance(acao)) {
      this.envidoAberto = false;
      this.erro = '';
      this.calar();
      this.fazerLance();
    } else if (p.tipo === 'vez') this.corrigir(p.seErrar ?? p.texto);
    else if (p.tipo === 'mate') this.corrigir('Primeiro troque as cartas: toque em "Mate", marque o 4 e o 5 e confirme.');
  }
  protected override irAoBaralho(a: Acao) {
    this.aplicar(a);
  }

  protected override processarEventos() {
    const novos = this.mao.eventos.slice(this.eventosLidos);
    super.processarEventos();
    this.ocupado = true;
    this.desenhar();
    // Tempo de ler o que aconteceu antes de o mestre falar de novo.
    const disputa = novos.some((e) => e.tipo === 'pontos' && this.disputa(e.motivo));
    const espera = disputa ? 2300 : novos.some((e) => e.tipo === 'vaza' || e.tipo === 'pontos') ? 1100 : novos.some((e) => e.tipo === 'cantou') ? 700 : 450;
    this.time.delayedCall(espera * fatorEspera(), () => this.seguir());
  }

  protected override cantoQueSubiuAGana() {
    return this.deTruco ? null : super.cantoQueSubiuAGana();
  }
  /** Depois da conta animada, quem resume é o mestre. */
  protected override mostrarResumo() {
    this.seguir();
  }

  /** Quando a aula pede para ver a lista de cartas, fechar a lista é o que faz ela andar. */
  protected override mostrarForcaDasCartas() {
    super.mostrarForcaDasCartas(() => {
      if (this.falando && this.andamento.passo?.tipo === 'ver_lista') this.proximo();
    });
  }

  protected override iniciarTroca() {
    const p = this.andamento.passo;
    if (p?.tipo === 'mate') super.iniciarTroca();
    else if (p?.tipo === 'vez') this.corrigir(p.seErrar ?? p.texto);
  }
  protected override confirmarTroca() {
    if (!this.selecaoTroca?.length) return;
    if (!this.andamento.ehATroca(this.selecaoTroca)) return this.corrigir('Fique com o 7 de ouros. Marque só o 4 de copas e o 5 de paus.');
    this.andamento.trocar();
    this.selecaoTroca = null;
    this.calar();
    this.ocupado = true;
    this.balao(0, 'Um mate e cartas novas!');
    this.desenhar();
    this.time.delayedCall(900 * fatorEspera(), () => this.seguir());
  }

  // ---------- Desenho ----------

  protected override podeMexer(): boolean {
    const t = this.andamento.passo?.tipo;
    return this.falando && (t === 'vez' || t === 'mate') && super.podeMexer();
  }
  protected override textoDeEspera(): string {
    return this.andamento.passo?.tipo === 'dele' ? super.textoDeEspera() : '';
  }
  protected override atalhosDaMesa(): AtalhoMesa[] {
    return super.atalhosDaMesa().slice(0, 1);
  }
  protected override desenharRaiva() {}
  protected override get fama(): number {
    return 0;
  }
  /** O mate é do modo roguelike: no curso de truco ele não aparece. */
  protected override ajustarBotoes(botoes: BotaoMesa[]): BotaoMesa[] {
    return this.deTruco ? botoes.filter((b) => !b.rotulo.startsWith('Mate')) : botoes;
  }
  protected override desenharInfo() {
    const p = this.andamento.passo;
    if (p && 'semInfo' in p && p.semInfo) return;
    super.desenharInfo();
  }

  protected override desenharPlacar() {
    if (!this.deTruco) return super.desenharPlacar();
    this.quadroNestaMao = null;
    const D = PAISAGEM;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => this.por(o);
    const { cab } = this.L.em;
    const g = this.fundoDoPlacar();
    const tTitulo = add(texto(this, D ? 20 : 29, D ? 32 : cab.yTit, `Aula: ${this.aula.titulo}`, D ? 22 : 31, PALETA.papel, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    if (!D) tTitulo.setScale(Math.min(1, (LARGURA - 220) / tTitulo.width));
    this.botaoMenu();
    const alvo = this.mesa.alvoAdversario;
    const linhas = [
      { nome: 'Você', pontos: this.andamento.tentos, cor: CORES.papel },
      { nome: this.adv.curto, pontos: this.mesa.tentosAdversarioAoVivo, cor: CORES.colorado },
    ];
    linhas.forEach(({ nome, pontos, cor }, i) => {
      const y = D ? 142 + i * 66 : cab.yGloria + i * (cab.yTentos - cab.yGloria);
      add(texto(this, D ? 20 : 29, y, nome, D ? 22 : 28, PALETA.papel, { fontStyle: 'bold' }).setOrigin(0, 0.5));
      add(texto(this, D ? 284 : 691, y, `${Math.min(alvo, pontos)}`, D ? 28 : 37, PALETA.papel, { fontStyle: 'bold' }).setOrigin(1, 0.5));
      for (let k = 0; k < alvo; k++) tento(g, D ? 29 + k * 22 : 184 + k * 38, D ? y + 30 : y, D ? 9 : 12, k < pontos, true, cor);
    });
  }

  protected override desenhar() {
    if (!this.mao) {
      // Antes da primeira mão, só a mesa vazia.
      this.camada.removeAll(true);
      return;
    }
    super.desenhar();
    this.destaque?.destroy();
    this.destaque = null;
    const area = this.falando && !this.painel ? this.areaDoPasso() : null;
    if (area) this.destaque = criarDestaque(this, area);
  }

  /** O que destacar agora: o que o mestre mostra ou onde o aluno tem que tocar. */
  private areaDoPasso(): Area | null {
    const p = this.andamento.passo;
    if (p?.tipo === 'fala') return p.alvo ? this.areaDe(p.alvo) : null;
    if (p?.tipo === 'ver_lista') {
      // O botão redondo com a legenda embaixo.
      const { x, y } = this.L.atalho(0, 1);
      return PAISAGEM ? { x: x - 42, y: y - 38, larg: 84, alt: 94 } : { x: x - 52, y: y - 48, larg: 104, alt: 122 };
    }
    if (p?.tipo === 'mate') {
      if (!this.selecaoTroca) return this.areaDoBotao(PAISAGEM ? 'Mate (3)' : 'Mate');
      const falta = p.sai.map(cartaDaAula).find((s) => !this.selecaoTroca!.some((c) => mesmaCarta(c, s)));
      return falta ? this.areaDaCarta(falta) : this.areaDoBotao(`Trocar ${this.selecaoTroca.length}`);
    }
    if (p?.tipo !== 'vez' || (p.procura && !this.erro)) return null;
    const acao = acaoDaAula(p.lance);
    if (acao.tipo === 'jogar') return this.areaDaCarta(acao.carta);
    if (acao.tipo === 'cantar') return this.areaDoBotao(NOME_CANTO[acao.canto]) ?? this.areaDoBotao('Envido…');
    return this.areaDoBotao(this.rotuloBotao(acao).rotulo);
  }

  private areaDaCarta(c: Carta): Area | null {
    for (const [carta, p] of this.posicoes) {
      if (p.dele || !mesmaCarta(carta, c)) continue;
      const larg = p.escala * 120;
      return { x: p.x - larg / 2 - 6, y: p.y - larg * 0.725 - 6, larg: larg + 12, alt: larg * 1.45 + 12 };
    }
    return null;
  }

  private areaDoBotao(rotulo: string): Area | null {
    for (const o of this.camada.list) {
      if (!(o instanceof Phaser.GameObjects.Container)) continue;
      if (!o.list.some((t) => t instanceof Phaser.GameObjects.Text && t.text.replace(/\n/g, ' ') === rotulo)) continue;
      return { x: o.x - o.width / 2 - 5, y: o.y - o.height / 2 - 5, larg: o.width + 14, alt: o.height + 14 };
    }
    return null;
  }

  private areaDe(alvo: AlvoDaAula): Area | null {
    const { L } = this;
    const D = PAISAGEM;
    const roda = (o: { x: number; y: number }, r: number): Area => ({ x: o.x - r, y: o.y - r, larg: 2 * r, alt: 2 * r });
    switch (alvo) {
      case 'minhas': {
        const n = this.mao.cartasNaMao(0).length;
        const larg = (n - 1) * L.passoMinha + L.largMinha + 20;
        return { x: L.centroMinha - larg / 2, y: L.yMinha - L.largMinha * 0.725 - 10, larg, alt: L.largMinha * 1.45 + 20 };
      }
      case 'vazas': {
        // A última vaza jogada até o fim.
        const i = this.mao.vazas.filter((v) => v.vencedor !== undefined).length - 1;
        const topo = L.yVazaDele - L.largVaza * 0.725 - 12;
        return { x: L.xVaza(i) - L.largVaza / 2 - 14, y: topo, larg: L.largVaza + 28, alt: L.yVazaMinha + L.largVaza * 0.725 + 12 - topo };
      }
      case 'info':
        return D ? { x: L.info.x - 8, y: L.info.y - 6, larg: 128, alt: 100 } : { x: 110, y: L.info.y - 74, larg: 500, alt: 78 };
      case 'gana':
        return roda(L.gana, L.rGana + 8);
      case 'vale':
        return D ? { x: L.vale.x - 62, y: L.vale.y - 30, larg: 124, alt: 60 } : { x: L.vale.x - 76, y: L.vale.y - 34, larg: 152, alt: 68 };
      case 'amuletos':
        return roda(L.amuleto(0, 1), L.amuleto(0, 1).r + 10);
      case 'gloria': {
        const { yGloria, yBarra, altBarra } = L.em.cab;
        return D ? { x: 10, y: 118, larg: 284, alt: 60 } : { x: 18, y: yGloria - 20, larg: 684, alt: yBarra + altBarra - yGloria + 24 };
      }
      case 'tentos': {
        const { yGloria, yTentos } = L.em.cab;
        if (this.deTruco) return D ? { x: 10, y: 122, larg: 286, alt: 66 } : { x: 18, y: yGloria - 24, larg: 684, alt: yTentos - yGloria + 48 };
        return D ? { x: 10, y: 206, larg: 284, alt: 64 } : { x: 18, y: yTentos - 17, larg: 684, alt: 36 };
      }
      default:
        return null;
    }
  }

  // ---------- Menu ----------

  protected override abrirMenu() {
    if (this.painel) return;
    this.pausar(true);
    menuDaAula(this, this.aula, () => this.pausar(false));
  }
}

/** A parte da aula que acontece no Bolicho. O aluno só toca no que o mestre pede. */
export class CenaAulaBolicho extends CenaBolicho {
  private andamento!: AulaEmAndamento;
  private guia: Phaser.GameObjects.Container | null = null;
  private erro = '';

  constructor() {
    super('aula-bolicho');
  }

  override init(dados: { andamento: AulaEmAndamento } & Parameters<CenaBolicho['init']>[0]) {
    this.andamento = dados.andamento;
    super.init({ corrida: dados.andamento.corrida });
    this.guia = null;
    this.erro = '';
  }

  override create() {
    super.create();
    // O giro da tela recomeça a cena: o andamento vai junto, e um item aberto se abre de novo.
    this.events.off('tela');
    aoGirar(this, () => {
      if (this.andamento.passo?.tipo === 'comprar') this.andamento.voltar();
      this.scene.restart({ andamento: this.andamento });
    });
  }

  protected override get comTranca(): boolean {
    return false;
  }

  protected override get comVoltarAoInicio(): boolean {
    return false;
  }

  /** Tudo o que muda no Bolicho redesenha a tela: é aqui que a aula percebe a compra. */
  protected override desenhar() {
    super.desenhar();
    const p = this.andamento.passo;
    if (p?.tipo === 'comprar') {
      if (this.corrida.oferta[p.item]!.vendido) this.andamento.avancar();
      else this.andamento.voltar();
    }
    this.mostrarPasso();
  }

  private mostrarPasso() {
    this.guia?.destroy();
    this.guia = null;
    const p = this.andamento.passo;
    if (!p || !('texto' in p)) return;
    const D = PAISAGEM;
    const comprando = p.tipo === 'comprar';
    const guia = (this.guia = this.add.container(0, 0).setDepth(comprando ? 110 : 60));
    const area = this.areaDoPasso();
    if (!comprando) {
      // Uma folha invisível por cima da loja: só vale tocar onde a aula manda.
      const vidro = this.add.rectangle(TELA_L / 2, TELA_A / 2, LARG_FUNDO, TELA_A, CORES.tinta, 0.001).setInteractive();
      vidro.on('pointerup', (ponteiro: Phaser.Input.Pointer) => {
        if (p.tipo === 'fala') return;
        if (area && Phaser.Geom.Rectangle.Contains(new Phaser.Geom.Rectangle(area.x, area.y, area.larg, area.alt), ponteiro.worldX, ponteiro.worldY)) this.fazer();
        else this.mostrarPasso();
      });
      guia.add(vidro);
      registrarPainel(guia);
      const m = this.areas.menu;
      const menu = criarBotao(this, m.x + m.larg / 2, m.y + m.alt / 2, m.larg, m.alt, 'Menu', CORES.neutro, () => menuDaAula(this, this.andamento.aula, () => this.mostrarPasso()));
      guia.add(menu);
      if (area) guia.add(criarDestaque(this, area));
    }
    const botoes = p.tipo === 'fala' ? [{ rotulo: 'Continuar', acao: () => this.avancar() }] : [];
    const onde = D ? (comprando ? { x: 976, y: 60, larg: 290 } : { x: 712, y: 314, larg: 550 }) : { x: 30, y: 0, larg: 660 };
    const caixa = criarCaixa(this, this.andamento.aula.curso, onde, p.texto, this.erro, botoes);
    if (!D) caixa.setY(this.yDaFala(caixa.getBounds().height, comprando ? null : area));
    guia.add(caixa);
  }

  /** Em pé: a fala fica embaixo do que ela aponta; sem lugar, em cima. Na compra, abaixo do painel. */
  private yDaFala(alt: number, area: Area | null): number {
    const pe = TELA_A - alt - 16;
    if (!area) return Math.min(pe, (TELA_A - ALTURA) / 2 + 940);
    const abaixo = area.y + area.alt + 20;
    return abaixo <= pe ? abaixo : Math.max(8, area.y - alt - 20);
  }

  private avancar() {
    this.andamento.avancar();
    this.mostrarPasso();
  }

  private fazer() {
    const p = this.andamento.passo;
    tocar('toque');
    if (p?.tipo === 'abrir_item') {
      this.mostrarItem(p.item);
      this.avancar();
    } else if (p?.tipo === 'seguir_viagem') {
      this.corrida.seguir();
      this.andamento.avancar();
      this.scene.start('aula', { andamento: this.andamento });
    }
  }

  private areaDoPasso(): Area | null {
    const p = this.andamento.passo;
    if (p?.tipo === 'abrir_item') return this.areas.itens[p.item] ?? null;
    if (p?.tipo === 'seguir_viagem') return this.areas.seguir;
    if (p?.tipo !== 'fala') return null;
    switch (p.alvo) {
      case 'pila':
      case 'venda':
      case 'consumiveis':
      case 'mala':
        return this.areas[p.alvo];
      default:
        return null;
    }
  }
}
