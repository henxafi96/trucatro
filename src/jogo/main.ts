import '@fontsource/lora/latin-400.css';
import '@fontsource/lora/latin-400-italic.css';
import '@fontsource/lora/latin-700.css';
import '@fontsource/lora/latin-700-italic.css';
import '@fontsource/rye/latin-400.css';
import Phaser from 'phaser';
import { CenaBolicho } from './cena-bolicho';
import { CenaCaminho } from './cena-caminho';
import { CenaInicio } from './cena-inicio';
import { CenaMesa } from './cena-mesa';
import { definirTela, janelaDeitada, PAISAGEM, TELA_A, TELA_L } from './desenho';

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
  definirTela(janelaDeitada());
  const jogo = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'jogo',
    backgroundColor: '#1a120c',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: TELA_L,
      height: TELA_A,
    },
    scene: [CenaInicio, CenaCaminho, CenaMesa, CenaBolicho],
  });

  // Celular deitado (ou janela larga): troca para 1280×720 e avisa as cenas abertas.
  let espera: ReturnType<typeof setTimeout> | undefined;
  const conferir = () => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      const deitada = janelaDeitada();
      if (deitada === PAISAGEM) return;
      definirTela(deitada);
      jogo.scale.setGameSize(TELA_L, TELA_A);
      for (const cena of jogo.scene.getScenes(true)) {
        cena.cameras.main.setSize(TELA_L, TELA_A);
        cena.events.emit('tela');
      }
    }, 200);
  };
  window.addEventListener('resize', conferir);
  window.addEventListener('orientationchange', conferir);

  // Acesso para testes automáticos no navegador.
  (window as unknown as { trucatro: Phaser.Game }).trucatro = jogo;
});
