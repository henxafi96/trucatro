/** Gera as caretas das falas prontas em public/caretas/ (npm run arte gera também). */
import { join } from 'node:path';
import { FALAS } from '../../src/versus/falas';
import { emLotes, gravar, pasta } from '../gravura/base';
import { svgCareta } from './caretas';

const destino = pasta('caretas');
await emLotes(FALAS.map(({ careta }) => () => gravar(svgCareta(careta), join(destino, `${careta}.webp`), 240)));
console.log(`${FALAS.length} caretas em ${destino}`);
