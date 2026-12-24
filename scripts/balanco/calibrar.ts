// Compara jeitos de cantar e aceitar para o jogador virtual, nas mesmas corridas.
// Rode com: npx tsx scripts/balanco/calibrar.ts [corridas] [semente inicial] [só estes, separados por vírgula]

import type { PerfilBot } from '../../src/ia/bot';
import { media, porcento, rodar, vencidas } from './rodar';

const JEITOS: Record<string, Partial<PerfilBot>> = {
  atual: {},
  'truco solto': { truco: 0.45 },
  'truco seguro': { truco: 0.75 },
  'aceita pouco': { aceita: 0.62 },
  'aceita muito': { aceita: 0.4 },
  'blefa muito': { blefe: 0.4 },
  'não blefa': { blefe: 0 },
  'envido solto': { envido: 0.35, blefeEnvido: 0.4 },
  'envido sempre': { envido: 0 },
  'envido seguro': { envido: 0.65, blefeEnvido: 0 },
  'aceita envido': { aceitaEnvido: 0.42 },
  'foge do envido': { aceitaEnvido: 0.68 },
  'falta solta': { faltaEnvido: 0.88 },
  'falta sempre': { faltaEnvido: 0.7 },
  'sem falta': { faltaEnvido: 1 },
  'retruca mais': { retruco: 0.62, valeQuatro: 0.72 },
  'retruca menos': { retruco: 0.88, valeQuatro: 0.95 },
};

async function main() {
  const n = Number(process.argv[2] ?? 60);
  const s0 = Number(process.argv[3] ?? 5000);
  const quais = process.argv[4]?.split(',') ?? Object.keys(JEITOS);
  const pedidos = quais.flatMap((q) => Array.from({ length: n }, (_, i) => ({ semente: s0 + i, perfil: JEITOS[q] })));
  const r = await rodar(pedidos);
  quais.forEach((q, k) => {
    const x = r.slice(k * n, (k + 1) * n);
    console.log(q.padEnd(16), 'vence a corrida', porcento(media(x.map((c) => Number(c.venceu)))), ' mesas vencidas', media(x.map(vencidas)).toFixed(1));
  });
}

if (!process.argv.includes('--trabalhador')) main();
