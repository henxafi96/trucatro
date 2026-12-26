import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { arquivosDeSom, somDoCanto } from '../src/jogo/som';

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
