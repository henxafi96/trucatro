/**
 * Fundos das telas: gravuras prontas de `public/fundos/` (feitas por `scripts/fundos/`), uma em
 * pé e uma deitada. A deitada tem 2448 de largura e fica centralizada: em tela mais estreita, as
 * bordas sobram para fora.
 */
import Phaser from 'phaser';
import { CORES } from './gravura';
import { ALTURA, LARGURA, LARG_FUNDO, PAISAGEM, TELA_A, TELA_L } from './desenho';

export type Fundo = 'capa' | 'mesa' | 'campo' | 'bolicho' | 'festa' | 'noite';

const chaveDoFundo = (nome: Fundo) => `fundo-${nome}-${PAISAGEM ? 'deitada' : 'em-pe'}`;

/** Pede ao carregador os fundos da posição atual da tela. */
export function carregarFundos(cena: Phaser.Scene, nomes: Fundo[]) {
  for (const nome of nomes) {
    const chave = chaveDoFundo(nome);
    if (!cena.textures.exists(chave)) cena.load.image(chave, `${chave.replace('fundo-', 'fundos/')}.webp`);
  }
  if (!cena.textures.exists('fogo')) cena.load.image('fogo', 'fundos/fogo.webp');
}

/** Põe o fundo na tela. Se a imagem ainda não veio (a tela acabou de girar), fica a tinta lisa até ela chegar. */
export function fundoFixo(cena: Phaser.Scene, nome: Fundo): Phaser.GameObjects.Container {
  const lisa = cena.add.rectangle(0, 0, LARG_FUNDO, TELA_A, nome === 'bolicho' ? CORES.campo : CORES.tinta);
  const cont = cena.add.container(TELA_L / 2, TELA_A / 2, [lisa]);
  const chave = chaveDoFundo(nome);
  // Em pé, a gravura cresce até cobrir a tela mais comprida; o que passa dos lados sai de vista.
  const k = PAISAGEM ? 1 : TELA_A / ALTURA;
  const [larg, alt] = PAISAGEM ? [2448, LARGURA] : [LARGURA * k, ALTURA * k];
  const mostrar = () => {
    if (cont.active) cont.add(cena.add.image(0, 0, chave).setDisplaySize(larg, alt));
  };
  if (cena.textures.exists(chave)) mostrar();
  else {
    carregarFundos(cena, [nome]);
    cena.load.once(`filecomplete-image-${chave}`, mostrar);
    cont.once('destroy', () => cena.load?.off(`filecomplete-image-${chave}`, mostrar));
    cena.load.start();
  }
  return cont;
}

/** Faixa de tinta no alto das telas de menu, com o corte da goiva embaixo. */
export function cabecalhoDaTela(g: Phaser.GameObjects.Graphics, x: number, larg: number, alt: number) {
  g.fillStyle(CORES.tinta).fillRect(x, 0, larg, alt);
  g.lineStyle(2, CORES.campo);
  for (let i = 0, xx = x; xx < x + larg; i++, xx += 90 + ((i * 37) % 70)) g.lineBetween(xx, alt - (i % 3) * 3, xx + 70 + ((i * 53) % 60), alt - 1 - (i % 3) * 3);
}

/** Onde fica o fogo de chão no fundo da festa. */
export const FOGO_FESTA = { x: 200, y: 584 };
