import Phaser from 'phaser';
import { Corrida, TOTAL_PAGOS } from '../regras';
import { CORES, LARGURA, PAISAGEM, aoGirar, carregarArteDasCartas, carregarIconesDosItens, carregarRetratos, criarBotao, criarCarta, pesponto, texto } from './desenho';
import { criarLogo, desenharPampa, fundoFixo } from './cenario';
import { carregarCorrida, salvarCorrida } from './salvar';
import { mostrarComoJogar, mostrarConfiguracoes } from './menu';
import { mostrarEscolhaDoBaralho, mostrarOrdemDasCartas } from './paineis';
import { temConvite } from './cena-sala-dupla';
import { codigoDoConvite } from './sessao-online';
import { nomesDoAdversario } from './textos';
import { mostrarMinhasCorridas, registrarCorrida } from './registro';

export class CenaInicio extends Phaser.Scene {
  constructor() {
    super('inicio');
  }

  preload() {
    if (!this.textures.exists('carta-ouros-1-g')) carregarArteDasCartas(this);
    if (!this.textures.exists('item-benzedura')) carregarIconesDosItens(this);
    if (!this.textures.exists('retrato-peao')) carregarRetratos(this);
  }

  create() {
    if (temConvite()) {
      this.scene.start('sala-dupla');
      return;
    }
    // Chegou pelo link de um convite: vai direto para a sala.
    const convite = codigoDoConvite();
    if (convite) {
      this.scene.start('sala', { convite });
      return;
    }
    aoGirar(this, () => this.scene.restart());
    const deitada = PAISAGEM;
    fundoFixo(this, 'fundo-pampa', (g) => desenharPampa(g, deitada ? 430 : 600));
    // Em pé: logo e leque em cima, painel embaixo. Deitada: logo à esquerda, painel à direita.
    const lx = deitada ? 330 : LARGURA / 2;
    criarLogo(this, lx, deitada ? 140 : 150, deitada ? 0.9 : 1);

    // Leque de cartas decorativo, sobre o campo.
    const leque = [
      { numero: 1, naipe: 'espadas' },
      { numero: 7, naipe: 'ouros' },
      { numero: 1, naipe: 'paus' },
    ] as const;
    leque.forEach((c, i) => {
      const carta = criarCarta(this, c, lx + (i - 1) * (deitada ? 110 : 118), (deitada ? 420 : 410) + Math.abs(i - 1) * 14, deitada ? 140 : 150);
      carta.setAngle((i - 1) * 14);
    });

    // Painel de couro com os botões.
    const p = deitada ? { x: 650, y: 30, l: 600, a: 660 } : { x: 28, y: 590, l: LARGURA - 56, a: 660 };
    const cx = p.x + p.l / 2;
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.4).fillRoundedRect(p.x + 4, p.y + 8, p.l, p.a, 30);
    g.fillStyle(CORES.couroEscuro, 0.9).fillRoundedRect(p.x, p.y, p.l, p.a, 30);
    g.lineStyle(3, CORES.ouro, 0.8).strokeRoundedRect(p.x, p.y, p.l, p.a, 30);
    pesponto(g, p.x + 12, p.y + 12, p.l - 24, p.a - 24, 20, 0xe8c9a0, 0.35);
    texto(
      this,
      cx,
      p.y + 86,
      `${TOTAL_PAGOS} pagos de truco. Junte Glória antes que\no adversário feche 12 tentos e, entre as mesas,\ncompre amuletos, causos e malas no Bolicho.`,
      deitada ? 22 : 25,
      '#e8dcb5',
      { align: 'center', lineSpacing: 6, fontStyle: 'italic' },
    );

    const salva = carregarCorrida();
    let y = p.y + 230;
    if (salva) {
      const onde =
        salva.fase === 'bolicho' || salva.fase === 'recompensa'
          ? 'no Bolicho'
          : salva.fase === 'prenda'
            ? 'escolhendo a prenda'
            : `mesa ${nomesDoAdversario(salva).do}`;
      criarBotao(this, cx, y, 420, 96, 'Continuar corrida', CORES.erva, () => this.continuar(salva));
      texto(this, cx, y + 70, `Pago ${salva.pago}, ${onde} · ${salva.pila} pila`, 22, '#b8ad8f');
      y += 140;
    }
    criarBotao(this, cx, y, 420, 96, 'Nova corrida', salva ? CORES.couroClaro : CORES.erva, () => {
      mostrarEscolhaDoBaralho(this, salva ? 'Começar outra abandona a corrida salva.' : '', (baralho) => {
        // Começar outra por cima da salva conta como abandonar a antiga.
        if (salva) registrarCorrida(salva, 'abandonada');
        const c = new Corrida(Math.random, baralho);
        salvarCorrida(c);
        this.scene.start('caminho', { corrida: c });
      });
    });
    const atalhos: [string, number, () => void, string[]][] = [
      ['Versus', CORES.vermelho, () => this.scene.start('versus'), ['v']],
      ['Em dupla', CORES.bronze, () => this.scene.start('sala-dupla'), ['d']],
      ['Minhas corridas', CORES.couro, () => mostrarMinhasCorridas(this, () => {}), []],
    ];
    atalhos.forEach(([rotulo, cor, acao, teclas], i) => criarBotao(this, cx + (i - 1) * 186, y + 106, 178, 68, rotulo, cor, acao, teclas));
    // Ajuda e configurações também na tela inicial.
    const yb = p.y + p.a - 70;
    const lb = deitada ? 180 : 196;
    const eb = deitada ? 190 : 214;
    criarBotao(this, cx - eb, yb, lb, 68, 'Como jogar', CORES.azul, () => mostrarComoJogar(this, () => {}));
    criarBotao(this, cx, yb, lb, 68, 'Lista de cartas', CORES.azul, () => mostrarOrdemDasCartas(this, [], [], () => {}));
    criarBotao(this, cx + eb, yb, lb, 68, 'Configurações', CORES.couro, () => mostrarConfiguracoes(this, () => {}));
  }

  private continuar(c: Corrida) {
    if (c.fase === 'bolicho') this.scene.start('bolicho', { corrida: c });
    else if (c.fase === 'recompensa') {
      c.irAoBolicho();
      salvarCorrida(c);
      this.scene.start('bolicho', { corrida: c });
    } else this.scene.start('caminho', { corrida: c });
  }
}
