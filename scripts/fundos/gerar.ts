/**
 * Gera os fundos em public/fundos/ e os ícones do app em public/icones/ (npm run arte gera também).
 * Com nomes no comando, faz só esses: `npx tsx scripts/fundos/gerar.ts mesa bolicho`.
 */
import { join } from 'node:path';
import sharp from 'sharp';
import { R, T, V, emLotes, folha, gravar, pasta } from '../gravura/base';
import { DEITADO, FUNDOS, PE, fogo, icone } from './fundos';

const destino = pasta('fundos');
const pedidos = process.argv.slice(2);
const trabalhos = Object.entries(FUNDOS)
  .filter(([nome]) => !pedidos.length || pedidos.includes(nome))
  .flatMap(([nome, desenhar]) => {
    // Cor por baixo das falhas da tinta.
    const lisa = nome === 'bolicho' ? V : T;
    // Um fio a menos em volta: o tremido não deixa a borda da imagem aparecer.
    return [
      () => gravar(folha('4 4 712 1272', desenhar(PE), { falhas: true, sangra: true, fundo: R(0, 0, 720, 1280, lisa) }), join(destino, `${nome}-em-pe.webp`), 1200),
      () => gravar(folha('-580 4 2440 712', desenhar(DEITADO), { falhas: true, sangra: true, fundo: R(-584, 0, 2448, 720, lisa) }), join(destino, `${nome}-deitada.webp`), 3060),
    ];
  });
if (!pedidos.length) {
  trabalhos.push(() => gravar(folha('0 0 100 140', fogo()), join(destino, 'fogo.webp'), 200));
  for (const [nome, lado] of [['apple-touch-icon', 180], ['icone-192', 192], ['icone-512', 512]] as const) {
    trabalhos.push(() => gravar(folha('0 0 340 340', icone(), { falhas: true, sangra: true, fundo: R(0, 0, 340, 340, V) }), join(pasta('icones'), `${nome}.png`), lado));
  }
}
await emLotes(trabalhos);
// O cartaz do link compartilhado (`index.html`): o miolo da capa deitada, em 1200×630.
if (!pedidos.length || pedidos.includes('capa')) {
  const capa = sharp(join(destino, 'capa-deitada.webp'));
  const { height = 0 } = await capa.metadata();
  await capa
    .extract({ left: 310, top: 0, width: Math.round((height * 1200) / 630), height })
    .resize(1200, 630)
    .jpeg({ quality: 82 })
    .toFile(join(pasta('icones'), 'cartaz.jpg'));
}
console.log(`${trabalhos.length} imagens de fundo e ícones em ${destino}`);
