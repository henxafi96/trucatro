/** O desenho das línguas de fogo, usado pela carta que queima e pelo placar da Glória. */
type Ponto = { x: number; y: number };

/** Número de 0 a 1 que só depende das entradas. */
export const acaso = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Uma fileira de línguas em cima de uma linha de base. */
export interface Fileira {
  n: number;
  /** Muda a cada quadro, para as línguas dançarem. */
  quadro: number;
  /** Lugar de um ponto da base; `u` vai de 0 (esquerda) a 1 (direita). */
  x: (u: number) => number;
  y: (u: number) => number;
  /** Medida de referência: a língua mais alta chega a metade dela. */
  escala: number;
  altura: number;
  /** Quanto a camada engorda (o contorno). */
  folga: number;
  /** 1 no miolo claro, que desce menos entre uma língua e outra. */
  miolo: number;
  /** Línguas de beira curva e ponta virada, para o fogo solto do placar (a carta usa as retas). */
  curvas?: boolean;
}

/** Pontos de uma curva de `a` a `b` puxada por `c`, sem o `a`. */
export const curva = (a: Ponto, c: Ponto, b: Ponto): Ponto[] =>
  [0.2, 0.4, 0.6, 0.8, 1].map((t) => {
    const u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
  });

/** A beira de cima do fogo, da esquerda para a direita. */
export function topoDasLinguas({ n, quadro, x, y, escala, altura, folga, miolo, curvas }: Fileira): Ponto[] {
  const topo: Ponto[] = [{ x: x(0), y: y(0) }];
  for (let i = 0; i < n; i++) {
    const [u0, u1] = [i / n, (i + 1) / n];
    const alta = escala * (0.2 + 0.3 * acaso(i, quadro)) * altura;
    const meio = u0 + (u1 - u0) * (0.3 + 0.4 * acaso(i + 40, quadro));
    const vento = (acaso(i + 80, quadro) - 0.5) * escala * 0.06;
    const vale = { x: x(u1), y: y(u1) - escala * 0.03 * (1 - miolo) - folga };
    if (curvas) {
      // Uma beira estufada, a outra cavada, e a ponta caída para um lado.
      const de = topo[topo.length - 1]!;
      const ate = i < n - 1 ? vale : { x: x(1), y: y(1) };
      const larga = ate.x - de.x;
      const lado = acaso(i + 120, quadro) < 0.5 ? -1 : 1;
      const h = alta * (i % 2 ? 1 : 0.72) + folga;
      const meioX = de.x + larga / 2;
      const ponta = { x: meioX + lado * larga * 0.45 + vento, y: y(meio) - h };
      const estufada = { x: meioX - lado * larga * 0.5, y: y(meio) - h * 0.55 };
      const cavada = { x: meioX + lado * larga * 0.1, y: y(meio) - h * 0.3 };
      topo.push(...curva(de, lado > 0 ? estufada : cavada, ponta), ...curva(ponta, lado > 0 ? cavada : estufada, ate));
      continue;
    }
    topo.push({ x: x(u0 + (u1 - u0) * 0.12), y: y(u0) - alta * 0.45 });
    topo.push({ x: x(meio) + vento, y: y(meio) - alta - folga });
    topo.push({ x: x(u1 - (u1 - u0) * 0.16), y: y(u1) - alta * 0.4 });
    if (i < n - 1) topo.push(vale);
  }
  if (!curvas) topo.push({ x: x(1), y: y(1) });
  return topo;
}
