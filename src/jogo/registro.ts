import Phaser from 'phaser';
import { AMULETOS, CHEFES, type Corrida, type DiarioCorrida, NOME_ADVERSARIO, type TipoMesa } from '../regras';
import { CORES, LARGURA, abrirPainel, criarBotao, texto, cabecalho } from './desenho';
import { avisar } from './paineis';

/** Uma corrida terminada, guardada no aparelho para o jogador (e os testers) acompanharem. */
export interface CorridaRegistrada {
  quando: string;
  resultado: 'vitoria' | 'derrota' | 'abandonada';
  pago: number;
  mesa: TipoMesa;
  gloriaTotal: number;
  mesasVencidas: number;
  amuletos: string[];
  diario: DiarioCorrida;
}

const CHAVE = 'trucatro.registro.v1';
const MAXIMO = 50;

export function carregarRegistro(): CorridaRegistrada[] {
  try {
    const bruto = localStorage.getItem(CHAVE);
    return bruto ? (JSON.parse(bruto) as CorridaRegistrada[]) : [];
  } catch {
    return [];
  }
}

/** Guarda a corrida que acabou (vitória, derrota ou abandono). */
export function registrarCorrida(c: Corrida, resultado: CorridaRegistrada['resultado']): void {
  try {
    const lista = carregarRegistro();
    lista.unshift({
      quando: new Date().toISOString(),
      resultado,
      pago: c.pago,
      mesa: c.tipoMesa,
      gloriaTotal: c.gloriaTotal,
      mesasVencidas: c.mesasVencidas,
      amuletos: c.amuletos.map((a) => AMULETOS[a.id].nome),
      diario: structuredClone(c.diario),
    });
    localStorage.setItem(CHAVE, JSON.stringify(lista.slice(0, MAXIMO)));
  } catch {
    // sem armazenamento: não registra
  }
}

function data(iso: string): string {
  const d = new Date(iso);
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)} ${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

const NOME_RESULTADO = { vitoria: 'campeão!', derrota: 'derrota', abandonada: 'abandonada' } as const;

function nomeMesa(m: { tipo: TipoMesa; chefe: string | null }): string {
  return m.chefe ? CHEFES[m.chefe as keyof typeof CHEFES].nome : NOME_ADVERSARIO[m.tipo];
}

function linhaCorrida(r: CorridaRegistrada): string {
  const ultima = r.diario.mesas.at(-1);
  const onde = ultima ? `pago ${r.pago}, ${nomeMesa(ultima)}` : `pago ${r.pago}`;
  return `${data(r.quando)} · ${NOME_RESULTADO[r.resultado]} · ${onde} · ${r.mesasVencidas} mesas · Glória ${r.gloriaTotal}`;
}

/** Texto completo para o jogador copiar e mandar. */
export function textoDoRegistro(lista: CorridaRegistrada[]): string {
  const partes = [`Trucatro · registro de ${lista.length} corrida${lista.length === 1 ? '' : 's'}`];
  lista.forEach((r, i) => {
    partes.push('', `#${i + 1} ${linhaCorrida(r)}`);
    for (const m of r.diario.mesas) {
      const res = m.resultado === 'pulada' ? 'pulada' : `${m.resultado === 'vitoria' ? 'venceu' : 'perdeu'} ${m.gloria}/${m.meta}, adv ${m.tentosAdversario}/${m.alvoAdversario}, ${m.maos} mãos, melhor mão ${m.maiorMao}`;
      partes.push(`  P${m.pago} ${nomeMesa(m)}: ${res}`);
    }
    if (r.amuletos.length) partes.push(`  Amuletos no fim: ${r.amuletos.join(', ')}`);
    if (r.diario.acoes.length) partes.push(`  Ações: ${r.diario.acoes.join('; ')}`);
  });
  return partes.join('\n');
}

/** Copia (ou abre o "Compartilhar" do celular) com o registro em texto. */
async function compartilhar(cena: Phaser.Scene, conteudo: string) {
  const nav = navigator as Navigator & { share?: (d: { title?: string; text?: string }) => Promise<void> };
  try {
    if (nav.share) {
      await nav.share({ title: 'Registro do Trucatro', text: conteudo });
      return;
    }
    await navigator.clipboard.writeText(conteudo);
    avisar(cena, 'Registro copiado! Cole numa mensagem.');
  } catch {
    // Sem permissão de área de transferência: tenta o jeito antigo.
    const area = document.createElement('textarea');
    area.value = conteudo;
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    avisar(cena, ok ? 'Registro copiado! Cole numa mensagem.' : 'Não deu para copiar neste aparelho.');
  }
}

/** Tela "Minhas corridas": números gerais, as últimas corridas e o botão de mandar. */
export function mostrarMinhasCorridas(cena: Phaser.Scene, aoFechar: () => void) {
  const lista = carregarRegistro();
  const { cont, topo } = abrirPainel(cena, 1200);
  cont.add(cabecalho(cena, LARGURA / 2, topo + 56, 'Minhas corridas', 40, CORES.tinta));
  if (lista.length === 0) {
    cont.add(texto(cena, LARGURA / 2, topo + 300, 'Nenhuma corrida terminada ainda.\nQuando uma corrida acabar, ela aparece aqui.', 24, CORES.tinta, { align: 'center' }));
  } else {
    const campeoes = lista.filter((r) => r.resultado === 'vitoria').length;
    const melhorPago = Math.max(...lista.map((r) => r.pago));
    const melhorGloria = Math.max(...lista.map((r) => r.gloriaTotal));
    const derrotas = new Map<string, number>();
    for (const r of lista) {
      const m = r.diario.mesas.at(-1);
      if (r.resultado === 'derrota' && m) derrotas.set(nomeMesa(m), (derrotas.get(nomeMesa(m)) ?? 0) + 1);
    }
    const carrasco = [...derrotas.entries()].sort((a, b) => b[1] - a[1])[0];
    const resumo = [
      `${lista.length} corrida${lista.length === 1 ? '' : 's'} · ${campeoes} vitória${campeoes === 1 ? '' : 's'}`,
      `Mais longe: pago ${melhorPago} · Maior Glória total: ${melhorGloria}`,
      carrasco ? `Quem mais te derrubou: ${carrasco[0]} (${carrasco[1]}×)` : '',
    ]
      .filter(Boolean)
      .join('\n');
    cont.add(texto(cena, LARGURA / 2, topo + 150, resumo, 23, '#7a5a2a', { align: 'center', lineSpacing: 6 }));
    cont.add(texto(cena, 60, topo + 240, 'Últimas corridas', 26, CORES.tinta, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    lista.slice(0, 9).forEach((r, i) => {
      const y = topo + 290 + i * 84;
      const g = cena.add.graphics();
      g.fillStyle(i % 2 ? CORES.papel : CORES.papelSombra, 0.7).fillRoundedRect(44, y - 36, LARGURA - 88, 76, 12);
      cont.add(g);
      const cor = r.resultado === 'vitoria' ? '#3f7a3a' : r.resultado === 'derrota' ? '#9b2a2a' : '#7a5a2a';
      cont.add(texto(cena, 60, y, linhaCorrida(r), 20, cor, { wordWrap: { width: LARGURA - 130 } }).setOrigin(0, 0.5));
    });
    cont.add(
      criarBotao(cena, LARGURA / 2 - 150, topo + 1120, 270, 76, 'Copiar e mandar', CORES.erva, () => {
        void compartilhar(cena, textoDoRegistro(lista));
      }),
    );
  }
  cont.add(
    criarBotao(cena, lista.length ? LARGURA / 2 + 150 : LARGURA / 2, topo + 1120, 240, 76, 'Fechar', CORES.couroClaro, () => {
      cont.destroy();
      aoFechar();
    }),
  );
}
