import { describe, expect, it } from 'vitest';
import { BancoNaMemoria } from '../src/rankeado/banco-memoria';
import { Servidor } from '../src/rankeado/servidor';
import { CONTAGENS_POR_PEDIDO, semEnderecos } from '../src/rankeado/uso';

function mesa() {
  const banco = new BancoNaMemoria();
  const servidor = new Servidor({ banco, agora: () => 1e12, sortear: () => 0.5, novoId: () => 'x', resumir: async (t) => `#${t}`.padEnd(200, '.').slice(-200), avisar: async () => {} });
  return { banco, pedir: (op: string, dados: object = {}, origem = 'casa') => servidor.atender({ op, ...dados }, origem) };
}
const erro = { versao: 'v1', mensagem: 'x is undefined', pilha: 'at a (index-abc.js:1:200)', cena: 'mesa', aparelho: 'iPhone 18.2, Safari' };

describe('números de uso', () => {
  it('soma só o que está na lista', async () => {
    const { banco, pedir } = mesa();
    await pedir('uso', { contagens: [['abriu', 'novo'], ['abriu', 'novo'], ['abriu', 'Fulano'], ['constructor', 'name'], 'abriu', null, ['jogou', 'torre', 'a mais']] });
    expect(banco.contagens).toEqual({ 'abriu:novo': 2 });
  });
  it('não aceita pedido sem fim nem gente mandando sem parar', async () => {
    const { banco, pedir } = mesa();
    await pedir('uso', { contagens: Array(500).fill(['abriu', 'novo']) });
    expect(banco.contagens['abriu:novo']).toBe(CONTAGENS_POR_PEDIDO);
    for (let i = 1; i < 120; i++) await pedir('uso', { contagens: [['abriu', 'antigo']] });
    await expect(pedir('uso', { contagens: [['abriu', 'antigo']] })).rejects.toThrow('Muitos pedidos');
    await pedir('uso', { contagens: [['abriu', 'antigo']] }, 'outra casa');
  });
});

describe('avisos de erro', () => {
  it('junta os iguais e separa por versão', async () => {
    const { banco, pedir } = mesa();
    await pedir('erro', erro);
    await pedir('erro', { ...erro, chave: 'segredo', nome: 'Fulano' });
    await pedir('erro', { ...erro, versao: 'v2' });
    expect([...banco.erros.values()].map((e) => [e.versao, e.vezes])).toEqual([['v1', 2], ['v2', 1]]);
    expect(JSON.stringify([...banco.erros.values()])).not.toMatch(/Fulano|segredo/);
  });
  it('corta o que é grande e recusa o vazio', async () => {
    const { banco, pedir } = mesa();
    await pedir('erro', { ...erro, mensagem: 'a'.repeat(90_000), pilha: 'b '.repeat(40_000) });
    const [e] = [...banco.erros.values()];
    expect([e!.mensagem.length, e!.pilha.length]).toEqual([300, 2000]);
    await expect(pedir('erro', {})).rejects.toThrow('sem mensagem');
  });
  it('tira endereços e e-mails', () => {
    expect(semEnderecos('at f (https://a.b/c/assets/index-x.js:1:234)')).toBe('at f (index-x.js:1:234)');
    expect(semEnderecos('f@https://a.b/c/index-x.js:1:2\ng@https://a.b/c/index-x.js:3:4')).toBe('f@index-x.js:1:2\ng@index-x.js:3:4');
    expect(semEnderecos('falhou https://a.b/c/d.json?sala=1234 aqui')).toBe('falhou d.json aqui');
    expect(semEnderecos('de fulano@casa.com')).toBe('de (e-mail)');
  });
});
