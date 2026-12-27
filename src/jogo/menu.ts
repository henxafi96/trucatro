import Phaser from 'phaser';
import { config, salvarConfig } from './configuracoes';
import { CORES, LARGURA, PAISAGEM, TOQUE_MIN, abrirPainel, criarBotao, foiArrasto, texto, cabecalho } from './desenho';
import { GUIA } from './guia';
import { alternarTelaCheia, telaCheiaDisponivel } from './teclado';
import { PALETA } from './paleta';
import { mudarTudoAberto, trilha } from './salvar-trilha';
import { acertarFundo, ouvirMinhaVoz, podeVibrar } from './som';
import { temToqueDoIphone } from './toque-iphone';

export interface ItemMenu {
  rotulo: string;
  cor?: number;
  /** Ação rara ou perigosa: vira um link pequeno no pé do painel. */
  discreto?: boolean;
  acao: () => void;
}

/** Painel com uma coluna de botões. Cada botão fecha o painel antes de agir. */
export function mostrarListaDeBotoes(cena: Phaser.Scene, titulo: string, itens: ItemMenu[], subtitulo = '', aoTocarTitulo?: () => void) {
  const botoes = itens.filter((it) => !it.discreto);
  const discretos = itens.filter((it) => it.discreto);
  // O subtítulo pode quebrar em duas ou três linhas: os botões descem o quanto for preciso.
  const tSub = subtitulo ? texto(cena, LARGURA / 2, 0, subtitulo, 22, PALETA.cinza, { align: 'center', wordWrap: { width: 480 } }).setOrigin(0.5, 0) : null;
  const folgaSub = tSub ? tSub.height + 16 : 0;
  const alt = 150 + botoes.length * 90 + folgaSub + discretos.length * TOQUE_MIN;
  const { cont, topo } = abrirPainel(cena, alt, 560);
  cont.add(cabecalho(cena, LARGURA / 2, topo + 60, titulo, 40, PALETA.tinta));
  if (aoTocarTitulo) {
    const zona = cena.add.zone(LARGURA / 2, topo + 50, 440, 80).setInteractive();
    zona.on('pointerup', () => {
      if (!foiArrasto()) aoTocarTitulo();
    });
    cont.add(zona);
  }
  let y = topo + 140;
  if (tSub) {
    cont.add(tSub.setY(topo + 92));
    y += folgaSub;
  }
  botoes.forEach((it, i) => {
    cont.add(
      criarBotao(cena, LARGURA / 2, y + i * 90, 440, TOQUE_MIN, it.rotulo, it.cor ?? CORES.neutro, () => {
        cont.destroy();
        it.acao();
      }),
    );
  });
  discretos.forEach((it, i) => {
    const yl = y + botoes.length * 90 + 4 + i * TOQUE_MIN;
    const link = texto(cena, LARGURA / 2, yl, it.rotulo, 24, PALETA.coloradoEscuro, { fontStyle: 'bold' });
    // O dedo acerta a faixa inteira, não só a letra.
    const toque = cena.add.zone(LARGURA / 2, yl, 440, TOQUE_MIN).setInteractive({ useHandCursor: true });
    const g = cena.add.graphics();
    g.lineStyle(2, CORES.colorado).lineBetween(LARGURA / 2 - link.width / 2, yl + 16, LARGURA / 2 + link.width / 2, yl + 16);
    toque.on('pointerup', () => {
      if (foiArrasto()) return;
      cont.destroy();
      it.acao();
    });
    cont.add([g, link, toque]);
  });
  return cont;
}

/** Pergunta sim/não. */
export function confirmar(cena: Phaser.Scene, pergunta: string, rotuloSim: string, aoSim: () => void, aoNao: () => void = () => {}, rotuloNao = 'Voltar') {
  const { cont, topo } = abrirPainel(cena, 360);
  cont.add(texto(cena, LARGURA / 2, topo + 110, pergunta, 30, PALETA.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: 560 } }));
  cont.add(
    criarBotao(cena, LARGURA / 2 - 150, topo + 270, 270, 84, rotuloSim, CORES.colorado, () => {
      cont.destroy();
      aoSim();
    }),
  );
  cont.add(
    criarBotao(cena, LARGURA / 2 + 150, topo + 270, 270, 84, rotuloNao, CORES.neutro, () => {
      cont.destroy();
      aoNao();
    }),
  );
  return cont;
}

const NOME_VELOCIDADE = { lenta: 'lenta', normal: 'normal', rapida: 'rápida' } as const;
const PROXIMA_VELOCIDADE = { lenta: 'normal', normal: 'rapida', rapida: 'lenta' } as const;

/** Toques seguidos no título "Configurações" que mostram o modo de teste, e a maior pausa entre eles. */
const TOQUES_DO_TESTE = 7;
const PAUSA_DOS_TOQUES = 1000;

/**
 * Configurações: cada botão alterna uma opção e redesenha o painel. O modo de teste não aparece para o
 * público (decisão do dono): liga com toques seguidos no título e, ligado, ganha o botão de desligar.
 */
export function mostrarConfiguracoes(cena: Phaser.Scene, aoFechar: () => void) {
  const simNao = (b: boolean) => (b ? 'sim' : 'não');
  // As três contas da Glória em teste: nunca duas ligadas ao mesmo tempo (`contaNova` e `doisMontes`).
  const NOME_CONTA = { sempre: 'a de sempre', nova: 'conta nova', dois: 'dois montes' } as const;
  const contaAtual = (): keyof typeof NOME_CONTA => (config.doisMontes ? 'dois' : config.contaNova ? 'nova' : 'sempre');
  const trocarConta = () => {
    const proxima = { sempre: 'nova', nova: 'dois', dois: 'sempre' } as const;
    const p = proxima[contaAtual()];
    config.contaNova = p === 'nova';
    config.doisMontes = p === 'dois';
  };
  const abrir = () => {
    const mudar = (f: () => void) => () => {
      f();
      salvarConfig();
      acertarFundo();
      abrir();
    };
    let toques = 0;
    let ultimo = 0;
    const tocarTitulo = () => {
      const agora = Date.now();
      toques = agora - ultimo > PAUSA_DOS_TOQUES ? 1 : toques + 1;
      ultimo = agora;
      if (toques < TOQUES_DO_TESTE || config.ferramentasDeTeste) return;
      painel.destroy();
      mudar(() => (config.ferramentasDeTeste = true))();
    };
    const painel = mostrarListaDeBotoes(
      cena,
      'Configurações',
      [
        { rotulo: `Sons: ${simNao(config.sons)}`, acao: mudar(() => (config.sons = !config.sons)) },
        { rotulo: `Vozes nos cantos: ${simNao(config.vozes)}`, acao: mudar(() => (config.vozes = !config.vozes)) },
        ...(config.vozes
          ? [
              {
                rotulo: `Sua voz: ${config.minhaVoz}`,
                acao: mudar(() => {
                  config.minhaVoz = config.minhaVoz === 'masculina' ? 'feminina' : 'masculina';
                  ouvirMinhaVoz();
                }),
              },
            ]
          : []),
        { rotulo: `Fogo e grilos ao fundo: ${simNao(config.somDeFundo)}`, acao: mudar(() => (config.somDeFundo = !config.somDeFundo)) },
        ...(podeVibrar() || temToqueDoIphone() ? [{ rotulo: `Vibração: ${simNao(config.vibrar)}`, acao: mudar(() => (config.vibrar = !config.vibrar)) }] : []),
        { rotulo: `Adversário joga: ${NOME_VELOCIDADE[config.velocidade]}`, acao: mudar(() => (config.velocidade = PROXIMA_VELOCIDADE[config.velocidade])) },
        { rotulo: `Texto maior: ${simNao(config.textoMaior)}`, acao: mudar(() => (config.textoMaior = !config.textoMaior)) },
        { rotulo: `Força nas cartas: ${simNao(config.mostrarForca)}`, acao: mudar(() => (config.mostrarForca = !config.mostrarForca)) },
        { rotulo: `Confirmar "ir ao baralho": ${simNao(config.confirmarBaralho)}`, acao: mudar(() => (config.confirmarBaralho = !config.confirmarBaralho)) },
        { rotulo: `Trilha toda aberta: ${simNao(!!trilha().tudoAberto)}`, acao: mudar(() => mudarTudoAberto(!trilha().tudoAberto)) },
        ...(config.ferramentasDeTeste
          ? [
              { rotulo: `Conta da Glória: ${NOME_CONTA[contaAtual()]}`, acao: mudar(() => trocarConta()) },
              { rotulo: 'Desligar o modo de teste', acao: mudar(() => (config.ferramentasDeTeste = false)) },
            ]
          : []),
        ...(telaCheiaDisponivel()
          ? [{ rotulo: `Tela cheia: ${simNao(!!document.fullscreenElement)}`, acao: () => (alternarTelaCheia(), setTimeout(abrir, 300)) }]
          : []),
        { rotulo: 'Pronto', cor: CORES.principal, acao: aoFechar },
      ],
      `Toque numa opção para mudar. Fica salvo neste aparelho. A trilha toda aberta vale a partir da próxima corrida.${config.ferramentasDeTeste ? ' A conta da Glória escolhida vale a partir da próxima corrida: só sozinho, e não conta para a trilha.' : ''}`,
      tocarTitulo,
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
  if (p.startsWith('## ')) return { conteudo: p.slice(3), tamanho: 27, cor: PALETA.coloradoEscuro, negrito: true, antes: 14 };
  return { conteudo: p, tamanho: 23, cor: PALETA.tinta, negrito: false, antes: 0 };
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
/** Os primeiros temas do guia são do truco; os outros, da corrida. */
const TEMAS_DO_TRUCO = 7;

export function mostrarComoJogar(cena: Phaser.Scene, aoFechar: () => void) {
  const paginas = paginar(cena);
  // Duas colunas: assim cada tema tem altura de dedo e a lista ainda cabe na tela em pé.
  const LINHA = PAISAGEM ? 66 : TOQUE_MIN;
  const secoes: [string, number, number, number][] = [
    ['O truco', 0, TEMAS_DO_TRUCO, CORES.tinta],
    ['O Pago Assombrado', TEMAS_DO_TRUCO, GUIA.length, CORES.colorado],
  ];
  const linhas = secoes.reduce((n, [, de, ate]) => n + Math.ceil((ate - de) / 2), 0);
  const alt = 110 + secoes.length * (34 + 14) + linhas * LINHA + 112;
  const { cont, topo } = abrirPainel(cena, alt, LARGURA - 40);
  cont.add(cabecalho(cena, LARGURA / 2, topo + 56, 'Como jogar', 42, PALETA.tinta));
  const g = cena.add.graphics();
  cont.add(g);
  let y = topo + 110;
  const esq = 40;
  const col = (LARGURA - 2 * esq) / 2;
  for (const [nome, de, ate, cor] of secoes) {
    cont.add(texto(cena, esq, y + 4, nome, 24, PALETA.cinza, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    y += 34;
    for (let t = de; t < ate; t++) {
      const x = esq + ((t - de) % 2) * col;
      const yl = y + Math.floor((t - de) / 2) * LINHA + LINHA / 2;
      const zona = cena.add.rectangle(x + col / 2, yl, col - 8, LINHA, CORES.tinta, 0).setInteractive({ useHandCursor: true });
      zona.on('pointerdown', () => zona.setFillStyle(CORES.papelSombra, 1));
      zona.on('pointerout', () => zona.setFillStyle(CORES.tinta, 0));
      zona.on('pointerup', () => {
        if (foiArrasto()) return;
        cont.destroy();
        mostrarPaginaGuia(cena, paginas, paginas.findIndex((p) => p.tema === t), aoFechar);
      });
      cont.add(zona);
      g.fillStyle(cor).fillCircle(x + 24, yl, 19);
      cont.add(texto(cena, x + 24, yl, String(t + 1), 22, PALETA.papel, { fontStyle: 'bold' }));
      cont.add(texto(cena, x + 52, yl, GUIA[t]!.titulo, 24, PALETA.tinta, { wordWrap: { width: col - 60 }, lineSpacing: -4 }).setOrigin(0, 0.5));
      g.lineStyle(2, CORES.papelSombra).lineBetween(x + 8, yl + LINHA / 2, x + col - 8, yl + LINHA / 2);
    }
    y += Math.ceil((ate - de) / 2) * LINHA + 14;
  }
  cont.add(
    criarBotao(cena, LARGURA / 2, topo + alt - 62, 240, TOQUE_MIN, 'Fechar', CORES.neutro, () => {
      cont.destroy();
      aoFechar();
    }),
  );
}

function mostrarPaginaGuia(cena: Phaser.Scene, paginas: PaginaGuia[], i: number, aoFechar: () => void) {
  const pg = paginas[i]!;
  const tema = GUIA[pg.tema]!;
  const { cont, topo } = abrirPainel(cena, 1200);
  cont.add(cabecalho(cena, LARGURA / 2, topo + 56, tema.titulo, 38, PALETA.tinta, { align: 'center', wordWrap: { width: 600 } }));
  const sub = pg.partes > 1 ? `Tema ${pg.tema + 1} de ${GUIA.length} · parte ${pg.parte + 1} de ${pg.partes}` : `Tema ${pg.tema + 1} de ${GUIA.length}`;
  cont.add(texto(cena, LARGURA / 2, topo + 98, sub, 22, PALETA.cinza));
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
  if (i > 0) cont.add(criarBotao(cena, 150, yb, 190, TOQUE_MIN, 'Antes', CORES.neutro, ir(i - 1)));
  if (i < paginas.length - 1) cont.add(criarBotao(cena, LARGURA - 150, yb, 190, TOQUE_MIN, 'Depois', CORES.principal, ir(i + 1)));
  cont.add(
    criarBotao(cena, LARGURA / 2, yb, 170, TOQUE_MIN, 'Temas', CORES.neutro, () => {
      cont.destroy();
      mostrarComoJogar(cena, aoFechar);
    }),
  );
}
