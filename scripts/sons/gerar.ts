/** Gera os sons do jogo em public/sons/ (`npm run sons`; precisa do ffmpeg). */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { VOLTA_FUNDO } from '../../src/jogo/som';
import { pasta } from '../gravura/base';
import { COM_GRAVE, ESTILOS, MISTURA, type Momento, VOLUME } from './estilos';
import { aparar, juntar, nivelar, paraCelular, type Som, TAXA } from './sintese';

const destino = pasta('sons');
/** Batidas que precisam passar por cima de todo o resto. */
const FORTES: string[] = ['manilha', 'truco', 'vale4'];

function gravar(s: Som, nome: string) {
  if (!s.every(Number.isFinite)) throw new Error(`${nome}: conta quebrada no som`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(TAXA), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', join(destino, `${nome}.mp3`)], {
    input: Buffer.from(s.buffer, s.byteOffset, s.byteLength),
  });
}

for (const m of Object.keys(VOLUME) as Momento[]) {
  const estilo = MISTURA[m];
  ESTILOS[estilo][m]().forEach((s, i) => {
    const cheio = COM_GRAVE.includes(m) ? paraCelular(s, estilo === 'cordas' ? 0.35 : FORTES.includes(m) ? 2.2 : 1) : s;
    gravar(aparar(nivelar(cheio, VOLUME[m])), `${m}-${i}`);
  });
}
// Meio segundo repetido no fim, para a volta não ter emenda depois do MP3.
const f = nivelar(ESTILOS[MISTURA.fundo].fundo(), 0.6);
gravar(juntar([[f, 0], [f.slice(0, TAXA / 2), VOLTA_FUNDO]]), 'fundo-0');
console.log(`Sons em ${destino}`);
