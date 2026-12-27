// Temporário: mede os amuletos em teste. npx tsx scripts/balanco/regras.ts <grupos.json> <saida.json> <corridas>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { type OpcoesJogador } from './jogador';
import { media, porcento, rodar, vencidas } from './rodar';

const [lista, arquivo, n = '100'] = process.argv.slice(2);
type G = { nome: string; o: Omit<OpcoesJogador, 'semente'> };
async function main() {
  const grupos: G[] = JSON.parse(readFileSync(lista!, 'utf8'));
  const feito: Record<string, unknown> = existsSync(arquivo!) ? JSON.parse(readFileSync(arquivo!, 'utf8')) : {};
  const comeco = Date.now();
  for (const g of grupos) {
    if (feito[g.nome]) continue;
    if (Date.now() - comeco > 520_000) break;
    const r = await rodar(Array.from({ length: Number(n) }, (_, i) => ({ ...g.o, semente: 1 + i })));
    const mesas = r.flatMap((c) => c.mesas);
    feito[g.nome] = {
      vence: media(r.map((c) => Number(c.venceu))),
      mesas: media(r.map(vencidas)),
      gloria: media(mesas.map((m) => m.gloria / Math.max(1, m.maos) / m.meta)),
      tentos: media(mesas.map((m) => m.tentos / Math.max(1, m.maos))),
      maos: media(mesas.map((m) => m.maos)),
      por: r.map((c) => Number(c.venceu)),
      mp: r.map(vencidas),
    };
    writeFileSync(arquivo!, JSON.stringify(feito));
    const x = feito[g.nome] as { vence: number; mesas: number; gloria: number; tentos: number };
    console.log(g.nome.padEnd(34), porcento(x.vence), x.mesas.toFixed(1), x.gloria.toFixed(3), x.tentos.toFixed(2), ((Date.now() - comeco) / 1000).toFixed(0) + 's');
  }
  console.log('faltam', grupos.filter((g) => !feito[g.nome]).length);
}
if (!process.argv.includes('--trabalhador')) main();
