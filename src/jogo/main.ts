import '@fontsource/bitter/latin-600.css';
import '@fontsource/bitter/latin-800.css';
import '@fontsource/bitter/latin-900.css';
import Phaser from 'phaser';
import { CenaAula, CenaAulaBolicho, CenaAulas } from './cena-aula';
import { CenaBolicho } from './cena-bolicho';
import { CenaCaminho } from './cena-caminho';
import { CenaCarga } from './carga';
import { CenaChamada } from './chamada';
import { CenaInicio } from './cena-inicio';
import { CenaMesa } from './cena-mesa';
import { CenaMesaDupla } from './cena-mesa-dupla';
import { CenaSalaDupla } from './cena-sala-dupla';
import { CenaLuta } from './cena-luta';
import { CenaLutaEquipes } from './cena-luta-equipes';
import { CenaAmigos, CenaSalaEquipes } from './cena-sala-equipes';
import { CenaRapida } from './cena-rapida';
import { CenaSala, CenaTorre } from './cena-versus';
import { manterAtualizado } from './atualizar';
import { prepararSom } from './som';
import { vigiarFolga } from './folga';
import { ligarTeclado } from './teclado';
import { ligarToqueDoIphone } from './toque-iphone';
import { definirTela, encaixarCamera, janelaDeitada, LARG_FUNDO, PAISAGEM, TELA_A, ZOOM } from './desenho';
import { PALETA } from './paleta';
import { vigiarErros } from './erros';
import { iniciarUso } from './uso';

// Antes de tudo: os erros da abertura também contam, e quem é novo se sabe antes de o jogo gravar algo.
let aberto: Phaser.Game | null = null;
vigiarErros(() => aberto?.scene.getScenes(true).map((c) => c.scene.key).join('+') || 'abrindo');
iniciarUso();

/** O Phaser desenha os textos uma vez: as letras precisam estar carregadas antes. */
async function carregarLetras() {
  const letras = ['600 32px Bitter', '800 32px Bitter', '900 32px Bitter'];
  try {
    await Promise.race([Promise.all(letras.map((l) => document.fonts.load(l, 'Pago Assombrado ãé'))), new Promise((r) => setTimeout(r, 4000))]);
  } catch {
    // sem as letras, segue com Georgia
  }
}

void carregarLetras().then(() => {
  let conferir: (atraso?: number) => void = () => {};
  vigiarFolga(() => conferir());
  definirTela(janelaDeitada());
  const jogo = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'jogo',
    backgroundColor: PALETA.tinta,
    // O som é do `som.ts`: o Phaser não abre um segundo canal de áudio.
    audio: { noAudio: true },
    // Conexão travada não deixa a carga esperando para sempre: o arquivo falha e é pedido de novo.
    loader: { timeout: 20000 },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: LARG_FUNDO * ZOOM,
      height: TELA_A * ZOOM,
    },
    scene: [CenaInicio, CenaCaminho, CenaMesa, CenaBolicho, CenaMesaDupla, CenaSalaDupla, CenaTorre, CenaSala, CenaLuta, CenaRapida, CenaAmigos, CenaSalaEquipes, CenaLutaEquipes, CenaAulas, CenaAula, CenaAulaBolicho, CenaCarga, CenaChamada],
  });

  aberto = jogo;

  // Cada cena começa com a câmera centralizada no desenho de 1280 (ou 720).
  jogo.events.once(Phaser.Core.Events.READY, () => {
    for (const cena of jogo.scene.scenes) cena.events.on(Phaser.Scenes.Events.CREATE, () => encaixarCamera(cena));
  });

  // Celular deitado (ou janela larga), ou mudou a proporção: ajusta o tamanho e avisa as cenas.
  let espera: ReturnType<typeof setTimeout> | undefined;
  conferir = (atraso = 200) => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      // O teclado do celular encolhe a janela: redesenhar agora fecharia o formulário.
      if (document.activeElement?.matches('input:not([type=checkbox]), textarea')) return;
      const deitada = janelaDeitada();
      const largura = LARG_FUNDO;
      const estava = PAISAGEM;
      const zoom = ZOOM;
      const altura = TELA_A;
      definirTela(deitada);
      if (deitada === estava && largura === LARG_FUNDO && altura === TELA_A && zoom === ZOOM) {
        // Mesmo tamanho, mas a caixa pode ter mudado de lugar: centraliza de novo.
        jogo.scale.getParentBounds();
        jogo.scale.refresh();
        return;
      }
      jogo.scale.getParentBounds();
      jogo.scale.setGameSize(LARG_FUNDO * ZOOM, TELA_A * ZOOM);
      for (const cena of jogo.scene.getScenes(true)) {
        encaixarCamera(cena);
        cena.events.emit('tela');
      }
    }, atraso);
  };
  window.addEventListener('resize', () => conferir());
  window.addEventListener('orientationchange', () => conferir());
  // O teclado leva um tempo para descer: medir antes daria a janela ainda encolhida.
  window.addEventListener('focusout', () => conferir(600));

  ligarTeclado();
  prepararSom();
  manterAtualizado(jogo);
  ligarToqueDoIphone(jogo);

  // Acesso para testes automáticos no navegador.
  (window as unknown as { trucatro: Phaser.Game }).trucatro = jogo;
});
