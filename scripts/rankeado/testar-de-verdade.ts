// Joga uma partida inteira contra o servidor que está no ar e tenta trapacear nela.
// Cria duas contas de teste ("Teste A" e "Teste B"), que depois precisam ser apagadas do banco.
// Rode com: NODE_USE_ENV_PROXY=1 npx tsx scripts/rankeado/testar-de-verdade.ts
import { pedir, ErroDoServidor } from '../../src/jogo/servidor';
import type { VistaDaPartida } from '../../src/rankeado/vista';

const ok = (certo: boolean, oQue: string, extra = '') => {
  console.log(`${certo ? 'ok ' : 'FALHOU'} ${oQue} ${extra}`);
  if (!certo) process.exitCode = 1;
};
const recusa = async (oQue: string, op: string, dados: object, codigo: string) => {
  const r = await pedir(op, dados as Record<string, unknown>).then(() => 'aceitou', (e: ErroDoServidor) => e.codigo);
  ok(r === codigo, oQue, `(${r})`);
};
const ver = async (chave: string, partida: string) => (await pedir<{ vista: VistaDaPartida }>('ver', { chave, partida })).vista;
const conta = async (nome: string) => (await pedir<{ chave: string }>('criar_conta', { nome, retrato: 'peao', elo: 9999 })).chave;

const [a, b, c] = [await conta('Teste A'), await conta('Teste B'), await conta('Teste C')];
const { codigo } = await pedir<{ codigo: string }>('abrir_sala', { chave: a });
const { partida } = await pedir<{ partida: string }>('entrar_na_sala', { chave: b, codigo });
const chaves = [a, b];
await ver(a, partida);
await ver(b, partida);

const tempos: number[] = [];
const cronometrar = async <T>(f: () => Promise<T>) => {
  const t = performance.now();
  const r = await f();
  tempos.push(performance.now() - t);
  return r;
};
let [va, vb] = [await ver(a, partida), await ver(b, partida)];
await recusa('terceiro não vê a partida', 'ver', { chave: c, partida }, 'partida');
await recusa('terceiro não joga', 'jogar', { chave: c, partida, versao: va.versao, acao: { tipo: 'cantar', canto: 'truco' } }, 'partida');
await recusa('chave inventada não entra', 'eu', { chave: 'A'.repeat(20) }, 'conta');
const [vez, fora] = va.maos[0]!.quemDecide === va.eu ? [0, 1] : [1, 0];
const [daVez, deFora] = vez === 0 ? [va, vb] : [vb, va];
await recusa('jogar fora da vez', 'jogar', { chave: chaves[fora], partida, versao: deFora.versao, acao: { tipo: 'jogar', carta: deFora.maos[0]!.minhas[0] } }, 'lance');
await recusa('jogar a carta do outro', 'jogar', { chave: chaves[vez], partida, versao: daVez.versao, acao: { tipo: 'jogar', carta: deFora.maos[0]!.minhas[0] } }, 'lance');
await recusa('inventar um lance', 'jogar', { chave: chaves[vez], partida, versao: daVez.versao, acao: { tipo: 'ganhar', pontos: 12 } }, 'lance');

ok((await pedir<{ ok: boolean }>('falar', { chave: a, partida, i: 0 })).ok, 'fala pronta repassada');
await recusa('texto livre no lugar da fala', 'falar', { chave: a, partida, i: 'oi' }, 'pedido');
await recusa('terceiro não fala na partida', 'falar', { chave: c, partida, i: 0 }, 'partida');

let vazou = false;
let lances = 0;
let repetiu = true;
for (;;) {
  [va, vb] = await Promise.all([ver(a, partida), ver(b, partida)]);
  if (va.fim) break;
  for (const [eu, outro] of [[va, vb], [vb, va]] as const) {
    for (const c1 of outro.maos.at(-1)!.minhas) if (JSON.stringify(eu.maos.at(-1)).includes(JSON.stringify(c1))) vazou = true;
  }
  const i = va.maos.at(-1)!.quemDecide === va.eu ? 0 : 1;
  const v = i === 0 ? va : vb;
  const acoes = v.maos.at(-1)!.acoes.filter((x) => x.tipo !== 'ir_ao_baralho' && !(x.tipo === 'cantar' && /falta|resto/.test(x.canto)));
  const acao = acoes[Math.floor(Math.random() * acoes.length)]!;
  const lance = { chave: chaves[i], partida, versao: v.versao, acao };
  const r = await cronometrar(() => pedir<{ vista: VistaDaPartida }>('jogar', lance));
  if (lances++ === 2) repetiu = (await pedir<{ vista: VistaDaPartida }>('jogar', lance)).vista.versao !== r.vista.versao;
}
ok(!vazou, 'nenhuma carta escondida chegou ao outro');
ok(!repetiu, 'lance repetido não joga duas vezes');
ok(va.fim!.motivo === 'placar' && va.fim!.delta === -vb.fim!.delta && Math.abs(va.fim!.delta) === 16, 'fim pelo placar com elo certo', `(${va.fim!.elo} e ${vb.fim!.elo}, ${lances} lances)`);
const f = await pedir<{ elo: number; jogos: number }>('eu', { chave: a });
ok(f.elo === va.fim!.elo && f.jogos === 1, 'elo guardado na conta');
tempos.sort((x, y) => x - y);
console.log(`demora de um lance: metade abaixo de ${Math.round(tempos[tempos.length >> 1]!)} ms, pior ${Math.round(tempos.at(-1)!)} ms`);
