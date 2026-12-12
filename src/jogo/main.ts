import Phaser from 'phaser';
import { ALTURA, CenaMesa, LARGURA } from './cena-mesa';

const jogo = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'jogo',
  backgroundColor: '#16241a',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: LARGURA,
    height: ALTURA,
  },
  scene: [CenaMesa],
});

// Acesso para testes automáticos no navegador.
(window as unknown as { trucatro: Phaser.Game }).trucatro = jogo;
