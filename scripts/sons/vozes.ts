/**
 * Corta, limpa e iguala as gravações dos cantos (`npm run vozes`; precisa do ffmpeg).
 * Cada gravação é um arquivo em `gravacoes/` e uma lista de cortes aqui; sai em `public/vozes/`.
 * As vozes criadas com filtro (`filtros.ts`) partem desses cortes.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { GRITOS, type NomeVoz, type Voz } from '../../src/jogo/som';
import { pasta } from '../gravura/base';
import { CRIADAS } from './filtros';
import { TAXA } from './sintese';

interface Gravacao {
  voz: Voz;
  arquivo: string;
  /** Um trecho sem fala, para o filtro aprender o ruído do lugar. */
  ruido: [de: number, ate: number];
  /** Voz grave: o filtro que tira o ronco corta mais embaixo. */
  homem?: boolean;
  /** Onde está cada grito, em segundos. Mais de um: o jogo reveza. */
  cortes: Partial<Record<NomeVoz, [de: number, ate: number][]>>;
}

const GRAVACOES: Gravacao[] = [
  {
    voz: '1',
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
    voz: '2',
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
  {
    voz: '2',
    arquivo: 'voz-2-baralho.m4a',
    ruido: [1.1, 1.36],
    cortes: { baralho: [[0.26, 1.04]] },
  },
  {
    voz: '3',
    arquivo: 'voz-3.m4a',
    ruido: [2.2, 3.2],
    cortes: {
      truco: [[0.03, 0.98]],
      retruco: [[1.24, 2.02]],
      vale_quatro: [[3.38, 4.1]],
      quis: [[5.42, 6]],
      nao_quis: [[7.4, 8.1]],
      envido: [[9.66, 10.68]],
      real_envido: [[11.95, 12.74]],
      falta_envido: [[14.1, 15.26]],
      flor: [[17.05, 17.58]],
      contraflor: [[18.8, 19.8]],
      contraflor_resto: [[21.2, 22.34]],
    },
  },
  {
    voz: '3',
    arquivo: 'voz-3-baralho.m4a',
    ruido: [0.08, 0.38],
    cortes: { baralho: [[0.4, 1.34]] },
  },
  {
    voz: '4',
    arquivo: 'voz-4.m4a',
    ruido: [1, 3],
    cortes: {
      truco: [[3.92, 4.62]],
      retruco: [[5.94, 6.72]],
      vale_quatro: [[7.96, 8.82]],
      quis: [[10.84, 11.4]],
      nao_quis: [[12.82, 13.58]],
      envido: [[15.4, 16.12]],
      real_envido: [[17.54, 18.52]],
      falta_envido: [[20.02, 20.88]],
      flor: [[22.64, 23.28]],
      contraflor: [[25.04, 26]],
      contraflor_resto: [[27.76, 29.56]],
    },
  },
  {
    voz: '4',
    arquivo: 'voz-4-baralho.m4a',
    ruido: [2.2, 2.9],
    cortes: { baralho: [[0.62, 1.85], [3.08, 4.3]] },
  },
  {
    voz: '5',
    arquivo: 'voz-5.m4a',
    ruido: [4, 6],
    homem: true,
    cortes: {
      truco: [[2.02, 3.56]],
      retruco: [[6.28, 7.12]],
      vale_quatro: [[9.82, 11.12]],
      quis: [[13.34, 13.88]],
      nao_quis: [[15.4, 16.7]],
      envido: [[19.02, 19.86]],
      real_envido: [[22.26, 23.18]],
      falta_envido: [[25.8, 27.36]],
      flor: [[30.92, 31.5]],
      contraflor: [[34.16, 35.34]],
      contraflor_resto: [[38, 39.7]],
      baralho: [[42.68, 43.52]],
    },
  },
];

/** Volume da fala (RMS dos trechos com voz), acima das batidas que tocam junto. */
const ALVO = 0.2;

/** Tira o ronco do microfone; a voz de homem começa mais embaixo. */
const semRonco = (homem?: boolean) => `highpass=f=${homem ? 70 : 130}`;
const LIMPEZA = ['afftdn=nr=12:nf=-40', 'equalizer=f=300:t=q:w=1:g=-2', 'equalizer=f=2800:t=q:w=0.9:g=4', 'acompressor=threshold=-26dB:ratio=3:attack=4:release=90'].join(',');

/** A gravação limpa. O trecho de ruído vai repetido na frente, porque o filtro aprende antes de ouvir o primeiro grito. */
function limpar({ arquivo, homem, ruido: [de, ate] }: Gravacao): Float32Array {
  const dura = ate - de;
  const filtro =
    `[0:a]aresample=${TAXA},asplit[a][b];[a]atrim=${de}:${ate},asetpts=N/SR/TB[r];[r][b]concat=n=2:v=0:a=1,` +
    `asendcmd=c='0.02 afftdn sn start\\; ${(dura - 0.05).toFixed(2)} afftdn sn stop',${semRonco(homem)},${semRonco(homem)},${LIMPEZA},atrim=start=${dura},asetpts=N/SR/TB`;
  const bruto = execFileSync('ffmpeg', ['-v', 'error', '-i', join(import.meta.dirname, 'gravacoes', arquivo), '-filter_complex', filtro, '-ac', '1', '-ar', String(TAXA), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(bruto.buffer.slice(bruto.byteOffset, bruto.byteOffset + bruto.byteLength));
}

/** Leva a fala ao volume combinado e amacia o começo e o fim. */
function igualar(s: Float32Array): Float32Array {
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
const cru = ['-f', 'f32le', '-ar', String(TAXA), '-ac', '1'];

/** Passa um som pelo ffmpeg e devolve o que saiu. */
function passar(s: Float32Array, saida: string[]): Buffer {
  return execFileSync('ffmpeg', ['-v', 'error', '-y', ...cru, '-i', '-', ...saida], { input: Buffer.from(s.buffer, s.byteOffset, s.byteLength), maxBuffer: 1 << 28 });
}
const emFloats = (b: Buffer) => new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
const gravar = (s: Float32Array, nome: string, taxa: string) => passar(s, ['-c:a', 'libmp3lame', '-b:a', taxa, join(destino, `${nome}.mp3`)]);

const prontos = new Map<string, Float32Array>();
for (const g of GRAVACOES) {
  const tudo = limpar(g);
  for (const [nome, cortes] of Object.entries(g.cortes)) {
    cortes.forEach(([de, ate], i) => {
      const s = igualar(tudo.slice(Math.round(de * TAXA), Math.round(ate * TAXA)));
      prontos.set(`${g.voz}-${nome}-${i}`, s);
      gravar(s, `${g.voz}-${nome}-${i}`, '96k');
    });
  }
}
/** Balança o tom da voz: lê o som com um atraso que vai e volta `vezes` por segundo. */
function ondular(s: Float32Array, { vezes, ms }: { vezes: number; ms: number }): Float32Array {
  const fundo = (ms / 1000) * TAXA;
  return s.map((_, i) => {
    const de = Math.max(0, i - fundo * (1 + Math.sin((2 * Math.PI * vezes * i) / TAXA)));
    const base = Math.floor(de);
    return s[base]! + ((s[base + 1] ?? 0) - s[base]!) * (de - base);
  });
}

for (const [voz, { de, ondula, filtro }] of Object.entries(CRIADAS)) {
  for (const grito of GRITOS) {
    // Quem não gravou este grito pega emprestado o da voz 2.
    const fala = prontos.get(`${de}-${grito}-0`) ?? prontos.get(`2-${grito}-0`)!;
    const sobra = voz === 'homem' ? 0.05 : 0.6;
    const s = passar(ondula ? ondular(fala, ondula) : fala, ['-filter_complex', `[0:a]apad=pad_dur=${sobra}[v];${filtro}`, ...cru, '-']);
    gravar(igualar(emFloats(s)), `${voz}-${grito}-0`, '64k');
  }
}
console.log(`Vozes em ${destino}`);
