import { describe, expect, it } from 'vitest';
import {
  type Acao,
  type Canto,
  type Carta,
  ASSOMBRACOES,
  AMULETOS,
  CAUSOS,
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
  it('sorteia Patrões diferentes e duas Assombrações diferentes, nos pagos 4 e 8', () => {
    const vistas = new Set<string>();
    for (let s = 0; s < 200; s++) {
      const { chefes } = new Corrida(aleatorioComSemente(s));
      expect(new Set(chefes).size).toBe(8);
      chefes.forEach((id, i) => {
        const assombracao = i === 3 || i === 7;
        expect(((assombracao ? ASSOMBRACOES : PATROES) as readonly string[]).includes(id)).toBe(true);
        if (assombracao) vistas.add(id);
      });
    }
    expect(vistas.size).toBe(ASSOMBRACOES.length);
    const c = new Corrida(aleatorioComSemente(9));
    expect(c.chefeAtual).toBeNull();
    c.mesaIndice = 2;
    expect(c.chefeAtual).toBe(c.chefes[0]);
  });

  it('Agiota: meta 25% maior e prêmio da mesa em dobro', () => {
    const c = corridaNoPatrao('agiota');
    expect(c.meta).toBe(756);
    const mesa = c.iniciarMesa();
    mesa.gloria = 756;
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
    // A tela queima a que saiu no lugar da que entrou.
    expect(mesa.cartaQueimada!.sai).toEqual(carta(1, 'espadas'));
    expect(m.cartasNaMao(0)[0]).toBe(mesa.cartaQueimada!.entra);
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

  it('Teiniaguá esconde o número de duas das três cartas, e a que entra no lugar também', () => {
    const c = corridaNoPatrao('teiniagua');
    expect(c.escondeCartas).toBe(true);
    const mesa = c.iniciarMesa();
    const m = mesa.novaMao();
    const [a, b, d] = m.cartasNaMao(0);
    expect([a, b, d].map((x) => m.semNumero.has(x!))).toEqual([false, true, true]);
    const entra = carta(4, 'copas');
    m.trocarCartas(0, [b!], [entra]);
    expect(m.semNumero.has(entra)).toBe(true);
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
    // O passo conta à tela qual carta quebrou, e em que vaza ela está.
    expect(r.passos!.filter((p) => p.quebrou)).toMatchObject([{ quebrou: vidro, vaza: expect.any(Number) }]);
    expect(c.baralho).toHaveLength(39);
    mesa.gloria = mesa.metaGloria;
    c.concluirMesa();
    expect(c.ultimaRecompensa?.marcas).toBe(3);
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

/** Corrida numa mesa, com a mão dada (cartas tiradas do baralho do jogador). */
function naMesa(causos: Corrida['causos'], minhas: Carta[], semente = 4) {
  const c = new Corrida(aleatorioComSemente(semente));
  c.causos = [...causos];
  const mesa = c.iniciarMesa();
  const mm = minhas.map((x) => c.baralho.find((y) => mesmaCarta(x, y))!);
  const dele = [carta(4, 'ouros'), carta(5, 'paus'), carta(6, 'ouros')].filter((x) => !minhas.some((y) => mesmaCarta(x, y)));
  const mao = mesa.novaMao([mm, dele.slice(0, 3)]);
  return { c, mesa, mao, mm };
}
const noBaralho = (c: Corrida, x: Carta) => c.baralho.filter((y) => mesmaCarta(x, y) && y.marca === x.marca).length;

describe('Causos', () => {
  it('Ferreiro sobe a carta da mão e do baralho um degrau', () => {
    const { c, mao } = naMesa(['ferreiro'], [carta(6, 'copas'), carta(2, 'paus'), carta(12, 'ouros')]);
    c.usarCauso(0, [0]);
    expect(mao.cartasNaMao(0)[0]).toEqual(carta(7, 'copas'));
    expect(noBaralho(c, carta(7, 'copas'))).toBe(2);
    expect(noBaralho(c, carta(6, 'copas'))).toBe(0);
    expect(c.causos).toHaveLength(0);
  });

  it('Ferreiro não gasta o causo numa carta que já é a mais forte do naipe', () => {
    const { c } = naMesa(['ferreiro'], [carta(1, 'paus'), carta(6, 'copas'), carta(12, 'ouros')]);
    expect(c.podeUsarCauso(0, [0])).toBe(false);
    expect(c.podeUsarCauso(0, [0, 1])).toBe(false);
    expect(c.podeUsarCauso(0, [1])).toBe(true);
    expect(() => c.usarCauso(0, [0])).toThrow();
    expect(c.causos).toEqual(['ferreiro']);
  });

  it('no Bolicho o causo se vende: 1 pila, ou 2 pela visagem, e a vaga abre', () => {
    const c = new Corrida(aleatorioComSemente(5));
    c.causos = ['ferreiro', 'anhanga'];
    expect(c.podeVenderCauso(0)).toBe(false);
    expect(() => c.venderCauso(0)).toThrow();
    c.fase = 'bolicho';
    const antes = c.pila;
    expect(c.podeDescartarCauso(0)).toBe(false);
    c.venderCauso(1);
    expect(c.pila).toBe(antes + 2);
    expect(c.causos).toEqual(['ferreiro']);
    c.venderCauso(0);
    expect(c.pila).toBe(antes + 3);
    expect(c.causos).toEqual([]);
    expect(() => c.venderCauso(0)).toThrow();
  });

  it('na mesa o causo se descarta a qualquer hora da mão, sem ganhar nada nem contar como usado', () => {
    const { c, mao, mm } = naMesa(['ferreiro', 'romaria'], [carta(6, 'copas'), carta(2, 'paus'), carta(12, 'ouros')]);
    const antes = c.pila;
    if (mao.quemDecide === 0) mao.aplicar({ tipo: 'jogar', carta: mm[0]! });
    expect(c.podeVenderCauso(0)).toBe(false);
    c.descartarCauso(0);
    expect(c.causos).toEqual(['romaria']);
    expect(c.pila).toBe(antes);
    expect(c.podeDescartarCauso(1)).toBe(false);
    expect(() => c.descartarCauso(1)).toThrow();
  });

  it('causos de mão só antes de jogar e de cantar, e nunca no Bolicho', () => {
    const { c, mao, mm } = naMesa(['ferreiro', 'ferreiro'], [carta(6, 'copas'), carta(2, 'paus'), carta(12, 'ouros')]);
    expect(c.podeCausoDeMao).toBe(true);
    mao.aplicar(jogar(mm[0]!));
    expect(c.podeUsarCauso(0, [0])).toBe(false);
    const d = noBolicho(['ferreiro']);
    expect(d.podeUsarCauso(0, [0])).toBe(false);
  });

  it('Lavadeira pinta as cartas com o naipe da primeira (e dá flor)', () => {
    const { c, mao } = naMesa(['lavadeira'], [carta(5, 'espadas'), carta(4, 'paus'), carta(2, 'copas')]);
    c.usarCauso(0, [0, 1, 2]);
    expect(mao.cartasNaMao(0).map((x) => x.naipe)).toEqual(['espadas', 'espadas', 'espadas']);
    expect(mao.temFlorDe(0)).toBe(true);
    expect(c.podeUsarCauso(0, [0])).toBe(false);
  });

  it('Gaiteiro põe no baralho uma cópia com a marca', () => {
    const { c, mm } = naMesa(['gaiteiro'], [carta(1, 'espadas'), carta(2, 'paus'), carta(12, 'ouros')]);
    const k = c.baralho.indexOf(mm[0]!);
    c.baralho[k] = carta(1, 'espadas', 'benta');
    // A carta da mão é a peça antiga; a cópia sai dela.
    c.usarCauso(0, [0]);
    expect(c.baralho).toHaveLength(41);
  });

  it('cada causo de marca grava a sua marca', () => {
    const pares = [
      ['ferrador', 'ferro'],
      ['garimpeiro', 'ouro'],
      ['padre', 'benta'],
      ['pedreiro', 'pedra'],
      ['vidraceiro', 'vidro'],
      ['mascarado', 'coringa'],
    ] as const;
    for (const [id, marca] of pares) {
      const { c, mao } = naMesa([id], [carta(6, 'copas'), carta(2, 'paus'), carta(12, 'ouros')]);
      c.usarCauso(0, [1]);
      expect(mao.cartasNaMao(0)[1]!.marca).toBe(marca);
      expect(noBaralho(c, carta(2, 'paus', marca))).toBe(1);
    }
  });

  it('Benzedeira sobe a benzedura mais alta (no empate, a do jeito que você mais venceu)', () => {
    const c = noBolicho(['benzedeira', 'benzedeira']);
    c.niveis = { envido: 2 };
    c.usarCauso(0);
    expect(c.niveis.envido).toBe(3);
    c.niveis = {};
    c.vitoriasPorCanto = { contraflor: 3, truco: 2 };
    c.usarCauso(0);
    expect(c.niveis).toEqual({ flor: 2 });
  });

  it('Contrabandista dobra o pila até +20; Tropeiro paga a venda dos amuletos', () => {
    const c = noBolicho(['contrabandista', 'contrabandista', 'tropeiro']);
    c.pila = 7;
    c.usarCauso(0);
    expect(c.pila).toBe(14);
    c.pila = 30;
    c.usarCauso(0);
    expect(c.pila).toBe(50);
    c.amuletos = [{ id: 'cuia_do_vo' }];
    c.usarCauso(0);
    expect(c.pila).toBe(50 + c.precoVenda(0));
  });

  it('Andarilho traz um Incomum; Contador traz 2 causos', () => {
    const c = noBolicho(['andarilho']);
    c.usarCauso(0);
    expect(AMULETOS[c.amuletos[0]!.id].raridade).toBe('incomum');
    const d = noBolicho(['contador']);
    d.amuletos = [{ id: 'mala_de_garupa' }];
    d.usarCauso(0);
    expect(d.causos).toHaveLength(2);
  });

  it('causos de mesa: Bombeiro, Carreira e Romaria', () => {
    const { c, mesa, mao } = naMesa(['bombeiro', 'carreira', 'romaria'], [carta(1, 'espadas'), carta(1, 'paus'), carta(12, 'ouros')]);
    c.usarCauso(0);
    expect(c.cartasEspiadas(mao)).toHaveLength(3);
    expect(c.cartasEspiadas(mao)).toEqual(mao.cartasNaMao(1));
    c.usarCauso(0);
    c.usarCauso(0);
    mao.aplicar(jogar(mao.cartasNaMao(0)[0]!));
    while (!mao.terminada) mao.aplicar(mao.acoesValidas().find((a) => a.tipo === 'jogar')!);
    const r = mesa.encerrarMao();
    const base = calcularGloria(mao, 0, c.niveis);
    expect(r.passos!.filter((p) => p.origem === 'causo').map((p) => p.nome)).toEqual(['Causo da Carreira', 'Causo da Romaria']);
    expect(r.gana).toBe(base.gana * 1.5);
    expect(r.gloria).toBe(Math.floor((base.lastro * 2 + 20 * base.tentos) * base.gana * 1.5));
    expect(noBolicho(['carreira']).podeUsarCauso(0)).toBe(false);
  });

  it('causos no máximo 2 (comprar com vagas cheias não dá)', () => {
    const c = new Corrida(aleatorioComSemente(2));
    c.fase = 'recompensa';
    c.pila = 50;
    c.irAoBolicho();
    c.causos = ['ferreiro', 'gaiteiro'];
    c.oferta[4] = { tipo: 'causo', id: 'ferrador', preco: 3 };
    expect(c.podeComprar(4)).toBe(false);
  });
});

describe('Visagens', () => {
  it('Corpo-Seco faz um espadão e destrói outra carta', () => {
    const { c, mao } = naMesa(['corpo_seco'], [carta(4, 'copas'), carta(2, 'paus'), carta(12, 'ouros')]);
    c.usarCauso(0, [0]);
    expect(mao.cartasNaMao(0)[0]).toEqual(carta(1, 'espadas'));
    expect(c.baralho).toHaveLength(39);
    expect(noBaralho(c, carta(1, 'espadas'))).toBeGreaterThanOrEqual(1);
  });

  it('Boiúna troca uma carta por 2 cópias de outra', () => {
    const { c } = naMesa(['boiuna'], [carta(4, 'copas'), carta(2, 'paus'), carta(12, 'ouros')]);
    c.usarCauso(0, [0, 1]);
    expect(noBaralho(c, carta(4, 'copas'))).toBe(0);
    expect(noBaralho(c, carta(2, 'paus'))).toBe(3);
    expect(c.baralho).toHaveLength(41);
  });

  it('Curupira faz 3 cópias e leva o pila', () => {
    const { c, mao } = naMesa(['curupira'], [carta(4, 'copas'), carta(1, 'paus'), carta(12, 'ouros')]);
    c.pila = 12;
    c.usarCauso(0, [1]);
    expect(mao.cartasNaMao(0)).toEqual([carta(1, 'paus'), carta(1, 'paus'), carta(1, 'paus')]);
    expect(noBaralho(c, carta(1, 'paus'))).toBe(3);
    expect(c.pila).toBe(0);
  });

  it('Caipora dá acabamento ao da direita e destrói o da esquerda; Pisadeira assombra e tira um mate', () => {
    const c = noBolicho(['caipora', 'pisadeira']);
    c.amuletos = [{ id: 'cuia_do_vo' }];
    expect(c.podeUsarCauso(0)).toBe(false);
    c.amuletos = [{ id: 'cuia_do_vo' }, { id: 'pala_de_la' }, { id: 'faca_de_ponta' }];
    c.usarCauso(0);
    expect(c.amuletos.map((a) => a.id)).toEqual(['pala_de_la', 'faca_de_ponta']);
    expect(['prateado', 'dourado', 'encantado']).toContain(c.amuletos[1]!.acabamento);
    expect(c.amuletos[0]!.acabamento).toBeUndefined();
    const mates = c.matesPorMesa;
    c.usarCauso(0);
    expect(c.amuletos.filter((a) => a.acabamento === 'assombrado')).toHaveLength(1);
    expect(c.matesPorMesa).toBe(mates - 1);
    expect(Corrida.deDados(c.paraDados()).matesPorMesa).toBe(mates - 1);
  });

  it('Anhangá sobe todos os cantos', () => {
    const c = noBolicho(['anhanga']);
    c.usarCauso(0);
    expect(c.niveis.truco).toBe(2);
    expect(c.niveis).toEqual({ truco: 2, envido: 2, flor: 2, blefe: 2, carteada: 2 });
  });

  it('visagens não aparecem no Bolicho, só na Mala de Causos', () => {
    let naMala = 0;
    for (let s = 0; s < 200; s++) {
      const c = new Corrida(aleatorioComSemente(s));
      c.fase = 'recompensa';
      c.irAoBolicho();
      c.malaAberta = null;
      for (const i of c.oferta) if (i.tipo === 'causo') expect(CAUSOS[i.id].visagem).toBeFalsy();
      c.pila = 50;
      c.oferta[c.oferta.length - 1] = { tipo: 'mala', mala: 'causos', preco: 4 };
      c.comprar(c.oferta.length - 1);
      naMala += c.malaAberta!.opcoes.filter((o) => o.tipo === 'causo' && CAUSOS[o.id].visagem).length;
    }
    expect(naMala / 600).toBeGreaterThan(0.12);
    expect(naMala / 600).toBeLessThan(0.3);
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
    expect(c.infoMesa(0)).toMatchObject({ tipo: 'peao', meta: 231, premio: 3, chefe: null });
    expect(c.infoMesa(1)).toMatchObject({ tipo: 'capataz', meta: 396, premio: 4 });
    c.chefes[0] = 'agiota';
    expect(c.infoMesa(2)).toMatchObject({ tipo: 'patrao', chefe: 'agiota', meta: 756, premio: 10 });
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

  it('save de antes dos causos novos abre: causos renomeados ou removidos não quebram o Bolicho', () => {
    const c = new Corrida(aleatorioComSemente(3));
    c.fase = 'recompensa';
    c.irAoBolicho();
    const d = c.paraDados() as unknown as Record<string, unknown> & { oferta: unknown[] };
    delete d.benfeitorias;
    delete d.benfeitoriaAVenda;
    d.causos = ['carneador', 'peregrino'];
    d.oferta = [{ tipo: 'causo', id: 'carneador', preco: 3 }, { tipo: 'amuleto', id: 'nao_existe', preco: 3 }, ...d.oferta];
    d.malaAberta = { mala: 'causos', opcoes: [{ tipo: 'causo', id: 'peregrino' }] };
    const r = Corrida.deDados(d as never);
    expect(r.causos).toEqual(['gaiteiro', 'andarilho']);
    expect(r.oferta.every((i) => i.tipo !== 'causo' || i.id in CAUSOS)).toBe(true);
    expect(r.oferta.some((i) => i.tipo === 'amuleto' && !(i.id in AMULETOS))).toBe(false);
    expect(r.malaAberta?.opcoes).toEqual([{ tipo: 'causo', id: 'andarilho' }]);
    expect(r.benfeitoriaAVenda).not.toBeNull();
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
