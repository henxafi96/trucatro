/** Gera os retratos dos adversários em public/retratos/ (npm run cartas gera também). */
import { join } from 'node:path';
import { gravar, pasta } from '../gravura/base';
import { IDS_RETRATO, svgRetrato } from './retratos';

const destino = pasta('retratos');
for (const id of IDS_RETRATO) await gravar(svgRetrato(id), join(destino, `${id}.webp`), 360);
console.log(`${IDS_RETRATO.length} retratos em ${destino}`);
