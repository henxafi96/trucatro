/** Instrumentos e efeitos feitos só com conta: nenhum som gravado de terceiros. */
export const TAXA = 44100;
export type Som = Float32Array;

/** Sorteio com semente: gerar de novo dá sempre o mesmo som. */
export function sorteio(semente: number): () => number {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const vazio = (seg: number): Som => new Float32Array(Math.ceil(seg * TAXA));

/** Nota MIDI (69 = lá 440) em hertz. */
export const nota = (n: number): number => 440 * 2 ** ((n - 69) / 12);

/** Soma vários sons, cada um no seu instante e volume. */
export function juntar(partes: [som: Som, em: number, volume?: number][], seg?: number): Som {
  const fim = Math.max(...partes.map(([s, em]) => em + s.length / TAXA));
  const r = vazio(seg ?? fim);
  for (const [s, em, v = 1] of partes) {
    const i0 = Math.round(em * TAXA);
    for (let i = 0; i < s.length && i0 + i < r.length; i++) r[i0 + i]! += s[i]! * v;
  }
  return r;
}

type Tipo = 'grave' | 'agudo' | 'faixa';
/** Filtro de segunda ordem; `freq` pode mudar com o tempo. */
export function filtrar(s: Som, tipo: Tipo, freq: number | ((t: number) => number), q = 0.707): Som {
  const r = new Float32Array(s.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  let b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  for (let i = 0; i < s.length; i++) {
    if (i % 32 === 0 && (i === 0 || typeof freq === 'function')) {
      const f = Math.min(TAXA * 0.45, Math.max(20, typeof freq === 'function' ? freq(i / TAXA) : freq));
      const w = (2 * Math.PI * f) / TAXA;
      const c = Math.cos(w);
      const al = Math.sin(w) / (2 * q);
      const a0 = 1 + al;
      if (tipo === 'faixa') [b0, b1, b2] = [al / a0, 0, -al / a0];
      else {
        const k = tipo === 'grave' ? 1 - c : 1 + c;
        [b0, b1, b2] = [k / 2 / a0, (tipo === 'grave' ? k : -k) / a0, k / 2 / a0];
      }
      a1 = (-2 * c) / a0;
      a2 = (1 - al) / a0;
    }
    const x = s[i]!;
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    r[i] = y;
  }
  return r;
}

/** Volume ao longo do tempo; a última amostra pode passar do fim da curva, por isso nunca desce de zero. */
export function moldar(s: Som, v: (t: number) => number): Som {
  return s.map((x, i) => x * (v(i / TAXA) || 0));
}

/** Apaga o último terço aos poucos: som que para de repente estala. */
export function soltar(s: Som): Som {
  const n = s.length;
  return s.map((x, i) => x * Math.min(1, ((n - i) / n) * 3) ** 1.5);
}

export function ruido(seg: number, semente: number): Som {
  const r = sorteio(semente);
  return vazio(seg).map(() => r() * 2 - 1);
}

/** Batida que morre rápido: sobe em `ataque` e cai pela metade a cada `meia` segundos. */
export const queda = (meia: number, ataque = 0.001) => (t: number) => Math.min(1, t / ataque) * 2 ** (-t / meia);

/** Corpo que ressoa (madeira, metal, osso, sino): soma de tons que morrem. */
export function corpo(tons: [freq: number, volume: number, meia: number][], seg: number, ataque = 0.0008): Som {
  const r = vazio(seg);
  for (const [f, v, meia] of tons) {
    for (let i = 0; i < r.length; i++) {
      const t = i / TAXA;
      r[i]! += Math.sin(2 * Math.PI * f * t) * v * 2 ** (-t / meia) * Math.min(1, t / ataque);
    }
  }
  return soltar(r);
}

/** Pele de tambor: tom grave que escorrega para baixo, com o estalo da baqueta. */
export function tambor(freq: number, seg: number, semente: number, estalo = 0.25): Som {
  const r = vazio(seg);
  let fase = 0;
  for (let i = 0; i < r.length; i++) {
    const t = i / TAXA;
    fase += (2 * Math.PI * freq * (1 + 0.9 * Math.exp(-t * 38))) / TAXA;
    r[i] = (Math.sin(fase) + 0.3 * Math.sin(fase * 1.59) * Math.exp(-t * 14)) * 2 ** (-t / (seg * 0.16)) * Math.min(1, t / 0.002);
  }
  const pele = moldar(filtrar(ruido(0.06, semente), 'faixa', 900, 0.8), queda(0.008));
  return juntar([[soltar(r), 0], [pele, 0, estalo * 3]]);
}

/** Corda dedilhada de violão de náilon (Karplus-Strong). `abafada` encurta a nota. */
export function corda(freq: number, seg: number, semente: number, { forca = 1, abafada = false, brilho = 0.5 } = {}): Som {
  const r = vazio(seg);
  const periodo = TAXA / freq;
  const n = Math.floor(periodo - 0.5);
  const fracao = periodo - 0.5 - n;
  const passa = (1 - fracao) / (1 + fracao);
  // Dedo na corda: ruído macio, com a falta de harmônicos do ponto onde ela é puxada.
  let ini = filtrar(ruido((n * 3) / TAXA, semente), 'grave', 1400 + 3200 * brilho * forca).slice(n, 2 * n + 1);
  const onde = Math.max(1, Math.floor(n * 0.18));
  ini = ini.map((x, i) => x - (ini[(i + n - onde) % n] ?? 0));
  const media = ini.reduce((a, b) => a + b, 0) / ini.length;
  const linha = new Float32Array(n + 1);
  for (let i = 0; i < n; i++) linha[i] = ini[i]! - media;
  const perda = abafada ? 0.955 : Math.min(0.9985, 0.9995 - freq / 220000);
  let p = 0, ant = 0, apX = 0, apY = 0;
  for (let i = 0; i < r.length; i++) {
    const x = linha[p]!;
    r[i] = x;
    const m = (x * 0.5 + ant * 0.5) * perda;
    ant = x;
    const y = passa * m + apX - passa * apY;
    apX = m; apY = y;
    linha[p] = y;
    p = (p + 1) % n;
  }
  // Caixa do violão.
  const caixa = juntar([[r, 0], [filtrar(r, 'faixa', 105, 2), 0, 0.9], [filtrar(r, 'faixa', 215, 2.5), 0, 0.7]]);
  return nivelar(soltar(caixa), 0.8 * forca);
}

/** Acorde rasgueado: as cordas entram uma depois da outra. */
export function rasgueado(notas: number[], seg: number, semente: number, { passo = 0.012, forca = 1, brilho = 0.8 } = {}): Som {
  return juntar(notas.map((n, i) => [corda(nota(n), seg, semente + i * 7, { forca, brilho }), i * passo, 0.42]));
}

/** Gaita: palhetas dobradas e um pouco desafinadas, com o fole abrindo e fechando. */
export function gaita(notas: number[], seg: number, { ataque = 0.05, solta = 0.12, forca = 1, desafino = 0.0045 } = {}): Som {
  const r = vazio(seg);
  notas.forEach((n, k) => {
    for (const [d, v] of [[-desafino, 0.5], [0, 0.7], [desafino, 0.5]] as const) {
      const f = nota(n) * (1 + d);
      const teto = Math.min(18, Math.floor(7000 / f));
      for (let h = 1; h <= teto; h++) {
        const vol = (v / h ** 1.15) * (h % 2 ? 1 : 0.7);
        const w = (2 * Math.PI * f * h) / TAXA;
        const fase = (k * 1.7 + h * h * 0.9 + d * 900) % 6.283;
        for (let i = 0; i < r.length; i++) r[i]! += Math.sin(w * i + fase) * vol;
      }
    }
  });
  const env = (t: number) => Math.min(1, t / ataque) * Math.min(1, Math.max(0, (seg - t) / solta)) * (0.86 + 0.14 * Math.sin(t * 9));
  const s = moldar(filtrar(filtrar(r, 'grave', 3800), 'agudo', 130), env);
  return nivelar(s, 0.55 * forca);
}

/** Vento: ruído que passa por uma faixa que sobe e desce. */
export function vento(seg: number, semente: number, freq: (t: number) => number, q = 5): Som {
  return filtrar(filtrar(ruido(seg, semente), 'faixa', freq, q), 'grave', 2500);
}

/** Uivo: tom que sobe, segura tremendo e cai, com sopro junto. */
export function uivo(seg: number, base: number, semente: number): Som {
  const r = vazio(seg);
  const alt = (t: number) => {
    const p = t / seg;
    const curva = p < 0.22 ? 0.62 + 0.38 * Math.sin((p / 0.22) * Math.PI * 0.5) : p < 0.62 ? 1 : 1 - 0.38 * ((p - 0.62) / 0.38) ** 1.4;
    return base * curva * (1 + 0.008 * Math.sin(t * 31) * Math.min(1, p * 3));
  };
  let fase = 0;
  for (let i = 0; i < r.length; i++) {
    fase += (2 * Math.PI * alt(i / TAXA)) / TAXA;
    r[i] = Math.sin(fase) + 0.32 * Math.sin(2 * fase + 0.4) + 0.14 * Math.sin(3 * fase) + 0.05 * Math.sin(4 * fase);
  }
  const sopro = filtrar(ruido(seg, semente), 'faixa', (t) => alt(t) * 2, 6);
  const env = (t: number) => Math.min(1, t / (seg * 0.16)) * Math.min(1, Math.max(0, (seg - t) / (seg * 0.3))) ** 1.5;
  return moldar(juntar([[r, 0], [sopro, 0, 0.9]]), env);
}

/** Lugar onde o som acontece: ecos curtos e uma cauda (galpão pequeno ou campo aberto). */
export function ambiente(s: Som, cauda: number, volume: number, escuro = 3500): Som {
  const r = vazio(s.length / TAXA + cauda * 1.3);
  r.set(s);
  let molhado = vazio(r.length / TAXA);
  for (const d of [1557, 1617, 1491, 1422, 1277, 1356]) {
    const g = 10 ** ((-3 * d) / TAXA / cauda);
    const linha = new Float32Array(d);
    let p = 0, lp = 0;
    const k = 1 - Math.exp((-2 * Math.PI * escuro) / TAXA);
    for (let i = 0; i < r.length; i++) {
      const y = linha[p]!;
      lp += k * (y - lp);
      linha[p] = r[i]! + lp * g;
      molhado[i]! += y / 6;
      p = (p + 1) % d;
    }
  }
  for (const d of [225, 556, 441]) {
    const linha = new Float32Array(d);
    let p = 0;
    molhado = molhado.map((x) => {
      const y = linha[p]!;
      linha[p] = x + y * 0.5;
      p = (p + 1) % d;
      return y - x * 0.5;
    });
  }
  return r.map((x, i) => x + molhado[i]! * volume);
}

export const aoContrario = (s: Som): Som => s.slice().reverse();

/** Aperta os picos sem estalar, para o som ficar cheio no alto-falante do celular. */
export const apertar = (s: Som, ganho: number): Som => s.map((x) => Math.tanh(x * ganho));

/**
 * O alto-falante do celular quase não toca abaixo de 300 Hz. O grave ganha harmônicos na faixa
 * que ele toca, e o ouvido completa o resto; no fone o grave de verdade continua lá.
 */
export function paraCelular(s: Som, quanto = 1): Som {
  const cheio = nivelar(s, 1);
  const grave = nivelar(filtrar(cheio, 'grave', 260), 1);
  const harm = filtrar(filtrar(grave.map((x) => Math.tanh(x * 5) + 0.6 * Math.abs(x)), 'agudo', 320), 'grave', 1900);
  const mantido = filtrar(cheio, 'agudo', 70);
  return cheio.map((_, i) => Math.tanh(mantido[i]! * 0.8 + harm[i]! * 1.1 * quanto));
}

export function nivelar(s: Som, pico = 0.85): Som {
  let m = 1e-9;
  for (const x of s) m = Math.max(m, Math.abs(x));
  return s.map((x) => (x * pico) / m);
}

/** Corta o silêncio do fim e fecha sem estalo. */
export function aparar(s: Som): Som {
  let fim = s.length - 1;
  while (fim > 0 && Math.abs(s[fim]!) < 0.0015) fim--;
  const n = Math.min(s.length, fim + 1);
  const f = Math.min(n, 700);
  return s.slice(0, n).map((x, i) => x * Math.min(1, (n - i) / f));
}

/** Faz o som dar a volta: a sobra depois de `seg` cai no começo. */
export function emVolta(s: Som, seg: number): Som {
  const n = Math.round(seg * TAXA);
  const r = new Float32Array(n);
  s.forEach((x, i) => (r[i % n]! += x));
  return r;
}
