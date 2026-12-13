import '@fontsource/lora/latin-400.css';
import '@fontsource/lora/latin-400-italic.css';
import '@fontsource/lora/latin-700.css';
import '@fontsource/lora/latin-700-italic.css';
import '@fontsource/rye/latin-400.css';
import Phaser from 'phaser';
import { CenaBolicho } from './cena-bolicho';
import { CenaCaminho } from './cena-caminho';
import { CenaInicio } from './cena-inicio';
import { ALTURA, CenaMesa, LARGURA } from './cena-mesa';

/** O Phaser desenha os textos uma vez: as letras precisam estar carregadas antes. */
async function carregarLetras() {
  const letras = ['400 32px Lora', 'italic 400 32px Lora', '700 32px Lora', 'italic 700 32px Lora', '400 32px Rye'];
  try {
    await Promise.race([Promise.all(letras.map((l) => document.fonts.load(l, 'Trucatro ãé'))), new Promise((r) => setTimeout(r, 4000))]);
  } catch {
    // sem as letras, segue com Georgia
  }
}

void carregarLetras().then(() => {
  const jogo = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'jogo',
    backgroundColor: '#1a120c',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: LARGURA,
      height: ALTURA,
    },
    scene: [CenaInicio, CenaCaminho, CenaMesa, CenaBolicho],
  });

  // Acesso para testes automáticos no navegador.
  (window as unknown as { trucatro: Phaser.Game }).trucatro = jogo;
});
