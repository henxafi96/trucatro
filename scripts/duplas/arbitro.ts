// Árbitro: refaz uma mão só pelos lances (sem usar o motor `Mao`) e aponta onde o motor errou.
// Serve para 2 lugares (1 contra 1 e cada duelo da testa), 4 (duplas) e 6 (trios): pares contra ímpares, na ordem da roda.

import { type Carta, compararCartas, mesmaCarta, nomeCarta, pontosEnvido, pontosFlor, temFlor } from '../../src/regras';

export type Lance =
  | { tipo: 'jogou'; lugar: number; carta: Carta }
  | { tipo: 'cantou'; lugar: number; canto: string }
  | { tipo: 'quis' | 'nao_quis' | 'foi_ao_baralho'; lugar: number }
  /** O que o motor disse que aconteceu; o árbitro confere. */
  | { tipo: 'pontos'; equipe: number; pontos: number }
  | { tipo: 'vaza'; vencedora: number | null }
  | { tipo: 'fim'; vencedora: number | null; porAlvo: boolean };

export interface Registro {
  /** Cartas iniciais de cada lugar, na ordem da roda (2, 4 ou 6 lugares). */
  cartas: readonly (readonly Carta[])[];
  mao: number;
  valorFalta: number;
  /** Quanto vale ao todo a contraflor e o resto. Padrão: 6 mais a falta; na testa, 6. */
  valorResto?: number;
  lances: readonly Lance[];
  /** Quantos tentos vale uma flor sem flor contrária quando os dois parceiros têm flor. Padrão: 3 (uma só). */
  florDeDois?: number;
}

const VALE: Record<string, number> = { envido: 2, real_envido: 3 };
const TRUCOS = ['truco', 'retruco', 'vale_quatro'];

/** Lugar com mais pontos; no empate, o primeiro na roda a partir do mão. */
function melhorLugar(r: Registro, pontos: (cs: readonly Carta[]) => number): number {
  const n = r.cartas.length;
  let melhor = r.mao;
  for (let i = 1; i < n; i++) {
    const l = (r.mao + i) % n;
    if (pontos(r.cartas[l]!) > pontos(r.cartas[melhor]!)) melhor = l;
  }
  return melhor;
}

/** Equipe que leva a mão pelas vazas, ou `undefined` se ainda não acabou. */
function donaDaMao(vazas: readonly (number | null)[], equipeMao: number): number | undefined {
  for (const e of [0, 1]) if (vazas.filter((v) => v === e).length >= 2) return e;
  const primeira = vazas.find((v) => v !== null);
  const parda = vazas.includes(null);
  if (parda && primeira !== undefined && vazas.length >= 2) return primeira!;
  return vazas.length === 3 ? equipeMao : undefined;
}

/** Devolve a lista de erros encontrados (vazia = mão correta). */
export function conferir(r: Registro): string[] {
  const n = r.cartas.length;
  const erros: string[] = [];
  const equipe = (l: number) => l % 2;
  const todas = r.cartas.flat();
  if (todas.some((c, i) => todas.findIndex((x) => mesmaCarta(x, c)) !== i)) erros.push('carta repetida na mesa');

  const naMao = r.cartas.map((cs) => [...cs]);
  const vazas: (number | null)[] = [];
  let mesa: { lugar: number; carta: Carta }[] = [];
  let abriu = r.mao;
  let nivel = 1;
  /** Equipe que pode subir o truco (-1 = qualquer uma, ninguém trucou). */
  let palavra = -1;
  let truco: { nivel: number; equipe: number } | null = null;
  let envido: { cadeia: string[]; equipe: number } | null = null;
  let flor: { cadeia: string[]; equipe: number } | null = null;
  let envidoFechado = false;
  let acabou: number | null | undefined;
  /** O que o motor ainda precisa declarar, em ordem. */
  const devidos: string[] = [];
  const dever = (e: number, p: number) => devidos.push(`pontos ${e} ${p}`);
  const encerra = (e: number) => {
    acabou = e;
    devidos.push(`fim ${e}`);
  };
  const jogou = (l: number) => vazas.length > 0 || mesa.some((m) => m.lugar === l);
  const florDa = (e: number) => r.cartas.filter((cs, l) => equipe(l) === e && temFlor(cs)).length;

  r.lances.forEach((x, i) => {
    const erro = (t: string) => erros.push(`lance ${i + 1}: ${t}`);
    if (x.tipo === 'pontos' || x.tipo === 'vaza' || x.tipo === 'fim') {
      const dito = x.tipo === 'pontos' ? `pontos ${x.equipe} ${x.pontos}` : `${x.tipo} ${x.vencedora}`;
      if (x.tipo === 'fim' && x.porAlvo) {
        acabou = null;
        devidos.length = 0;
        return;
      }
      const certo = devidos.shift();
      if (dito !== certo) erro(`motor disse "${dito}", o certo é "${certo ?? 'nada'}"`);
      return;
    }
    if (devidos.length) erro(`faltou declarar "${devidos.splice(0).join(', ')}"`);
    if (acabou !== undefined) return void erro('lance depois do fim da mão');
    const l = x.lugar;
    const e = equipe(l);
    const outra = 1 - e;
    const canto = flor ?? envido ?? truco;
    switch (x.tipo) {
      case 'jogou': {
        const vez = (abriu + mesa.length) % n;
        if (canto) erro('jogou carta com canto pendente');
        if (l !== vez) erro(`lugar ${l} jogou na vez do ${vez}`);
        const k = naMao[l]!.findIndex((c) => mesmaCarta(c, x.carta));
        if (k < 0) erro(`${nomeCarta(x.carta)} não está com o lugar ${l}`);
        else naMao[l]!.splice(k, 1);
        mesa.push({ lugar: l, carta: x.carta });
        if (mesa.length < n) return;
        const melhores = mesa.filter((m) => mesa.every((o) => compararCartas(m.carta, o.carta) >= 0));
        const equipes = new Set(melhores.map((m) => equipe(m.lugar)));
        const dona = equipes.size === 1 ? [...equipes][0]! : null;
        vazas.push(dona);
        devidos.push(`vaza ${dona}`);
        // Parda entre equipes: abre de novo quem abriu. Parda entre parceiros: abre quem jogou a primeira das maiores.
        if (dona !== null) abriu = melhores[0]!.lugar;
        mesa = [];
        const fim = donaDaMao(vazas, equipe(r.mao));
        if (fim !== undefined) {
          dever(fim, nivel);
          encerra(fim);
        }
        return;
      }
      case 'cantou': {
        const c = x.canto;
        if (canto && canto.equipe === e) erro(`equipe ${e} cantou em cima do próprio canto`);
        if (TRUCOS.includes(c)) {
          const novo = TRUCOS.indexOf(c) + 2;
          if (envido || flor) erro('truco com envido ou flor pendente');
          if (truco) nivel = truco.nivel;
          else if (palavra !== -1 && palavra !== e) erro(`${c} por quem não tem a palavra`);
          if (novo !== nivel + 1) erro(`${c} fora da ordem (nível ${nivel})`);
          truco = { nivel: novo, equipe: e };
          return;
        }
        if (envidoFechado) erro(`${c} depois de o envido fechar`);
        if (c.endsWith('envido')) {
          if (envido) {
            const antes = envido.cadeia;
            if (c === 'envido' || antes.includes(c) || antes.includes('falta_envido')) erro(`${c} não sobe ${antes.join(' + ')}`);
            envido = { cadeia: [...antes, c], equipe: e };
          } else {
            if (jogou(l)) erro('envido depois de jogar');
            if (nivel > 1 || (truco && truco.nivel > 2)) erro('envido depois de o truco valer');
            envido = { cadeia: [c], equipe: e };
          }
          return;
        }
        if (!temFlor(r.cartas[l]!)) erro(`${c} sem flor`);
        if (c === 'flor') {
          if (jogou(l)) erro('flor depois de jogar');
          envido = null;
          if (florDa(outra)) flor = { cadeia: ['flor'], equipe: e };
          else {
            envidoFechado = true;
            dever(e, florDa(e) > 1 ? (r.florDeDois ?? 3) : 3);
          }
        } else {
          if (!flor) erro(`${c} sem flor cantada`);
          flor = { cadeia: [...(flor?.cadeia ?? []), c], equipe: e };
        }
        return;
      }
      case 'quis':
      case 'nao_quis': {
        const quis = x.tipo === 'quis';
        if (!canto) return void erro('resposta sem canto');
        if (canto.equipe === e) erro(`equipe ${e} respondeu ao próprio canto`);
        if (flor) {
          const ultimo = flor.cadeia.at(-1)!;
          if (!quis && ultimo === 'flor') erro('correu de flor simples');
          if (quis) dever(equipe(melhorLugar(r, pontosFlor)), ultimo === 'contraflor_resto' ? (r.valorResto ?? 6 + r.valorFalta) : 6);
          else dever(flor.equipe, flor.cadeia.at(-2) === 'contraflor' ? 6 : 4);
          flor = null;
          envidoFechado = true;
        } else if (envido) {
          const soma = (cs: string[]) => cs.reduce((s, c) => s + (VALE[c] ?? 0), 0);
          if (quis) dever(equipe(melhorLugar(r, pontosEnvido)), envido.cadeia.includes('falta_envido') ? r.valorFalta : soma(envido.cadeia));
          else dever(envido.equipe, Math.max(1, soma(envido.cadeia.slice(0, -1))));
          envido = null;
          envidoFechado = true;
        } else if (truco) {
          if (quis) {
            nivel = truco.nivel;
            palavra = e;
          } else {
            dever(truco.equipe, truco.nivel - 1);
            encerra(truco.equipe);
          }
          truco = null;
        }
        return;
      }
      case 'foi_ao_baralho':
        if (canto) erro('foi ao baralho com canto pendente');
        dever(outra, nivel);
        encerra(outra);
    }
  });
  if (devidos.length) erros.push(`faltou declarar no fim: ${devidos.join(', ')}`);
  if (acabou === undefined) erros.push('a mão não terminou');
  return erros;
}
