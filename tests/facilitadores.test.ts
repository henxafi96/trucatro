import { describe, expect, it } from 'vitest';
import {
  Corrida,
  Mao,
  MaoDupla,
  TRILHA,
  carta,
  comparadorComAmuletos,
  forcaDasMinhas,
  naipeNaFrente,
  pontosEnvido,
  pontosFlor,
  regrasEnvidoDosAmuletos,
  temFlor,
  type IdAmuleto,
} from '../src/regras';

const com = (...ids: IdAmuleto[]) => ids.map((id) => ({ id }));
const regras = (...ids: IdAmuleto[]) => regrasEnvidoDosAmuletos(com(...ids));
const comparar = (...ids: IdAmuleto[]) => comparadorComAmuletos(com(...ids));

describe('facilitadores de build', () => {
  const mao = [carta(12, 'espadas'), carta(7, 'copas'), carta(4, 'paus')];

  it('Sete-Léguas: o 7 vale qualquer naipe no envido, não na flor', () => {
    expect(pontosEnvido(mao)).toBe(7);
    expect(pontosEnvido(mao, regras('sete_leguas'))).toBe(31);
    expect(temFlor([carta(7, 'copas'), carta(5, 'paus'), carta(4, 'paus')], regras('sete_leguas'))).toBe(false);
  });

  it('Bombacha de Gala: sota, cavalo e rei valem 5 no envido; a flor não muda', () => {
    const figuras = [carta(12, 'copas'), carta(11, 'copas'), carta(4, 'paus')];
    expect(pontosEnvido(figuras, regras('bombacha_de_gala'))).toBe(30);
    expect(pontosFlor([carta(12, 'copas'), carta(11, 'copas'), carta(4, 'copas')], regras('bombacha_de_gala'))).toBe(24);
  });

  it('Poncho de Duas Caras: as cores formam flor; o envido não muda', () => {
    const escuras = [carta(6, 'espadas'), carta(5, 'paus'), carta(3, 'paus')];
    expect(temFlor(escuras)).toBe(false);
    expect(pontosFlor(escuras, regras('poncho_de_duas_caras'))).toBe(34);
    expect(pontosEnvido(escuras, regras('poncho_de_duas_caras'))).toBe(pontosEnvido(escuras));
  });

  it('Poncho: a Muda de Flor completa pela cor', () => {
    const fica = [carta(5, 'espadas'), carta(4, 'paus')];
    const monte = [carta(1, 'copas'), carta(2, 'copas'), carta(6, 'paus')];
    expect(naipeNaFrente(monte, fica)).toEqual(monte);
    expect(naipeNaFrente(monte, fica, true)[0]).toEqual(carta(6, 'paus'));
  });

  it('Sete Irmãos: os 7 de copas e paus ficam entre o 3 e as manilhas, só para o jogador', () => {
    const c = comparar('sete_irmaos');
    for (const sete of [carta(7, 'copas'), carta(7, 'paus')]) {
      expect(c(sete, carta(3, 'copas'))).toBeGreaterThan(0);
      expect(c(sete, carta(7, 'ouros'))).toBeLessThan(0);
      // O 7 dele continua onde sempre esteve.
      expect(c(carta(3, 'copas'), sete)).toBeGreaterThan(0);
    }
    expect(forcaDasMinhas(com('sete_irmaos'))(carta(7, 'copas'))).toBeGreaterThan(forcaDasMinhas([])(carta(3, 'ouros')));
  });

  it('Cola de Sapateiro: empata com a de um degrau acima, só a sua', () => {
    const c = comparar('cola_de_sapateiro');
    expect(c(carta(2, 'copas'), carta(3, 'ouros'))).toBe(0);
    expect(c(carta(1, 'copas'), carta(3, 'ouros'))).toBeLessThan(0);
    expect(c(carta(3, 'ouros'), carta(2, 'copas'))).toBeGreaterThan(0);
    expect(c(carta(1, 'paus'), carta(1, 'espadas'))).toBe(0);
  });

  it('Cola com Sete Irmãos: o 7 empata com o 7 de ouros', () => {
    expect(comparar('cola_de_sapateiro', 'sete_irmaos')(carta(7, 'copas'), carta(7, 'ouros'))).toBe(0);
  });

  it('na lua cheia, a Cola vale na ordem invertida', () => {
    const c = comparadorComAmuletos(com('cola_de_sapateiro'), true);
    expect(c(carta(5, 'copas'), carta(4, 'ouros'))).toBe(0);
    expect(c(carta(4, 'ouros'), carta(5, 'copas'))).toBeGreaterThan(0);
  });

  it('o adversário lê a própria carta sem o amuleto do jogador, sozinho e em dupla', () => {
    const m = new Mao({ cartas: [[carta(3, 'copas'), carta(4, 'ouros'), carta(5, 'ouros')], [carta(7, 'copas'), carta(4, 'copas'), carta(5, 'copas')]], mao: 0, comparar: comparar('sete_irmaos') });
    expect(m.compararDe(1, carta(7, 'copas'), carta(3, 'copas'))).toBeLessThan(0);
    expect(m.daMaisFraca(1, m.cartasNaMao(1))[2]).toEqual(carta(7, 'copas'));
    const d = new MaoDupla({ cartas: [m.cartasNaMao(0), m.cartasNaMao(1), [carta(6, 'ouros'), carta(6, 'paus'), carta(6, 'copas')], [carta(2, 'ouros'), carta(2, 'paus'), carta(2, 'copas')]], mao: 0, comparar: [comparar('sete_irmaos')] } as ConstructorParameters<typeof MaoDupla>[0]);
    expect(d.compararDe(1, carta(7, 'copas'), carta(3, 'copas'))).toBeLessThan(0);
    expect(d.compararDe(0, carta(7, 'copas'), carta(3, 'copas'))).toBeGreaterThan(0);
  });

  it('entram na corrida; o Poncho é épico e tem passo na trilha', () => {
    const c = new Corrida(() => 0.5);
    c.amuletos = com('sete_irmaos', 'cola_de_sapateiro', 'sete_leguas');
    const m = c.iniciarMesa().novaMao();
    expect(m.comparar(carta(7, 'paus'), carta(3, 'copas'))).toBeGreaterThan(0);
    expect(m.regrasEnvido[0].seteCoringa).toBe(true);
    expect(TRILHA.some((p) => p.amuletos.includes('poncho_de_duas_caras'))).toBe(true);
  });
});
