/** Gera os ícones de amuletos, causos e benzedura em public/itens/ (npm run cartas gera também). */
import { join } from 'node:path';
import { gravar, pasta } from '../gravura/base';
import { ICONES, svgIcone } from './icones';

const destino = pasta('itens');
for (const id of Object.keys(ICONES)) await gravar(svgIcone(id), join(destino, `${id}.webp`), 192);
console.log(`${Object.keys(ICONES).length} ícones em ${destino}`);
