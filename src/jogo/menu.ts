import Phaser from 'phaser';
import { GANA_POR_CANTO, NOME_ADVERSARIO } from '../regras';
import { config, salvarConfig } from './configuracoes';
import { CORES, LARGURA, abrirPainel, criarBotao, texto } from './desenho';
import { DESCRICAO_MARCA, NOME_MARCA } from './textos';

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

/** Páginas do "Como jogar". */
const PAGINAS: { titulo: string; corpo: string }[] = [
  {
    titulo: 'O objetivo',
    corpo:
      'Cada mesa é truco gaudério de verdade contra um adversário. Você precisa juntar a Glória da meta antes que ele faça 12 tentos.\n\n' +
      'Glória de cada mão = (Lastro + 10 × Tentos) × Gana\n\n' +
      '• Lastro: soma das cartas que venceram vazas.\n' +
      '• Tentos: os pontos de truco que você fez na mão.\n' +
      '• Gana: começa em 1 e sobe com cada canto que você vence.\n\n' +
      `Uma corrida tem 8 pagos, cada um com 3 mesas: ${NOME_ADVERSARIO.peao}, ${NOME_ADVERSARIO.capataz} e ${NOME_ADVERSARIO.patrao} (o chefe).`,
  },
  {
    titulo: 'Ordem das cartas',
    corpo:
      'Da mais forte para a mais fraca (número = força · lastro):\n\n' +
      '14 · 21  Espadão (ás de espadas)\n' +
      '13 · 19  Pauzão (ás de paus)\n' +
      '12 · 17  7 de espadas\n' +
      '11 · 15  7 de ouros\n' +
      '10 · 13  os 3\n' +
      '9 · 12  os 2\n' +
      '8 · 11  ás de copas e de ouros\n' +
      '7 · 10  reis   ·   6 · 10  cavalos   ·   5 · 10  sotas\n' +
      '4 · 7  7 de copas e de paus\n' +
      '3, 2, 1  os 6, os 5 e os 4 (lastro = número)\n\n' +
      'Cartas de mesma força empatam: é a "parda".',
  },
  {
    titulo: 'Cantos',
    corpo:
      'Envido (2), real envido (3) e falta envido: só na primeira vaza, antes de jogar a sua carta. Ganha quem tiver mais pontos de envido.\n\n' +
      'Flor: três cartas do mesmo naipe. Vale 3; flor contra flor vale 6 e leva a maior.\n\n' +
      'Truco (2), retruco (3) e vale quatro (4): o valor da mão. Só sobe quem aceitou o último canto.\n\n' +
      `Gana por canto vencido: envido e truco +${GANA_POR_CANTO.envido}; real envido, retruco e flor +${GANA_POR_CANTO.flor}; falta envido, contraflor e vale quatro +${GANA_POR_CANTO.vale_quatro}.`,
  },
  {
    titulo: 'Marcas nas cartas',
    corpo: (Object.keys(NOME_MARCA) as (keyof typeof NOME_MARCA)[])
      .map((m) => `${NOME_MARCA[m]} (${m[0]!.toUpperCase()}): ${DESCRICAO_MARCA[m]}`)
      .join('\n\n'),
  },
  {
    titulo: 'Entre as mesas',
    corpo:
      'Mate: antes de jogar a primeira carta e antes de qualquer canto, troque 1 ou 2 cartas. São 3 por mesa.\n\n' +
      'Bolicho: compre amuletos (valem da esquerda para a direita), benzeduras, causos e malas de mascate.\n\n' +
      'Causos: uso único, no Bolicho. Você guarda até 2.\n\n' +
      'Mala de mascate: abra e leve 1 de 3 coisas.\n\n' +
      'Pular o Capataz: ganhe uma prenda e vá direto ao Patrão, sem passar no Bolicho.',
  },
];

export function mostrarComoJogar(cena: Phaser.Scene, aoFechar: () => void, pagina = 0) {
  const p = PAGINAS[pagina]!;
  const { cont, topo } = abrirPainel(cena, 1160);
  cont.add(texto(cena, LARGURA / 2, topo + 60, p.titulo, 42, CORES.tinta, { fontStyle: 'bold' }));
  cont.add(texto(cena, LARGURA / 2, topo + 100, `${pagina + 1} de ${PAGINAS.length}`, 20, '#7a5a2a', { fontStyle: 'italic' }));
  cont.add(texto(cena, 70, topo + 150, p.corpo, 24, CORES.tinta, { wordWrap: { width: LARGURA - 140 }, lineSpacing: 4 }).setOrigin(0, 0));
  const y = topo + 1075;
  const ir = (n: number) => () => {
    cont.destroy();
    mostrarComoJogar(cena, aoFechar, n);
  };
  if (pagina > 0) cont.add(criarBotao(cena, 160, y, 200, 76, '← Antes', 0x4a4038, ir(pagina - 1)));
  if (pagina < PAGINAS.length - 1) cont.add(criarBotao(cena, LARGURA - 160, y, 200, 76, 'Depois →', 0x3f7a3a, ir(pagina + 1)));
  cont.add(
    criarBotao(cena, LARGURA / 2, y, 160, 76, 'Fechar', 0x6b5a4a, () => {
      cont.destroy();
      aoFechar();
    }),
  );
}
