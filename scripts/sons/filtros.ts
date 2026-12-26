/**
 * As vozes que saem de outra gravação: as de homem, provisórias enquanto não chega uma gravada, e a de cada assombração.
 * `filtro` é um trecho de `-filter_complex` do ffmpeg, da entrada `[v]` à saída, já com folga no fim para os ecos.
 * `ondula` faz a voz tremer antes do filtro (o `vibrato` do ffmpeg estraga o som depois de mudar o tom).
 */
import type { Voz } from '../../src/jogo/som';
import { TAXA } from './sintese';

export type Gravada = '1' | '2' | '3';
type Criada = Exclude<Voz, Gravada>;

/** Muda o tom como fita em outra velocidade, sem mudar a duração: criança acima de 1, homem perto de 0.72, bicho abaixo. */
const tom = (t: number) => `asetrate=${Math.round(TAXA * t)},aresample=${TAXA},atempo=${(1 / t).toFixed(4)}`;

/** Várias cópias da mesma fala, cada uma com seu filtro, atraso (ms) e volume. */
function coro(copias: [filtro: string, atraso: number, volume: number][], depois: string): string {
  const n = copias.length;
  return (
    `[v]asplit=${n}${copias.map((_, i) => `[a${i}]`).join('')};` +
    copias.map(([f, ms, v], i) => `[a${i}]${f},adelay=${ms}:all=1,volume=${v}[b${i}];`).join('') +
    `${copias.map((_, i) => `[b${i}]`).join('')}amix=inputs=${n}:normalize=0,${depois}`
  );
}

export const CRIADAS: Record<Criada, { de: Gravada; ondula?: { vezes: number; ms: number }; filtro: string }> = {
  masculina: { de: '2', filtro: `[v]${tom(0.74)}` },
  homem: { de: '1', filtro: `[v]${tom(0.73)}` },
  // Cobra de fogo: rouco, com a chama tremendo por cima.
  boitata: { de: '1', filtro: `[v]${tom(0.8)},asoftclip=type=atan:threshold=0.5,flanger=delay=3:depth=3:speed=3:regen=30,tremolo=f=15:d=0.35,treble=g=5,aecho=0.9:0.5:60:0.18` },
  // Encantada: duas vozes quase juntas e um brilho em volta.
  teiniagua: { de: '3', filtro: coro([['anull', 0, 1], [tom(1.5), 20, 0.2], [tom(0.99), 18, 0.5]], 'aecho=0.9:0.5:130|260:0.25|0.14') },
  // Bicho grande: bem grave e rosnado.
  lobisomem: { de: '1', filtro: coro([[tom(0.62), 0, 1], [tom(0.5), 8, 0.35]], 'tremolo=f=26:d=0.35,asoftclip=type=atan:threshold=0.45,treble=g=6') },
  // Voz que sai de um pescoço de fogo: metálica e relinchada.
  mula_sem_cabeca: { de: '3', ondula: { vezes: 10, ms: 0.45 }, filtro: `[v]${tom(0.8)},asoftclip=type=atan:threshold=0.45,flanger=delay=2:depth=2:speed=5:regen=45,aecho=0.9:0.4:45:0.2` },
  // Longe, na neblina da serra.
  noiva_da_serra: { de: '3', ondula: { vezes: 4.5, ms: 0.7 }, filtro: `[v]${tom(0.95)},highpass=f=320,aecho=0.9:0.5:150|320:0.25|0.14` },
  // Um homem falando do fundo de uma canhada.
  fantasma_tropeiro: { de: '1', filtro: `[v]${tom(0.7)},highpass=f=170,lowpass=f=3800,aecho=0.9:0.5:210|420:0.22|0.12` },
  // Muitos falando juntos, quase no mesmo tempo.
  baile_dos_enforcados: { de: '1', filtro: coro([[tom(0.72), 0, 1], [tom(0.85), 18, 0.4], ['anull', 30, 0.3], [tom(1.2), 45, 0.15]], 'highpass=f=150,aecho=0.9:0.5:140:0.22') },
  // Debaixo d'água.
  mae_dagua: { de: '3', ondula: { vezes: 6, ms: 1 }, filtro: `[v]${tom(0.97)},lowpass=f=2200,flanger=delay=4:depth=4:speed=1.5:regen=25,aecho=0.9:0.5:90|180:0.28|0.15` },
  // A porca na frente e os leitões atrás, repetindo.
  porca_dos_sete_leitoes: { de: '1', filtro: coro([[tom(0.76), 0, 1], [tom(1.8), 170, 0.2], [tom(2), 240, 0.16], [tom(1.6), 310, 0.14]], 'asoftclip=type=atan:threshold=0.6') },
};
