/** Gera os retratos dos adversários em public/retratos/ (npm run cartas gera também). */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { IDS_RETRATO, svgRetrato } from './retratos';

const destino = join(dirname(fileURLToPath(import.meta.url)), '../../public/retratos');
mkdirSync(destino, { recursive: true });
for (const id of IDS_RETRATO) writeFileSync(join(destino, `${id}.svg`), svgRetrato(id));
console.log(`${IDS_RETRATO.length} retratos em ${destino}`);
