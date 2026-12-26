// Mede a força de cada chefe: joga corridas inteiras e, ao chegar na mesa do chefe dos pagos
// assombrados, ensaia a mesma mesa (mesmo baralho, amuletos e pila) contra cada um deles.
// Rode com: npx tsx scripts/balanco/chefes.ts <corridas> [semente inicial] [chefes separados por vírgula]

import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { ASSOMBRACOES, CHEFES, Corrida, type IdChefe, PAGOS_ASSOMBRADOS, aleatorioComSemente } from '../../src/regras';
import { Jogador, type MesaJogada } from './jogador';
import { media } from './rodar';

/** `null` é a mesa do Patrão sem regra nenhuma, para comparar. */
type Chefe = IdChefe | null;
/** Quantas vezes cada mesa é ensaiada contra cada chefe. */
const REPETICOES = 5;
interface Pedido {
  semente: number;
  casual: boolean;
  chefes: Chefe[];
}
interface Ensaio {
  /** Do ensaio: a mesma para todos os chefes na mesma mesa. */
  semente: number;
  casual: boolean;
  chefe: Chefe;
  mesa: MesaJogada;
}

function ensaiar(p: Pedido): Ensaio[] {
  const ensaios: Ensaio[] = [];
  new Jogador(p).jogar((j) => {
    const { c } = j;
    if (c.mesaIndice !== 2 || !PAGOS_ASSOMBRADOS.includes(c.pago)) return;
    for (const chefe of p.chefes) for (let vez = 0; vez < REPETICOES; vez++) {
      const semente = (p.semente * 100 + c.pago) * 10 + vez;
      const copia = Corrida.deDados(c.paraDados(), aleatorioComSemente(semente));
      copia.chefes[c.pago - 1] = chefe as IdChefe;
      const outro = new Jogador({ semente, casual: p.casual }, copia);
      outro.vistas = [...j.vistas];
      outro.jogarMesa();
      ensaios.push({ semente, casual: p.casual, chefe, mesa: outro.mesas[0]! });
    }
  });
  return ensaios;
}

if (process.argv.includes('--ensaio')) {
  process.on('message', (p: Pedido) => process.send!(ensaiar(p)));
} else {
  const [n = '100', s0 = '1', lista] = process.argv.slice(2);
  const chefes: Chefe[] = [null, ...((lista?.split(',') as IdChefe[] | undefined) ?? ASSOMBRACOES)];
  const pedidos = [false, true].flatMap((casual) => Array.from({ length: Number(n) }, (_, i): Pedido => ({ semente: Number(s0) + i, casual, chefes })));
  const ensaios: Ensaio[] = [];
  let proximo = 0;
  const trabalhador = () =>
    new Promise<void>((ok, erro) => {
      const filho = fork(fileURLToPath(import.meta.url), ['--ensaio']);
      const mandar = () => void (proximo < pedidos.length ? filho.send(pedidos[proximo++]!) : filho.disconnect());
      filho.on('message', (r: Ensaio[]) => {
        ensaios.push(...r);
        mandar();
      });
      filho.on('error', erro);
      filho.on('exit', (codigo) => (codigo ? erro(new Error(`Um processo parou com código ${codigo}.`)) : ok()));
      mandar();
    });
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), pedidos.length) }, trabalhador));

  for (const casual of [false, true]) {
    for (const pago of PAGOS_ASSOMBRADOS) {
      const daqui = ensaios.filter((e) => e.casual === casual && e.mesa.pago === pago);
      const perdeSemRegra = new Map(daqui.filter((e) => !e.chefe).map((e) => [e.semente, Number(!e.mesa.venceu)]));
      console.log(`\nJogador ${casual ? 'casual' : 'bom'}, pago ${pago} (${perdeSemRegra.size} ensaios por chefe)`);
      const linhas = chefes.map((chefe) => {
        const es = daqui.filter((e) => e.chefe === chefe);
        const perde = media(es.map((e) => Number(!e.mesa.venceu)));
        // Diferença pareada: a mesma corrida com e sem a regra do chefe.
        const d = es.map((e) => Number(!e.mesa.venceu) - perdeSemRegra.get(e.semente)!);
        // As repetições da mesma mesa não são independentes: o erro sai da média de cada mesa.
        const porMesa = new Map<number, number[]>();
        es.forEach((e, i) => {
          const mesa = Math.floor(e.semente / 10);
          porMesa.set(mesa, [...(porMesa.get(mesa) ?? []), d[i]!]);
        });
        const ms = [...porMesa.values()].map(media);
        const erro = Math.sqrt(media(ms.map((x) => (x - media(ms)) ** 2)) / Math.max(1, ms.length));
        const texto = `${(chefe ? CHEFES[chefe].nome : 'Sem regra').padEnd(26)} perde ${(100 * perde).toFixed(1).padStart(5)}%  a mais ${(100 * media(d)).toFixed(1).padStart(5)} ±${(100 * erro).toFixed(1)}  mãos ${media(es.map((e) => e.mesa.maos)).toFixed(1)}  tentos dele ${media(es.map((e) => e.mesa.tentos)).toFixed(1)}`;
        return { perde, texto };
      });
      linhas.sort((a, b) => b.perde - a.perde).forEach((l) => console.log(l.texto));
    }
  }
}
