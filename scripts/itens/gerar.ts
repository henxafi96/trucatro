/** Gera os ícones de amuletos, causos e benzedura em public/itens/ (npm run arte gera também). */
import { join } from 'node:path';
import { emLotes, gravar, pasta } from '../gravura/base';
import { ICONES, svgIcone } from './icones';

const destino = pasta('itens');
await emLotes(Object.keys(ICONES).map((id) => () => gravar(svgIcone(id), join(destino, `${id}.webp`), 192)));
console.log(`${Object.keys(ICONES).length} ícones em ${destino}`);
