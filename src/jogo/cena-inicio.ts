import Phaser from 'phaser';
import { Corrida, TOTAL_PAGOS } from '../regras';
import { CORES, LARGURA, criarBotao, criarCarta, texto } from './desenho';
import { carregarCorrida, salvarCorrida } from './salvar';
import { mostrarComoJogar, mostrarConfiguracoes } from './menu';
import { mostrarOrdemDasCartas } from './paineis';
import { nomesDoAdversario } from './textos';
import { mostrarMinhasCorridas, registrarCorrida } from './registro';

export class CenaInicio extends Phaser.Scene {
  constructor() {
    super('inicio');
  }

  create() {
    const g = this.add.graphics();
    g.fillStyle(CORES.feltroEscuro).fillRect(0, 0, LARGURA, 1280);
    g.fillStyle(CORES.feltro).fillRoundedRect(40, 120, LARGURA - 80, 1040, 40);

    // Leque de cartas decorativo.
    const leque = [
      { numero: 1, naipe: 'espadas' },
      { numero: 7, naipe: 'ouros' },
      { numero: 1, naipe: 'paus' },
    ] as const;
    leque.forEach((c, i) => {
      const carta = criarCarta(this, c, LARGURA / 2 + (i - 1) * 120, 400, 160);
      carta.setAngle((i - 1) * 14);
    });

    texto(this, LARGURA / 2, 190, 'Trucatro', 84, '#f4ead2', { fontStyle: 'bold', stroke: '#000', strokeThickness: 6 });
    texto(this, LARGURA / 2, 620, `Truco gaudério em ${TOTAL_PAGOS} pagos.`, 30, '#e8dcb5');
    texto(
      this,
      LARGURA / 2,
      720,
      'Junte Glória antes que o adversário\nfeche 12 tentos. Entre as mesas,\ncompre amuletos, causos e malas no Bolicho.',
      26,
      '#b8ad8f',
      { align: 'center', lineSpacing: 8 },
    );

    const salva = carregarCorrida();
    let y = 860;
    if (salva) {
      const onde =
        salva.fase === 'bolicho' || salva.fase === 'recompensa'
          ? 'no Bolicho'
          : salva.fase === 'prenda'
            ? 'escolhendo a prenda'
            : `mesa ${nomesDoAdversario(salva).do}`;
      criarBotao(this, LARGURA / 2, y, 420, 96, 'Continuar corrida', 0x3f7a3a, () => this.continuar(salva));
      texto(this, LARGURA / 2, y + 70, `Pago ${salva.pago}, ${onde} · ${salva.pila} pila`, 22, '#b8ad8f');
      y += 140;
    }
    criarBotao(this, LARGURA / 2, y, 420, 96, 'Nova corrida', salva ? 0x6b5a4a : 0x3f7a3a, () => {
      // Começar outra por cima da salva conta como abandonar a antiga.
      if (salva) registrarCorrida(salva, 'abandonada');
      const c = new Corrida();
      salvarCorrida(c);
      this.scene.start('mesa', { corrida: c });
    });
    criarBotao(this, LARGURA / 2, y + 106, 420, 64, 'Minhas corridas', 0x5a4a2c, () => mostrarMinhasCorridas(this, () => {}));
    // Ajuda e configurações também na tela inicial.
    criarBotao(this, LARGURA / 2 - 230, 1210, 210, 70, 'Como jogar', 0x2c4f7c, () => mostrarComoJogar(this, () => {}));
    criarBotao(this, LARGURA / 2, 1210, 210, 70, 'Lista de cartas', 0x2c4f7c, () => mostrarOrdemDasCartas(this, [], [], () => {}));
    criarBotao(this, LARGURA / 2 + 230, 1210, 210, 70, 'Configurações', 0x4a4038, () => mostrarConfiguracoes(this, () => {}));
  }

  private continuar(c: Corrida) {
    if (c.fase === 'bolicho') this.scene.start('bolicho', { corrida: c });
    else if (c.fase === 'recompensa') {
      c.irAoBolicho();
      salvarCorrida(c);
      this.scene.start('bolicho', { corrida: c });
    } else this.scene.start('mesa', { corrida: c });
  }
}
