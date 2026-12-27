import { describe, expect, it } from 'vitest';
import { barraNasMedidas, folgaDoTopo } from '../src/jogo/folga';

const iphone = { deitada: false, pagina: 852, aparelho: 852, topo: 59, pe: 34 };

describe('folga da barra do relógio no iPhone', () => {
  it('vale o que o sistema diz, quando ele diz', () => {
    expect(folgaDoTopo(iphone, 0)).toBe(59);
    expect(barraNasMedidas(iphone)).toBe(59);
  });

  it('página que enche o aparelho com folga zero fica embaixo da barra: a folga é deduzida', () => {
    const m = { ...iphone, topo: 0 };
    expect(folgaDoTopo(m, 0)).toBe(59);
    expect(folgaDoTopo(m, 62)).toBe(62);
    expect(folgaDoTopo({ ...m, pagina: 667, aparelho: 667, pe: 0 }, 0)).toBe(20);
  });

  it('página que já começa embaixo da barra não ganha folga, e mostra o tamanho dela', () => {
    const m = { ...iphone, topo: 0, pagina: 793 };
    expect(folgaDoTopo(m, 59)).toBe(0);
    expect(barraNasMedidas(m)).toBe(59);
  });

  it('deitada não tem barra', () => {
    const m = { deitada: true, pagina: 393, aparelho: 852, topo: 0, pe: 21 };
    expect(folgaDoTopo(m, 59)).toBe(0);
    expect(barraNasMedidas(m)).toBe(0);
  });

  it('teclado aberto não é a barra', () => {
    expect(barraNasMedidas({ ...iphone, topo: 0, pagina: 520 })).toBe(0);
  });
});
