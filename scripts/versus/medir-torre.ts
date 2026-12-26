// Mede a dificuldade da torre do versus: cada adversário contra dois jogadores virtuais,
// um bom e um mediano, em partidas de truco normal até 12 tentos.
// No fim, a chance de completar uma subida.
// Rode com: npm run medir-torre -- [partidas por confronto] [primeiro] [último]

import { type Bot, PERFIS, type PerfilBot, criarBot } from '../../src/ia/bot';
import { TORRE, botDoLutador } from '../../src/ia/torre';
import { type Jogador, Partida, aleatorioComSemente } from '../../src/regras';
import { ANDARES_COM_FICHA, FICHAS_INICIAIS } from '../../src/versus/torneio';

const N = Number(process.argv[2] ?? 300);
const DE = Number(process.argv[3] ?? 1);
const ATE = Number(process.argv[4] ?? TORRE.length);

/** Joga na medida, blefa e conta as cartas, mas não é perfeito. */
const BOM: PerfilBot = { leitura: 10, distracao: 0.1, truco: 0.62, retruco: 0.75, valeQuatro: 0.85, aceita: 0.4, blefe: 0.15, desconfianca: 0.5, malicia: 0.1, envido: 0.6, aceitaEnvido: 0.5, realEnvido: 0.82, faltaEnvido: 0.92, blefeEnvido: 0.05 };

const JOGADORES: [string, Bot][] = [['bom', criarBot(BOM)], ['mediano', criarBot(PERFIS.capataz)]];

function vitorias(jogador: Bot, adversario: Bot, semente: number): { v: number; maos: number } {
  const rnd = aleatorioComSemente(semente);
  let v = 0;
  let maos = 0;
  for (let i = 0; i < N; i++) {
    const p = new Partida({ alvo: 12, primeiroMao: (i % 2) as Jogador, aleatorio: rnd });
    while (!p.terminada) {
      const m = p.novaMao();
      maos++;
      while (!m.terminada) {
        const j = m.quemDecide;
        const o = j === 0 ? 1 : 0;
        const ctx = { tentosFaltando: p.alvo - p.placar[j] - m.pontos[j], progressoDoJogador: (p.placar[o] + m.pontos[o]) / p.alvo };
        m.aplicar((j === 0 ? jogador : adversario)(m, rnd, ctx));
      }
      p.encerrarMao();
    }
    if (p.vencedor === 0) v++;
  }
  return { v: (100 * v) / N, maos: maos / N };
}

const chances: number[][] = JOGADORES.map(() => []);

TORRE.forEach((l, i) => {
  if (i + 1 < DE || i + 1 > ATE) return;
  const r = JOGADORES.map(([nome, bot]) => ({ nome, ...vitorias(bot, botDoLutador(l), 500 + i) }));
  r.forEach((x, k) => chances[k]!.push(x.v / 100));
  console.log(`${String(i + 1).padStart(2)} ${l.nome.padEnd(16)} ${r.map((x) => `${x.nome} vence ${x.v.toFixed(0)}%`).join('   ')}   mãos por partida ${r[0]!.maos.toFixed(1)}`);
});

/** Chance de completar uma subida, com a regra das fichas de `src/versus/torneio.ts`. */
function chanceDeCompletar(p: number[], andar: number, fichas: number, ganha: readonly number[]): number {
  if (andar === p.length) return 1;
  const v = p[andar]!;
  const vence = v * chanceDeCompletar(p, andar + 1, fichas + (ganha.includes(andar) ? 1 : 0), ganha);
  return fichas ? vence + (1 - v) * chanceDeCompletar(p, andar, fichas - 1, ganha) : vence;
}

if (DE === 1 && ATE === TORRE.length) {
  JOGADORES.forEach(([nome], k) => {
    const comFichas = chanceDeCompletar(chances[k]!, 0, FICHAS_INICIAIS, ANDARES_COM_FICHA);
    const semFichas = chanceDeCompletar(chances[k]!, 0, 0, []);
    console.log(`Jogador ${nome} completa ${(100 * comFichas).toFixed(1)}% das subidas (sem fichas seriam ${(100 * semFichas).toFixed(2)}%)`);
  });
}
