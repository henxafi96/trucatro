/**
 * Gera as frentes e o verso das cartas em public/cartas/ (npx tsx scripts/cartas/gerar.ts).
 * Cada uma sai em três larguras, porque o navegador não reduz bem um traço tão fino.
 */
import { join } from 'node:path';
import { emLotes, gravar, pasta } from '../gravura/base';
import { svgCarta, svgVerso } from './carta';
import type { Naipe } from './naipes';

const destino = pasta('cartas');
const NAIPES: Naipe[] = ['espadas', 'paus', 'copas', 'ouros'];
/** O 0 é a carta com o número escondido (Teiniaguá). */
const NUMEROS = [0, 1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
const TAMANHOS = { g: 400, m: 200, p: 100 };

const artes: [string, string][] = [['verso', svgVerso()]];
for (const s of NAIPES) for (const n of NUMEROS) artes.push([`${s}-${n}`, svgCarta(n, s)]);
await emLotes(artes.flatMap(([nome, svg]) => Object.entries(TAMANHOS).map(([t, larg]) => () => gravar(svg, join(destino, `${nome}-${t}.webp`), larg))));
console.log(`${artes.length} cartas em ${destino}`);
