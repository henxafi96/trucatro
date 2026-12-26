import { describe, expect, it } from 'vitest';
import {
  BARALHOS,
  type Carta,
  Corrida,
  type DadosCorrida,
  IDS_BARALHOS,
  Mao,
  Mesa,
  aleatorioComSemente,
  carta,
  comparadorComAmuletos,
  criarBaralho,
  ehManilha,
  estatisticasBaralho,
  figura,
  miuda,
  naipeNaFrente,
} from '../src/regras';

describe('Baralhos de saída', () => {
  it('todos começam com 40 cartas (o Florido, sem manilhas, com 38), e o normal é o baralho do truco', () => {
    for (const id of IDS_BARALHOS) expect(BARALHOS[id].cartas(), id).toHaveLength(id === 'florido' ? 38 : 40);
    expect(BARALHOS.normal.cartas()).toEqual(criarBaralho());
    const c = new Corrida(aleatorioComSemente(1));
    expect(c.baralhoDeSaida).toBe('normal');
    expect(c.baralho).toEqual(criarBaralho());
    expect(c.amuletos).toEqual([]);
  });

  it('o Florido não tem espadas nem manilhas, tem as copas em dobro, muito mais flor e o Laço Trançado numa das vagas', () => {
    const c = new Corrida(aleatorioComSemente(1), 'florido');
    const b = c.baralho;
    expect(b.filter((x) => ehManilha(x))).toHaveLength(0);
    expect(c.amuletos.map((a) => a.id)).toEqual(['laco_trancado']);
    expect(c.vagasUsadas).toBe(1);
    expect(b.filter((c) => c.naipe === 'espadas')).toHaveLength(0);
    expect(b.filter((c) => c.naipe === 'copas')).toHaveLength(20);
    expect(estatisticasBaralho(b).chanceFlor).toBeGreaterThan(estatisticasBaralho(criarBaralho()).chanceFlor * 2);
  });

  it('o Miúdo não tem figuras, tem 4, 5 e 6 em dobro e já vem com a Peonada numa das vagas', () => {
    const c = new Corrida(aleatorioComSemente(1), 'miudo');
    expect(c.baralho.filter(figura)).toHaveLength(0);
    expect(c.baralho.filter(miuda)).toHaveLength(24);
    expect(c.amuletos.map((a) => a.id)).toEqual(['peonada']);
    expect(c.vagasUsadas).toBe(1);
  });

  it('a carta em dobro é outra carta: com a Noiva prendendo uma, a gêmea pode sair', () => {
    for (const id of IDS_BARALHOS) {
      const b = BARALHOS[id].cartas();
      expect(new Set(b).size, id).toBe(b.length);
    }
    const [a, gemea] = BARALHOS.florido.cartas().filter((c) => c.numero === 2 && c.naipe === 'copas') as [Carta, Carta];
    const m = new Mao({ cartas: [[a, gemea, carta(4, 'paus')], [carta(1, 'espadas'), carta(3, 'ouros'), carta(2, 'paus')]], mao: 0, presa: 0 });
    const soltas = m.acoesValidas().filter((x) => x.tipo === 'jogar').map((x) => x.carta);
    expect(soltas).toHaveLength(2);
    expect(soltas[0]).toBe(gemea);
  });

  it('uma corrida não mexe no baralho de saída da outra', () => {
    const a = new Corrida(aleatorioComSemente(1), 'miudo');
    a.amuletos[0]!.estado = 5;
    a.baralho.pop();
    const b = new Corrida(aleatorioComSemente(1), 'miudo');
    expect(b.amuletos[0]!.estado).toBeUndefined();
    expect(b.baralho).toHaveLength(40);
  });

  it('o save guarda o baralho escolhido; save antigo conta como normal', () => {
    const c = new Corrida(aleatorioComSemente(1), 'miudo');
    c.amuletos = [];
    const d = JSON.parse(JSON.stringify(c.paraDados())) as DadosCorrida;
    const volta = Corrida.deDados(d);
    expect(volta.baralhoDeSaida).toBe('miudo');
    // Quem vendeu a Peonada não ganha outra ao voltar para a corrida.
    expect(volta.amuletos).toEqual([]);
    delete d.baralhoDeSaida;
    expect(Corrida.deDados(d).baralhoDeSaida).toBe('normal');
  });
});

describe('Peonada', () => {
  it('os seus 4, 5 e 6 vencem as figuras do adversário, e só elas', () => {
    const cmp = comparadorComAmuletos([{ id: 'peonada' }]);
    expect(cmp(carta(4, 'copas'), carta(12, 'ouros'))).toBeGreaterThan(0);
    expect(cmp(carta(6, 'paus'), carta(10, 'espadas'))).toBeGreaterThan(0);
    expect(cmp(carta(6, 'paus'), carta(2, 'espadas'))).toBeLessThan(0);
    expect(cmp(carta(6, 'paus'), carta(7, 'copas'))).toBeLessThan(0);
    // As figuras do jogador continuam vencendo as miúdas do adversário.
    expect(cmp(carta(12, 'ouros'), carta(4, 'copas'))).toBeGreaterThan(0);
  });
});

describe('Muda de Flor', () => {
  const monte = [carta(1, 'paus'), carta(4, 'copas'), carta(2, 'paus'), carta(5, 'copas'), carta(3, 'ouros')];

  it('ficando 2 cartas do mesmo naipe, põe esse naipe na frente', () => {
    expect(naipeNaFrente(monte, [carta(7, 'copas'), carta(6, 'copas')]).slice(0, 2)).toEqual([carta(4, 'copas'), carta(5, 'copas')]);
    expect(naipeNaFrente(monte, [carta(7, 'ouros'), carta(6, 'ouros')])[0]).toEqual(carta(3, 'ouros'));
  });

  it('a marca Coringa conta para todos os naipes', () => {
    expect(naipeNaFrente(monte, [carta(7, 'copas', 'coringa'), carta(6, 'ouros')])[0]!.naipe).toBe('ouros');
  });

  it('com naipes diferentes, ou trocando 2 ou 3 cartas, o monte fica como está', () => {
    expect(naipeNaFrente(monte, [carta(7, 'ouros'), carta(6, 'copas')])).toEqual(monte);
    expect(naipeNaFrente(monte, [carta(7, 'copas')])).toEqual(monte);
    expect(naipeNaFrente(monte, [])).toEqual(monte);
  });

  it('na mesa, o mate completa a flor; se o naipe acaba, vem o resto do monte', () => {
    for (let s = 1; s <= 20; s++) {
      const mesa = new Mesa({ metaGloria: 999, mateDoNaipe: true, aleatorio: aleatorioComSemente(s) });
      const mao = mesa.novaMao([
        [carta(4, 'copas'), carta(5, 'copas'), carta(12, 'paus')],
        [carta(1, 'espadas'), carta(3, 'ouros'), carta(2, 'paus')],
      ]);
      expect(mesa.trocarCartas([carta(12, 'paus')])[0]!.naipe).toBe('copas');
      expect(mao.temFlorDe(0)).toBe(true);
    }
    const seco = new Mesa({
      metaGloria: 999, mateDoNaipe: true, aleatorio: aleatorioComSemente(1),
      baralhoJogador: [carta(4, 'copas'), carta(5, 'copas'), carta(11, 'paus'), carta(6, 'ouros')],
    });
    seco.novaMao([
      [carta(4, 'copas'), carta(5, 'copas'), carta(11, 'paus')],
      [carta(1, 'espadas'), carta(3, 'ouros'), carta(2, 'paus')],
    ]);
    expect(seco.trocarCartas([carta(11, 'paus')])).toEqual([carta(6, 'ouros')]);
  });

  it('comprada na corrida, muda os mates da mesa', () => {
    const c = new Corrida(aleatorioComSemente(4), 'florido');
    c.amuletos = [{ id: 'muda_de_flor' }];
    const mesa = c.iniciarMesa();
    mesa.novaMao([
      [carta(4, 'copas'), carta(5, 'copas'), carta(12, 'paus')],
      [carta(1, 'espadas'), carta(3, 'ouros'), carta(2, 'paus')],
    ]);
    expect(mesa.trocarCartas([carta(12, 'paus')])[0]!.naipe).toBe('copas');
  });
});
