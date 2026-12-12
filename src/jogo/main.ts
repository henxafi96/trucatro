import Phaser from 'phaser';
import { CenaBolicho } from './cena-bolicho';
import { CenaInicio } from './cena-inicio';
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
  scene: [CenaInicio, CenaMesa, CenaBolicho],
});

// Acesso para testes automáticos no navegador.
(window as unknown as { trucatro: Phaser.Game }).trucatro = jogo;
