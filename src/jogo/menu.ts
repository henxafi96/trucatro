import Phaser from 'phaser';
import { config, salvarConfig } from './configuracoes';
import { CORES, LARGURA, abrirPainel, criarBotao, texto } from './desenho';
import { GUIA } from './guia';

export interface ItemMenu {
  rotulo: string;
  cor?: number;
  acao: () => void;
}

/** Painel com uma coluna de botões. Cada botão fecha o painel antes de agir. */
export function mostrarListaDeBotoes(cena: Phaser.Scene, titulo: string, itens: ItemMenu[], subtitulo = '') {
  const alt = 170 + itens.length * 100 + (subtitulo ? 40 : 0);
  const { cont, topo } = abrirPainel(cena, alt);
  cont.add(texto(cena, LARGURA / 2, topo + 64, titulo, 42, CORES.tinta, { fontStyle: 'bold' }));
  let y = topo + 150;
  if (subtitulo) {
    cont.add(texto(cena, LARGURA / 2, topo + 112, subtitulo, 22, '#7a5a2a', { align: 'center', wordWrap: { width: 560 } }));
    y += 40;
  }
  itens.forEach((it, i) => {
    cont.add(
      criarBotao(cena, LARGURA / 2, y + i * 100, 480, 80, it.rotulo, it.cor ?? 0x4a4038, () => {
        cont.destroy();
        it.acao();
      }),
    );
  });
  return cont;
}

/** Pergunta sim/não. */
export function confirmar(cena: Phaser.Scene, pergunta: string, rotuloSim: string, aoSim: () => void, aoNao: () => void = () => {}) {
  const { cont, topo } = abrirPainel(cena, 360);
  cont.add(texto(cena, LARGURA / 2, topo + 110, pergunta, 30, CORES.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: 560 } }));
  cont.add(
    criarBotao(cena, LARGURA / 2 - 150, topo + 270, 270, 84, rotuloSim, CORES.vermelho, () => {
      cont.destroy();
      aoSim();
    }),
  );
  cont.add(
    criarBotao(cena, LARGURA / 2 + 150, topo + 270, 270, 84, 'Voltar', 0x6b5a4a, () => {
      cont.destroy();
      aoNao();
    }),
  );
}

const NOME_VELOCIDADE = { lenta: 'lenta', normal: 'normal', rapida: 'rápida' } as const;
const PROXIMA_VELOCIDADE = { lenta: 'normal', normal: 'rapida', rapida: 'lenta' } as const;

/** Configurações: cada botão alterna uma opção e redesenha o painel. */
export function mostrarConfiguracoes(cena: Phaser.Scene, aoFechar: () => void) {
  const simNao = (b: boolean) => (b ? 'sim' : 'não');
  const abrir = () => {
    const mudar = (f: () => void) => () => {
      f();
      salvarConfig();
      abrir();
    };
    mostrarListaDeBotoes(
      cena,
      'Configurações',
      [
        { rotulo: `Adversário joga: ${NOME_VELOCIDADE[config.velocidade]}`, acao: mudar(() => (config.velocidade = PROXIMA_VELOCIDADE[config.velocidade])) },
        { rotulo: `Texto maior: ${simNao(config.textoMaior)}`, acao: mudar(() => (config.textoMaior = !config.textoMaior)) },
        { rotulo: `Força nas cartas: ${simNao(config.mostrarForca)}`, acao: mudar(() => (config.mostrarForca = !config.mostrarForca)) },
        { rotulo: `Confirmar "ir ao baralho": ${simNao(config.confirmarBaralho)}`, acao: mudar(() => (config.confirmarBaralho = !config.confirmarBaralho)) },
        { rotulo: `Modo de teste: ${simNao(config.modoTeste)}`, acao: mudar(() => (config.modoTeste = !config.modoTeste)) },
        { rotulo: 'Pronto', cor: 0x3f7a3a, acao: aoFechar },
      ],
      'Toque numa opção para mudar. Fica salvo neste aparelho.',
    );
  };
  abrir();
}

/** Uma página do guia: um pedaço dos parágrafos de um tema. */
interface PaginaGuia {
  tema: number;
  paragrafos: string[];
  parte: number;
  partes: number;
}

const LARG_TEXTO = LARGURA - 140;
const ALTURA_PAGINA = 880;

function estiloParagrafo(p: string): { conteudo: string; tamanho: number; cor: string; negrito: boolean; antes: number } {
  if (p.startsWith('## ')) return { conteudo: p.slice(3), tamanho: 27, cor: '#7a3a1a', negrito: true, antes: 14 };
  return { conteudo: p, tamanho: 23, cor: CORES.tinta, negrito: false, antes: 0 };
}

/** Divide os temas em páginas medindo a altura real do texto. */
function paginar(cena: Phaser.Scene): PaginaGuia[] {
  const paginas: PaginaGuia[] = [];
  GUIA.forEach((tema, t) => {
    const doTema: string[][] = [[]];
    let usado = 0;
    for (const p of tema.paragrafos) {
      const e = estiloParagrafo(p);
      const medida = texto(cena, -2000, -2000, e.conteudo, e.tamanho, e.cor, { wordWrap: { width: LARG_TEXTO }, lineSpacing: 4 });
      const alt = medida.height + 14 + e.antes;
      medida.destroy();
      // Subtítulo não fica sozinho no pé da página.
      const reserva = p.startsWith('## ') ? 80 : 0;
      if (usado + alt + reserva > ALTURA_PAGINA && doTema[doTema.length - 1]!.length) {
        doTema.push([]);
        usado = 0;
      }
      doTema[doTema.length - 1]!.push(p);
      usado += alt;
    }
    doTema.forEach((ps, parte) => paginas.push({ tema: t, paragrafos: ps, parte, partes: doTema.length }));
  });
  return paginas;
}

/** "Como jogar": índice dos temas. */
export function mostrarComoJogar(cena: Phaser.Scene, aoFechar: () => void) {
  const paginas = paginar(cena);
  const { cont, topo } = abrirPainel(cena, 1200);
  cont.add(texto(cena, LARGURA / 2, topo + 56, 'Como jogar', 42, CORES.tinta, { fontStyle: 'bold' }));
  cont.add(texto(cena, LARGURA / 2, topo + 100, 'Escolha um tema. Dá para seguir lendo de um para o outro.', 20, '#7a5a2a', { align: 'center' }));
  GUIA.forEach((tema, t) => {
    const col = t % 2;
    const lin = Math.floor(t / 2);
    const x = LARGURA / 2 + (col === 0 ? -150 : 150);
    const y = topo + 170 + lin * 112;
    cont.add(
      criarBotao(cena, x, y, 280, 92, tema.titulo, t < 8 ? 0x2c4f7c : 0x6b4423, () => {
        cont.destroy();
        mostrarPaginaGuia(cena, paginas, paginas.findIndex((p) => p.tema === t), aoFechar);
      }),
    );
  });
  cont.add(
    criarBotao(cena, LARGURA / 2, topo + 1130, 240, 70, 'Fechar', 0x6b5a4a, () => {
      cont.destroy();
      aoFechar();
    }),
  );
}

function mostrarPaginaGuia(cena: Phaser.Scene, paginas: PaginaGuia[], i: number, aoFechar: () => void) {
  const pg = paginas[i]!;
  const tema = GUIA[pg.tema]!;
  const { cont, topo } = abrirPainel(cena, 1200);
  cont.add(texto(cena, LARGURA / 2, topo + 56, tema.titulo, 38, CORES.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: 600 } }));
  const sub = pg.partes > 1 ? `Tema ${pg.tema + 1} de ${GUIA.length} · parte ${pg.parte + 1} de ${pg.partes}` : `Tema ${pg.tema + 1} de ${GUIA.length}`;
  cont.add(texto(cena, LARGURA / 2, topo + 98, sub, 20, '#7a5a2a', { fontStyle: 'italic' }));
  let y = topo + 135;
  for (const p of pg.paragrafos) {
    const e = estiloParagrafo(p);
    y += e.antes;
    const t = texto(cena, 70, y, e.conteudo, e.tamanho, e.cor, {
      fontStyle: e.negrito ? 'bold' : 'normal',
      wordWrap: { width: LARG_TEXTO },
      lineSpacing: 4,
    }).setOrigin(0, 0);
    cont.add(t);
    y += t.height + 14;
  }
  const yb = topo + 1125;
  const ir = (n: number) => () => {
    cont.destroy();
    mostrarPaginaGuia(cena, paginas, n, aoFechar);
  };
  if (i > 0) cont.add(criarBotao(cena, 150, yb, 190, 76, '← Antes', 0x4a4038, ir(i - 1)));
  if (i < paginas.length - 1) cont.add(criarBotao(cena, LARGURA - 150, yb, 190, 76, 'Depois →', 0x3f7a3a, ir(i + 1)));
  cont.add(
    criarBotao(cena, LARGURA / 2, yb, 170, 76, 'Temas', 0x2c4f7c, () => {
      cont.destroy();
      mostrarComoJogar(cena, aoFechar);
    }),
  );
}
