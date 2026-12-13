/**
 * Gera as frentes das cartas em public/cartas/ (npx tsx scripts/cartas/gerar.ts).
 * Rode de novo depois de mexer nos desenhos.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { svgCarta } from './carta';
import type { Naipe } from './naipes';

const destino = join(dirname(fileURLToPath(import.meta.url)), '../../public/cartas');
mkdirSync(destino, { recursive: true });
const NAIPES: Naipe[] = ['espadas', 'paus', 'copas', 'ouros'];
const NUMEROS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
let n = 0;
for (const s of NAIPES) {
  for (const num of NUMEROS) {
    writeFileSync(join(destino, `${s}-${num}.svg`), svgCarta(num, s));
    n++;
  }
}
console.log(`${n} cartas em ${destino}`);
