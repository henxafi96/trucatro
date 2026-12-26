// Roda muitas corridas em paralelo (um processo por núcleo). Usado pelos outros scripts da pasta.

import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { type CorridaJogada, type OpcoesJogador, jogarCorrida } from './jogador';

/** Joga todas as corridas pedidas e devolve os resultados na mesma ordem. */
export function rodar(pedidos: readonly OpcoesJogador[]): Promise<CorridaJogada[]> {
  const saida = new Array<CorridaJogada>(pedidos.length);
  let proximo = 0;
  const trabalhador = () =>
    new Promise<void>((ok, erro) => {
      const filho = fork(fileURLToPath(import.meta.url), ['--trabalhador']);
      const mandar = () => {
        if (proximo >= pedidos.length) return void filho.disconnect();
        const i = proximo++;
        filho.send({ i, pedido: pedidos[i] });
      };
      filho.on('message', (m: { i: number; corrida: CorridaJogada }) => {
        saida[m.i] = m.corrida;
        mandar();
      });
      filho.on('error', erro);
      filho.on('exit', (codigo) => (codigo ? erro(new Error(`Um processo parou com código ${codigo}.`)) : ok()));
      mandar();
    });
  const n = Math.min(availableParallelism(), pedidos.length);
  return Promise.all(Array.from({ length: n }, trabalhador)).then(() => saida);
}

if (process.argv.includes('--trabalhador')) {
  process.on('message', ({ i, pedido }: { i: number; pedido: OpcoesJogador }) => {
    try {
      process.send!({ i, corrida: jogarCorrida(pedido) });
    } catch (e) {
      console.error('FALHOU', JSON.stringify(pedido), (e as Error).message);
      throw e;
    }
  });
}

export const media = (xs: readonly number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
export const vencidas = (c: CorridaJogada) => c.mesas.filter((m) => m.venceu).length;
export const porcento = (x: number) => `${(100 * x).toFixed(0)}%`.padStart(4);
