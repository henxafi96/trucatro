import Phaser from 'phaser';
import { botPeao } from '../ia/bot';
import {
  type Acao,
  type Canto,
  type Evento,
  type Jogador,
  type Mao,
  type MotivoPontos,
  type ResumoGloria,
  Mesa,
  chaveAcao,
  pontosEnvido,
  pontosFlor,
  temFlor,
} from '../regras';
import { CORES, criarBotao, criarCarta, criarVerso, desenharBarra, texto } from './desenho';

export const LARGURA = 720;
export const ALTURA = 1280;

const META_GLORIA = 150;
const ESPERA_BOT = 900;

const NOME_CANTO: Record<Canto, string> = {
  envido: 'Envido',
  real_envido: 'Real envido',
  falta_envido: 'Falta envido',
  flor: 'Flor',
  contraflor: 'Contraflor',
  contraflor_resto: 'Contraflor e o resto',
  truco: 'Truco',
  retruco: 'Retruco',
  vale_quatro: 'Vale quatro',
};

const NOME_MOTIVO: Record<MotivoPontos, string> = {
  envido: 'envido',
  envido_nao_querido: 'envido não querido',
  flor: 'flor',
  flor_contra_flor: 'flor contra flor',
  contraflor: 'contraflor',
  contraflor_nao_querida: 'contraflor não querida',
  truco: 'ganhou a mão',
  truco_nao_querido: 'truco não querido',
  baralho: 'foi ao baralho',
};

const NOME_CONQUISTA: Record<string, string> = { ...NOME_CANTO, vaza_seca: 'Vaza seca', parda_vencida: 'Parda vencida' };

const nome = (j: Jogador) => (j === 0 ? 'Você' : 'Peão');

export class CenaMesa extends Phaser.Scene {
  private mesa!: Mesa;
  private mao!: Mao;
  private eventosLidos = 0;
  private ocupado = false;
  private camada!: Phaser.GameObjects.Container;
  private sobreposicao: Phaser.GameObjects.Container | null = null;
  private ultimaJogada: { jogador: Jogador; vaza: number } | null = null;

  constructor() {
    super('mesa');
  }

  create() {
    this.desenharFundo();
    this.camada = this.add.container(0, 0);
    this.mostrarInicio();
  }

  // ---------- Fluxo ----------

  private novaMesa() {
    this.mesa = new Mesa({ metaGloria: META_GLORIA });
    this.proximaMao();
  }

  private proximaMao() {
    this.mao = this.mesa.novaMao();
    this.eventosLidos = 0;
    this.ultimaJogada = null;
    this.desenhar();
    this.agendarBot();
  }

  private aplicar(acao: Acao) {
    if (this.mao.terminada) return;
    this.mao.aplicar(acao);
    this.processarEventos();
  }

  private processarEventos() {
    const novos = this.mao.eventos.slice(this.eventosLidos);
    this.eventosLidos = this.mao.eventos.length;
    this.ultimaJogada = null;
    for (const e of novos) this.reagir(e);
    this.desenhar();
    if (this.mao.terminada) {
      this.ocupado = true;
      this.desenhar();
      this.time.delayedCall(1300, () => this.mostrarResumo());
    } else {
      this.agendarBot();
    }
  }

  private agendarBot() {
    if (this.mao.terminada || this.mao.quemDecide !== 1) return;
    this.ocupado = true;
    this.desenhar();
    this.time.delayedCall(ESPERA_BOT, () => {
      this.ocupado = false;
      this.aplicar(botPeao(this.mao));
    });
  }

  private reagir(e: Evento) {
    switch (e.tipo) {
      case 'cantou':
        this.balao(e.jogador, `${NOME_CANTO[e.canto]}!`, true);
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
    const g = this.add.graphics();
    g.fillStyle(CORES.madeira).fillRect(0, 0, LARGURA, ALTURA);
    g.fillStyle(CORES.feltro).fillRoundedRect(16, 176, LARGURA - 32, 620, 40);
    g.lineStyle(4, 0x000000, 0.25).strokeRoundedRect(16, 176, LARGURA - 32, 620, 40);
    g.fillStyle(CORES.feltroEscuro).fillRect(0, 0, LARGURA, 160);
    g.fillStyle(CORES.feltroEscuro).fillRect(0, 1060, LARGURA, ALTURA - 1060);
  }

  private desenhar() {
    this.camada.removeAll(true);
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => {
      this.camada.add(o);
      return o;
    };
    const mesa = this.mesa;
    const mao = this.mao;

    // Placar: Glória e tentos do Peão (somando a mão em andamento, se ainda não foi fechada).
    const tentosPeao = mesa.tentosAdversario + (mesa.maoAtual === mao ? mao.pontos[1] : 0);
    const g = add(this.add.graphics());
    add(texto(this, LARGURA / 2, 28, 'Pago 1  ·  Mesa do Peão', 26, '#c9a227', { fontStyle: 'bold' }));
    add(texto(this, 30, 72, 'Glória', 24).setOrigin(0, 0.5));
    add(texto(this, LARGURA - 30, 72, `${mesa.gloria} / ${mesa.metaGloria}`, 24).setOrigin(1, 0.5));
    desenharBarra(g, 30, 90, LARGURA - 60, 18, mesa.gloria / mesa.metaGloria, CORES.ouro);
    add(texto(this, 30, 132, 'Tentos do Peão', 22).setOrigin(0, 0.5));
    add(texto(this, LARGURA - 30, 132, `${tentosPeao} / ${mesa.alvoAdversario}`, 22).setOrigin(1, 0.5));
    desenharBarra(g, 260, 124, 320, 16, tentosPeao / mesa.alvoAdversario, CORES.vermelho);

    // Cartas do Peão (viradas).
    const nOp = mao.cartasNaMao(1).length;
    for (let i = 0; i < nOp; i++) add(criarVerso(this, LARGURA / 2 + (i - (nOp - 1) / 2) * 100, 262, 86));
    add(texto(this, 70, 262, mao.mao === 1 ? 'Peão\n(mão)' : 'Peão', 22, CORES.textoClaro, { align: 'center' }));

    // Vazas na mesa.
    mao.vazas.forEach((vaza, i) => {
      const x = 150 + i * 210;
      for (const j of [1, 0] as Jogador[]) {
        const c = vaza.cartas[j];
        if (!c) continue;
        const y = j === 1 ? 440 : 640;
        const carta = add(criarCarta(this, c, x, y, 128));
        if (vaza.vencedor !== undefined && vaza.vencedor !== j) carta.setAlpha(vaza.vencedor === null ? 0.85 : 0.5);
        if (this.ultimaJogada && this.ultimaJogada.jogador === j && this.ultimaJogada.vaza === i) {
          const origemY = j === 1 ? 262 : 930;
          carta.y = origemY;
          carta.setScale(j === 1 ? 0.7 : 1.3);
          this.tweens.add({ targets: carta, y, scale: 1, duration: 260, ease: 'Cubic.easeOut' });
        }
      }
      if (vaza.vencedor !== undefined) {
        const marca = vaza.vencedor === null ? 'parda' : vaza.vencedor === 0 ? 'sua' : 'do Peão';
        add(texto(this, x, 540, marca, 20, vaza.vencedor === 0 ? '#9fe09a' : vaza.vencedor === 1 ? '#f0a0a0' : '#e8dcb5', { fontStyle: 'bold' }));
      }
    });

    // Quanto vale a mão agora.
    if (mao.nivelTruco > 1) {
      add(texto(this, LARGURA - 40, 216, `Valendo ${mao.nivelTruco}`, 22, '#c9a227', { fontStyle: 'bold' }).setOrigin(1, 0.5));
    }

    // Informações do jogador.
    const minhas = mao.cartasIniciais[0];
    const info = temFlor(minhas) ? `Você tem flor (${pontosFlor(minhas)})` : `Seu envido: ${pontosEnvido(minhas)}`;
    add(texto(this, LARGURA / 2, 770, `${info}${mao.mao === 0 ? '   ·   você é mão' : ''}`, 22, '#e8dcb5'));

    // Mão do jogador.
    const acoes = !this.ocupado && !this.sobreposicao && mao.quemDecide === 0 ? mao.acoesValidas() : [];
    const podeJogar = new Set(acoes.filter((a) => a.tipo === 'jogar').map(chaveAcao));
    const minhasAgora = mao.cartasNaMao(0);
    minhasAgora.forEach((c, i) => {
      const x = LARGURA / 2 + (i - (minhasAgora.length - 1) / 2) * 196;
      const carta = add(criarCarta(this, c, x, 930, 172));
      const acao: Acao = { tipo: 'jogar', carta: c };
      if (podeJogar.has(chaveAcao(acao))) {
        carta.setInteractive({ useHandCursor: true });
        carta.on('pointerover', () => (carta.y = 912));
        carta.on('pointerout', () => (carta.y = 930));
        carta.on('pointerup', () => this.aplicar(acao));
      } else if (acoes.length > 0 || this.ocupado) {
        carta.setAlpha(0.9);
      }
    });

    // Botões de canto e resposta.
    const botoes = acoes.filter((a) => a.tipo !== 'jogar');
    const colunas = 4;
    const largB = 160;
    botoes.forEach((a, i) => {
      const col = i % colunas;
      const lin = Math.floor(i / colunas);
      const noLinha = Math.min(colunas, botoes.length - lin * colunas);
      const x = LARGURA / 2 + (col - (noLinha - 1) / 2) * (largB + 12);
      const y = 1120 + lin * 96;
      const { rotulo, cor } = this.rotuloBotao(a);
      add(criarBotao(this, x, y, largB, 78, rotulo, cor, () => this.aplicar(a)));
    });
    if (botoes.length === 0 && !this.mao.terminada) {
      const aguardando = this.mao.quemDecide === 1 ? 'O Peão está pensando...' : 'Toque numa carta para jogar';
      add(texto(this, LARGURA / 2, 1160, aguardando, 24, '#b8ad8f', { fontStyle: 'italic' }));
    }
  }

  private rotuloBotao(a: Acao): { rotulo: string; cor: number } {
    switch (a.tipo) {
      case 'cantar':
        return { rotulo: NOME_CANTO[a.canto], cor: a.canto.includes('flor') ? 0x7a4a8c : ['truco', 'retruco', 'vale_quatro'].includes(a.canto) ? CORES.vermelho : CORES.azul };
      case 'quero':
        return { rotulo: 'Quero', cor: 0x3f7a3a };
      case 'nao_quero':
        return { rotulo: 'Não quero', cor: 0x6b5a4a };
      case 'ir_ao_baralho':
        return { rotulo: 'Ir ao baralho', cor: 0x4a4038 };
      default:
        return { rotulo: '', cor: 0 };
    }
  }

  private balao(j: Jogador, fala: string, grande = false) {
    const y = j === 1 ? 350 : 820;
    const t = texto(this, LARGURA / 2, y, fala, grande ? 40 : 32, CORES.tinta, { fontStyle: 'bold' });
    const larg = t.width + 48;
    const alt = t.height + 24;
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.3).fillRoundedRect(-larg / 2 + 4, -alt / 2 + 6, larg, alt, 18);
    g.fillStyle(CORES.papel).fillRoundedRect(-larg / 2, -alt / 2, larg, alt, 18);
    g.lineStyle(3, CORES.ouro).strokeRoundedRect(-larg / 2, -alt / 2, larg, alt, 18);
    const cont = this.add.container(LARGURA / 2, y, [g, t.setPosition(0, 0)]).setDepth(50).setScale(0.6);
    this.tweens.add({ targets: cont, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: cont, alpha: 0, delay: 1400, duration: 300, onComplete: () => cont.destroy() });
  }

  private flutuar(j: Jogador, msg: string) {
    const y = j === 1 ? 200 : 860;
    const t = texto(this, LARGURA / 2, y, msg, 30, j === 0 ? '#9fe09a' : '#f0a0a0', { fontStyle: 'bold', stroke: '#000000', strokeThickness: 5 }).setDepth(60);
    this.tweens.add({ targets: t, y: y - 60, alpha: 0, delay: 900, duration: 900, onComplete: () => t.destroy() });
  }

  // ---------- Telas por cima ----------

  private abrirPainel(alt: number): { cont: Phaser.GameObjects.Container; topo: number } {
    this.fecharPainel();
    const cont = this.add.container(0, 0).setDepth(100);
    const fundo = this.add.rectangle(LARGURA / 2, ALTURA / 2, LARGURA, ALTURA, 0x000000, 0.65).setInteractive();
    const g = this.add.graphics();
    const topo = (ALTURA - alt) / 2;
    g.fillStyle(CORES.papel).fillRoundedRect(40, topo, LARGURA - 80, alt, 28);
    g.lineStyle(5, CORES.ouro).strokeRoundedRect(40, topo, LARGURA - 80, alt, 28);
    cont.add([fundo, g]);
    this.sobreposicao = cont;
    cont.setAlpha(0);
    this.tweens.add({ targets: cont, alpha: 1, duration: 200 });
    return { cont, topo };
  }

  private fecharPainel() {
    this.sobreposicao?.destroy();
    this.sobreposicao = null;
  }

  private mostrarInicio() {
    const { cont, topo } = this.abrirPainel(620);
    cont.add(texto(this, LARGURA / 2, topo + 80, 'Trucatro', 64, CORES.tinta, { fontStyle: 'bold' }));
    cont.add(texto(this, LARGURA / 2, topo + 140, 'Mesa de teste', 28, '#7a5a2a', { fontStyle: 'italic' }));
    cont.add(
      texto(
        this,
        LARGURA / 2,
        topo + 300,
        `Truco gaudério contra o Peão.\n\nJunte ${META_GLORIA} de Glória antes que\no Peão faça 12 tentos.\n\nGlória = (lastro + 10 × tentos) × gana.\nCantos queridos e vencidos sobem a gana.`,
        26,
        CORES.tinta,
        { align: 'center', lineSpacing: 6 },
      ),
    );
    cont.add(
      criarBotao(this, LARGURA / 2, topo + 540, 300, 90, 'Começar', 0x3f7a3a, () => {
        this.fecharPainel();
        this.novaMesa();
      }),
    );
  }

  private mostrarResumo() {
    const resumo: ResumoGloria = this.mesa.encerrarMao();
    const mao = this.mao;
    const { cont, topo } = this.abrirPainel(900);
    const titulo =
      mao.vencedor === 0 ? 'Mão sua!' : mao.vencedor === 1 ? 'Mão do Peão' : 'Fim da mão';
    cont.add(texto(this, LARGURA / 2, topo + 60, titulo, 48, CORES.tinta, { fontStyle: 'bold' }));

    const linhas = mao.eventos
      .filter((e): e is Extract<Evento, { tipo: 'pontos' }> => e.tipo === 'pontos')
      .map((e) => `${nome(e.jogador)}: +${e.pontos} (${NOME_MOTIVO[e.motivo]})`);
    cont.add(texto(this, LARGURA / 2, topo + 170, linhas.join('\n') || 'Ninguém marcou tentos.', 26, CORES.tinta, { align: 'center', lineSpacing: 6 }));

    cont.add(texto(this, LARGURA / 2, topo + 280, 'Cartas do Peão', 22, '#7a5a2a'));
    mao.cartasIniciais[1].forEach((c, i) => cont.add(criarCarta(this, c, LARGURA / 2 + (i - 1) * 130, topo + 390, 110)));

    const conquistas = resumo.conquistas.map((c) => NOME_CONQUISTA[c] ?? c).join(', ');
    cont.add(texto(this, LARGURA / 2, topo + 520, conquistas ? `Cantos e jogadas: ${conquistas}` : 'Sem cantos vencidos', 22, '#7a5a2a', { align: 'center', wordWrap: { width: 560 } }));
    cont.add(texto(this, LARGURA / 2, topo + 590, `(${resumo.lastro} + 10 × ${resumo.tentos}) × ${resumo.gana}`, 32, CORES.tinta));
    cont.add(texto(this, LARGURA / 2, topo + 660, `+${resumo.gloria} de Glória`, 44, '#8a6408', { fontStyle: 'bold' }));
    cont.add(texto(this, LARGURA / 2, topo + 720, `Total: ${this.mesa.gloria} / ${this.mesa.metaGloria}   ·   Peão: ${this.mesa.tentosAdversario} / ${this.mesa.alvoAdversario}`, 22, CORES.tinta));

    cont.add(
      criarBotao(this, LARGURA / 2, topo + 815, 300, 86, 'Continuar', 0x3f7a3a, () => {
        this.fecharPainel();
        this.ocupado = false;
        if (this.mesa.resultado) this.mostrarFim();
        else this.proximaMao();
      }),
    );
  }

  private mostrarFim() {
    const venceu = this.mesa.resultado === 'vitoria';
    this.desenhar();
    const { cont, topo } = this.abrirPainel(520);
    cont.add(texto(this, LARGURA / 2, topo + 90, venceu ? 'Vitória!' : 'Derrota', 64, venceu ? '#3f7a3a' : '#9b2a2a', { fontStyle: 'bold' }));
    const detalhe = venceu
      ? `Você juntou ${this.mesa.gloria} de Glória\nem ${this.mesa.historico.length} mãos.`
      : `O Peão fez ${this.mesa.tentosAdversario} tentos.\nVocê ficou em ${this.mesa.gloria} de Glória.`;
    cont.add(texto(this, LARGURA / 2, topo + 240, detalhe, 30, CORES.tinta, { align: 'center', lineSpacing: 8 }));
    cont.add(
      criarBotao(this, LARGURA / 2, topo + 420, 320, 90, 'Jogar de novo', 0x3f7a3a, () => {
        this.fecharPainel();
        this.novaMesa();
      }),
    );
  }
}
