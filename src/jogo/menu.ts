import Phaser from 'phaser';
import { config, salvarConfig } from './configuracoes';
import { CORES, LARGURA, abrirPainel, criarBotao, foiArrasto, texto, cabecalho } from './desenho';
import { GUIA } from './guia';
import { alternarTelaCheia, telaCheiaDisponivel } from './teclado';

export interface ItemMenu {
  rotulo: string;
  cor?: number;
  /** Ação rara ou perigosa: vira um link pequeno no pé do painel. */
  discreto?: boolean;
  acao: () => void;
}

/** Painel com uma coluna de botões. Cada botão fecha o painel antes de agir. */
export function mostrarListaDeBotoes(cena: Phaser.Scene, titulo: string, itens: ItemMenu[], subtitulo = '') {
  const botoes = itens.filter((it) => !it.discreto);
  const discretos = itens.filter((it) => it.discreto);
  // O subtítulo pode quebrar em duas ou três linhas: os botões descem o quanto for preciso.
  const tSub = subtitulo ? texto(cena, LARGURA / 2, 0, subtitulo, 21, '#7a5a2a', { align: 'center', wordWrap: { width: 480 } }).setOrigin(0.5, 0) : null;
  const folgaSub = tSub ? tSub.height + 16 : 0;
  const alt = 150 + botoes.length * 90 + folgaSub + discretos.length * 60;
  const { cont, topo } = abrirPainel(cena, alt, 560);
  cont.add(cabecalho(cena, LARGURA / 2, topo + 60, titulo, 40, CORES.tinta));
  let y = topo + 140;
  if (tSub) {
    cont.add(tSub.setY(topo + 92));
    y += folgaSub;
  }
  botoes.forEach((it, i) => {
    cont.add(
      criarBotao(cena, LARGURA / 2, y + i * 90, 440, 74, it.rotulo, it.cor ?? CORES.couro, () => {
        cont.destroy();
        it.acao();
      }),
    );
  });
  discretos.forEach((it, i) => {
    const yl = y + botoes.length * 90 - 6 + i * 60;
    const link = texto(cena, LARGURA / 2, yl, it.rotulo, 22, '#9b2a2a', { fontStyle: 'bold' }).setInteractive({ useHandCursor: true });
    const g = cena.add.graphics();
    g.lineStyle(1.5, 0x9b2a2a, 0.6).lineBetween(LARGURA / 2 - link.width / 2, yl + 16, LARGURA / 2 + link.width / 2, yl + 16);
    link.on('pointerup', () => {
      if (foiArrasto()) return;
      cont.destroy();
      it.acao();
    });
    cont.add([g, link]);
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
    criarBotao(cena, LARGURA / 2 + 150, topo + 270, 270, 84, 'Voltar', CORES.couroClaro, () => {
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
        ...(telaCheiaDisponivel()
          ? [{ rotulo: `Tela cheia: ${simNao(!!document.fullscreenElement)}`, acao: () => (alternarTelaCheia(), setTimeout(abrir, 300)) }]
          : []),
        { rotulo: 'Pronto', cor: CORES.erva, acao: aoFechar },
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
  // Uma linha por tema; o painel tem a altura da lista, com o "Fechar" embaixo dela.
  const LINHA = 52;
  const alt = 118 + 2 * (30 + 26) + GUIA.length * LINHA + 96;
  const { cont, topo } = abrirPainel(cena, alt);
  cont.add(cabecalho(cena, LARGURA / 2, topo + 56, 'Como jogar', 42, CORES.tinta));
  // Índice em lista: duas seções, um tema por linha.
  const secoes: [string, number, number, number][] = [
    ['O truco', 0, 8, CORES.azul],
    ['O Trucatro', 8, GUIA.length, 0x6b4423],
  ];
  const g = cena.add.graphics();
  cont.add(g);
  let y = topo + 118;
  const esq = 70;
  const dir = LARGURA - 70;
  for (const [nome, de, ate, cor] of secoes) {
    cont.add(texto(cena, esq, y, nome.toUpperCase(), 17, '#7a5a2a', { fontStyle: 'bold', letterSpacing: 3 }).setOrigin(0, 0.5));
    y += 30;
    for (let t = de; t < ate; t++) {
      const yl = y + LINHA / 2;
      const zona = cena.add.rectangle(LARGURA / 2, yl, dir - esq, LINHA, 0x000000, 0).setInteractive({ useHandCursor: true });
      zona.on('pointerdown', () => zona.setFillStyle(0x8a5a2a, 0.12));
      zona.on('pointerout', () => zona.setFillStyle(0x000000, 0));
      zona.on('pointerup', () => {
        if (foiArrasto()) return;
        cont.destroy();
        mostrarPaginaGuia(cena, paginas, paginas.findIndex((p) => p.tema === t), aoFechar);
      });
      cont.add(zona);
      g.fillStyle(cor).fillCircle(esq + 20, yl, 17);
      cont.add(texto(cena, esq + 20, yl, String(t + 1), 17, '#f4ead2', { fontStyle: 'bold' }));
      cont.add(texto(cena, esq + 52, yl, GUIA[t]!.titulo, 25, CORES.tinta).setOrigin(0, 0.5));
      cont.add(texto(cena, dir - 8, yl, '›', 34, '#8a5a2a').setOrigin(1, 0.55));
      g.lineStyle(1, 0x8a5a2a, 0.25).lineBetween(esq, y + LINHA, dir, y + LINHA);
      y += LINHA;
    }
    y += 26;
  }
  cont.add(
    criarBotao(cena, LARGURA / 2, topo + alt - 62, 240, 70, 'Fechar', CORES.couroClaro, () => {
      cont.destroy();
      aoFechar();
    }),
  );
}

function mostrarPaginaGuia(cena: Phaser.Scene, paginas: PaginaGuia[], i: number, aoFechar: () => void) {
  const pg = paginas[i]!;
  const tema = GUIA[pg.tema]!;
  const { cont, topo } = abrirPainel(cena, 1200);
  cont.add(cabecalho(cena, LARGURA / 2, topo + 56, tema.titulo, 38, CORES.tinta, { align: 'center', wordWrap: { width: 600 } }));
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
  if (i > 0) cont.add(criarBotao(cena, 150, yb, 190, 76, '← Antes', CORES.couro, ir(i - 1)));
  if (i < paginas.length - 1) cont.add(criarBotao(cena, LARGURA - 150, yb, 190, 76, 'Depois →', CORES.erva, ir(i + 1)));
  cont.add(
    criarBotao(cena, LARGURA / 2, yb, 170, 76, 'Temas', CORES.azul, () => {
      cont.destroy();
      mostrarComoJogar(cena, aoFechar);
    }),
  );
}
