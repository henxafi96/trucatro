import Phaser from 'phaser';
import { FALAS } from '../versus/falas';
import { atalho, nomeTecla, registrarPainel, temMouse } from './teclado';
import { AMULETOS, CAUSOS, type Carta, type Marca, forca } from '../regras';
import { config } from './configuracoes';
import { tocar } from './som';
import { CORES, contorno, corDaLetra, cortes, discoTracejado, moeda, placa, vetores, recorte, tento } from './gravura';
import { PALETA } from './paleta';

export { CORES };

export const FONTE = '"Bitter", Georgia, "Times New Roman", serif';
/** Nitidez dos textos: tantos pixels de verdade por unidade de desenho (ver `ZOOM`). */
export function res(): number {
  return Math.min(3, Math.max(1, Math.ceil(ZOOM * 2) / 2));
}

export function texto(
  cena: Phaser.Scene,
  x: number,
  y: number,
  conteudo: string,
  tamanho: number,
  cor: string = PALETA.papel,
  extra: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.GameObjects.Text {
  // "Texto maior": aumenta os textos pequenos, que são os difíceis de ler no celular.
  if (config.textoMaior && tamanho < LETRA_MIN) tamanho = Math.round(tamanho * 1.18);
  return cena.add
    .text(x, y, conteudo, { fontFamily: FONTE, fontSize: `${tamanho}px`, color: cor, resolution: res(), ...extra, fontStyle: extra.fontStyle === 'bold' ? '800' : '600' })
    .setOrigin(0.5);
}

/** Título de painel ou tela, na letra mais pesada. */
export function cabecalho(
  cena: Phaser.Scene,
  x: number,
  y: number,
  conteudo: string,
  tamanho: number,
  cor: string = PALETA.tinta,
  extra: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.GameObjects.Text {
  return cena.add
    .text(x, y, conteudo, { fontFamily: FONTE, fontStyle: '900', fontSize: `${Math.round(tamanho * 0.9)}px`, color: cor, resolution: res(), ...extra })
    .setOrigin(0.5);
}

const ROTULO: Record<number, string> = { 1: '1', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 10: '10', 11: '11', 12: '12' };
export const COR_MARCA: Record<Marca, number> = {
  ferro: CORES.tinta,
  ouro: CORES.colorado,
  benta: CORES.campo,
  pedra: CORES.cinza,
  coringa: CORES.colorado,
  vidro: CORES.papel,
};

/** Selo redondo da marca, com a inicial. */
export function criarSeloMarca(cena: Phaser.Scene, marca: Marca, x: number, y: number, raio: number): Phaser.GameObjects.Container {
  const g = cena.add.graphics();
  g.fillStyle(CORES.papel).fillCircle(0, 0, raio * 1.16);
  g.fillStyle(CORES.tinta).fillCircle(0, 0, raio);
  g.fillStyle(COR_MARCA[marca]).fillCircle(0, 0, raio * 0.86);
  const t = texto(cena, 0, 0, marca[0]!.toUpperCase(), Math.round(raio * 1.15), corDaLetra(COR_MARCA[marca]), { fontStyle: 'bold' });
  return cena.add.container(x, y, [g, t]);
}

const COR_NUMERO = (c: Carta) => (c.naipe === 'copas' || c.naipe === 'ouros' ? PALETA.colorado : PALETA.tinta);

/** Imagem da arte da carta com a sombra dura embaixo. */
function arteDaCarta(cena: Phaser.Scene, cont: Phaser.GameObjects.Container, chave: string, larg: number) {
  const alt = larg * 1.45;
  const s = Math.max(2, larg * 0.03);
  cont.add(cena.add.rectangle(s, s, larg, alt, CORES.tinta));
  if (cena.textures.exists(chave)) cont.add(cena.add.image(0, 0, chave).setDisplaySize(larg, alt));
  else cont.add(cena.add.rectangle(0, 0, larg, alt, CORES.papel).setStrokeStyle(3, CORES.tinta));
  cont.setSize(larg, alt);
}

/**
 * Cria uma carta (frente) como container centrado em (x, y).
 * `escondida`: mostra só o naipe (Teiniaguá).
 * `trucoNormal`: carta do versus e das aulas de truco, sem número nenhum além do dela.
 */
export function criarCarta(
  cena: Phaser.Scene,
  c: Carta,
  x: number,
  y: number,
  larg: number,
  opcoes: { escondida?: boolean; trucoNormal?: boolean } = {},
): Phaser.GameObjects.Container {
  const alt = larg * 1.45;
  const cont = cena.add.container(x, y);
  if (opcoes.escondida) {
    // O naipe sozinho (arte 0), e não o ás: a arte do espadão e a do pauzão são só deles.
    arteDaCarta(cena, cont, chaveArte({ numero: 0, naipe: c.naipe }, larg), larg);
    cont.add(texto(cena, -larg / 2 + larg * 0.15, -alt / 2 + larg * 0.16, '?', Math.round(larg * 0.2), PALETA.tinta, { fontStyle: 'bold' }));
    cont.add(texto(cena, larg / 2 - larg * 0.15, alt / 2 - larg * 0.16, '?', Math.round(larg * 0.2), PALETA.tinta, { fontStyle: 'bold' }));
    return cont;
  }
  arteDaCarta(cena, cont, chaveArte(c, larg), larg);
  const tam = `${Math.round(larg * 0.2)}px`;
  const dx = larg * (c.numero >= 10 ? 0.34 : 0.375);
  const dy = alt / 2 - larg * 0.145;
  const numero = (px: number, py: number) => cena.add.text(px, py, ROTULO[c.numero]!, { fontFamily: FONTE, fontStyle: '900', fontSize: tam, color: COR_NUMERO(c), resolution: res() }).setOrigin(0.5);
  cont.add([numero(-dx, -dy), numero(dx, dy).setAngle(180)]);
  if (config.mostrarForca && !opcoes.trucoNormal && larg >= 100) {
    // Força no truco, de 1 (o 4) a 14 (o espadão).
    const l = larg * 0.26;
    const a = larg * 0.18;
    cont.add(cena.add.rectangle(-larg / 2 + l / 2, alt / 2 - a / 2, l, a, CORES.tinta));
    cont.add(texto(cena, -larg / 2 + l / 2, alt / 2 - a / 2, String(forca(c)), Math.round(larg * 0.12), PALETA.papel, { fontStyle: 'bold' }));
  }
  if (c.marca) cont.add(criarSeloMarca(cena, c.marca, larg / 2 - larg * 0.15, -alt / 2 + larg * 0.15, larg * 0.12));
  return cont;
}

/** Tamanhos em que a arte das cartas é carregada: 400, 200 e 100 pixels de largura. */
export const TAMANHOS_ARTE = ['g', 'm', 'p'] as const;
export const NUMEROS_CARTA = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12] as const;
export const NAIPES_CARTA = ['espadas', 'paus', 'copas', 'ouros'] as const;

/** Manda o carregador buscar a arte das 40 cartas e a do naipe sozinho, número 0 (chamado no preload da primeira cena). */
export function carregarArteDasCartas(cena: Phaser.Scene) {
  for (const n of NAIPES_CARTA) {
    for (const num of [0, ...NUMEROS_CARTA]) {
      for (const t of TAMANHOS_ARTE) cena.load.image(`carta-${n}-${num}-${t}`, `cartas/${n}-${num}-${t}.webp`);
    }
  }
  for (const t of TAMANHOS_ARTE) cena.load.image(`verso-${t}`, `cartas/verso-${t}.webp`);
}

/** Ícones de amuletos, causos e benzedura (public/itens). */
export function carregarIconesDosItens(cena: Phaser.Scene) {
  const ids = [...Object.keys(AMULETOS), ...Object.keys(CAUSOS).map((c) => `causo_${c}`), 'benzedura'];
  for (const id of ids) cena.load.image(`item-${id}`, `itens/${id}.webp`);
}

/** Retratos dos adversários e dos jogadores (public/retratos), na ordem em que aparecem na escolha do perfil. */
export const IDS_RETRATO = [
  ...['peao', 'capataz', 'tropeiro', 'castelhano', 'domador', 'posteiro', 'delegado', 'bolicheiro', 'juiz_de_paz', 'charlatao', 'agiota', 'escrivao', 'capinador', 'sao_tome', 'adagueiro', 'estancieiro'],
  ...['comadre', 'prenda', 'tropeira', 'campeira', 'benzedeira', 'lavadeira', 'professora'],
  ...['cavalo', 'cusco', 'quero_quero', 'capivara', 'touro', 'ovelha', 'graxaim', 'coruja'],
  ...['boitata', 'teiniagua', 'lobisomem', 'mula_sem_cabeca', 'noiva_da_serra', 'fantasma_tropeiro', 'baile_dos_enforcados', 'mae_dagua', 'porca_dos_sete_leitoes'],
];
/** Figuras que atravessam a mesa nas assombrações (`scripts/visagens/`). */
const FIGURAS_VISAGEM = ['leitao', 'porca', 'mula_0', 'mula_1', 'lua'];
/** Os retratos, as caretas das falas prontas e as figuras das assombrações. */
export function carregarRetratos(cena: Phaser.Scene) {
  for (const id of IDS_RETRATO) cena.load.image(`retrato-${id}`, `retratos/${id}.webp`);
  for (const id of FIGURAS_VISAGEM) cena.load.image(`visagem-${id}`, `visagens/${id}.webp`);
  for (const { careta } of FALAS) cena.load.image(`careta-${careta}`, `caretas/${careta}.webp`);
}

/** Imagem de um ícone de item, ou null se não carregou. */
export function imagemDoItem(cena: Phaser.Scene, id: string, x: number, y: number, lado: number): Phaser.GameObjects.Image | null {
  const chave = `item-${id}`;
  return cena.textures.exists(chave) ? cena.add.image(x, y, chave).setDisplaySize(lado, lado) : null;
}

/** Arte mais perto do tamanho em que a carta aparece. */
const tamanhoArte = (larg: number) => (larg >= 110 ? 'g' : larg >= 56 ? 'm' : 'p');
const chaveArte = (c: { numero: number; naipe: Carta['naipe'] }, larg: number) => `carta-${c.naipe}-${c.numero}-${tamanhoArte(larg)}`;

/** Verso da carta. */
export function criarVerso(cena: Phaser.Scene, x: number, y: number, larg: number): Phaser.GameObjects.Container {
  const cont = cena.add.container(x, y);
  arteDaCarta(cena, cont, `verso-${tamanhoArte(larg)}`, larg);
  return cont;
}

/** Teclas que os botões comuns ganham sozinhos (Esc fecha, Enter segue). */
export function teclasDoRotulo(rotulo: string): string[] {
  if (['Fechar', 'Voltar', 'Cancelar', 'Menu'].includes(rotulo)) return ['escape'];
  if (rotulo === 'Pronto') return ['enter', 'escape'];
  if (rotulo === 'Continuar') return ['enter', 'escape'];
  if (['Sentar à mesa', 'Continuar corrida', 'Seguir viagem'].includes(rotulo)) return ['enter'];
  if (rotulo === 'Antes') return ['arrowleft'];
  if (rotulo === 'Depois') return ['arrowright'];
  return [];
}

/** Etiqueta pequena com o nome da tecla; (x, y) é o seu canto de cima à direita (só no computador). */
export function seloTecla(cena: Phaser.Scene, x: number, y: number, tecla: string): Phaser.GameObjects.Container {
  const nome = nomeTecla(tecla);
  const t = texto(cena, 0, 0, nome, 15, PALETA.papel, { fontStyle: 'bold' });
  const larg = Math.max(24, t.width + 12);
  const g = cena.add.graphics();
  g.fillStyle(CORES.papel).fillRect(-larg / 2 - 1.5, -13.5, larg + 3, 27);
  g.fillStyle(CORES.tinta).fillRect(-larg / 2, -12, larg, 24);
  const c = cena.add.container(x - larg / 2, y + 12, [g, t]);
  return c;
}

/** Botão retangular com texto. */
export function criarBotao(
  cena: Phaser.Scene,
  x: number,
  y: number,
  larg: number,
  alt: number,
  rotulo: string,
  cor: number,
  acao: () => void,
  teclas: string[] = teclasDoRotulo(rotulo),
): Phaser.GameObjects.Container {
  const aoTocar = () => {
    tocar('toque');
    acao();
  };
  const cont = cena.add.container(x, y);
  const g = cena.add.graphics();
  const desenhar = (apertado: boolean) => {
    g.clear();
    const x0 = -larg / 2;
    const y0 = -alt / 2;
    // Apertado, o bloco desce em cima da própria sombra.
    if (apertado) placa(g, cor, x0 + 4, y0 + 5, larg, alt, 0);
    else placa(g, cor, x0, y0, larg, alt, alt > 60 ? 6 : 4);
    if (cor === CORES.colorado && alt > 60) cortes(g, CORES.tinta, x0 + 12, alt / 2 - 13 + (apertado ? 5 : 0), larg - 30);
  };
  desenhar(false);
  const t = texto(cena, 0, 0, rotulo, Math.min(32, Math.round(alt * 0.37)), corDaLetra(cor), {
    fontStyle: 'bold',
    align: 'center',
    wordWrap: { width: larg - 20 },
  });
  encaixarRotulo(t, larg - 20, alt - 12);
  cont.add([g, t]);
  cont.setSize(larg, alt);
  cont.setInteractive({ useHandCursor: true });
  cont.on('pointerdown', () => {
    desenhar(true);
    t.setPosition(4, 5);
  });
  // No computador, o botão clareia com o mouse por cima (só enfeite: o toque não depende disso).
  cont.on('pointerover', (p: Phaser.Input.Pointer) => {
    if (!p.wasTouch) g.setAlpha(0.88);
  });
  cont.on('pointerout', () => {
    desenhar(false);
    g.setAlpha(1);
    t.setPosition(0, 0);
  });
  cont.on('pointerup', () => {
    desenhar(false);
    t.setPosition(0, 0);
    if (arrastou) return;
    aoTocar();
  });
  atalho(cont, teclas, aoTocar);
  if (temMouse() && teclas.length) cont.add(seloTecla(cena, larg / 2 + 8, -alt / 2 - 12, teclas[0]!));
  return cont;
}

/** Botão com o nome em cima e, embaixo, uma linha menor que explica ou conta alguma coisa. */
export function criarBotaoExplicado(
  cena: Phaser.Scene,
  x: number,
  y: number,
  larg: number,
  alt: number,
  nome: string,
  frase: string,
  cor: number,
  acao: () => void,
  teclas: string[] = teclasDoRotulo(nome),
  tamanhos: [nome: number, frase: number] = [32, LETRA_MIN],
): Phaser.GameObjects.Container {
  const b = criarBotao(cena, x, y, larg, alt, '', cor, acao, teclas);
  const n = texto(cena, 0, 0, nome, tamanhos[0], corDaLetra(cor), { fontStyle: 'bold' });
  const f = texto(cena, 0, 0, frase, tamanhos[1], corDaLetra(cor));
  for (const linha of [n, f]) linha.setScale(Math.min(1, (larg - 16) / linha.width));
  // As duas linhas juntas ficam no meio do botão; a Bitter tem folga em cima e embaixo da letra.
  const vao = -6;
  const total = n.displayHeight + vao + f.displayHeight;
  n.setY(-total / 2 + n.displayHeight / 2);
  f.setY(total / 2 - f.displayHeight / 2);
  b.add([n, f]);
  return b;
}

/**
 * O rótulo cabe no botão: se quebrou em duas linhas, tenta caber em uma com a letra até 20%
 * menor; se ainda assim passa da altura (ou da largura), diminui até caber.
 */
export function encaixarRotulo(t: Phaser.GameObjects.Text, larg: number, alt: number) {
  const original = parseInt(String(t.style.fontSize), 10) || 24;
  const umaLinha = (tam: number) => {
    t.setFontSize(tam);
    return t.height < tam * 1.6;
  };
  if (!umaLinha(original)) {
    for (let tam = original - 1; tam >= Math.round(original * 0.8); tam--) if (umaLinha(tam)) return;
    t.setFontSize(original);
  }
  for (let tam = original; (t.height > alt || t.width > larg) && tam > 12; tam--) t.setFontSize(tam - 1);
}

/** Botão redondo com desenho e legenda pequena embaixo (atalhos da mesa). */
export function criarAtalho(
  cena: Phaser.Scene,
  x: number,
  y: number,
  rotulo: string,
  desenho: 'cartas' | 'lista' | 'aviso' | 'causo',
  cor: number,
  acao: () => void,
  tecla?: string,
  opcoes: { r?: number; letra?: number; largRotulo?: number; selo?: string } = {},
): Phaser.GameObjects.Container {
  const aoTocar = () => {
    tocar('toque');
    acao();
  };
  const cont = cena.add.container(x, y);
  const g = cena.add.graphics();
  const r = 26;
  const raio = opcoes.r ?? r;
  g.setScale(raio / r);
  const letra = Phaser.Display.Color.HexStringToColor(corDaLetra(cor)).color;
  g.fillStyle(CORES.papel).fillCircle(0, 0, r + 2);
  g.fillStyle(CORES.tinta).fillCircle(0, 0, r);
  g.fillStyle(cor).fillCircle(0, 0, r - 3);
  g.fillStyle(letra).lineStyle(3, letra);
  if (desenho === 'cartas') {
    g.fillRect(-13, -12, 15, 21);
    g.fillStyle(cor).fillRect(-6, -11, 19, 25);
    g.fillStyle(letra).fillRect(-4, -9, 15, 21);
    g.fillStyle(cor).fillCircle(3.5, 1.5, 3.5);
  } else if (desenho === 'lista') {
    for (const yy of [-8, 0, 8]) {
      g.fillRect(-12, yy - 2, 4.5, 4.5);
      g.lineBetween(-4, yy, 12, yy);
    }
  } else if (desenho === 'causo') {
    // Balão de conversa: quem conta um causo.
    g.fillRect(-13, -12, 26, 18);
    g.fillTriangle(-6, 5, 2, 5, -9, 13);
    g.fillStyle(cor);
    for (const xx of [-6, 0, 6]) g.fillCircle(xx, -3, 2.2);
  } else {
    g.fillRect(-3, -14, 6, 17);
    g.fillRect(-3, 7, 6, 6);
  }
  cont.add(g);
  const letraRotulo = opcoes.letra ?? 15;
  const legenda = texto(cena, 0, raio + letraRotulo * 0.8, rotulo, letraRotulo, PALETA.papel);
  encaixarRotulo(legenda, opcoes.largRotulo ?? 72, letraRotulo * 1.6); // não encosta na legenda do atalho vizinho
  cont.add(legenda);
  if (opcoes.selo) {
    // Quantos há, num selo no canto da ficha.
    const s = cena.add.graphics();
    s.fillStyle(CORES.papel).fillCircle(raio * 0.75, -raio * 0.75, 19);
    s.fillStyle(CORES.colorado).fillCircle(raio * 0.75, -raio * 0.75, 16);
    cont.add([s, texto(cena, raio * 0.75, -raio * 0.75, opcoes.selo, LETRA_MIN, PALETA.papel, { fontStyle: 'bold' })]);
  }
  cont.setSize(raio * 2 + 8, raio * 2 + letraRotulo * 1.6);
  cont.setInteractive({ useHandCursor: true });
  cont.on('pointerdown', () => cont.setScale(0.92));
  cont.on('pointerout', () => cont.setScale(1));
  cont.on('pointerup', () => {
    cont.setScale(1);
    aoTocar();
  });
  if (tecla) {
    atalho(cont, [tecla], aoTocar);
    if (temMouse()) cont.add(seloTecla(cena, raio + 10, -raio - 10, tecla));
  }
  return cont;
}

/** Barra de progresso horizontal. */
export function desenharBarra(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  larg: number,
  alt: number,
  fracao: number,
  cor: number,
) {
  g.fillStyle(CORES.papel).fillRect(x, y, larg, alt);
  g.fillStyle(CORES.tinta).fillRect(x + 3, y + 3, larg - 6, alt - 6);
  const f = Math.max(0, Math.min(1, fracao));
  if (f > 0) recorte(g, cor, x + 3, y + 3, Math.max(4, (larg - 6) * f), alt - 6);
}

/** Tamanho de desenho em pé. Os painéis são sempre desenhados nesse tamanho. */
export const LARGURA = 720;
export const ALTURA = 1280;

/** Menor letra das telas em pé: 12 pontos no celular (o desenho de 720 cabe em uns 393). */
export const LETRA_MIN = 22;
/** Menor altura de um botão nas telas em pé: 44 pontos no celular, o tamanho de um dedo. */
export const TOQUE_MIN = 80;

/**
 * Tamanho real da tela de jogo: 720 de largura em pé, com a altura do aparelho (de 1280 a 1600),
 * ou 1280×720 deitada. As cenas usam estes valores; os painéis continuam em 720×1280 e são
 * centralizados (ou rolam).
 */
export let TELA_L = LARGURA;
export let TELA_A = ALTURA;
export let PAISAGEM = false;

/** A janela está mais larga que alta? (celular deitado ou computador) */
export function janelaDeitada(): boolean {
  return typeof window !== 'undefined' && window.innerWidth > window.innerHeight;
}

/**
 * Celular deitado é bem mais largo que 16:9 (ainda mais com as barras do Safari). Para não
 * sobrar faixa preta dos lados, a tela de jogo fica mais larga que 1280: o desenho das cenas
 * continua em 1280×720, centralizado pela câmera, e só os fundos se estendem até as bordas.
 * `SOBRA_X` é o que sobra de cada lado; `LARG_FUNDO` é a largura toda.
 */
export let SOBRA_X = 0;
export let LARG_FUNDO = LARGURA;

/** Largura de jogo para a janela atual (deitada): de 1280 até 3,4 vezes a altura. */
export function larguraDeitada(): number {
  if (typeof window === 'undefined' || window.innerHeight <= 0) return ALTURA;
  const proporcao = window.innerWidth / window.innerHeight;
  const l = Math.round((LARGURA * proporcao) / 16) * 16;
  return Math.max(ALTURA, Math.min(LARGURA * 3.4, l));
}

/** Altura de jogo para a janela atual (em pé): celular comprido ganha tela, em vez de faixa vazia. */
function alturaEmPe(): number {
  // O `#jogo` já desconta as folgas do recorte do iPhone.
  const caixa = typeof document === 'undefined' ? null : document.getElementById('jogo');
  if (!caixa?.clientWidth) return ALTURA;
  const a = Math.floor((LARGURA * caixa.clientHeight) / caixa.clientWidth / 8) * 8;
  return Math.max(ALTURA, Math.min(1600, a));
}

/**
 * Medida que acompanha a altura da tela em pé: `curta` na tela de 1280, `comprida` na de 1456 (o
 * iPhone comum). Mais alta que isso, a conta segue até 1600. Serve para posições e para vãos.
 */
export function entre(curta: number, comprida: number): number {
  return Math.round(curta + ((comprida - curta) * (TELA_A - ALTURA)) / 176);
}

/**
 * As cenas são desenhadas em 1280×720 (ou 720 em pé), mas num monitor grande ou num celular
 * de tela fina isso seria esticado e ficaria borrado. `ZOOM` é quantos pixels de verdade
 * cabem em cada unidade de desenho: o jogo é criado `ZOOM` vezes maior e a câmera amplia.
 */
export let ZOOM = 1;

/** Pixels de verdade por unidade de desenho na janela atual, de 1 a 3 (em passos de ¼). */
export function zoomDaJanela(larg: number, alt: number): number {
  if (typeof window === 'undefined' || window.innerHeight <= 0) return 1;
  const cabe = Math.min(window.innerWidth / larg, window.innerHeight / alt) * (window.devicePixelRatio || 1);
  return Math.min(3, Math.max(1, Math.round(cabe * 4) / 4));
}

export function definirTela(deitada: boolean, largura = deitada ? larguraDeitada() : LARGURA) {
  PAISAGEM = deitada;
  TELA_L = deitada ? ALTURA : LARGURA;
  TELA_A = deitada ? LARGURA : alturaEmPe();
  LARG_FUNDO = Math.max(TELA_L, largura);
  SOBRA_X = (LARG_FUNDO - TELA_L) / 2;
  ZOOM = zoomDaJanela(LARG_FUNDO, TELA_A);
}

/** Câmera da cena: tela inteira, ampliada por `ZOOM`, com o desenho de 1280 no meio. */
export function encaixarCamera(cena: Phaser.Scene) {
  const cam = cena.cameras.main;
  cam.setSize(LARG_FUNDO * ZOOM, TELA_A * ZOOM);
  cam.setOrigin(0, 0);
  cam.setZoom(ZOOM);
  cam.setScroll(-SOBRA_X, 0);
}

/** Um painel com rolagem foi arrastado: o toque que soltar agora não conta como clique. */
let arrastou = false;
export function foiArrasto(): boolean {
  return arrastou;
}

/** Folha de papel com contorno de tinta e sombra dura: o fundo dos painéis e cartões. */
export function desenharFolha(g: Phaser.GameObjects.Graphics, esquerda: number, topo: number, larg: number, alt: number, cor: number = CORES.papel) {
  // Um filete de papel por fora separa a folha do fundo escuro.
  recorte(g, CORES.tinta, esquerda + 8, topo + 10, larg, alt);
  recorte(g, CORES.papel, esquerda - 3, topo - 3, larg + 6, alt + 6);
  placa(g, cor, esquerda, topo, larg, alt, 0);
}

/** Bloco dentro de um painel: papel mais escuro com um risco em volta. */
export function desenharQuadro(g: Phaser.GameObjects.Graphics, x: number, y: number, larg: number, alt: number, risco: number = CORES.tinta) {
  recorte(g, CORES.papelSombra, x, y, larg, alt);
  contorno(g, 2.5, risco, x, y, larg, alt);
}

/** Painel de papel por cima da tela, com fundo escurecido que bloqueia toques. */
export function abrirPainel(
  cena: Phaser.Scene,
  alt: number,
  larg = LARGURA - 80,
  folgaTopo = 0,
): { cont: Phaser.GameObjects.Container; topo: number; esquerda: number } {
  const cont = cena.add.container(0, 0).setDepth(100);
  const fundo = cena.add.rectangle(LARGURA / 2, ALTURA / 2, 4000, 4000, CORES.tinta, 0.8).setInteractive();
  const g = cena.add.graphics();
  const topo = (ALTURA - alt) / 2;
  const esquerda = (LARGURA - larg) / 2;
  desenharFolha(g, esquerda, topo, larg, alt);
  cont.add([fundo, g]);
  registrarPainel(cont);
  // O painel é desenhado em 720×1280 e centralizado na tela real. Se for mais alto que a
  // tela (deitada), começa no alto e rola arrastando ou com a roda do mouse.
  let rola = false;
  let yMin = 0;
  let yMax = 0;
  const posicionar = () => {
    cont.x = (TELA_L - LARGURA) / 2;
    const dy = (TELA_A - ALTURA) / 2;
    rola = alt + folgaTopo > TELA_A - 24;
    if (rola) {
      yMax = 16 + folgaTopo - topo;
      yMin = TELA_A - 16 - (topo + alt);
      cont.y = yMax;
    } else cont.y = dy + folgaTopo / 2;
  };
  posicionar();
  let moveu = 0;
  const descer = () => {
    moveu = 0;
    arrastou = false;
  };
  const mover = (p: Phaser.Input.Pointer) => {
    if (!rola || !p.isDown) return;
    const d = (p.y - p.prevPosition.y) / ZOOM;
    moveu += Math.abs(d);
    if (moveu > 12) arrastou = true;
    cont.y = Phaser.Math.Clamp(cont.y + d, yMin, yMax);
  };
  const roda = (_p: unknown, _o: unknown, _dx: number, dyRoda: number) => {
    if (rola) cont.y = Phaser.Math.Clamp(cont.y - dyRoda, yMin, yMax);
  };
  cena.input.on('pointerdown', descer);
  cena.input.on('pointermove', mover);
  cena.input.on('wheel', roda);
  cena.events.on('tela', posicionar);
  cont.once('destroy', () => {
    cena.input.off('pointerdown', descer);
    cena.input.off('pointermove', mover);
    cena.input.off('wheel', roda);
    cena.events.off('tela', posicionar);
    arrastou = false;
  });
  cont.setAlpha(0);
  cena.tweens.add({ targets: cont, alpha: 1, duration: 180 });
  return { cont, topo, esquerda };
}

/** Tinta de cada raridade. O lendário ainda ganha dentes em volta da ficha. */
export const COR_RARIDADE: Record<string, number> = { comum: CORES.papel, incomum: CORES.campo, raro: CORES.cinza, epico: CORES.colorado, lendario: CORES.colorado };

export function sigla(nome: string): string {
  return nome
    .split(' ')
    .filter((p) => !['de', 'do', 'da', 'dos', 'das'].includes(p.toLowerCase()))
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

/** Anel do acabamento, desenhado por fora da ficha: cada um tem o seu ritmo de corte. */
function anelDoAcabamento(g: Phaser.GameObjects.Graphics, acabamento: string, raio: number) {
  const r = raio + 4;
  const volta = (n: number, f: (a: number, i: number) => void) => {
    for (let i = 0; i < n; i++) f((i / n) * Math.PI * 2, i);
  };
  g.fillStyle(CORES.tinta).fillCircle(0, 0, r + 4);
  if (acabamento === 'prateado') {
    g.lineStyle(3, CORES.cinzaClaro).strokeCircle(0, 0, r + 1);
  } else if (acabamento === 'dourado') {
    volta(18, (a) => g.fillStyle(CORES.papel).fillCircle(Math.cos(a) * (r + 1), Math.sin(a) * (r + 1), 2.2));
  } else if (acabamento === 'encantado') {
    volta(12, (a, i) => {
      g.lineStyle(5, [CORES.colorado, CORES.papel, CORES.campo][i % 3]!).beginPath();
      g.arc(0, 0, r + 1, a, a + Math.PI / 6);
      g.strokePath();
    });
  } else {
    // Assombrado: línguas de fogo em volta.
    volta(12, (a) => {
      const p = (d: number, da: number) => ({ x: Math.cos(a + da) * d, y: Math.sin(a + da) * d });
      g.fillStyle(CORES.campo).fillPoints(vetores([p(r - 1, -0.2), p(r + 9, 0.12), p(r - 1, 0.2)]), true);
    });
  }
}

/** Ficha redonda de amuleto. */
export function criarFichaAmuleto(
  cena: Phaser.Scene,
  x: number,
  y: number,
  raio: number,
  nome: string,
  raridade: string,
  extra = '',
  acabamento?: string,
): Phaser.GameObjects.Container {
  const cont = cena.add.container(x, y);
  const g = cena.add.graphics();
  const cor = COR_RARIDADE[raridade] ?? CORES.papel;
  if (acabamento) anelDoAcabamento(g, acabamento, raio);
  if (raridade === 'lendario') {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const p = (d: number, da: number) => ({ x: Math.cos(a + da) * d, y: Math.sin(a + da) * d });
      g.fillStyle(CORES.colorado).fillPoints(vetores([p(raio - 1, -0.17), p(raio + 6, 0), p(raio - 1, 0.17)]), true);
    }
  }
  g.fillStyle(CORES.tinta).fillCircle(0, 0, raio);
  g.fillStyle(cor).fillCircle(0, 0, raio * 0.92);
  g.fillStyle(CORES.tinta).fillCircle(0, 0, raio * 0.8);
  g.fillStyle(CORES.papel).fillCircle(0, 0, raio * 0.75);
  cont.add(g);
  const id = Object.entries(AMULETOS).find(([, d]) => d.nome === nome)?.[0];
  const icone = id && cena.textures.exists(`item-${id}`) ? `item-${id}` : null;
  if (icone) cont.add(cena.add.image(0, 0, icone).setDisplaySize(raio * 1.42, raio * 1.42));
  else cont.add(texto(cena, 0, 0, sigla(nome), Math.round(raio * 0.8), PALETA.tinta, { fontStyle: 'bold' }));
  if (extra) {
    const t = texto(cena, raio * 0.75, raio * 0.75, extra, Math.max(12, Math.round(raio * 0.5)), PALETA.papel, { fontStyle: 'bold' });
    cont.add([cena.add.rectangle(t.x, t.y, t.width + 8, t.height, CORES.tinta), t]);
  }
  cont.setSize(raio * 2, raio * 2);
  return cont;
}

/** Vaga de amuleto vazia. */
export function criarVagaAmuleto(cena: Phaser.Scene, x: number, y: number, raio: number, cor: number): Phaser.GameObjects.Graphics {
  return discoTracejado(cena.add.graphics(), cor, x, y, raio);
}

/** Ícones pequenos desenhados à mão para os selos dos painéis. */
export type IconeSelo = 'gloria' | 'tentos' | 'pila' | 'mao';

export function desenharIconeSelo(g: Phaser.GameObjects.Graphics, icone: IconeSelo, x: number, y: number, r: number) {
  if (icone === 'gloria') {
    // Estrela de cinco pontas.
    const pts: { x: number; y: number }[] = [];
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const rr = k % 2 ? r * 0.45 : r;
      pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
    }
    g.fillStyle(CORES.colorado).fillPoints(vetores(pts), true);
    g.lineStyle(Math.max(2, r * 0.13), CORES.tinta).strokePoints(vetores(pts), true, true);
  } else if (icone === 'tentos') {
    // Três grãos de milho.
    for (const [dx, dy] of [[-0.5, 0.35], [0.5, 0.35], [0, -0.45]]) tento(g, x + dx! * r, y + dy! * r, r * 0.42, true, false);
  } else if (icone === 'pila') {
    moeda(g, x, y, r);
  } else {
    // Leque de três cartas.
    for (const ang of [-0.35, 0, 0.35]) {
      const cx = x + Math.sin(ang) * r * 0.5;
      const cy = y - Math.cos(ang) * r * 0.1;
      const w = r * 0.8;
      const h = r * 1.2;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const canto = (px: number, py: number) => ({ x: cx + px * c - py * s, y: cy + px * s + py * c });
      const pts = [canto(-w / 2, -h / 2), canto(w / 2, -h / 2), canto(w / 2, h / 2), canto(-w / 2, h / 2)];
      g.fillStyle(CORES.papel).fillPoints(vetores(pts), true);
      g.lineStyle(2, CORES.tinta).strokePoints(vetores(pts), true, true);
    }
  }
}

/**
 * Selo de informação para painéis de papel: ícone, um número grande e um rótulo curto.
 * Substitui frases como "Junte 250 de Glória antes que...".
 */
export function criarSelo(
  cena: Phaser.Scene,
  x: number,
  y: number,
  larg: number,
  icone: IconeSelo,
  valor: string,
  rotulo: string,
  corValor: string = PALETA.tinta,
  letra = 19,
): Phaser.GameObjects.Container {
  const alt = 96;
  const cont = cena.add.container(x, y);
  const g = cena.add.graphics();
  desenharQuadro(g, -larg / 2, -alt / 2, larg, alt);
  desenharIconeSelo(g, icone, -larg / 2 + 44, 0, 22);
  cont.add(g);
  cont.add(cabecalho(cena, -larg / 2 + 84, -12, valor, 44, corValor).setOrigin(0, 0.5));
  const t = texto(cena, -larg / 2 + 86, 26, rotulo, letra, PALETA.cinza).setOrigin(0, 0.5);
  t.setScale(Math.min(1, (larg - 92) / t.width));
  cont.add(t);
  return cont;
}

/** Chama `fn` quando a tela gira (em pé ↔ deitada) enquanto a cena está aberta. */
export function aoGirar(cena: Phaser.Scene, fn: () => void) {
  cena.events.on('tela', fn);
  cena.events.once('shutdown', () => cena.events.off('tela', fn));
}
