import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHEFES } from '../src/regras/chefes';
import { VOZES_ASSOMBRADAS, VOZ_DO_JOGADOR, arquivosDeSom, somDoCanto, vozDoRetrato } from '../src/jogo/som';

describe('sons', () => {
  it('todo som do jogo tem arquivo, e não sobra arquivo sem uso', () => {
    const esperados = arquivosDeSom().map((f) => `${f}.mp3`);
    for (const f of esperados) expect(existsSync(`public/${f}`), f).toBe(true);
    const guardados = ['sons', 'vozes'].flatMap((p) => readdirSync(`public/${p}`).map((f) => `${p}/${f}`));
    expect(guardados.sort()).toEqual(esperados.sort());
  });

  it('cada canto toca o som da sua família', () => {
    expect(somDoCanto('truco')).toBe('truco');
    expect(somDoCanto('retruco')).toBe('truco');
    expect(somDoCanto('vale_quatro')).toBe('vale4');
    expect(somDoCanto('falta_envido')).toBe('envido');
    expect(somDoCanto('contraflor_resto')).toBe('envido');
  });
});

describe('vozes', () => {
  it('cada personagem fala com a voz do seu retrato, nunca com a do jogador', () => {
    expect(vozDoRetrato('comadre')).toBe('1');
    expect(vozDoRetrato('retrato-prenda')).toBe('3');
    expect(vozDoRetrato('campeira')).toBe('4');
    expect(vozDoRetrato('retrato-teiniagua')).toBe('teiniagua');
    expect(vozDoRetrato('peao')).toBe('homem');
    expect(vozDoRetrato(null)).toBe('homem');
    const doJogador: string[] = Object.values(VOZ_DO_JOGADOR);
    for (const r of ['comadre', 'prenda', 'campeira', 'peao', 'lobisomem']) expect(doJogador).not.toContain(vozDoRetrato(r));
  });

  it('toda assombração tem a sua voz', () => {
    const assombrados = Object.entries(CHEFES).filter(([, c]) => 'assombracao' in c && c.assombracao);
    expect([...VOZES_ASSOMBRADAS].sort()).toEqual(assombrados.map(([id]) => id).sort());
  });
});
