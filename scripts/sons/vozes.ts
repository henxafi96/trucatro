/**
 * Corta, limpa e iguala as gravações dos cantos (`npm run vozes`; precisa do ffmpeg).
 * Cada pessoa é um arquivo em `gravacoes/` e uma lista de cortes aqui; sai em `public/vozes/`.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import type { NomeVoz } from '../../src/jogo/som';
import { pasta } from '../gravura/base';
import { TAXA } from './sintese';

interface Gravacao {
  arquivo: string;
  /** Um trecho sem fala, para o filtro aprender o ruído do lugar. */
  ruido: [de: number, ate: number];
  /** Onde está cada grito, em segundos. Mais de um: o jogo reveza. */
  cortes: Record<NomeVoz, [de: number, ate: number][]>;
}

const GRAVACOES: Gravacao[] = [
  {
    arquivo: 'voz-1.m4a',
    ruido: [1.35, 2.85],
    cortes: {
      truco: [[0.27, 1.05]],
      retruco: [[4.44, 5.42]],
      vale_quatro: [[7.25, 8.2]],
      quis: [[10.68, 11.42]],
      nao_quis: [[12.18, 13.0]],
      envido: [[14.98, 15.9]],
      real_envido: [[16.42, 17.68]],
      falta_envido: [[18.68, 19.98]],
      flor: [[20.86, 21.42], [21.44, 21.98]],
      contraflor: [[22.42, 23.26]],
      contraflor_resto: [[23.78, 25.56]],
    },
  },
  {
    arquivo: 'voz-2.m4a',
    ruido: [6.5, 8],
    cortes: {
      truco: [[1.46, 2.34]],
      retruco: [[3.32, 4.26]],
      vale_quatro: [[5.47, 6.36]],
      quis: [[8.6, 9.3]],
      nao_quis: [[10.23, 11.34]],
      envido: [[13.03, 14.12]],
      real_envido: [[15.77, 16.86]],
      falta_envido: [[17.77, 18.83]],
      flor: [[20.24, 20.94]],
      contraflor: [[22.44, 23.44]],
      contraflor_resto: [[24.46, 26]],
    },
  },
];

/** Volume da fala (RMS dos trechos com voz), acima das batidas que tocam junto. */
const ALVO = 0.2;

const LIMPEZA = ['highpass=f=130', 'highpass=f=130', 'afftdn=nr=12:nf=-40', 'equalizer=f=300:t=q:w=1:g=-2', 'equalizer=f=2800:t=q:w=0.9:g=4', 'acompressor=threshold=-26dB:ratio=3:attack=4:release=90'].join(',');

/** A gravação limpa. O trecho de ruído vai repetido na frente, porque o filtro aprende antes de ouvir o primeiro grito. */
function limpar({ arquivo, ruido: [de, ate] }: Gravacao): Float32Array {
  const dura = ate - de;
  const filtro =
    `[0:a]aresample=${TAXA},asplit[a][b];[a]atrim=${de}:${ate},asetpts=N/SR/TB[r];[r][b]concat=n=2:v=0:a=1,` +
    `asendcmd=c='0.05 afftdn sn start\\; ${(dura - 0.1).toFixed(2)} afftdn sn stop',${LIMPEZA},atrim=start=${dura},asetpts=N/SR/TB`;
  const bruto = execFileSync('ffmpeg', ['-v', 'error', '-i', join(import.meta.dirname, 'gravacoes', arquivo), '-filter_complex', filtro, '-ac', '1', '-ar', String(TAXA), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(bruto.buffer.slice(bruto.byteOffset, bruto.byteOffset + bruto.byteLength));
}

function cortar(tudo: Float32Array, [de, ate]: [number, number]): Float32Array {
  const s = tudo.slice(Math.round(de * TAXA), Math.round(ate * TAXA));
  // Volume medido só onde há voz: as pausas não contam.
  const passo = Math.round(TAXA * 0.02);
  const blocos = Array.from({ length: Math.floor(s.length / passo) }, (_, i) => s.subarray(i * passo, (i + 1) * passo).reduce((t, v) => t + v * v, 0) / passo);
  const corte = Math.max(...blocos) * 0.03;
  const comVoz = blocos.filter((b) => b > corte);
  const ganho = ALVO / Math.sqrt(comVoz.reduce((t, b) => t + b, 0) / comVoz.length);
  const [entra, sai] = [TAXA * 0.025, TAXA * 0.12];
  return s.map((v, i) => Math.tanh(v * ganho * 1.1) * 0.95 * Math.min(1, i / entra, (s.length - i) / sai));
}

const destino = pasta('vozes');
GRAVACOES.forEach((g, n) => {
  const tudo = limpar(g);
  for (const [nome, cortes] of Object.entries(g.cortes)) {
    cortes.forEach((c, i) => {
      const s = cortar(tudo, c);
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(TAXA), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', join(destino, `${n + 1}-${nome}-${i}.mp3`)], { input: Buffer.from(s.buffer) });
    });
  }
});
console.log(`Vozes em ${destino}`);
