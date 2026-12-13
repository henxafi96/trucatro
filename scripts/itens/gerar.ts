/** Gera os ícones de amuletos, causos e benzedura em public/itens/ (npm run cartas gera também). */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ICONES, svgIcone } from './icones';

const destino = join(dirname(fileURLToPath(import.meta.url)), '../../public/itens');
mkdirSync(destino, { recursive: true });
for (const id of Object.keys(ICONES)) writeFileSync(join(destino, `${id}.svg`), svgIcone(id));
console.log(`${Object.keys(ICONES).length} ícones em ${destino}`);
