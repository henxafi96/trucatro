/** Gera os retratos dos adversários em public/retratos/ (npm run arte gera também). */
import { join } from 'node:path';
import { emLotes, gravar, pasta } from '../gravura/base';
import { IDS_RETRATO, svgRetrato } from './retratos';

const destino = pasta('retratos');
await emLotes(IDS_RETRATO.map((id) => () => gravar(svgRetrato(id), join(destino, `${id}.webp`), 360)));
console.log(`${IDS_RETRATO.length} retratos em ${destino}`);
