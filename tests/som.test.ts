import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SONS, somDoCanto } from '../src/jogo/som';

describe('sons', () => {
  it('todo som do jogo tem arquivo, e não sobra arquivo sem uso', () => {
    const esperados = Object.entries(SONS).flatMap(([nome, n]) => Array.from({ length: n }, (_, i) => `${nome}-${i}.mp3`));
    for (const f of esperados) expect(existsSync(`public/sons/${f}`), f).toBe(true);
    expect(readdirSync('public/sons').sort()).toEqual(esperados.sort());
  });

  it('cada canto toca o som da sua família', () => {
    expect(somDoCanto('truco')).toBe('truco');
    expect(somDoCanto('retruco')).toBe('truco');
    expect(somDoCanto('vale_quatro')).toBe('vale4');
    expect(somDoCanto('falta_envido')).toBe('envido');
    expect(somDoCanto('contraflor_resto')).toBe('envido');
  });
});
