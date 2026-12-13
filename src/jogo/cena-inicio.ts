import Phaser from 'phaser';
import { Corrida, TOTAL_PAGOS } from '../regras';
import { CORES, LARGURA, carregarArteDasCartas, carregarIconesDosItens, carregarRetratos, criarBotao, criarCarta, pesponto, texto } from './desenho';
import { criarLogo, desenharPampa, fundoFixo } from './cenario';
import { carregarCorrida, salvarCorrida } from './salvar';
import { mostrarComoJogar, mostrarConfiguracoes } from './menu';
import { mostrarOrdemDasCartas } from './paineis';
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
    fundoFixo(this, 'fundo-pampa', (g) => desenharPampa(g, 600));
    criarLogo(this, LARGURA / 2, 150);

    // Leque de cartas decorativo, sobre o campo.
    const leque = [
      { numero: 1, naipe: 'espadas' },
      { numero: 7, naipe: 'ouros' },
      { numero: 1, naipe: 'paus' },
    ] as const;
    leque.forEach((c, i) => {
      const carta = criarCarta(this, c, LARGURA / 2 + (i - 1) * 118, 410 + Math.abs(i - 1) * 14, 150);
      carta.setAngle((i - 1) * 14);
    });

    // Painel de couro com os botões.
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.4).fillRoundedRect(32, 598, LARGURA - 64, 660, 30);
    g.fillStyle(CORES.couroEscuro, 0.9).fillRoundedRect(28, 590, LARGURA - 56, 660, 30);
    g.lineStyle(3, CORES.ouro, 0.8).strokeRoundedRect(28, 590, LARGURA - 56, 660, 30);
    pesponto(g, 40, 602, LARGURA - 80, 636, 20, 0xe8c9a0, 0.35);
    texto(
      this,
      LARGURA / 2,
      676,
      `${TOTAL_PAGOS} pagos de truco. Junte Glória antes que\no adversário feche 12 tentos e, entre as mesas,\ncompre amuletos, causos e malas no Bolicho.`,
      25,
      '#e8dcb5',
      { align: 'center', lineSpacing: 6, fontStyle: 'italic' },
    );

    const salva = carregarCorrida();
    let y = 820;
    if (salva) {
      const onde =
        salva.fase === 'bolicho' || salva.fase === 'recompensa'
          ? 'no Bolicho'
          : salva.fase === 'prenda'
            ? 'escolhendo a prenda'
            : `mesa ${nomesDoAdversario(salva).do}`;
      criarBotao(this, LARGURA / 2, y, 420, 96, 'Continuar corrida', CORES.erva, () => this.continuar(salva));
      texto(this, LARGURA / 2, y + 70, `Pago ${salva.pago}, ${onde} · ${salva.pila} pila`, 22, '#b8ad8f');
      y += 140;
    }
    criarBotao(this, LARGURA / 2, y, 420, 96, 'Nova corrida', salva ? CORES.couroClaro : CORES.erva, () => {
      // Começar outra por cima da salva conta como abandonar a antiga.
      if (salva) registrarCorrida(salva, 'abandonada');
      const c = new Corrida();
      salvarCorrida(c);
      this.scene.start('caminho', { corrida: c });
    });
    criarBotao(this, LARGURA / 2, y + 106, 420, 64, 'Minhas corridas', CORES.couro, () => mostrarMinhasCorridas(this, () => {}));
    // Ajuda e configurações também na tela inicial.
    criarBotao(this, LARGURA / 2 - 214, 1180, 196, 68, 'Como jogar', CORES.azul, () => mostrarComoJogar(this, () => {}));
    criarBotao(this, LARGURA / 2, 1180, 196, 68, 'Lista de cartas', CORES.azul, () => mostrarOrdemDasCartas(this, [], [], () => {}));
    criarBotao(this, LARGURA / 2 + 214, 1180, 196, 68, 'Configurações', CORES.couro, () => mostrarConfiguracoes(this, () => {}));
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
