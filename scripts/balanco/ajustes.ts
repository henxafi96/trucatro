// Ajustes em teste: mudam os amuletos só dentro do simulador, sem mexer no jogo.
// Se um ajuste for aprovado, ele passa para src/regras/amuletos.ts (com teste) e sai daqui.

import { AMULETOS, type Carta, type DefinicaoAmuleto, type IdAmuleto, ehManilha, florVencida, lastro } from '../../src/regras';

type Mudancas = Partial<Record<IdAmuleto, Partial<DefinicaoAmuleto>>>;

const miuda = (c: Carta) => c.numero >= 4 && c.numero <= 6;

/** Gana ×n quando a condição vale. */
const vezes = (n: number, quando: (...args: Parameters<NonNullable<DefinicaoAmuleto['pontuar']>>) => boolean): Partial<DefinicaoAmuleto> => ({
  pontuar: (p, ctx, eu) => {
    if (!quando(p, ctx, eu)) return null;
    p.gana *= n;
    return `×${n} Gana`;
  },
});

/** A condição do amuleto de hoje: roda a conta numa cópia e vê se ele fez algo. */
const condicaoDeHoje = (id: IdAmuleto) => {
  const pontuar = AMULETOS[id].pontuar!;
  return (...[p, ctx, eu]: Parameters<typeof pontuar>) => pontuar({ ...p }, ctx, eu) !== null;
};

const fortes: Mudancas = {
  faca_de_ponta: vezes(1.5, condicaoDeHoje('faca_de_ponta')),
  chapeu_tapeado: vezes(2, condicaoDeHoje('chapeu_tapeado')),
  payada_de_contraponto: {
    pontuar: (p, { mao }) => {
      const venceu = mao.cantosVencidos.some((c) => c.jogador === 0 && c.canto.includes('envido'));
      const pontos = venceu ? mao.pontosEnvidoDe(0) : 0;
      if (pontos <= 15) return null;
      p.gana *= pontos / 15;
      return `×${pontos / 15} Gana`;
    },
  },
};

const fracos: Mudancas = {
  ultimo_folego: vezes(2, (_p, { tentosAdversario }) => (tentosAdversario ?? 0) >= 4),
  ultimo_trago: {
    pontuar: (p, { tentosAdversario }) => {
      if ((tentosAdversario ?? 0) < 4) return null;
      p.lastro += 25;
      return '+25 Lastro';
    },
  },
  estrela_dalva: {
    pontuar: (p, { mao }, eu) => {
      if (florVencida(mao, 0)) eu.estado = (eu.estado ?? 0) + 1;
      if (!eu.estado) return null;
      p.gana += eu.estado;
      return `+${eu.estado} Gana`;
    },
  },
  flor_do_pampa: vezes(3, (_p, { mao }) => florVencida(mao, 0) > 0),
  galo_de_briga: {
    pontuar: (p, { mao }, eu) => {
      const novos = mao.cantosVencidos.filter((c) => c.jogador === 0 && (c.canto === 'retruco' || c.canto === 'vale_quatro')).length;
      eu.estado = (eu.estado ?? 0) + novos;
      if (!eu.estado) return null;
      p.gana += eu.estado;
      return `+${eu.estado} Gana`;
    },
  },
  taba: {
    pontuar: (p, { mao }) => {
      const minhas = mao.vazas.filter((v) => v.vencedor === 0 && v.cartas[0] && miuda(v.cartas[0])).map((v) => v.cartas[0]!);
      if (!minhas.length) return null;
      p.lastro += minhas.reduce((s, c) => s + 30 - lastro(c), 0);
      p.gana += minhas.length;
      return `+${minhas.length} Gana`;
    },
  },
  lobisomem_manso: { vantagem: (minha, dele) => miuda(minha) && (ehManilha(dele) || dele.numero === 3 || dele.numero === 2) },
  ferraria_completa: {
    pontuar: (p, { mao }) => {
      const n = mao.vazas.filter((v) => v.vencedor === 0 && v.cartas[0]?.marca).length;
      if (!n) return null;
      p.gana *= 1.5 ** n;
      return `×${1.5 ** n} Gana`;
    },
  },
  rancho_de_barro: vezes(3, (_p, { baralho }) => !!baralho && baralho.length <= 25),
  prata_da_casa: vezes(1.5, (_p, { baralho }) => !!baralho && baralho.length <= 35),
};

export const PACOTES = { fortes, fracos, todos: { ...fortes, ...fracos } } satisfies Record<string, Mudancas>;
export type Pacote = keyof typeof PACOTES;

const originais = copiaRasa(AMULETOS);
function copiaRasa<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { ...v }])) as T;
}

/** Aplica um pacote sobre os amuletos do jogo (sem pacote, volta ao que são hoje). */
export function aplicarPacote(pacote?: Pacote): void {
  const mudancas: Mudancas = pacote ? PACOTES[pacote] : {};
  for (const id of Object.keys(originais) as IdAmuleto[]) AMULETOS[id] = { ...originais[id], ...mudancas[id] };
}
