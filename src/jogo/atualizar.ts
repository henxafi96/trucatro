import type Phaser from 'phaser';
import { aoCarregar } from './carga';
import { temPainelAberto } from './teclado';

/**
 * O jogo fica guardado no aparelho para abrir sem internet. Aqui ele procura versão nova ao abrir e
 * ao voltar para a tela e, quando ela termina de baixar, recarrega sozinho. Só faz isso na tela
 * inicial e sem painel aberto: nunca no meio de uma mesa ou de uma sala.
 */
export function manterAtualizado(jogo: Phaser.Game): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  // Na primeira visita também há troca de controle, mas a página já é a mais nova.
  let tinhaVersao = !!sw.controller;
  let espera: ReturnType<typeof setInterval> | undefined;
  sw.addEventListener('controllerchange', () => {
    if (!tinhaVersao) {
      tinhaVersao = true;
      return;
    }
    espera ??= setInterval(() => {
      if (!jogo.scene.isActive('inicio') || temPainelAberto()) return;
      clearInterval(espera);
      location.reload();
    }, 500);
  });
  const registrar = () =>
    void sw
      .register('./sw.js', { scope: './', updateViaCache: 'none' })
      .then((registro) => {
        const procurar = () => void registro.update().catch(() => {});
        // Sem pedir, o navegador pode demorar minutos para conferir. Espera as imagens da abertura:
        // com pedidos em andamento, a versão nova baixa mas não assume.
        setTimeout(procurar, 4000);
        // Se mesmo assim ela ficou na fila, um pedido qualquer faz o navegador tentar de novo.
        setInterval(() => {
          if (registro.waiting) void fetch('./manifest.webmanifest').catch(() => {});
        }, 3000);
        // No celular o jogo volta do segundo plano sem recarregar a página.
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) procurar();
        });
      })
      .catch(() => {});
  // Na primeira visita, guardar o jogo inteiro no aparelho disputaria a internet com a abertura:
  // espera o que o jogo precisa chegar primeiro.
  if (tinhaVersao) registrar();
  else aoCarregar(registrar);
}
