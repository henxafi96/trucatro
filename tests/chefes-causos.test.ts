import { describe, expect, it } from 'vitest';
import {
  type Acao,
  type Canto,
  type Carta,
  ASSOMBRACOES,
  AMULETOS,
  Corrida,
  Mao,
  Mesa,
  PATROES,
  aleatorioComSemente,
  calcularGloria,
  carta,
  chaveAcao,
  compararCartas,
  criarBaralho,
  mesmaCarta,
  pontosEnvido,
  pontosFlor,
  temFlor,
} from '../src/regras';
import { botDaMesa } from '../src/ia/bot';

const jogar = (c: Carta): Acao => ({ tipo: 'jogar', carta: c });
const cantar = (canto: Canto): Acao => ({ tipo: 'cantar', canto });
const pode = (m: Mao, a: Acao) => m.acoesValidas().some((x) => chaveAcao(x) === chaveAcao(a));

const O3 = carta(3, 'ouros');
const C2 = carta(2, 'copas');
const E6 = carta(6, 'espadas');
const C4 = carta(4, 'copas');

/** Jogador 0 vence as duas primeiras vazas com as duas primeiras cartas. */
function maoVencida(minhas: Carta[]): Mao {
  const m = new Mao({ cartas: [minhas, [O3, C2, E6]], mao: 0 });
  m.aplicar(jogar(minhas[0]!));
  m.aplicar(jogar(O3));
  m.aplicar(jogar(minhas[1]!));
  m.aplicar(jogar(C2));
  return m;
}

describe('Marcas', () => {
  it('Ferro dá +20 de Lastro e Benta +2 de Gana ao vencer vaza', () => {
    const m = maoVencida([carta(1, 'espadas', 'ferro'), carta(1, 'paus', 'benta'), C4]);
    const g = calcularGloria(m, 0);
    expect(g.lastro).toBe(21 + 19 + 20);
    // 1 + 1 (venceu a mão) + 2 (Benta)
    expect(g.gana).toBe(4);
    expect(g.gloria).toBe((60 + 20) * 4);
    expect(g.efeitos?.map((e) => e.amuleto)).toEqual(['Marca de Ferro', 'Marca Benta']);
  });

  it('Vidro dobra a Gana', () => {
    const m = maoVencida([carta(1, 'espadas', 'vidro'), carta(1, 'paus'), C4]);
    expect(calcularGloria(m, 0).gana).toBe((1 + 1) * 2);
  });

  it('Pedra empata com a carta logo acima em vez de perder', () => {
    expect(compararCartas(carta(2, 'copas', 'pedra'), carta(3, 'copas'))).toBe(0);
    expect(compararCartas(carta(3, 'copas'), carta(2, 'copas', 'pedra'))).toBe(0);
    expect(compararCartas(carta(2, 'copas', 'pedra'), carta(1, 'espadas'))).toBeLessThan(0);
    expect(compararCartas(carta(2, 'copas'), carta(3, 'copas'))).toBeLessThan(0);
  });

  it('Coringa conta como qualquer naipe no envido e na flor', () => {
    expect(pontosEnvido([carta(7, 'copas'), carta(6, 'espadas', 'coringa'), carta(12, 'ouros')])).toBe(33);
    expect(temFlor([carta(7, 'copas'), carta(5, 'copas'), carta(6, 'espadas', 'coringa')])).toBe(true);
  });
});

describe('Regras de envido dos amuletos', () => {
  it('Relógio de Bolso: naipes vizinhos somam no envido', () => {
    const cs = [carta(7, 'espadas'), carta(6, 'paus'), carta(4, 'copas')];
    expect(pontosEnvido(cs)).toBe(7);
    expect(pontosEnvido(cs, { naipesVizinhos: true })).toBe(33);
  });

  it('Laço Trançado: um ás completa a flor', () => {
    const cs = [carta(1, 'espadas'), carta(5, 'copas'), carta(6, 'copas')];
    expect(temFlor(cs)).toBe(false);
    expect(temFlor(cs, { asNaFlor: true })).toBe(true);
    expect(pontosFlor(cs, { asNaFlor: true })).toBe(32);
    const m = new Mao({ cartas: [cs, [O3, C2, E6]], mao: 0, regrasEnvido: [{ asNaFlor: true }, {}] });
    expect(pode(m, cantar('flor'))).toBe(true);
  });

  it('Boleadeira: o adversário não pode subir o truco', () => {
    const m = new Mao({ cartas: [[carta(1, 'espadas'), C4, carta(5, 'paus')], [O3, C2, E6]], mao: 0, naoSobeTruco: 1 });
    m.aplicar(cantar('truco'));
    expect(pode(m, cantar('retruco'))).toBe(false);
    expect(pode(m, { tipo: 'quero' })).toBe(true);
  });

  it('Boleadeira vale no jogo: amuleto liga a regra na mesa', () => {
    const c = new Corrida(aleatorioComSemente(5));
    c.amuletos = [{ id: 'boleadeira' }];
    const mesa = c.iniciarMesa();
    const m = mesa.novaMao();
    expect(m.naoSobeTruco).toBe(1);
  });
});

describe('Mão com regras de chefe', () => {
  it('sem envido (Delegado), mas a flor continua', () => {
    const flor = [carta(1, 'copas'), carta(5, 'copas'), carta(6, 'copas')];
    const m = new Mao({ cartas: [flor, [O3, C2, E6]], mao: 0, semEnvido: true });
    expect(pode(m, cantar('envido'))).toBe(false);
    expect(pode(m, cantar('falta_envido'))).toBe(false);
    expect(pode(m, cantar('flor'))).toBe(true);
  });

  it('vaza parda vai para o adversário (Juiz de Paz)', () => {
    const m = new Mao({
      cartas: [[carta(3, 'copas'), C4, carta(5, 'paus')], [O3, C2, E6]],
      mao: 0,
      pardaPara: 1,
    });
    m.aplicar(jogar(carta(3, 'copas')));
    m.aplicar(jogar(O3));
    expect(m.vazas[0]!.vencedor).toBe(1);
  });

  it('carta repetida: joga a peça escolhida, com a marca dela', () => {
    const lisa = carta(7, 'copas');
    const marcada = carta(7, 'copas', 'ferro');
    const m = new Mao({ cartas: [[lisa, marcada, C4], [O3, C2, E6]], mao: 0 });
    m.aplicar(jogar(marcada));
    expect(m.vazas[0]!.cartas[0]).toBe(marcada);
    expect(m.cartasNaMao(0)).toContain(lisa);
  });
});

describe('Mesa com regras de chefe', () => {
  it('o adversário pode começar com tentos', () => {
    expect(new Mesa({ metaGloria: 100, tentosIniciaisAdversario: 4 }).tentosAdversario).toBe(4);
  });

  it('aoDarCartas mexe nas cartas e deixa um aviso', () => {
    const mesa = new Mesa({
      metaGloria: 100,
      aoDarCartas: ({ minhas, resto }) => {
        minhas[0] = resto.shift()!;
        return { aviso: 'troquei' };
      },
    });
    const m = mesa.novaMao([
      [carta(1, 'espadas'), C4, carta(5, 'paus')],
      [O3, C2, E6],
    ]);
    expect(mesa.avisoDaMao).toBe('troquei');
    expect(m.cartasNaMao(0).some((c) => mesmaCarta(c, carta(1, 'espadas')))).toBe(false);
  });
});

/** Corrida já na mesa do Patrão do pago 1, com o chefe escolhido. */
function corridaNoPatrao(chefe: (typeof PATROES)[number] | (typeof ASSOMBRACOES)[number], semente = 1) {
  const c = new Corrida(aleatorioComSemente(semente));
  c.chefes[0] = chefe;
  c.mesaIndice = 2;
  return c;
}

/** Joga uma mão em que o jogador vence as duas vazas com as duas primeiras cartas. */
function venceMao(mesa: Mesa, minhas: Carta[]) {
  const m = mesa.novaMao([minhas, [O3, C2, E6]]);
  if (m.quemDecide === 1) {
    m.aplicar(jogar(O3));
    m.aplicar(jogar(minhas[0]!));
  } else {
    m.aplicar(jogar(minhas[0]!));
    m.aplicar(jogar(O3));
  }
  m.aplicar(jogar(minhas[1]!));
  m.aplicar(jogar(C2));
  return mesa.encerrarMao();
}

describe('Chefes', () => {
  it('sorteia 7 Patrões diferentes e uma Assombração no último pago', () => {
    const c = new Corrida(aleatorioComSemente(9));
    expect(c.chefes).toHaveLength(8);
    const patroes = c.chefes.slice(0, 7);
    expect(new Set(patroes).size).toBe(7);
    expect(patroes.every((p) => (PATROES as readonly string[]).includes(p))).toBe(true);
    expect((ASSOMBRACOES as readonly string[]).includes(c.chefes[7]!)).toBe(true);
    expect(c.chefeAtual).toBeNull();
    c.mesaIndice = 2;
    expect(c.chefeAtual).toBe(c.chefes[0]);
  });

  it('Agiota: meta 25% maior e prêmio da mesa em dobro', () => {
    const c = corridaNoPatrao('agiota');
    expect(c.meta).toBe(550);
    const mesa = c.iniciarMesa();
    mesa.gloria = 550;
    c.concluirMesa();
    expect(c.ultimaRecompensa?.mesa).toBe(10);
  });

  it('Posteiro: 1 mate; Domador desliga o amuleto da esquerda', () => {
    expect(corridaNoPatrao('posteiro').matesPorMesa).toBe(1);
    const c = corridaNoPatrao('domador');
    c.amuletos = [{ id: 'chaleira_chiando' }, { id: 'cuia_do_vo' }];
    expect(c.amuletosAtivos.map((a) => a.id)).toEqual(['cuia_do_vo']);
    expect(c.matesPorMesa).toBe(3);
  });

  it('Tropeiro, Mula sem Cabeça e Delegado mudam a mesa', () => {
    expect(corridaNoPatrao('tropeiro').iniciarMesa().tentosAdversario).toBe(4);
    expect(corridaNoPatrao('mula_sem_cabeca').iniciarMesa().alvoAdversario).toBe(9);
    const m = corridaNoPatrao('delegado').iniciarMesa().novaMao();
    expect(m.semEnvido).toBe(true);
  });

  it('Juiz de Paz: parda é do adversário', () => {
    const m = corridaNoPatrao('juiz_de_paz').iniciarMesa().novaMao();
    expect(m.pardaPara).toBe(1);
  });

  it('Castelhano: ouros não dão Lastro', () => {
    const mesa = corridaNoPatrao('castelhano').iniciarMesa();
    const r = venceMao(mesa, [carta(7, 'ouros'), carta(1, 'paus'), C4]);
    expect(r.lastro).toBe(19);
  });

  it('Bolicheiro: cada "não quero" custa 2 pila', () => {
    const c = corridaNoPatrao('bolicheiro');
    c.pila = 10;
    const mesa = c.iniciarMesa();
    const m = mesa.novaMao([[carta(4, 'paus'), C4, carta(5, 'paus')], [O3, C2, E6]]);
    if (m.quemDecide === 0) m.aplicar(jogar(carta(4, 'paus')));
    m.aplicar(cantar('truco'));
    m.aplicar({ tipo: 'nao_quero' });
    mesa.encerrarMao();
    mesa.gloria = mesa.metaGloria;
    c.concluirMesa();
    expect(c.ultimaRecompensa?.multas).toBe(-2);
  });

  it('Boitatá leva a carta de maior Lastro a cada mão', () => {
    const mesa = corridaNoPatrao('boitata').iniciarMesa();
    const m = mesa.novaMao([[carta(1, 'espadas'), C4, carta(5, 'paus')], [O3, C2, E6]]);
    expect(mesa.avisoDaMao).toContain('Espadão');
    expect(m.cartasNaMao(0).some((c) => mesmaCarta(c, carta(1, 'espadas')))).toBe(false);
  });

  it('Lobisomem: na terceira mão as cartas fracas vencem', () => {
    const mesa = corridaNoPatrao('lobisomem').iniciarMesa();
    for (let i = 0; i < 2; i++) {
      const m = mesa.novaMao();
      expect(mesa.avisoDaMao).toBeNull();
      if (m.quemDecide === 1) m.aplicar({ tipo: 'ir_ao_baralho' });
      else m.aplicar({ tipo: 'ir_ao_baralho' });
      mesa.encerrarMao();
    }
    const m = mesa.novaMao();
    expect(mesa.avisoDaMao).toContain('Lua cheia');
    expect(m.comparar(carta(4, 'copas'), carta(1, 'espadas'))).toBeGreaterThan(0);
  });

  it('Teiniaguá esconde as cartas', () => {
    expect(corridaNoPatrao('teiniagua').escondeCartas).toBe(true);
  });

  it('Charlatão truca logo de cara; Comadre foge do envido que perde', () => {
    const charlatao = botDaMesa('patrao', 'charlatao');
    const m = new Mao({ cartas: [[O3, C2, E6], [carta(4, 'paus'), C4, carta(5, 'ouros')]], mao: 1 });
    expect(charlatao(m, () => 0.5)).toEqual(cantar('truco'));

    const comadre = botDaMesa('patrao', 'comadre');
    // Jogador 0 tem envido 33; a Comadre tem 6.
    const m2 = new Mao({ cartas: [[carta(7, 'copas'), carta(6, 'copas'), C4], [carta(4, 'paus'), carta(6, 'ouros'), carta(12, 'espadas')]], mao: 0 });
    m2.aplicar(cantar('envido'));
    expect(comadre(m2, () => 0.5)).toEqual({ tipo: 'nao_quero' });
  });
});

describe('Marcas na corrida', () => {
  it('Ouro dá pila e Vidro pode quebrar e sair do baralho', () => {
    const c = new Corrida(() => 0); // sorte zero: o vidro sempre quebra
    const vidro = carta(1, 'paus', 'vidro');
    const ouro = carta(1, 'espadas', 'ouro');
    c.baralho = [...criarBaralho().filter((x) => !mesmaCarta(x, vidro) && !mesmaCarta(x, ouro)), vidro, ouro];
    const mesa = c.iniciarMesa();
    const r = venceMao(mesa, [ouro, vidro, C4]);
    expect(r.efeitos?.some((e) => e.texto.includes('quebrou'))).toBe(true);
    expect(c.baralho).not.toContain(vidro);
    expect(c.baralho).toHaveLength(39);
    mesa.gloria = mesa.metaGloria;
    c.concluirMesa();
    expect(c.ultimaRecompensa?.marcas).toBe(2);
  });
});

/** Corrida no Bolicho com os causos dados. */
function noBolicho(causos: Corrida['causos'], semente = 4) {
  const c = new Corrida(aleatorioComSemente(semente));
  c.fase = 'bolicho';
  c.causos = [...causos];
  return c;
}
const indice = (c: Corrida, x: Carta) => c.baralho.findIndex((y) => mesmaCarta(x, y));

describe('Causos', () => {
  it('Ferreiro sobe a carta um degrau', () => {
    const c = noBolicho(['ferreiro']);
    const k = indice(c, carta(6, 'copas'));
    c.usarCauso(0, [k]);
    expect(c.baralho[k]).toEqual(carta(7, 'copas'));
    expect(c.causos).toHaveLength(0);
  });

  it('Ferreiro não gasta o causo numa carta que já é a mais forte do naipe', () => {
    const c = noBolicho(['ferreiro']);
    for (const topo of [carta(1, 'paus'), carta(1, 'espadas'), carta(7, 'ouros'), carta(3, 'copas')]) {
      expect(indice(c, topo)).toBeGreaterThanOrEqual(0);
      expect(c.podeUsarCauso(0, [indice(c, topo)])).toBe(false);
    }
    expect(c.podeUsarCauso(0, [indice(c, carta(6, 'copas'))])).toBe(true);
    expect(c.podeUsarCauso(0, [indice(c, carta(1, 'paus')), indice(c, carta(6, 'copas'))])).toBe(false);
    expect(() => c.usarCauso(0, [indice(c, carta(1, 'paus'))])).toThrow();
    expect(c.causos).toEqual(['ferreiro']);
  });

  it('Lavadeira pinta as cartas com o naipe da primeira', () => {
    const c = noBolicho(['lavadeira']);
    const ks = [indice(c, carta(5, 'ouros')), indice(c, carta(4, 'paus')), indice(c, carta(2, 'espadas'))];
    c.usarCauso(0, ks);
    expect(ks.map((k) => c.baralho[k]!.naipe)).toEqual(['ouros', 'ouros', 'ouros']);
    expect(() => noBolicho(['lavadeira']).usarCauso(0, [0])).toThrow();
  });

  it('Gaiteiro copia a carta com a marca', () => {
    const c = noBolicho(['gaiteiro']);
    c.baralho[0] = carta(1, 'espadas', 'benta');
    c.usarCauso(0, [0]);
    expect(c.baralho).toHaveLength(41);
    expect(c.baralho[40]).toEqual(carta(1, 'espadas', 'benta'));
  });

  it('Carneador tira cartas, mas não deixa o baralho ficar menor que 20', () => {
    const c = noBolicho(['carneador']);
    c.usarCauso(0, [0, 1]);
    expect(c.baralho).toHaveLength(38);
    const d = noBolicho(['carneador']);
    d.baralho = d.baralho.slice(0, 21);
    expect(d.podeUsarCauso(0, [0, 1])).toBe(false);
    expect(d.podeUsarCauso(0, [0])).toBe(true);
  });

  it('Benzedeira benze o canto mais vencido', () => {
    const c = noBolicho(['benzedeira']);
    c.vitoriasPorCanto = { envido: 3, truco: 1 };
    c.usarCauso(0);
    expect(c.niveis.envido).toBe(2);
  });

  it('Contrabandista dobra o pila até +20', () => {
    const c = noBolicho(['contrabandista', 'contrabandista']);
    c.pila = 7;
    c.usarCauso(0);
    expect(c.pila).toBe(14);
    c.pila = 30;
    c.usarCauso(0);
    expect(c.pila).toBe(50);
  });

  it('Peregrino traz um amuleto Comum, se houver vaga', () => {
    const c = noBolicho(['peregrino']);
    c.usarCauso(0);
    expect(c.amuletos).toHaveLength(1);
    expect(AMULETOS[c.amuletos[0]!.id].raridade).toBe('comum');
  });

  it('Ferrador grava uma marca', () => {
    const c = noBolicho(['ferrador']);
    c.usarCauso(0, [3]);
    expect(c.baralho[3]!.marca).toBeDefined();
  });

  it('causos só no Bolicho e no máximo 2', () => {
    const c = new Corrida(aleatorioComSemente(2));
    c.causos = ['contrabandista'];
    expect(c.podeUsarCauso(0)).toBe(false);
    c.fase = 'recompensa';
    c.pila = 50;
    c.irAoBolicho();
    c.causos = ['ferreiro', 'gaiteiro'];
    c.oferta[2] = { tipo: 'causo', id: 'ferrador', preco: 3 };
    expect(c.podeComprar(2)).toBe(false);
  });
});

describe('Malas de mascate', () => {
  it('o Bolicho oferece 4 amuletos, 6 causos e benzeduras (pelo menos 2 de cada) e 1 mala', () => {
    for (let s = 1; s <= 50; s++) {
      const c = new Corrida(aleatorioComSemente(s));
      c.fase = 'recompensa';
      c.irAoBolicho();
      expect(c.oferta).toHaveLength(11);
      expect(c.oferta.filter((o) => o.tipo === 'amuleto')).toHaveLength(4);
      const causos = c.oferta.filter((o) => o.tipo === 'causo').length;
      const benzeduras = c.oferta.filter((o) => o.tipo === 'benzedura').length;
      expect(causos + benzeduras).toBe(6);
      expect(causos).toBeGreaterThanOrEqual(2);
      expect(benzeduras).toBeGreaterThanOrEqual(2);
      expect(c.oferta[10]!.tipo).toBe('mala');
    }
  });

  it('comprar a mala abre 3 opções; levar uma ou nenhuma', () => {
    const c = new Corrida(aleatorioComSemente(11));
    c.fase = 'recompensa';
    c.pila = 50;
    c.irAoBolicho();
    c.oferta[4] = { tipo: 'mala', mala: 'cartas', preco: 4 };
    c.comprar(4);
    expect(c.pila).toBe(46);
    expect(c.malaAberta?.opcoes).toHaveLength(3);
    expect(c.podeComprar(0)).toBe(false); // primeiro escolhe da mala
    const escolhida = c.malaAberta!.opcoes[1]!;
    c.escolherDaMala(1);
    expect(c.malaAberta).toBeNull();
    expect(c.baralho).toHaveLength(41);
    if (escolhida.tipo === 'carta') expect(c.baralho[40]!.marca).toBeDefined();

    c.oferta[4] = { tipo: 'mala', mala: 'causos', preco: 4 };
    c.comprar(4);
    c.escolherDaMala();
    expect(c.causos).toHaveLength(0);

    // Sem vaga para causos, a mala de causos não pode ser comprada.
    c.causos = ['ferreiro', 'gaiteiro'];
    c.oferta[4] = { tipo: 'mala', mala: 'causos', preco: 4 };
    expect(c.podeComprar(4)).toBe(false);
  });
});

describe('Pular o Capataz', () => {
  it('troca a mesa por uma prenda e vai direto ao Patrão', () => {
    const c = new Corrida(aleatorioComSemente(6));
    expect(c.podePularCapataz).toBe(false);
    c.mesaIndice = 1;
    expect(c.podePularCapataz).toBe(true);
    c.pularCapataz();
    expect(c.fase).toBe('prenda');
    expect(c.prendas.map((p) => p.tipo)).toEqual(['mala', 'benzedura', 'pila']);
    c.escolherPrenda(2);
    expect(c.pila).toBe(14);
    expect(c.fase).toBe('mesa');
    expect(c.tipoMesa).toBe('patrao');
  });

  it('a prenda da mala abre a mala antes do Patrão', () => {
    const c = new Corrida(aleatorioComSemente(6));
    c.mesaIndice = 1;
    c.pularCapataz();
    c.escolherPrenda(0);
    expect(c.fase).toBe('prenda');
    expect(c.malaAberta).not.toBeNull();
    c.escolherDaMala(0);
    expect(c.fase).toBe('mesa');
    expect(c.mesaIndice).toBe(2);
  });

  it('depois de jogar uma mão, não dá mais para pular', () => {
    const c = new Corrida(aleatorioComSemente(6));
    c.mesaIndice = 1;
    const m = c.iniciarMesa().novaMao();
    m.aplicar({ tipo: 'ir_ao_baralho' });
    expect(c.podePularCapataz).toBe(false);
  });
});

describe('Pular o Peão', () => {
  it('troca o Peão por uma prenda e vai direto ao Capataz', () => {
    const c = new Corrida(aleatorioComSemente(6));
    expect(c.podePular).toBe(true);
    expect(c.podePularCapataz).toBe(false);
    c.pularMesa();
    expect(c.fase).toBe('prenda');
    c.escolherPrenda(2);
    expect(c.tipoMesa).toBe('capataz');
    expect(c.resultadoNoPago(0)).toBe('pulada');
  });

  it('dá para pular o Peão e o Capataz em seguida, mas nunca o Patrão', () => {
    const c = new Corrida(aleatorioComSemente(6));
    c.pularMesa();
    c.escolherPrenda(2);
    c.pularMesa();
    c.escolherPrenda(2);
    expect(c.tipoMesa).toBe('patrao');
    expect(c.pila).toBe(24);
    expect(c.podePular).toBe(false);
    expect(() => c.pularMesa()).toThrow();
  });
});

describe('Informações das mesas do pago', () => {
  it('mostra meta e prêmio de cada mesa, com o Agiota cobrando mais', () => {
    const c = new Corrida(aleatorioComSemente(6));
    expect(c.infoMesa(0)).toMatchObject({ tipo: 'peao', meta: 160, premio: 3, chefe: null });
    expect(c.infoMesa(1)).toMatchObject({ tipo: 'capataz', meta: 280, premio: 4 });
    c.chefes[0] = 'agiota';
    expect(c.infoMesa(2)).toMatchObject({ tipo: 'patrao', chefe: 'agiota', meta: 550, premio: 10 });
  });

  it('marca a mesa vencida e a pulada', () => {
    const c = new Corrida(aleatorioComSemente(6));
    expect(c.resultadoNoPago(0)).toBeNull();
    c.mesaIndice = 1;
    expect(c.resultadoNoPago(0)).toBe('vitoria');
  });
});

describe('Salvar com as novidades', () => {
  it('chefes, causos e mala voltam iguais', () => {
    const c = new Corrida(aleatorioComSemente(8));
    c.causos = ['ferrador'];
    c.vitoriasPorCanto = { truco: 2 };
    c.malaAberta = { mala: 'benzeduras', opcoes: [{ tipo: 'benzedura', alvo: 'flor' }] };
    const d = Corrida.deDados(c.paraDados());
    expect(d.chefes).toEqual(c.chefes);
    expect(d.causos).toEqual(['ferrador']);
    expect(d.malaAberta).toEqual(c.malaAberta);
    expect(d.vitoriasPorCanto).toEqual({ truco: 2 });
  });

  it('save antigo, sem chefes, ganha chefes novos', () => {
    const dados = new Corrida(aleatorioComSemente(8)).paraDados();
    delete dados.chefes;
    delete dados.causos;
    const d = Corrida.deDados(dados);
    expect(d.chefes).toHaveLength(8);
    expect(d.causos).toEqual([]);
  });
});
