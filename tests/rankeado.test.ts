import { describe, expect, it } from 'vitest';
import { botAleatorio } from '../src/ia/bot';
import { BancoNaMemoria } from '../src/rankeado/banco-memoria';
import { pontosEmJogo } from '../src/rankeado/elo';
import { PartidaDoServidor } from '../src/rankeado/partida-servidor';
import { type Aviso, PRAZO_CHEGADA, PRAZO_VEZ, Servidor } from '../src/rankeado/servidor';
import { LutaContada, type VistaDaPartida } from '../src/rankeado/vista';
import { type Acao, type Mao, aleatorioComSemente, chaveAcao } from '../src/regras';

function mesa(semente = 1) {
  const banco = new BancoNaMemoria();
  const relogio = { agora: 1_000_000_000_000 };
  const avisos: { canal: string; aviso: Aviso }[] = [];
  const sortear = aleatorioComSemente(semente);
  let n = 0;
  const servidor = new Servidor({
    banco,
    agora: () => relogio.agora,
    sortear,
    novoId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
    resumir: async (t) => `#${t}`,
    avisar: async (canal, aviso) => void avisos.push({ canal, aviso: structuredClone(aviso) }),
  });
  const pedir = async <T = Record<string, unknown>>(op: string, dados: object = {}, origem = 'casa') => (await servidor.atender(JSON.parse(JSON.stringify({ op, ...dados })), origem)) as T;
  const conta = async (nome: string) => (await pedir<{ chave: string }>('criar_conta', { nome, retrato: 'peao' }, nome)).chave;
  const ver = async (chave: string, partida: string, desde = 0) => (await pedir<{ vista: VistaDaPartida }>('ver', { chave, partida, desde })).vista;
  /** Duas contas já sentadas, com as cartas dadas. */
  const sentados = async () => {
    const [a, b] = [await conta('Ana'), await conta('Beto')];
    await pedir('fila', { chave: a });
    const { partida } = await pedir<{ partida: string }>('fila', { chave: b });
    await ver(a, partida);
    await ver(b, partida);
    return { a, b, partida };
  };
  return { banco, relogio, avisos, pedir, conta, ver, sentados };
}

/** Joga até o fim com cada lado vendo só o que o servidor contou. */
async function jogarTudo(m: ReturnType<typeof mesa>, chaves: [string, string], partida: string, semente = 3) {
  const rnd = aleatorioComSemente(semente);
  for (;;) {
    const v = await m.ver(chaves[0], partida);
    if (v.fim) return v;
    const vez = v.maos.at(-1)!.quemDecide;
    const chave = chaves[vez === v.eu ? 0 : 1];
    const minha = vez === v.eu ? v : await m.ver(chave, partida);
    // Sem falta nem resto, para a partida ter várias mãos.
    const acoes = minha.maos.at(-1)!.acoes.filter((x) => x.tipo !== 'cantar' || !/falta|resto/.test(x.canto));
    const acao = botAleatorio({ acoesValidas: () => acoes } as unknown as Mao, rnd);
    await m.pedir('jogar', { chave, partida, versao: minha.versao, acao });
  }
}

describe('elo', () => {
  it('vale 16 entre iguais e mais contra quem é mais forte', () => {
    expect(pontosEmJogo(1000, 1000)).toBe(16);
    expect(pontosEmJogo(1000, 1200)).toBeGreaterThan(20);
    expect(pontosEmJogo(1800, 1000)).toBe(1);
  });
});

describe('partida do servidor', () => {
  it('refeita dos dados guardados, dá no mesmo lugar', () => {
    const rnd = aleatorioComSemente(9);
    for (let k = 0; k < 20; k++) {
      const p = new PartidaDoServidor(PartidaDoServidor.nova(rnd), rnd);
      while (p.vencedor === null) {
        p.aplicar(botAleatorio(p.mao, rnd));
        const q = new PartidaDoServidor(structuredClone(p.paraDados()), () => { throw new Error('Não devia sortear de novo.'); });
        expect(q.vez).toBe(p.vez);
        expect(q.mao.eventos).toEqual(p.mao.eventos);
      }
      expect(p.maos).toHaveLength(p.paraDados().maos.length);
    }
  });
});

describe('segredo das cartas', () => {
  it('nada do que chega a um jogador traz carta do outro que não foi jogada', async () => {
    for (let s = 1; s <= 12; s++) {
      const m = mesa(s);
      const { a, b, partida } = await m.sentados();
      const canal = new Map([...m.banco.jogadores.values()].map((j) => [j.canal, m.banco.partidas.get(partida)!.jogadores.indexOf(j.id)]));
      const conferir = (v: VistaDaPartida) => {
        const guardada = m.banco.partidas.get(partida)!.dados;
        const texto = JSON.stringify(v);
        expect(texto).not.toMatch(/semente|dados/);
        for (const mao of v.maos) {
          const jogadas = mao.vazas.flatMap((x) => x.cartas[v.eu === 0 ? 1 : 0] ?? []);
          const escondidas = guardada.maos[mao.i]![v.eu === 0 ? 1 : 0].filter((c) => !jogadas.some((x) => x.numero === c.numero && x.naipe === c.naipe));
          for (const c of escondidas) expect(JSON.stringify(mao)).not.toContain(JSON.stringify(c));
          const abriu = mao.eventos.some((e) => e.tipo === 'pontos' && e.motivo === 'envido');
          expect(mao.envido[v.eu === 0 ? 1 : 0] === null).toBe(!abriu);
          if (mao.quemDecide !== v.eu) expect(mao.acoes).toEqual([]);
        }
      };
      await jogarTudo(m, [a, b], partida, s);
      for (const { canal: c, aviso } of m.avisos) {
        if (aviso.t !== 'vista') continue;
        expect(aviso.vista.eu).toBe(canal.get(c));
        conferir(aviso.vista);
      }
      conferir(await m.ver(a, partida));
      conferir(await m.ver(b, partida));
    }
  });
});

describe('rankeado', () => {
  it('uma partida inteira muda o elo dos dois', async () => {
    const m = mesa();
    const { a, b, partida } = await m.sentados();
    const v = await jogarTudo(m, [a, b], partida);
    expect(v.fim!.motivo).toBe('placar');
    const elos = await Promise.all([a, b].map(async (chave) => (await m.pedir<{ elo: number; jogos: number }>('eu', { chave }))));
    expect(elos.map((e) => e.elo).sort()).toEqual([1016, 984]);
    expect(elos.every((e) => e.jogos === 1)).toBe(true);
    expect(v.fim!.delta).toBe(v.fim!.vencedor === v.eu ? 16 : -16);
  });

  it('recusa lance fora da vez, contra a regra e com carta que não é sua', async () => {
    const m = mesa();
    const { a, b, partida } = await m.sentados();
    const [va, vb] = [await m.ver(a, partida), await m.ver(b, partida)];
    const [vez, outro] = va.maos[0]!.quemDecide === va.eu ? [{ c: a, v: va }, { c: b, v: vb }] : [{ c: b, v: vb }, { c: a, v: va }];
    const jogar = (chave: string, acao: unknown, versao = va.versao + 0) => m.pedir('jogar', { chave, partida, versao, acao });
    const versao = Math.max(va.versao, vb.versao);
    await expect(jogar(outro.c, { tipo: 'jogar', carta: outro.v.maos[0]!.minhas[0] }, versao)).rejects.toThrow('não vale');
    await expect(jogar(vez.c, { tipo: 'jogar', carta: outro.v.maos[0]!.minhas[0] }, versao)).rejects.toThrow('não vale');
    await expect(jogar(vez.c, { tipo: 'cantar', canto: 'vale_quatro' }, versao)).rejects.toThrow('não vale');
    for (const lixo of [null, {}, 'quero', { tipo: 'jogar' }, { tipo: 'jogar', carta: null }, { tipo: '__proto__' }]) {
      await expect(jogar(vez.c, lixo, versao)).rejects.toThrow('não vale');
    }
    expect(m.banco.partidas.get(partida)!.dados.lances).toHaveLength(0);
  });

  it('ninguém vê nem joga a partida dos outros, nem finge ser outra pessoa', async () => {
    const m = mesa();
    const { partida } = await m.sentados();
    const c = await m.conta('Caco');
    for (const op of ['ver', 'jogar', 'desistir']) await expect(m.pedir(op, { chave: c, partida })).rejects.toThrow('não encontrada');
    await expect(m.pedir('eu', { chave: 'AAAA' })).rejects.toThrow('Conta');
    await expect(m.pedir('eu', {})).rejects.toThrow('Conta');
    const topo = JSON.stringify(await m.pedir('topo'));
    expect(topo).not.toContain('canal');
  });

  it('o mesmo lance mandado duas vezes vale uma', async () => {
    const m = mesa();
    const { a, b, partida } = await m.sentados();
    const va = await m.ver(a, partida);
    const chave = va.maos[0]!.quemDecide === va.eu ? a : b;
    const v = await m.ver(chave, partida);
    const pedido = { chave, partida, versao: v.versao, acao: v.maos[0]!.acoes.find((x: Acao) => x.tipo === 'jogar') };
    await Promise.all([m.pedir('jogar', pedido), m.pedir('jogar', pedido)]);
    expect(m.banco.partidas.get(partida)!.dados.lances).toHaveLength(1);
  });

  it('quem some na sua vez perde por tempo, e a partida acaba uma vez só', async () => {
    const m = mesa();
    const { a, b, partida } = await m.sentados();
    const v = await m.ver(a, partida);
    m.relogio.agora += PRAZO_VEZ;
    expect((await m.ver(a, partida)).fim).toBeNull();
    m.relogio.agora += PRAZO_VEZ;
    const [fa, fb] = await Promise.all([m.ver(a, partida), m.ver(b, partida)]);
    expect(fa.fim!.motivo).toBe('tempo');
    expect(fa.fim!.vencedor).toBe(v.maos[0]!.quemDecide === 0 ? 1 : 0);
    expect(fa.fim!.delta + fb.fim!.delta).toBe(0);
    expect([...m.banco.jogadores.values()].map((j) => j.jogos)).toEqual([1, 1]);
  });

  it('se um dos dois nem chega, a partida não vale', async () => {
    const m = mesa();
    const [a, b] = [await m.conta('Ana'), await m.conta('Beto')];
    await m.pedir('fila', { chave: a });
    const { partida } = await m.pedir<{ partida: string }>('fila', { chave: b });
    expect((await m.ver(b, partida)).maos).toEqual([]);
    m.relogio.agora += PRAZO_CHEGADA + 5000;
    expect((await m.ver(b, partida)).fim!.motivo).toBe('cancelada');
    expect(await m.pedir('eu', { chave: a })).toMatchObject({ elo: 1000, jogos: 0, partida: null });
  });

  it('desistir dá a vitória ao outro', async () => {
    const m = mesa();
    const { a, b, partida } = await m.sentados();
    await m.pedir('desistir', { chave: a, partida });
    expect((await m.ver(b, partida)).fim).toMatchObject({ motivo: 'desistiu', delta: 16 });
  });

  it('a fila procura quem tem o elo mais perto e esquece quem sumiu', async () => {
    const m = mesa();
    const [a, b, c, d] = [await m.conta('Ana'), await m.conta('Beto'), await m.conta('Caco'), await m.conta('Duda')];
    const [ja, jb, jc] = [...m.banco.jogadores.values()];
    ja!.elo = 1400;
    jb!.elo = 1010;
    jc!.elo = 1005;
    await m.pedir('fila', { chave: c });
    m.banco.fila.get(jc!.id)!.visto -= 60_000;
    m.banco.fila.set(ja!.id, { desde: 0, visto: m.relogio.agora });
    m.banco.fila.set(jb!.id, { desde: 1, visto: m.relogio.agora });
    const { partida } = await m.pedir<{ partida: string }>('fila', { chave: d });
    expect((await m.ver(d, partida)).adversario.nome).toBe('Beto');
    expect(await m.pedir('fila', { chave: b })).toEqual({ partida });
    expect(await m.pedir('fila', { chave: a })).toEqual({ partida: null });
  });

  it('sala entre amigos vale elo, mas só três vezes por dia com a mesma pessoa', async () => {
    const m = mesa();
    const [a, b] = [await m.conta('Ana'), await m.conta('Beto')];
    const vale: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      const { codigo } = await m.pedir<{ codigo: string }>('abrir_sala', { chave: a });
      expect(codigo).toMatch(/^\d{4}$/);
      expect((await m.pedir<{ codigo: string }>('abrir_sala', { chave: a })).codigo).toBe(codigo);
      const { partida } = await m.pedir<{ partida: string }>('entrar_na_sala', { chave: b, codigo });
      await m.ver(a, partida);
      vale.push((await m.ver(b, partida)).vale);
      await m.pedir('desistir', { chave: a, partida });
    }
    expect(vale).toEqual([true, true, true, false]);
    expect((await m.pedir<{ jogos: number }>('eu', { chave: b })).jogos).toBe(3);
    await expect(m.pedir('entrar_na_sala', { chave: b, codigo: '9999' })).rejects.toThrow('Não achei');
  });

  it('repassa só falas prontas, só ao outro, e com limite', async () => {
    const m = mesa();
    const { a, b, partida } = await m.sentados();
    const { canal } = await m.pedir<{ canal: string }>('eu', { chave: b });
    m.avisos.length = 0;
    await m.pedir('falar', { chave: a, partida, i: 2 });
    expect(m.avisos).toEqual([{ canal, aviso: { t: 'fala', partida, i: 2 } }]);
    for (const i of [-1, 1.5, 99, '2', 'oi', null]) await expect(m.pedir('falar', { chave: a, partida, i })).rejects.toThrow('desconhecida');
    const c = await m.conta('Caio');
    await expect(m.pedir('falar', { chave: c, partida, i: 0 })).rejects.toThrow('não encontrada');
    for (let k = 1; k < 150; k++) await m.pedir('falar', { chave: a, partida, i: 0 });
    await expect(m.pedir('falar', { chave: a, partida, i: 0 })).rejects.toThrow('Muitos pedidos');
  });

  it('limita contas, recados e palpites de código', async () => {
    const m = mesa();
    for (let i = 0; i < 20; i++) await m.pedir('criar_conta', { nome: 'x' });
    await expect(m.pedir('criar_conta', { nome: 'x' })).rejects.toThrow('Muitos pedidos');
    for (let i = 0; i < 10; i++) await m.pedir('recado', { tipo: 'bug', texto: 'travou aqui' });
    await expect(m.pedir('recado', { tipo: 'bug', texto: 'travou aqui' })).rejects.toThrow('Muitos pedidos');
    const chave = await m.conta('Outro');
    for (let i = 0; i < 30; i++) await expect(m.pedir('entrar_na_sala', { chave, codigo: '0000' })).rejects.toThrow('Não achei');
    await expect(m.pedir('entrar_na_sala', { chave, codigo: '0000' })).rejects.toThrow('Muitos pedidos');
  });

  it('guarda o recado limpo, com ou sem conta', async () => {
    const m = mesa();
    const chave = await m.conta('Ana');
    await m.pedir('recado', { tipo: 'ideia', texto: '  Um chefe\u0000 novo\u202e  ', contato: '@ana', contexto: '{}', chave });
    await m.pedir('recado', { tipo: 'qualquer', texto: 'Travou na mesa' });
    expect(m.banco.recados[0]).toMatchObject({ tipo: 'ideia', texto: 'Um chefe  novo', contato: '@ana' });
    expect(m.banco.recados[0]!.jogador).not.toBeNull();
    expect(m.banco.recados[1]).toMatchObject({ tipo: 'bug', jogador: null });
    await expect(m.pedir('recado', { tipo: 'bug', texto: 'a' })).rejects.toThrow('Escreva');
  });
});

describe('luta contada', () => {
  it('juntando só os avisos, a tela chega ao mesmo lugar que o servidor', async () => {
    const m = mesa(5);
    const { a, b, partida } = await m.sentados();
    const p = m.banco.partidas.get(partida)!;
    const luta = new LutaContada(await m.ver(a, partida), 0);
    const primeira = luta.mao;
    await jogarTudo(m, [a, b], partida, 5);
    const canal = m.banco.jogadores.get(p.jogadores[luta.eu])!.canal;
    // Também os próprios lances: aqui vêm da resposta de `ver`, como quando um aviso se perde.
    for (const { canal: c, aviso } of m.avisos) {
      if (c === canal && aviso.t === 'vista' && !luta.receber(aviso.vista, 0)) luta.receber(await m.ver(a, partida), 0);
    }
    luta.receber(await m.ver(a, partida), 0);
    const real = new PartidaDoServidor(m.banco.partidas.get(partida)!.dados, () => 0);
    expect(luta.maos[0]).toBe(primeira);
    expect(luta.maos).toHaveLength(real.maos.length);
    expect(luta.vencedor).toBe(real.vencedor);
    luta.maos.forEach((mao, i) => {
      expect(mao.eventos).toEqual(real.maos[i]!.eventos);
      expect(mao.pontos).toEqual(real.maos[i]!.pontos);
      // Cada carta jogada é a mesma peça no evento e na vaza: a animação depende disso.
      for (const e of mao.eventos) if (e.tipo === 'jogou') expect(mao.vazas.some((x) => x.cartas[e.jogador] === e.carta)).toBe(true);
    });
    expect(new Set(luta.mao.cartasIniciais[luta.eu].map((c) => chaveAcao({ tipo: 'jogar', carta: c }))).size).toBe(3);
  });

  it('percebe quando perdeu um aviso no meio', async () => {
    const m = mesa(5);
    const { a, b, partida } = await m.sentados();
    const luta = new LutaContada(await m.ver(a, partida), 0);
    await jogarTudo(m, [a, b], partida, 5);
    const tudo = await m.ver(a, partida);
    expect(tudo.maos.length).toBeGreaterThan(1);
    expect(luta.receber({ ...tudo, maos: tudo.maos.slice(-1) }, 0)).toBe(false);
    expect(luta.receber(tudo, 0)).toBe(true);
  });
});
