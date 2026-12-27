import { describe, expect, it } from 'vitest';
import { type Acao, type Canto, type Carta, type OpcoesMesa, type UmPorJogador, Corrida, CorridaDupla, Mao, MesaDupla, aleatorioComSemente, carta, criarBaralho, mesmaCarta } from '../src/regras';

const cantar = (canto: Canto): Acao => ({ tipo: 'cantar', canto });
const NAO_QUERO: Acao = { tipo: 'nao_quero' };
const O3 = carta(3, 'ouros');
const C2 = carta(2, 'copas');
const E6 = carta(6, 'espadas');
const C4 = carta(4, 'copas');

/** Mão que o jogador 0 ganha no truco recusado: as três cartas dele ficam guardadas na mão. */
function trucoRecusado(c: Corrida, minhas: Carta[]) {
  const mesa = c.iniciarMesa();
  const mao = mesa.novaMao([minhas, [O3, C2, E6]]);
  while (mao.quemDecide !== 0) {
    // o adversário joga primeiro: ele abre a vaza
    mao.aplicar({ tipo: 'jogar', carta: [O3, C2, E6].find((x) => mao.acoesValidas().some((a) => a.tipo === 'jogar' && mesmaCarta(a.carta, x)))! });
  }
  mao.aplicar(cantar('truco'));
  mao.aplicar(NAO_QUERO);
  return { mesa, mao };
}

describe('Marcas nas cartas guardadas (mão ganha no não quero)', () => {
  it('Ouro da carta guardada dá pila', () => {
    const c = new Corrida(aleatorioComSemente(1));
    const ouro = carta(1, 'espadas', 'ouro');
    c.baralho = [...criarBaralho().filter((x) => !mesmaCarta(x, ouro)), ouro];
    const { mesa, mao } = trucoRecusado(c, [ouro, carta(4, 'paus'), C4]);
    expect(mao.motivoFim).toBe('nao_quero');
    const r = mesa.encerrarMao();
    expect(r.efeitos?.some((e) => e.amuleto === 'Marca de Ouro' && e.texto === '+2 pila')).toBe(true);
  });

  it('Vidro da carta guardada pode quebrar e sair do baralho', () => {
    const c = new Corrida(() => 0); // sorte zero: o vidro sempre quebra
    const vidro = carta(1, 'paus', 'vidro');
    c.baralho = [...criarBaralho().filter((x) => !mesmaCarta(x, vidro)), vidro];
    const { mesa } = trucoRecusado(c, [vidro, carta(4, 'paus'), C4]);
    const r = mesa.encerrarMao();
    expect(r.efeitos?.some((e) => e.texto.includes('quebrou'))).toBe(true);
    // A carta não está em vaza nenhuma: o passo leva só ela.
    const [quebra] = r.passos!.filter((p) => p.quebrou);
    expect(quebra?.quebrou).toBe(vidro);
    expect(quebra?.vaza).toBeUndefined();
    expect(c.baralho.some((x) => mesmaCarta(x, vidro) && x.marca === 'vidro')).toBe(false);
  });

  it('Vidro que também fez o envido quebra uma vez só, mesmo guardado e no canto', () => {
    const c = new Corrida(() => 0);
    const vidro = carta(7, 'paus', 'vidro');
    c.baralho = [...criarBaralho().filter((x) => !mesmaCarta(x, vidro)), vidro];
    const mesa = c.iniciarMesa();
    const mao = mesa.novaMao([[vidro, carta(6, 'paus'), C4], [O3, C2, E6]]);
    mao.aplicar(cantar('envido'));
    mao.aplicar({ tipo: 'quero' });
    mao.aplicar(cantar('truco'));
    mao.aplicar(NAO_QUERO);
    expect(mao.motivoFim).toBe('nao_quero');
    const r = mesa.encerrarMao();
    expect(r.efeitos?.filter((e) => e.texto.includes('quebrou'))).toHaveLength(1);
  });
});

describe('Marcas na dupla (cartas guardadas)', () => {
  it('o Ouro da carta guardada de um jogador da dupla dá pila também', () => {
    const cd = new CorridaDupla(7, ['normal', 'normal']);
    const ouro = carta(1, 'espadas', 'ouro');
    cd.corridas[0].baralho = [...criarBaralho().filter((x) => !mesmaCarta(x, ouro)), ouro];
    const mesa = new MesaDupla({ jogadores: cd.corridas.map((c) => c.opcoesDaMesa()) as UmPorJogador<OpcoesMesa>, aleatorio: aleatorioComSemente(7) });
    const m = mesa.novaMao([
      [ouro, carta(4, 'copas'), carta(5, 'paus')],
      [carta(3, 'ouros'), carta(6, 'ouros'), carta(10, 'espadas')],
      [carta(3, 'copas'), carta(4, 'ouros'), carta(3, 'espadas')],
      [carta(2, 'copas'), carta(7, 'paus'), carta(12, 'espadas')],
    ]);
    m.aplicar(0, cantar('truco'));
    m.aplicar(1, NAO_QUERO);
    expect(m.motivoFim).toBe('nao_quero');
    const [a] = mesa.encerrarMao();
    expect(a.efeitos?.some((e) => e.amuleto === 'Marca de Ouro' && e.texto === '+2 pila')).toBe(true);
  });
});
