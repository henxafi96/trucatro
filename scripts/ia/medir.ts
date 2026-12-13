// Mede o equilíbrio da IA: joga muitas mesas com um "jogador de mentira" no lugar do jogador
// e compara a IA antiga (bot-antigo.ts) com a nova. A meta de Glória é fixa (600, uma mesa de
// umas 6 mãos, como nos pagos do meio), sem amuletos.
// Rode com: npx tsx scripts/ia/medir.ts [mesas] [meta] [mediano|esperto]

import { Corrida, type IdChefe, type Mao, type TipoMesa, aleatorioComSemente } from '../../src/regras';
import { type Bot, botDaMesa, criarBot, PERFIS } from '../../src/ia/bot';
import * as antigo from './bot-antigo';

type Jogo = (m: Mao, r: () => number, ctx?: object) => ReturnType<Bot>;

const N = Number(process.argv[2] ?? 300);
const META = Number(process.argv[3] ?? 600);
const SO = process.argv[4];

const jogadores: Record<string, Jogo> = {
  'jogador mediano (Patrão antigo)': antigo.criarBot(antigo.PERFIS.patrao),
  'jogador esperto (Patrão novo)': criarBot(PERFIS.patrao),
};

const mesas: { nome: string; tipo: TipoMesa; chefe: IdChefe | null }[] = [
  { nome: 'Peão', tipo: 'peao', chefe: null },
  { nome: 'Capataz', tipo: 'capataz', chefe: null },
  { nome: 'Patrão (sem regra)', tipo: 'patrao', chefe: 'agiota' },
  { nome: 'Charlatão', tipo: 'patrao', chefe: 'charlatao' },
  { nome: 'Comadre', tipo: 'patrao', chefe: 'comadre' },
  { nome: 'Juiz de Paz', tipo: 'patrao', chefe: 'juiz_de_paz' },
  { nome: 'Lobisomem', tipo: 'patrao', chefe: 'lobisomem' },
  { nome: 'Bolicheiro', tipo: 'patrao', chefe: 'bolicheiro' },
  { nome: 'Tropeiro', tipo: 'patrao', chefe: 'tropeiro' },
  { nome: 'Mula sem Cabeça', tipo: 'patrao', chefe: 'mula_sem_cabeca' },
];

function medir(jogador: Jogo, adversario: Jogo, tipo: TipoMesa, chefe: IdChefe | null, semente: number) {
  const rnd = aleatorioComSemente(semente);
  let vitorias = 0;
  let maos = 0;
  let tentos = 0;
  let gloria = 0;
  let decisoes = 0;
  const t0 = performance.now();
  for (let n = 0; n < N; n++) {
    const c = new Corrida(rnd);
    c.mesaIndice = ['peao', 'capataz', 'patrao'].indexOf(tipo);
    if (chefe) c.chefes[0] = chefe;
    const mesa = c.iniciarMesa();
    (mesa as { metaGloria: number }).metaGloria = META;
    while (!mesa.resultado) {
      const m = mesa.novaMao();
      while (!m.terminada) {
        const ctx = {
          tentosFaltando: mesa.alvoAdversario - mesa.tentosAdversarioAoVivo,
          progressoDoJogador: mesa.gloria / mesa.metaGloria,
        };
        if (m.quemDecide === 1) decisoes++;
        m.aplicar(m.quemDecide === 0 ? jogador(m, rnd) : adversario(m, rnd, ctx));
      }
      mesa.encerrarMao();
    }
    if (mesa.resultado === 'vitoria') vitorias++;
    maos += mesa.historico.length;
    tentos += mesa.tentosAdversario;
    gloria += mesa.gloria;
  }
  return {
    vitoria: (100 * vitorias) / N,
    maos: maos / N,
    tentosPorMao: tentos / maos,
    gloriaPorMao: gloria / maos,
    msPorDecisao: (performance.now() - t0) / Math.max(1, decisoes),
  };
}

const f = (x: number, d = 1) => x.toFixed(d).padStart(6);
for (const [nomeJ, jogador] of Object.entries(jogadores)) {
  if (SO && !nomeJ.includes(SO)) continue;
  console.log(`\n== ${nomeJ} ==`);
  console.log('mesa                 | vitória do jogador  | tentos/mão adv.  | Glória/mão jog.  | ms/decisão');
  console.log('                     |  antiga    nova     |  antiga   nova   |  antiga   nova   |');
  for (const [i, m] of mesas.entries()) {
    const velho = medir(jogador, antigo.botDaMesa(m.tipo, m.chefe), m.tipo, m.chefe, 1000 + i);
    const novo = medir(jogador, botDaMesa(m.tipo, m.chefe), m.tipo, m.chefe, 1000 + i);
    console.log(
      `${m.nome.padEnd(21)}| ${f(velho.vitoria)}%  ${f(novo.vitoria)}%   | ${f(velho.tentosPorMao, 2)}  ${f(novo.tentosPorMao, 2)}  | ${f(velho.gloriaPorMao, 0)}  ${f(novo.gloriaPorMao, 0)}   | ${f(novo.msPorDecisao, 2)}`,
    );
  }
}
