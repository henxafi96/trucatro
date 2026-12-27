import Phaser from 'phaser';
import { AMULETOS, BARALHOS, CHEFES, type Corrida, type DiarioCorrida, type IdBaralho, NOME_ADVERSARIO, type TipoMesa } from '../regras';
import { CORES, LARGURA, abrirPainel, criarBotao, texto, cabecalho } from './desenho';
import { avisar } from './paineis';
import { carregarCorrida } from './salvar';
import { conferirNaTrilha } from './salvar-trilha';
import { recorte } from './gravura';
import { PALETA } from './paleta';

/** Uma corrida terminada, guardada no aparelho para o jogador (e os testers) acompanharem. */
export interface CorridaRegistrada {
  quando: string;
  resultado: 'vitoria' | 'derrota' | 'abandonada';
  pago: number;
  mesa: TipoMesa;
  gloriaTotal: number;
  mesasVencidas: number;
  amuletos: string[];
  /** Baralho de saída (registros antigos não têm: era sempre o normal). */
  baralho?: IdBaralho;
  /** Geada em que foi jogada (não aparece sem Geada). */
  geada?: number;
  /** Corrida de teste com a conta nova da Glória. */
  contaNova?: boolean;
  /** Corrida de teste com a conta Dois montes da Glória (só sozinho). */
  doisMontes?: boolean;
  /** Corrida em dupla: os números de Glória são da mesa, dos dois juntos. */
  dupla?: boolean;
  /** Corrida em trio: idem, dos três. */
  trio?: boolean;
  diario: DiarioCorrida;
}

const CHAVE = 'trucatro.registro.v1';
const MAXIMO = 50;
/** Só as corridas mais recentes guardam o diário de cada mão (para não encher o aparelho). */
const COM_DETALHE = 10;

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
  // As que terminam na mesa já foram conferidas lá.
  if (resultado === 'abandonada') conferirNaTrilha(c);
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
      baralho: c.baralhoDeSaida,
      geada: c.geada || undefined,
      contaNova: c.contaNova || undefined,
      doisMontes: c.doisMontes || undefined,
      dupla: c.pessoas === 2 || undefined,
      trio: c.pessoas === 3 || undefined,
      diario: structuredClone(c.diario),
    });
    const guardar = lista.slice(0, MAXIMO).map((r, i) =>
      i < COM_DETALHE ? r : { ...r, diario: { mesas: r.diario.mesas, acoes: r.diario.acoes } },
    );
    localStorage.setItem(CHAVE, JSON.stringify(guardar));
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

/** Só os baralhos diferentes aparecem: o normal não precisa de aviso. */
const comBaralho = (id?: IdBaralho) => (id && id !== 'normal' ? ` · ${BARALHOS[id].nome}` : '');

function linhaCorrida(r: CorridaRegistrada): string {
  const ultima = r.diario.mesas.at(-1);
  const onde = ultima ? `pago ${r.pago}, ${nomeMesa(ultima)}` : `pago ${r.pago}`;
  return `${data(r.quando)} · ${NOME_RESULTADO[r.resultado]} · ${onde} · ${r.mesasVencidas} mesas · Glória ${r.gloriaTotal}${comBaralho(r.baralho)}${r.geada ? ` · Geada ${r.geada}` : ''}${r.contaNova ? ' · conta nova' : ''}${r.doisMontes ? ' · dois montes' : ''}${r.dupla ? ' · em dupla' : r.trio ? ' · em trio' : ''}`;
}

/** Texto completo para o jogador copiar e mandar. */
export function textoDoRegistro(lista: CorridaRegistrada[]): string {
  const partes = [`Pago Assombrado · registro de ${lista.length} corrida${lista.length === 1 ? '' : 's'}`];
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

/** Números decimais na tela e no relatório usam vírgula. */
const numero = (n: number) => String(n).replace('.', ',');

/** Uma corrida (terminada ou em andamento) contada mesa a mesa, mão a mão, com cada visita ao Bolicho. */
function relatorioDaCorrida(titulo: string, r: Pick<CorridaRegistrada, 'amuletos' | 'diario'>): string[] {
  const linhas = [titulo];
  const d = r.diario;
  const maos = d.maos ?? [];
  const bolichos = d.bolichos ?? [];
  if (!maos.length && !bolichos.length) linhas.push('  (corrida de antes do relatório completo: só o resumo)');
  const usados = new Set<object>();
  const contarBolicho = (b: NonNullable<DiarioCorrida['bolichos']>[number]) => {
    usados.add(b);
    linhas.push(`  ${b.troca ? 'Troca de mercadoria' : 'Bolicho'} · ${b.pila} pila`);
    linhas.push(`    À venda: ${b.oferta.join('; ')}${b.benfeitoria ? `; benfeitoria ${b.benfeitoria}` : ''}`);
    if (!b.troca) {
      linhas.push(`    Amuletos: ${b.amuletos.join(', ') || '-'}`);
      linhas.push(`    Causos: ${b.causos.join(', ') || '-'} · Benfeitorias: ${b.benfeitorias.join(', ') || '-'} · Benzeduras: ${b.niveis || '-'}`);
      linhas.push(`    Baralho: ${b.estatisticas}`);
      linhas.push(`      ${b.baralho}`);
    }
  };
  for (const m of d.mesas) {
    const res =
      m.resultado === 'pulada'
        ? 'pulada'
        : `${m.resultado === 'vitoria' ? 'venceu' : 'perdeu'} ${m.gloria}/${m.meta}, adv ${m.tentosAdversario}/${m.alvoAdversario}, ${m.maos} mãos`;
    linhas.push('', `P${m.pago} ${nomeMesa(m)}: ${res}`);
    if (m.amuletos.length) linhas.push(`  Amuletos na mesa: ${m.amuletos.map((id) => AMULETOS[id]?.nome ?? id).join(', ')}`);
    for (const h of maos.filter((x) => x.pago === m.pago && x.tipo === m.tipo && !usados.has(x))) {
      usados.add(h);
      linhas.push(`  Mão ${h.n}: você ${h.minhas.join(' ')} × ele ${h.dele.join(' ')} · tentos ${h.tentos[0]}×${h.tentos[1]} · sobraram ${h.mates} mates`);
      linhas.push(`    Jogo: ${h.jogadas.join(', ')}`);
      if (h.montes) {
        const parada = h.montes.perdida > 0 ? ` · parada levou ${numero(h.montes.perdida)} de Gana` : '';
        linhas.push(`    Glória da mesa ${h.gloria > 0 ? '+' : ''}${numero(h.gloria)} · mão: Lastro ${numero(h.lastro)} + 20×${h.tentos[0]}, Gana ${numero(h.gana)} · montes: Lastro ${numero(h.montes.lastro)} × Gana ${numero(h.montes.gana)}${parada}`);
      } else {
        linhas.push(`    Glória ${h.gloria} = (Lastro ${h.lastro} + 20×${h.tentos[0]}) × Gana ${h.gana}`);
      }
      for (const p of h.passos) linhas.push(`      ${p}`);
    }
    for (const b of bolichos.filter((x) => x.pago === m.pago && x.tipo === m.tipo && !usados.has(x))) contarBolicho(b);
  }
  const acoes = d.acoes;
  if (acoes.length) linhas.push('', 'Ações:', ...acoes.map((a) => `  ${a}`));
  if (r.amuletos.length) linhas.push(`Amuletos no fim: ${r.amuletos.join(', ')}`);
  return linhas;
}

/** Relatório completo: a corrida em andamento (se houver) e as terminadas, das mais novas às mais velhas. */
export function relatorioCompleto(lista: CorridaRegistrada[], atual: Corrida | null): string {
  const partes = [`Pago Assombrado · relatório completo · ${data(new Date().toISOString())}`, ''];
  if (atual) {
    partes.push(
      ...relatorioDaCorrida(`=== Corrida em andamento · pago ${atual.pago} · ${atual.pila} pila · Glória ${atual.gloriaTotal}${comBaralho(atual.baralhoDeSaida)}${atual.geada ? ` · Geada ${atual.geada}` : ''}${atual.contaNova ? ' · conta nova' : ''}${atual.doisMontes ? ' · dois montes' : ''} ===`, {
        amuletos: atual.amuletos.map((a) => AMULETOS[a.id].nome),
        diario: atual.diario,
      }),
      '',
    );
  }
  lista.forEach((r, i) => partes.push(...relatorioDaCorrida(`=== #${i + 1} ${linhaCorrida(r)} ===`, r), ''));
  return partes.join('\n');
}

/** Salva o relatório num arquivo: no celular abre o "Compartilhar" com o arquivo; no computador, baixa. */
async function baixarRelatorio(cena: Phaser.Scene, conteudo: string) {
  const hoje = new Date();
  const nome = `pago-assombrado-relatorio-${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}.txt`;
  const arquivo = new File([conteudo], nome, { type: 'text/plain' });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean; share?: (d: { files?: File[]; title?: string }) => Promise<void> };
  try {
    if (nav.canShare?.({ files: [arquivo] }) && nav.share) {
      await nav.share({ files: [arquivo], title: 'Relatório do Pago Assombrado' });
      return;
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return;
  }
  const url = URL.createObjectURL(arquivo);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  avisar(cena, 'Relatório baixado. Mande o arquivo na conversa.');
}

/** Copia (ou abre o "Compartilhar" do celular) com o registro em texto. */
async function compartilhar(cena: Phaser.Scene, conteudo: string) {
  const nav = navigator as Navigator & { share?: (d: { title?: string; text?: string }) => Promise<void> };
  try {
    if (nav.share) {
      await nav.share({ title: 'Registro do Pago Assombrado', text: conteudo });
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
  cont.add(cabecalho(cena, LARGURA / 2, topo + 56, 'Minhas corridas', 40, PALETA.tinta));
  if (lista.length === 0) {
    cont.add(texto(cena, LARGURA / 2, topo + 300, 'Nenhuma corrida terminada ainda.\nQuando uma corrida acabar, ela aparece aqui.', 24, PALETA.tinta, { align: 'center' }));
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
    cont.add(texto(cena, LARGURA / 2, topo + 150, resumo, 23, PALETA.cinza, { align: 'center', lineSpacing: 6 }));
    cont.add(texto(cena, 72, topo + 240, 'Últimas corridas', 26, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    lista.slice(0, 9).forEach((r, i) => {
      const y = topo + 290 + i * 84;
      const g = cena.add.graphics();
      recorte(g, i % 2 ? CORES.papel : CORES.papelSombra, 60, y - 36, LARGURA - 120, 76);
      cont.add(g);
      const cor = r.resultado === 'vitoria' ? PALETA.tinta : r.resultado === 'derrota' ? PALETA.coloradoEscuro : PALETA.cinza;
      cont.add(texto(cena, 74, y, linhaCorrida(r), 20, cor, { wordWrap: { width: LARGURA - 150 } }).setOrigin(0, 0.5));
    });
    cont.add(
      criarBotao(cena, LARGURA / 2 - 206, topo + 1120, 186, 80, 'Copiar resumo', CORES.apoio, () => {
        void compartilhar(cena, textoDoRegistro(lista));
      }),
    );
  }
  const atual = carregarCorrida();
  if (lista.length || atual) {
    cont.add(
      criarBotao(cena, lista.length ? LARGURA / 2 : LARGURA / 2 - 130, topo + 1120, 210, 80, 'Baixar relatório', CORES.principal, () => {
        void baixarRelatorio(cena, relatorioCompleto(lista, carregarCorrida()?.corrida ?? null));
      }),
    );
  }
  cont.add(
    criarBotao(cena, lista.length ? LARGURA / 2 + 206 : atual ? LARGURA / 2 + 130 : LARGURA / 2, topo + 1120, lista.length ? 186 : 210, 80, 'Fechar', CORES.neutro, () => {
      cont.destroy();
      aoFechar();
    }),
  );
}
