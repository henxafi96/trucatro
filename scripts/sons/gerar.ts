/** Gera os sons propostos em MP3: `npx tsx scripts/sons/gerar.ts <pasta> [estilo]` (precisa do ffmpeg). */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { COM_GRAVE, ESTILOS, MOMENTOS, VOLTA, VOLUME } from './estilos';
import { aparar, juntar, nivelar, paraCelular, type Som, TAXA } from './sintese';

const [pasta = 'sons', so] = process.argv.slice(2);
mkdirSync(pasta, { recursive: true });

/** Batidas que precisam passar por cima de todo o resto. */
const FORTES: string[] = ['manilha', 'truco', 'vale4'];

function gravar(s: Som, nome: string) {
  if (!s.every(Number.isFinite)) throw new Error(`${nome}: conta quebrada no som`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(TAXA), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', join(pasta, `${nome}.mp3`)], {
    input: Buffer.from(s.buffer, s.byteOffset, s.byteLength),
  });
}

for (const [id, e] of Object.entries(ESTILOS)) {
  if (so && so !== id) continue;
  for (const m of MOMENTOS) e[m]().forEach((s, i) => gravar(aparar(nivelar(COM_GRAVE.includes(m) ? paraCelular(s, id === 'cordas' ? 0.35 : FORTES.includes(m) ? 2.2 : 1) : s, VOLUME[m])), `${id}-${m}-${i}`));
  // Meio segundo repetido no fim, para a volta não ter emenda depois do MP3.
  const f = nivelar(e.fundo(), 0.6);
  gravar(juntar([[f, 0], [f.slice(0, TAXA / 2), VOLTA]]), `${id}-fundo-0`);
  console.log(id);
}
