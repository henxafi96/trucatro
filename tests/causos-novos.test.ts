import { describe, expect, it } from 'vitest';
import {
  BENZEDURAS,
  CAUSOS,
  Corrida,
  type Carta,
  type DadosCorrida,
  type IdCauso,
  Mao,
  MaoDupla,
  VistaDaDupla,
  aleatorioComSemente,
  calcularGloria,
  carta,
  compararCartas,
  forca,
  mesmaCarta,
} from '../src/regras';

/** Corrida numa mesa, com a mão dada (cartas do próprio baralho do jogador). */
function naMesa(causos: Corrida['causos'], minhas: Carta[], semente = 4) {
  const c = new Corrida(aleatorioComSemente(semente));
  c.causos = [...causos];
  const mesa = c.iniciarMesa();
  const mm = minhas.map((x) => c.baralho.find((y) => mesmaCarta(x, y))!);
  const dele = [carta(4, 'ouros'), carta(5, 'paus'), carta(6, 'ouros'), carta(4, 'copas'), carta(5, 'ouros'), carta(6, 'paus')]
    .filter((x) => !minhas.some((y) => mesmaCarta(x, y)))
    .slice(0, 3);
  const mao = mesa.novaMao([mm, dele]);
  return { c, mesa, mao };
}
const quantas = (c: Corrida, f: (x: Carta) => boolean) => c.baralho.filter(f).length;
const MAO = [carta(12, 'ouros'), carta(2, 'paus'), carta(7, 'copas')];

describe('Causos consertados', () => {
  it('Payador transforma sota, cavalo e rei em 7 do mesmo naipe, e só eles', () => {
    const { c, mao } = naMesa(['payador'], [carta(12, 'ouros'), carta(10, 'paus'), carta(2, 'copas')]);
    expect(c.podeUsarCauso(0, [2])).toBe(false);
    c.usarCauso(0, [0, 1]);
    expect(mao.cartasNaMao(0).slice(0, 2)).toEqual([carta(7, 'ouros'), carta(7, 'paus')]);
    expect(quantas(c, (x) => x.numero === 7)).toBe(6);
  });

  it('Pedra empata com até 3 degraus acima, não com 4', () => {
    const quatro = carta(4, 'copas', 'pedra');
    expect(compararCartas(quatro, carta(5, 'paus'))).toBe(0);
    expect(compararCartas(quatro, carta(7, 'copas'))).toBe(0);
    expect(compararCartas(quatro, carta(10, 'copas'))).toBeLessThan(0);
    expect(compararCartas(carta(7, 'copas'), quatro)).toBe(0);
  });

  it('cada empate da carta de Pedra dá +2 de Gana', () => {
    const m = new Mao({
      cartas: [
        [carta(4, 'copas', 'pedra'), carta(1, 'espadas'), carta(3, 'copas')],
        [carta(6, 'ouros'), carta(5, 'paus'), carta(4, 'ouros')],
      ],
      mao: 0,
    });
    for (const x of [carta(4, 'copas'), carta(6, 'ouros'), carta(1, 'espadas'), carta(5, 'paus')]) m.aplicar({ tipo: 'jogar', carta: x });
    const g = calcularGloria(m, 0);
    expect(m.vazas[0]!.vencedor).toBeNull();
    expect(g.passos!.filter((p) => p.nome === 'Marca de Pedra')).toHaveLength(1);
    expect(g.gana).toBe(1 + 1 + 2);
  });

  it('em dupla, a parda do parceiro não paga a Pedra de quem não empatou', () => {
    const jogar = (minha: Carta) => {
      const cartas = [
        [minha, carta(5, 'copas'), carta(6, 'copas')],
        [carta(3, 'ouros'), carta(5, 'ouros'), carta(6, 'ouros')],
        [carta(3, 'copas'), carta(5, 'paus'), carta(6, 'paus')],
        [carta(4, 'ouros'), carta(5, 'espadas'), carta(6, 'espadas')],
      ] as const;
      const m = new MaoDupla({ cartas, mao: 0 });
      cartas.forEach((x, a) => m.aplicar(a as 0 | 1 | 2 | 3, { tipo: 'jogar', carta: x[0] }));
      expect(m.vazas[0]!.vencedor).toBeNull();
      return calcularGloria(new VistaDaDupla(m, 0), 0).passos!.filter((p) => p.nome === 'Marca de Pedra').length;
    };
    expect(jogar(carta(4, 'copas', 'pedra'))).toBe(0);
    expect(jogar(carta(2, 'copas', 'pedra'))).toBe(1);
  });

  it('a Pedra respeita a força mudada pela regra da mesa', () => {
    const m = new Mao({
      cartas: [[carta(4, 'copas', 'pedra'), carta(5, 'copas'), carta(6, 'copas')], [carta(5, 'ouros'), carta(6, 'ouros'), carta(7, 'copas')]],
      mao: 0,
      comparar: (a, b) => compararCartas(a, b, (c) => 15 - forca(c)),
    });
    m.aplicar({ tipo: 'jogar', carta: carta(4, 'copas') });
    m.aplicar({ tipo: 'jogar', carta: carta(5, 'ouros') });
    expect(m.vazas[0]!.vencedor).toBe(0);
    expect(calcularGloria(m, 0).passos!.some((p) => p.nome === 'Marca de Pedra')).toBe(false);
  });

  it('Ouro dá 3 pila por a carta vir na mão, uma vez por mão, jogada ou não', () => {
    const { c, mesa, mao } = naMesa(['garimpeiro'], MAO);
    c.usarCauso(0, [0, 1]);
    mao.aplicar({ tipo: 'ir_ao_baralho' });
    const r = mesa.encerrarMao();
    expect(r.passos!.filter((p) => p.nome === 'Marca de Ouro').map((p) => p.texto)).toEqual(['+3 pila']);
    mesa.gloria = mesa.metaGloria;
    c.concluirMesa();
    expect(c.ultimaRecompensa!.marcas).toBe(3);
  });
});

describe('Causos novos', () => {
  it('Compadre passa o número da primeira para a segunda, sem trocar o naipe', () => {
    const { c, mao } = naMesa(['compadre'], MAO);
    expect(c.podeUsarCauso(0, [0, 0])).toBe(false);
    c.usarCauso(0, [1, 0]);
    expect(mao.cartasNaMao(0)[0]).toEqual(carta(2, 'ouros'));
    expect(quantas(c, (x) => mesmaCarta(x, carta(12, 'ouros')))).toBe(0);
    expect(c.baralho).toHaveLength(40);
  });

  it('Casamenteira troca o naipe da primeira e tira a segunda do baralho', () => {
    const { c, mao } = naMesa(['casamenteira'], [carta(1, 'copas'), carta(4, 'espadas'), carta(2, 'paus')]);
    c.usarCauso(0, [0, 1]);
    expect(mao.cartasNaMao(0)[0]).toEqual(carta(1, 'espadas'));
    expect(quantas(c, (x) => mesmaCarta(x, carta(4, 'espadas')))).toBe(0);
    expect(c.baralho).toHaveLength(39);
  });

  it('Aparte tira até 2 cartas, sem deixar o baralho com menos de 20', () => {
    const { c, mesa } = naMesa(['aparte', 'aparte'], MAO);
    c.usarCauso(0, [0, 1]);
    expect(c.baralho).toHaveLength(38);
    // O que ainda se pode comprar também não traz de volta o que saiu.
    mesa.trocarCartas([mesa.maoAtual!.cartasNaMao(0)[2]!]);
    expect(mesa.maoAtual!.cartasNaMao(0).filter((x) => mesmaCarta(x, carta(12, 'ouros')))).toHaveLength(1);
    c.baralho.length = 20;
    expect(c.podeUsarCauso(0, [0])).toBe(false);
  });

  it('Boiada põe 3 cartas do naipe escolhido', () => {
    const { c } = naMesa(['boiada'], MAO);
    c.usarCauso(0, [1]);
    expect(c.baralho).toHaveLength(43);
    expect(quantas(c, (x) => x.naipe === 'paus')).toBe(13);
  });

  it('Guasqueiro copia a marca da primeira para a segunda', () => {
    const { c, mao } = naMesa(['padre', 'guasqueiro'], MAO);
    expect(c.podeUsarCauso(1, [0, 1])).toBe(false);
    c.usarCauso(0, [0]);
    c.usarCauso(0, [0, 1]);
    expect(mao.cartasNaMao(0)[1]!.marca).toBe('benta');
    expect(quantas(c, (x) => x.marca === 'benta')).toBe(2);
  });

  it('Caá-Yari muda o naipe de 5 cartas', () => {
    const { c, mao } = naMesa(['caa_yari'], MAO);
    expect(c.podeUsarCauso(0, [1, 1])).toBe(false);
    c.usarCauso(0, [1, 0]);
    expect(quantas(c, (x) => x.naipe === 'paus')).toBe(5);
    expect(quantas(c, (x) => x.naipe === 'ouros')).toBe(15);
    for (const x of mao.cartasNaMao(0)) expect(c.baralho).toContain(x);
  });

  it('Angoera troca o número de todas as cartas iguais, na mão e no que falta comprar, e leva metade do pila', () => {
    const { c, mesa, mao } = naMesa(['angoera'], [carta(4, 'ouros'), carta(1, 'paus'), carta(4, 'copas')]);
    c.pila = 11;
    c.usarCauso(0, [0, 1]);
    expect(quantas(c, (x) => x.numero === 4)).toBe(0);
    expect(quantas(c, (x) => mesmaCarta(x, carta(1, 'espadas')))).toBe(2);
    expect(mao.cartasNaMao(0).map((x) => x.numero)).toEqual([1, 1, 1]);
    expect(c.pila).toBe(6);
    const vieram = mesa.trocarCartas([mao.cartasNaMao(0)[0]!]);
    for (const x of vieram) expect(c.baralho).toContain(x);
  });

  it('Ao Ao some com um número inteiro, sem passar do mínimo, e não se compra o que sumiu', () => {
    const { c, mesa, mao } = naMesa(['ao_ao'], MAO);
    c.usarCauso(0, [0]);
    expect(c.baralho).toHaveLength(36);
    expect(quantas(c, (x) => x.numero === 12)).toBe(0);
    for (let i = 0; i < 3; i++) for (const x of mesa.trocarCartas([mao.cartasNaMao(0)[1]!])) expect(x.numero).not.toBe(12);
    const d = naMesa(['ao_ao'], MAO);
    const doze = d.c.baralho.filter((x) => x.numero !== 12).slice(0, 19);
    d.c.baralho.splice(0, 99, ...doze);
    d.c.baralho.push(...[0, 1, 2].map(() => carta(12, 'ouros')));
    expect(d.c.podeUsarCauso(0, [0])).toBe(false);
  });

  it('todos os causos novos existem, e os cortados não', () => {
    for (const id of ['compadre', 'casamenteira', 'aparte', 'boiada', 'guasqueiro']) expect(CAUSOS[id as IdCauso].visagem).toBeFalsy();
    for (const id of ['caa_yari', 'angoera', 'ao_ao']) expect(CAUSOS[id as IdCauso].visagem).toBe(true);
    expect(Object.keys(CAUSOS)).not.toContain('chimarrao');
    expect(Object.keys(CAUSOS)).not.toContain('papagaio');
  });

  it('save com causos cortados e benzeduras antigas abre, herdando o maior nível', () => {
    const c = new Corrida(aleatorioComSemente(9));
    c.fase = 'recompensa';
    c.pila = 30;
    c.irAoBolicho();
    c.malaAberta = null;
    const d = structuredClone(c.paraDados()) as unknown as Record<string, unknown>;
    d.causos = ['chimarrao', 'ferreiro', 'papagaio'];
    d.ultimoCauso = 'chimarrao';
    d.niveis = { envido: 2, falta_envido: 4, retruco: 3, contraflor: 2, parda_vencida: 2, blefe: 5 };
    d.oferta = [{ tipo: 'causo', id: 'papagaio', preco: 3 }, { tipo: 'benzedura', alvo: 'vale_quatro', preco: 3 }];
    d.prendas = [{ tipo: 'benzedura', alvo: 'vaza_seca' }];
    const r = Corrida.deDados(d as unknown as DadosCorrida);
    expect(r.causos).toEqual(['ferreiro']);
    expect(r.niveis).toEqual({ envido: 4, truco: 3, flor: 2, carteada: 2, blefe: 5 });
    expect(r.oferta).toEqual([{ tipo: 'benzedura', alvo: 'truco', preco: 3 }]);
    expect(r.prendas).toEqual([{ tipo: 'benzedura', alvo: 'carteada' }]);
  });
});

describe('Benzeduras', () => {
  const niveis = Object.fromEntries(BENZEDURAS.map((b) => [b, 2]));
  const extra = (m: Mao) => {
    // Só o que a benzedura soma: sem o Pagou para ver, que multiplica por cima.
    const com = calcularGloria(m, 0, niveis, false);
    const sem = calcularGloria(m, 0, {}, false);
    return [com.lastro - sem.lastro, com.gana - sem.gana];
  };
  const flor = (meu: Carta['naipe'], dele: Carta[]) =>
    new Mao({ cartas: [[carta(7, meu), carta(6, meu), carta(5, meu)], dele], mao: 0 });
  const semFlor = [carta(4, 'ouros'), carta(5, 'paus'), carta(6, 'espadas')];
  const comFlor = [carta(4, 'ouros'), carta(5, 'ouros'), carta(10, 'ouros')];
  const correr = (m: Mao) => {
    m.aplicar({ tipo: 'ir_ao_baralho' });
    return m;
  };

  it('flor sem resposta dá o nível baixo; flor contra flor, contraflor e o resto dão o alto', () => {
    const baixa = flor('copas', semFlor);
    baixa.aplicar({ tipo: 'cantar', canto: 'flor' });
    expect(extra(correr(baixa))).toEqual([15, 1]);
    for (const [cantos, resposta] of [
      [['flor'], 'quero'],
      [['flor', 'contraflor'], 'quero'],
      [['flor', 'contraflor_resto'], 'quero'],
      [['flor', 'contraflor', 'contraflor_resto'], 'nao_quero'],
    ] as const) {
      const m = flor('copas', comFlor);
      for (const canto of cantos) m.aplicar({ tipo: 'cantar', canto });
      // Quem responde pode ser o adversário: se ele corre, o canto é meu; se quer, ganho nos pontos.
      m.aplicar({ tipo: resposta });
      // Contraflor e o resto recusada: o canto é de quem cantou por último.
      if (resposta === 'nao_quero' && !m.cantosVencidos.some((x) => x.jogador === 0)) continue;
      expect(extra(correr(m))).toEqual([45, 3]);
    }
  });

  it('truco e envido sobem com o canto', () => {
    const m = new Mao({ cartas: [[carta(7, 'copas'), carta(6, 'copas'), carta(1, 'espadas')], semFlor], mao: 0 });
    m.aplicar({ tipo: 'cantar', canto: 'falta_envido' });
    m.aplicar({ tipo: 'quero' });
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'nao_quero' });
    const g = calcularGloria(m, 0, niveis);
    // Falta envido vale 3 vezes o envido; o truco corrido vale o truco (1 vez).
    expect(g.passos!.filter((p) => p.origem === 'benzedura').map((p) => [p.benzedura, p.texto])).toEqual([
      ['envido', '+45 Lastro, +3 Gana'],
      ['truco', '+15 Lastro, +1 Gana'],
    ]);
  });

  it('Carteada só conta a mão vencida nas cartas, sem ninguém correr', () => {
    const jogar = new Mao({ cartas: [[carta(1, 'espadas'), carta(1, 'paus'), carta(3, 'copas')], semFlor], mao: 0 });
    for (const x of [carta(1, 'espadas'), carta(4, 'ouros'), carta(1, 'paus'), carta(5, 'paus')]) jogar.aplicar({ tipo: 'jogar', carta: x });
    expect(extra(jogar)).toEqual([30, 2]);
    const corrida = new Mao({ cartas: [[carta(1, 'espadas'), carta(1, 'paus'), carta(3, 'copas')], semFlor], mao: 0 });
    corrida.aplicar({ tipo: 'cantar', canto: 'truco' });
    corrida.aplicar({ tipo: 'nao_quero' });
    expect(extra(corrida)).toEqual([15, 1]);
  });
});
