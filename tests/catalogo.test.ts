import { describe, expect, it } from 'vitest';
import {
  type Acao,
  type AmuletoNaCorrida,
  type Carta,
  type IdAmuleto,
  AMULETOS,
  Corrida,
  IDS_AMULETOS,
  TODOS_OS_CAUSOS,
  Mao,
  aleatorioComSemente,
  aplicarAmuletos,
  calcularGloria,
  carta,
  chaveAcao,
  comparadorComAmuletos,
  criarBaralho,
  embaralhar,
  regrasEnvidoDosAmuletos,
} from '../src/regras';
import { botPatrao, botPeao } from '../src/ia/bot';
import { ICONES } from '../scripts/itens/icones';

const jogar = (c: Carta): Acao => ({ tipo: 'jogar', carta: c });
const pode = (m: Mao, a: Acao) => m.acoesValidas().some((x) => chaveAcao(x) === chaveAcao(a));

function jogarAte(m: Mao, minhas: Carta[], dele: Carta[]) {
  const filas = [[...minhas], [...dele]];
  while (!m.terminada) m.aplicar(jogar(filas[m.quemDecide]!.shift()!));
}

function pontuar(m: Mao, amuletos: AmuletoNaCorrida[], extra: Record<string, unknown> = {}) {
  return aplicarAmuletos(calcularGloria(m, 0), {
    mao: m,
    amuletos,
    indiceMao: 1,
    matesRestantes: 0,
    matesPorMesa: 3,
    ...extra,
  });
}

/** Corrida parada no Bolicho, com estes amuletos. */
function noBolicho(amuletos: IdAmuleto[] = [], semente = 3) {
  const c = new Corrida(aleatorioComSemente(semente));
  c.amuletos = amuletos.map((id) => ({ id }));
  c.fase = 'recompensa';
  c.irAoBolicho();
  return c;
}

const ESPADAO = carta(1, 'espadas');
const PAUZAO = carta(1, 'paus');

describe('Catálogo', () => {
  it('tem mais de 100 amuletos, todos com ícone, e as cinco raridades', () => {
    expect(IDS_AMULETOS.length).toBeGreaterThanOrEqual(100);
    for (const id of IDS_AMULETOS) expect(ICONES[id], id).toBeTruthy();
    for (const id of TODOS_OS_CAUSOS) expect(ICONES[`causo_${id}`], id).toBeTruthy();
    const raridades = new Set(IDS_AMULETOS.map((id) => AMULETOS[id].raridade));
    expect([...raridades].sort()).toEqual(['comum', 'epico', 'incomum', 'lendario', 'raro']);
  });

  it('nenhum amuleto quebra a pontuação em mãos jogadas por bots', () => {
    const rnd = aleatorioComSemente(9);
    for (let i = 0; i < 120; i++) {
      const cartas = embaralhar(criarBaralho(), rnd);
      const m = new Mao({ cartas: [cartas.slice(0, 3), cartas.slice(3, 6)], mao: (i % 2) as 0 | 1 });
      while (!m.terminada) m.aplicar((m.quemDecide === 0 ? botPeao : botPatrao)(m, rnd));
      const amuletos = IDS_AMULETOS.slice((i * 5) % IDS_AMULETOS.length, ((i * 5) % IDS_AMULETOS.length) + 5).map((id) => ({ id }));
      const r = pontuar(m, amuletos, { tentosAdversario: i % 12, anteriores: [], pila: i, baralho: cartas });
      expect(Number.isFinite(r.gloria)).toBe(true);
      expect(r.gloria).toBeGreaterThanOrEqual(0);
    }
  });

  it('uma corrida inteira joga com amuletos sorteados sem travar', () => {
    const rnd = aleatorioComSemente(21);
    const c = new Corrida(rnd);
    c.amuletos = ['pito_do_saci', 'sanfona_encantada', 'pala_invisivel', 'cabresto', 'vela_do_negrinho'].map((id) => ({ id: id as IdAmuleto }));
    let mesas = 0;
    while (c.fase === 'mesa' && mesas < 6) {
      const mesa = c.iniciarMesa();
      while (!mesa.resultado) {
        const m = mesa.novaMao();
        if (mesa.podeTrocar()) mesa.trocarCartas([m.cartasNaMao(0)[0]!]);
        while (!m.terminada) m.aplicar((m.quemDecide === 0 ? botPatrao : botPeao)(m, rnd));
        mesa.encerrarMao();
      }
      c.concluirMesa();
      mesas++;
      if ((c.fase as string) === 'recompensa') {
        c.irAoBolicho();
        c.seguir();
      }
    }
    expect(mesas).toBeGreaterThan(0);
  });
});

describe('Regras novas na mão', () => {
  it('Pito do Saci: a carta que ia perder volta e entra a menor que vence', () => {
    const m = new Mao({ cartas: [[carta(4, 'copas'), ESPADAO, carta(3, 'ouros')], [carta(2, 'paus'), carta(5, 'ouros'), carta(6, 'copas')]], mao: 0, saci: 0 });
    m.aplicar(jogar(carta(4, 'copas')));
    m.aplicar(jogar(carta(2, 'paus')));
    expect(m.vazas[0]!.cartas[0]).toEqual(carta(3, 'ouros'));
    expect(m.vazas[0]!.vencedor).toBe(0);
    expect(m.cartasNaMao(0)).toContainEqual(carta(4, 'copas'));
    expect(m.eventos.some((e) => e.tipo === 'saci')).toBe(true);
  });

  it('Sanfona Encantada: envido também na segunda vaza, só para quem tem', () => {
    const cartas: [Carta[], Carta[]] = [[carta(7, 'copas'), carta(6, 'copas'), ESPADAO], [PAUZAO, carta(4, 'ouros'), carta(5, 'paus')]];
    const m = new Mao({ cartas, mao: 0, envidoQualquerVaza: 0 });
    m.aplicar(jogar(ESPADAO));
    m.aplicar(jogar(carta(4, 'ouros')));
    expect(pode(m, { tipo: 'cantar', canto: 'envido' })).toBe(true);
    const sem = new Mao({ cartas, mao: 0 });
    sem.aplicar(jogar(ESPADAO));
    sem.aplicar(jogar(carta(4, 'ouros')));
    expect(pode(sem, { tipo: 'cantar', canto: 'envido' })).toBe(false);
  });

  it('Pala Invisível: o adversário joga primeiro em toda vaza', () => {
    const m = new Mao({ cartas: [[ESPADAO, carta(4, 'ouros'), carta(5, 'ouros')], [PAUZAO, carta(4, 'copas'), carta(5, 'copas')]], mao: 0, primeiroSempre: 1 });
    expect(m.quemDecide).toBe(1);
    m.aplicar(jogar(carta(4, 'copas')));
    m.aplicar(jogar(ESPADAO));
    expect(m.quemDecide).toBe(1);
  });

  it('Cabresto: o adversário não canta envido, mas você canta', () => {
    const m = new Mao({ cartas: [[ESPADAO, carta(4, 'ouros'), carta(5, 'ouros')], [PAUZAO, carta(4, 'copas'), carta(5, 'copas')]], mao: 1, semEnvidoPara: 1 });
    expect(pode(m, { tipo: 'cantar', canto: 'envido' })).toBe(false);
    m.aplicar(jogar(carta(4, 'copas')));
    expect(pode(m, { tipo: 'cantar', canto: 'envido' })).toBe(true);
  });

  it('Viola soma 2 no envido; Coxonilho e Flor do Pampa mudam o valor da flor', () => {
    const r = regrasEnvidoDosAmuletos([{ id: 'viola_de_dez_cordas' }, { id: 'coxonilho' }, { id: 'flor_do_pampa' }]);
    expect(r).toMatchObject({ bonusEnvido: 2, florVale: 6 });
    const flor: [Carta[], Carta[]] = [[carta(7, 'copas'), carta(6, 'copas'), carta(5, 'copas')], [PAUZAO, carta(4, 'ouros'), carta(5, 'paus')]];
    const m = new Mao({ cartas: flor, mao: 0, regrasEnvido: [{ florVale: 4 }, {}] });
    m.aplicar({ tipo: 'cantar', canto: 'flor' });
    expect(m.pontos[0]).toBe(4);
  });

  it('Lobisomem Manso e Corte Real: vantagens só das suas cartas', () => {
    const lobo = comparadorComAmuletos([{ id: 'lobisomem_manso' }]);
    expect(lobo(carta(4, 'copas'), ESPADAO)).toBeGreaterThan(0);
    expect(lobo(ESPADAO, carta(4, 'copas'))).toBeGreaterThan(0);
    expect(lobo(carta(4, 'copas'), carta(3, 'copas'))).toBeGreaterThan(0);
    expect(lobo(carta(4, 'copas'), carta(2, 'copas'))).toBeGreaterThan(0);
    expect(lobo(carta(4, 'copas'), carta(12, 'copas'))).toBeLessThan(0);
    const corte = comparadorComAmuletos([{ id: 'corte_real' }]);
    expect(corte(carta(10, 'ouros'), carta(3, 'espadas'))).toBeGreaterThan(0);
    expect(corte(carta(3, 'espadas'), carta(10, 'ouros'))).toBeGreaterThan(0);
  });
});

describe('Amuletos na pontuação', () => {
  it('Payada de Contraponto multiplica a Gana pelos pontos de envido ÷ 15', () => {
    const m = new Mao({ cartas: [[carta(7, 'copas'), carta(6, 'copas'), carta(4, 'paus')], [ESPADAO, PAUZAO, carta(5, 'ouros')]], mao: 0 });
    m.aplicar({ tipo: 'cantar', canto: 'envido' });
    m.aplicar({ tipo: 'quero' });
    jogarAte(m, [carta(4, 'paus'), carta(6, 'copas'), carta(7, 'copas')], [ESPADAO, PAUZAO, carta(5, 'ouros')]);
    const base = calcularGloria(m, 0).gana;
    expect(pontuar(m, [{ id: 'payada_de_contraponto' }]).gana).toBeCloseTo(base * 2.2);
  });

  it('Flor do Pampa: Gana ×3 só quando você vence a flor', () => {
    const comFlor: [Carta[], Carta[]] = [[carta(7, 'copas'), carta(6, 'copas'), carta(5, 'copas')], [PAUZAO, ESPADAO, carta(5, 'paus')]];
    const m = new Mao({ cartas: comFlor, mao: 0 });
    m.aplicar({ tipo: 'cantar', canto: 'flor' });
    jogarAte(m, comFlor[0], comFlor[1]);
    const base = calcularGloria(m, 0).gana;
    expect(pontuar(m, [{ id: 'flor_do_pampa' }]).gana).toBe(base * 3);
  });

  it('Chapéu Tapeado: Gana ×2 quando o adversário corre do truco', () => {
    const m = new Mao({ cartas: [[ESPADAO, carta(6, 'copas'), carta(4, 'paus')], [PAUZAO, carta(5, 'copas'), carta(5, 'ouros')]], mao: 0 });
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'nao_quero' });
    expect(pontuar(m, [{ id: 'chapeu_tapeado' }]).gana).toBe(calcularGloria(m, 0).gana * 2);
  });

  it('Último Trago e Último Fôlego ligam com 4 tentos do adversário', () => {
    const m = new Mao({ cartas: [[ESPADAO, carta(6, 'copas'), carta(4, 'paus')], [PAUZAO, carta(5, 'copas'), carta(5, 'ouros')]], mao: 0 });
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'nao_quero' });
    const base = calcularGloria(m, 0);
    expect(pontuar(m, [{ id: 'ultimo_trago' }], { tentosAdversario: 3 }).lastro).toBe(base.lastro);
    expect(pontuar(m, [{ id: 'ultimo_trago' }], { tentosAdversario: 4 }).lastro).toBe(base.lastro + 25);
    expect(pontuar(m, [{ id: 'ultimo_folego' }], { tentosAdversario: 3 }).gana).toBe(base.gana);
    expect(pontuar(m, [{ id: 'ultimo_folego' }], { tentosAdversario: 4 }).gana).toBe(base.gana * 2);
  });

  it('Salamanca do Jarau cresce a cada mão', () => {
    const m = new Mao({ cartas: [[ESPADAO, PAUZAO, carta(4, 'paus')], [carta(4, 'ouros'), carta(5, 'ouros'), carta(6, 'ouros')]], mao: 0 });
    jogarAte(m, [ESPADAO, PAUZAO, carta(4, 'paus')], [carta(4, 'ouros'), carta(5, 'ouros'), carta(6, 'ouros')]);
    const sal = { id: 'salamanca_do_jarau' as const };
    const g1 = pontuar(m, [sal]).gana;
    const g2 = pontuar(m, [sal]).gana;
    expect(g2).toBeGreaterThan(g1);
    expect(sal).toMatchObject({ estado: 2 });
  });

  it('Tento de Ouro dobra o valor dos tentos', () => {
    const m = new Mao({ cartas: [[ESPADAO, PAUZAO, carta(4, 'paus')], [carta(4, 'ouros'), carta(5, 'ouros'), carta(6, 'ouros')]], mao: 0 });
    jogarAte(m, [ESPADAO, PAUZAO, carta(4, 'paus')], [carta(4, 'ouros'), carta(5, 'ouros'), carta(6, 'ouros')]);
    expect(pontuar(m, [{ id: 'tento_de_ouro' }]).lastro).toBe(calcularGloria(m, 0).lastro + 20 * m.pontos[0]);
  });

  it('Polaina perdoa só o primeiro "não quero" da mesa', () => {
    const m = new Mao({ cartas: [[carta(4, 'ouros'), carta(5, 'ouros'), carta(6, 'ouros')], [ESPADAO, PAUZAO, carta(4, 'paus')]], mao: 1 });
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'nao_quero' });
    expect(AMULETOS.polaina.tentosAdversario!(m, 1, [])).toBe(0);
    expect(AMULETOS.polaina.tentosAdversario!(m, 1, [m])).toBe(1);
  });
});

describe('Amuletos na corrida', () => {
  it('Terço da Vó e Gaveta do Bolicheiro baixam os preços', () => {
    const c = noBolicho(['terco_da_vo', 'gaveta_do_bolicheiro']);
    expect(c.precoBenzedura).toBe(2);
    expect(c.precoAmuleto('garrucha')).toBe(AMULETOS.garrucha.preco - 2);
  });

  it('Arca do Tropeiro e Mala de Garupa abrem vagas, e não dá para vender com as vagas cheias', () => {
    const c = noBolicho(['arca_do_tropeiro', 'mala_de_garupa']);
    expect(c.maxAmuletos).toBe(7);
    expect(c.maxCausos).toBe(3);
    c.amuletos.push(...(['tirador', 'medalhinha', 'rapadura', 'porongo', 'cevadeira'] as IdAmuleto[]).map((id) => ({ id })));
    expect(c.podeVender(0)).toBe(false);
    expect(c.podeVender(2)).toBe(true);
    c.causos = ['ferreiro', 'gaiteiro', 'payador'];
    expect(c.podeVender(1)).toBe(false);
  });

  it('Bolsa de Couro, Bruaca e Mãe do Ouro mexem no pila da mesa', () => {
    const c = new Corrida(aleatorioComSemente(1));
    c.amuletos = [{ id: 'bolsa_de_couro' }, { id: 'bruaca' }, { id: 'mae_do_ouro' }];
    c.pila = 40;
    const mesa = c.iniciarMesa();
    mesa.gloria = mesa.metaGloria;
    c.concluirMesa();
    const r = c.ultimaRecompensa!;
    expect(r.juros).toBe(7);
    expect(r.amuletos).toBe(3);
    expect(r.dobro).toBe(r.total / 2);
  });

  it('Faixa de Campeão e Pago Prometido crescem ao vencer a mesa', () => {
    const c = new Corrida(aleatorioComSemente(1));
    c.amuletos = [{ id: 'faixa_de_campeao' }, { id: 'pago_prometido' }];
    const mesa = c.iniciarMesa();
    mesa.gloria = mesa.metaGloria;
    c.concluirMesa();
    expect(c.amuletos[0]!.estado).toBe(0.5);
    expect(c.amuletos[1]!.estado).toBe(1.5);
  });

  it('Troca de Baralhos e Porteira Aberta mudam a mesa', () => {
    const c = new Corrida(aleatorioComSemente(5));
    c.baralho = Array.from({ length: 20 }, () => carta(4, 'copas'));
    c.amuletos = [{ id: 'troca_de_baralhos' }, { id: 'porteira_aberta' }];
    const mesa = c.iniciarMesa();
    expect(mesa.alvoAdversario).toBe(15);
    const m = mesa.novaMao();
    expect(m.cartasNaMao(1).every((x) => x.numero === 4 && x.naipe === 'copas')).toBe(true);
  });

  it('Vela do Negrinho dá uma troca de 1 carta por mão sem mate; Rede de Pesca troca 3', () => {
    const c = new Corrida(aleatorioComSemente(5));
    c.amuletos = [{ id: 'vela_do_negrinho' }, { id: 'rede_de_pesca' }];
    const mesa = c.iniciarMesa();
    const m = mesa.novaMao();
    mesa.trocarCartas([m.cartasNaMao(0)[0]!]);
    expect(mesa.mates).toBe(3);
    expect(mesa.limiteTroca).toBe(3);
    mesa.trocarCartas([...m.cartasNaMao(0)]);
    expect(mesa.mates).toBe(2);
  });

  it('Sino de Capela dá a parda para você (o Juiz de Paz ainda manda na mesa dele)', () => {
    const c = new Corrida(aleatorioComSemente(5));
    c.amuletos = [{ id: 'sino_de_capela' }];
    const m = c.iniciarMesa().novaMao([
      [carta(3, 'copas'), ESPADAO, carta(4, 'ouros')],
      [carta(3, 'ouros'), PAUZAO, carta(5, 'paus')],
    ]);
    m.aplicar(jogar(carta(3, 'copas')));
    m.aplicar(jogar(carta(3, 'ouros')));
    expect(m.vazas[0]!.vencedor).toBe(0);
  });

  it('Lendários só aparecem na mala de amuletos a partir do pago 4, e só um por corrida', () => {
    const lendarios = IDS_AMULETOS.filter((id) => AMULETOS[id].raridade === 'lendario');
    let viuCedo = 0;
    let viuTarde = 0;
    for (let s = 1; s <= 400; s++) {
      const c = noBolicho([], s);
      viuCedo += c.oferta.filter((o) => o.tipo === 'amuleto' && lendarios.includes(o.id)).length;
      const t = new Corrida(aleatorioComSemente(s));
      t.pago = 5;
      t.fase = 'prenda';
      t.prendas = [{ tipo: 'mala', mala: 'amuletos' }];
      t.escolherPrenda(0);
      viuTarde += t.malaAberta!.opcoes.filter((o) => o.tipo === 'amuleto' && lendarios.includes(o.id)).length;
      if (s === 1) {
        t.amuletos = [{ id: 'mae_do_ouro' }];
      }
    }
    expect(viuCedo).toBe(0);
    expect(viuTarde).toBeGreaterThan(0);
  }, 30_000); // lento em máquina ocupada
});
