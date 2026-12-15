import Phaser from 'phaser';
import { atalho, nomeTecla, registrarPainel, temMouse } from './teclado';
import { AMULETOS, CAUSOS, type Carta, type Marca, type Naipe, ehManilha, forca } from '../regras';
import { config } from './configuracoes';

/**
 * Paleta do Trucatro: pampa ao entardecer, couro, madeira de bolicho, erva-mate e ouro velho.
 * Os botões usam as cores com nome de "uso" (erva = seguir/confirmar, couro = neutro, etc.).
 */
export const CORES = {
  feltro: 0x1f3a28,
  feltroEscuro: 0x16241a,
  madeira: 0x5a3a22,
  madeiraEscura: 0x3b2616,
  couro: 0x5c4030,
  couroClaro: 0x7a5a3e,
  couroEscuro: 0x2e1f15,
  noite: 0x1a120c,
  papel: 0xf4ead2,
  papelSombra: 0xd9c9a3,
  ouro: 0xc9a227,
  bronze: 0x8a6408,
  erva: 0x4a7a2c,
  tinta: '#2b1d12',
  textoClaro: '#f4ead2',
  vermelho: 0x9b2a2a,
  azul: 0x2c5478,
  verde: 0x3f6b3a,
};

export const FONTE = '"Lora", Georgia, "Times New Roman", serif';
/** Letra de título (o logo e os cabeçalhos dos painéis). */
export const FONTE_TITULO = '"Rye", Georgia, serif';
/** Nitidez dos textos: tantos pixels de verdade por unidade de desenho (ver `ZOOM`). */
function res(): number {
  return Math.min(3, Math.max(1, Math.ceil(ZOOM * 2) / 2));
}

export function texto(
  cena: Phaser.Scene,
  x: number,
  y: number,
  conteudo: string,
  tamanho: number,
  cor = CORES.textoClaro,
  extra: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.GameObjects.Text {
  // "Texto maior": aumenta os textos pequenos, que são os difíceis de ler no celular.
  if (config.textoMaior && tamanho < 28) tamanho = Math.round(tamanho * 1.18);
  return cena.add
    .text(x, y, conteudo, { fontFamily: FONTE, fontSize: `${tamanho}px`, color: cor, resolution: res(), ...extra })
    .setOrigin(0.5);
}

/** Título de painel ou tela, com a letra de cartaz campeiro. */
export function cabecalho(
  cena: Phaser.Scene,
  x: number,
  y: number,
  conteudo: string,
  tamanho: number,
  cor = CORES.tinta,
  extra: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.GameObjects.Text {
  return cena.add
    .text(x, y, conteudo, { fontFamily: FONTE_TITULO, fontSize: `${Math.round(tamanho * 0.86)}px`, color: cor, resolution: res(), ...extra })
    .setOrigin(0.5);
}

/** Costura tracejada (pesponto) por dentro de um retângulo arredondado. */
export function pesponto(g: Phaser.GameObjects.Graphics, x: number, y: number, larg: number, alt: number, raio: number, cor: number, alfa: number, passo = 16, espessura = 2) {
  g.lineStyle(espessura, cor, alfa);
  const traco = passo * 0.55;
  const reta = (x1: number, y1: number, x2: number, y2: number) => {
    const comp = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(1, Math.floor(comp / passo));
    for (let i = 0; i < n; i++) {
      const a = (i * passo) / comp;
      const b = Math.min(1, (i * passo + traco) / comp);
      g.lineBetween(x1 + (x2 - x1) * a, y1 + (y2 - y1) * a, x1 + (x2 - x1) * b, y1 + (y2 - y1) * b);
    }
  };
  reta(x + raio, y, x + larg - raio, y);
  reta(x + raio, y + alt, x + larg - raio, y + alt);
  reta(x, y + raio, x, y + alt - raio);
  reta(x + larg, y + raio, x + larg, y + alt - raio);
}

/** Clareia (t > 0) ou escurece (t < 0) uma cor. */
export function tom(cor: number, t: number): number {
  const c = Phaser.Display.Color.IntegerToColor(cor);
  const alvo = t > 0 ? 255 : 0;
  const k = Math.abs(t);
  const f = (v: number) => Math.round(v + (alvo - v) * k);
  return (f(c.red) << 16) | (f(c.green) << 8) | f(c.blue);
}

const ROTULO: Record<number, string> = { 1: '1', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 10: '10', 11: '11', 12: '12' };
const FIGURA: Record<number, string> = { 10: 'Sota', 11: 'Cavalo', 12: 'Rei' };

/** Desenha o símbolo do naipe espanhol com formas simples. */
export function desenharNaipe(g: Phaser.GameObjects.Graphics, naipe: Naipe, x: number, y: number, t: number) {
  switch (naipe) {
    case 'ouros': {
      g.fillStyle(0xd4a017).fillCircle(x, y, t * 0.5);
      g.lineStyle(t * 0.06, 0x8a6408).strokeCircle(x, y, t * 0.5);
      g.strokeCircle(x, y, t * 0.3);
      g.fillStyle(0x8a6408).fillCircle(x, y, t * 0.08);
      break;
    }
    case 'copas': {
      g.fillStyle(CORES.vermelho);
      g.fillTriangle(x - t * 0.45, y - t * 0.45, x + t * 0.45, y - t * 0.45, x, y + t * 0.1);
      g.fillEllipse(x, y - t * 0.45, t * 0.9, t * 0.18);
      g.fillRect(x - t * 0.06, y, t * 0.12, t * 0.35);
      g.fillEllipse(x, y + t * 0.4, t * 0.5, t * 0.14);
      break;
    }
    case 'espadas': {
      g.fillStyle(CORES.azul);
      g.fillTriangle(x - t * 0.09, y - t * 0.3, x + t * 0.09, y - t * 0.3, x, y - t * 0.6);
      g.fillRect(x - t * 0.09, y - t * 0.3, t * 0.18, t * 0.6);
      g.fillStyle(CORES.ouro).fillRect(x - t * 0.32, y + t * 0.26, t * 0.64, t * 0.1);
      g.fillStyle(CORES.madeira).fillRect(x - t * 0.07, y + t * 0.36, t * 0.14, t * 0.22);
      break;
    }
    case 'paus': {
      g.fillStyle(CORES.verde);
      g.fillRoundedRect(x - t * 0.14, y - t * 0.55, t * 0.28, t * 1.1, t * 0.12);
      g.fillStyle(0x2c4a28);
      g.fillCircle(x - t * 0.14, y - t * 0.2, t * 0.08);
      g.fillCircle(x + t * 0.14, y + t * 0.12, t * 0.08);
      g.fillCircle(x - t * 0.14, y + t * 0.38, t * 0.07);
      break;
    }
  }
}

export const COR_MARCA: Record<Marca, number> = {
  ferro: 0x6e737a,
  ouro: 0xd4a017,
  benta: 0x4f8fc0,
  pedra: 0x7a5a3a,
  coringa: 0x7a4a8c,
  vidro: 0x3fb0b0,
};

/** Selo redondo da marca, com a inicial. */
export function criarSeloMarca(cena: Phaser.Scene, marca: Marca, x: number, y: number, raio: number): Phaser.GameObjects.Container {
  const g = cena.add.graphics();
  g.fillStyle(COR_MARCA[marca]).fillCircle(0, 0, raio);
  g.lineStyle(Math.max(1.5, raio * 0.15), 0xffffff, 0.9).strokeCircle(0, 0, raio);
  const t = texto(cena, 0, 1, marca[0]!.toUpperCase(), Math.round(raio * 1.15), '#ffffff', { fontStyle: 'bold' });
  return cena.add.container(x, y, [g, t]);
}

const COR_NAIPE: Record<Naipe, number> = { ouros: 0xb8860b, copas: 0x9b2a2a, espadas: 0x2c4f7c, paus: 0x3f6b3a };
const COR_TEXTO_NAIPE: Record<Naipe, string> = { ouros: '#8a6408', copas: '#9b2a2a', espadas: '#2c4f7c', paus: '#3f6b3a' };

/** Posições dos naipes contados (x em quintos da largura, y em quartos da altura). */
const POSICOES_NAIPE: Record<number, [number, number][]> = {
  2: [[0, -1], [0, 1]],
  3: [[0, -1], [0, 0], [0, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  7: [[-1, -1], [1, -1], [0, -0.5], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

/** Retrato simples das figuras: sota de pé, cavalo, rei de coroa. Placeholder até a arte final. */
function desenharFigura(g: Phaser.GameObjects.Graphics, c: Carta, larg: number, alt: number) {
  const cor = COR_NAIPE[c.naipe];
  const w = larg * 0.62;
  const h = alt * 0.56;
  const top = -alt * 0.32;
  g.fillStyle(cor, 0.14).fillRoundedRect(-w / 2, top, w, h, larg * 0.05);
  g.lineStyle(Math.max(1, larg * 0.015), cor, 0.7).strokeRoundedRect(-w / 2, top, w, h, larg * 0.05);
  const cx = 0;
  const cabeca = top + h * 0.3;
  const r = larg * 0.08;
  g.fillStyle(0xe8c9a0).fillCircle(cx, cabeca, r);
  g.fillStyle(cor);
  // Corpo (manto).
  g.fillTriangle(cx - w * 0.32, top + h * 0.92, cx + w * 0.32, top + h * 0.92, cx, cabeca + r * 0.6);
  if (c.numero === 12) {
    // Rei: coroa dourada.
    g.fillStyle(CORES.ouro);
    const cy = cabeca - r * 1.05;
    g.fillRect(cx - r, cy - r * 0.15, r * 2, r * 0.45);
    for (const dx of [-r, 0, r]) g.fillTriangle(cx + dx - r * 0.35, cy, cx + dx + r * 0.35, cy, cx + dx, cy - r * 0.8);
  } else if (c.numero === 11) {
    // Cavalo: cabeça de cavalo ao lado.
    g.fillStyle(0x6b4423);
    const hx = cx + w * 0.26;
    const hy = top + h * 0.55;
    g.fillEllipse(hx, hy, r * 1.4, r * 2.6);
    g.fillTriangle(hx - r * 0.5, hy - r * 1.1, hx + r * 0.1, hy - r * 1.1, hx - r * 0.2, hy - r * 1.8);
  } else {
    // Sota: chapéu de aba.
    g.fillStyle(0x3b2616);
    g.fillEllipse(cx, cabeca - r * 0.7, r * 3, r * 0.6);
    g.fillRect(cx - r * 0.6, cabeca - r * 1.4, r * 1.2, r * 0.8);
  }
  // Naipe que a figura segura.
  desenharNaipe(g, c.naipe, cx - w * 0.26, top + h * 0.62, larg * 0.2);
}

/**
 * Cria uma carta (frente) como container centrado em (x, y).
 * `escondida`: mostra só o naipe (Teiniaguá).
 */
export function criarCarta(
  cena: Phaser.Scene,
  c: Carta,
  x: number,
  y: number,
  larg: number,
  opcoes: { escondida?: boolean } = {},
): Phaser.GameObjects.Container {
  const alt = larg * 1.45;
  const cont = cena.add.container(x, y);
  const g = cena.add.graphics();
  if (opcoes.escondida) {
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-larg / 2 + 4, -alt / 2 + 6, larg, alt, larg * 0.08);
    g.fillStyle(0xcfc3a5).fillRoundedRect(-larg / 2, -alt / 2, larg, alt, larg * 0.08);
    g.lineStyle(Math.max(2, larg * 0.03), 0x2f6b5a).strokeRoundedRect(-larg / 2, -alt / 2, larg, alt, larg * 0.08);
    desenharNaipe(g, c.naipe, 0, -alt * 0.08, larg * 0.46);
    cont.add(g);
    cont.add(texto(cena, 0, alt * 0.3, '?', Math.round(larg * 0.26), '#2f6b5a', { fontStyle: 'bold' }));
    cont.setSize(larg, alt);
    return cont;
  }
  const manilha = ehManilha(c);
  const raio = larg * 0.08;
  const corNaipe = COR_NAIPE[c.naipe];
  const corTexto = COR_TEXTO_NAIPE[c.naipe];
  g.fillStyle(0x000000, 0.35).fillRoundedRect(-larg / 2 + 4, -alt / 2 + 6, larg, alt, raio);
  const arte = chaveArte(cena, c, larg);
  if (arte) {
    // Arte desenhada (public/cartas): só a sombra sai daqui.
    cont.add(g);
    cont.add(cena.add.image(0, 0, arte).setDisplaySize(larg, alt));
  } else if (manilha) {
    // Manilha: fundo claro como as outras (o naipe continua fácil de ver), com arte mais trabalhada
    // na cor do naipe: moldura dupla, raios, medalhão e cantoneiras douradas.
    g.fillStyle(CORES.papel).fillRoundedRect(-larg / 2, -alt / 2, larg, alt, raio);
    g.lineStyle(Math.max(2, larg * 0.035), corNaipe).strokeRoundedRect(-larg / 2, -alt / 2, larg, alt, raio);
    g.lineStyle(Math.max(1, larg * 0.015), CORES.ouro).strokeRoundedRect(-larg / 2 + larg * 0.06, -alt / 2 + larg * 0.06, larg * 0.88, alt - larg * 0.12, raio * 0.6);
    const cy = -alt * 0.02;
    if (larg >= 80) {
      g.fillStyle(corNaipe, 0.12);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const b = a + Math.PI / 32;
        const r = larg * 0.42;
        g.fillTriangle(0, cy, Math.cos(a) * r, cy + Math.sin(a) * r, Math.cos(b) * r, cy + Math.sin(b) * r);
      }
      g.fillStyle(corNaipe, 0.1).fillCircle(0, cy, larg * 0.31);
      g.lineStyle(Math.max(1.5, larg * 0.02), corNaipe, 0.8).strokeCircle(0, cy, larg * 0.31);
      g.lineStyle(Math.max(1, larg * 0.012), CORES.ouro).strokeCircle(0, cy, larg * 0.34);
      // Cantoneiras douradas.
      const cx0 = larg / 2 - larg * 0.13;
      const cy0 = alt / 2 - larg * 0.13;
      g.fillStyle(CORES.ouro);
      for (const [sx, sy] of [[1, -1], [-1, 1]] as const) {
        g.fillTriangle(sx * cx0, sy * cy0, sx * (cx0 - larg * 0.12), sy * cy0, sx * cx0, sy * (cy0 - larg * 0.12));
      }
      // Losangos acima e abaixo do medalhão.
      for (const dy of [-1, 1]) {
        const yy = cy + dy * larg * 0.42;
        g.fillStyle(CORES.ouro).fillTriangle(-larg * 0.05, yy, larg * 0.05, yy, 0, yy - dy * larg * 0.07);
        g.fillTriangle(-larg * 0.05, yy, larg * 0.05, yy, 0, yy + dy * larg * 0.07);
      }
    }
    desenharNaipe(g, c.naipe, 0, cy, larg * 0.5);
  } else {
    // Carta comum: papel com moldura fina na cor do naipe.
    g.fillStyle(CORES.papel).fillRoundedRect(-larg / 2, -alt / 2, larg, alt, raio);
    g.lineStyle(Math.max(2, larg * 0.03), CORES.papelSombra).strokeRoundedRect(-larg / 2, -alt / 2, larg, alt, raio);
    g.lineStyle(Math.max(1, larg * 0.012), corNaipe, 0.55).strokeRoundedRect(-larg / 2 + larg * 0.06, -alt / 2 + larg * 0.06, larg * 0.88, alt - larg * 0.12, raio * 0.6);
    const figura = c.numero >= 10;
    if (figura) desenharFigura(g, c, larg, alt);
    else if (larg < 80 || c.numero === 1) desenharNaipe(g, c.naipe, 0, -alt * 0.02, larg * (c.numero === 1 ? 0.6 : 0.46));
    else {
      // Naipes contados, como no baralho espanhol.
      const t = larg * 0.2;
      for (const [px, py] of POSICOES_NAIPE[c.numero]!) desenharNaipe(g, c.naipe, px * larg * 0.2, py * alt * 0.25, t);
    }
  }
  if (!arte) cont.add(g);
  const tam = Math.round(larg * 0.2);
  cont.add(texto(cena, -larg / 2 + larg * 0.17, -alt / 2 + larg * 0.18, ROTULO[c.numero]!, tam, corTexto, { fontStyle: 'bold' }));
  cont.add(texto(cena, larg / 2 - larg * 0.17, alt / 2 - larg * 0.18, ROTULO[c.numero]!, tam, corTexto, { fontStyle: 'bold' }).setAngle(180));
  {
    const figura = FIGURA[c.numero];
    if (figura && larg >= 80) cont.add(texto(cena, 0, alt * 0.36, figura, Math.round(larg * 0.1), CORES.tinta, { fontStyle: 'bold italic' }));
  }
  if (config.mostrarForca && larg >= 100) {
    // Força no truco, de 1 (o 4) a 14 (o espadão).
    const f = forca(c);
    const pf = cena.add.graphics();
    const r = larg * 0.12;
    pf.fillStyle(0x2b1d12, 0.85).fillRoundedRect(-larg / 2 + larg * 0.06, alt / 2 - larg * 0.06 - r * 1.6, r * 2.2, r * 1.6, r * 0.5);
    cont.add(pf);
    cont.add(texto(cena, -larg / 2 + larg * 0.06 + r * 1.1, alt / 2 - larg * 0.06 - r * 0.8, String(f), Math.round(larg * 0.13), '#ffd76a', { fontStyle: 'bold' }));
  }
  if (c.marca) cont.add(criarSeloMarca(cena, c.marca, larg / 2 - larg * 0.17, -alt / 2 + larg * 0.17, larg * 0.12));
  cont.setSize(larg, alt);
  return cont;
}

/** Tamanhos em que a arte das cartas é carregada (largura em pixels). */
export const TAMANHOS_ARTE = { g: 400, m: 200, p: 100 } as const;
export const NUMEROS_CARTA = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12] as const;
export const NAIPES_CARTA = ['espadas', 'paus', 'copas', 'ouros'] as const;

/** Manda o carregador buscar a arte das 40 cartas (chamado no preload da primeira cena). */
export function carregarArteDasCartas(cena: Phaser.Scene) {
  for (const n of NAIPES_CARTA) {
    for (const num of NUMEROS_CARTA) {
      for (const [t, w] of Object.entries(TAMANHOS_ARTE)) {
        cena.load.svg(`carta-${n}-${num}-${t}`, `cartas/${n}-${num}.svg`, { width: w, height: Math.round(w * 1.45) });
      }
    }
  }
}

/** Ícones de amuletos, causos e benzedura (public/itens). */
export function carregarIconesDosItens(cena: Phaser.Scene) {
  const ids = [...Object.keys(AMULETOS), ...Object.keys(CAUSOS).map((c) => `causo_${c}`), 'benzedura'];
  for (const id of ids) cena.load.svg(`item-${id}`, `itens/${id}.svg`, { width: 128, height: 128 });
}

/** Retratos dos adversários (public/retratos). */
export const IDS_RETRATO = ['peao', 'capataz', 'delegado', 'bolicheiro', 'tropeiro', 'comadre', 'juiz_de_paz', 'castelhano', 'charlatao', 'agiota', 'domador', 'posteiro', 'boitata', 'teiniagua', 'lobisomem', 'mula_sem_cabeca'];
export function carregarRetratos(cena: Phaser.Scene) {
  for (const id of IDS_RETRATO) cena.load.svg(`retrato-${id}`, `retratos/${id}.svg`, { width: 240, height: 240 });
}

/** Imagem de um ícone de item, ou null se não carregou. */
export function imagemDoItem(cena: Phaser.Scene, id: string, x: number, y: number, lado: number): Phaser.GameObjects.Image | null {
  const chave = `item-${id}`;
  return cena.textures.exists(chave) ? cena.add.image(x, y, chave).setDisplaySize(lado, lado) : null;
}

/** Textura da arte da carta no tamanho mais próximo, ou null se ainda não carregou. */
function chaveArte(cena: Phaser.Scene, c: Carta, larg: number): string | null {
  const t = larg >= 110 ? 'g' : larg >= 56 ? 'm' : 'p';
  const chave = `carta-${c.naipe}-${c.numero}-${t}`;
  return cena.textures.exists(chave) ? chave : null;
}

/** Verso da carta. */
export function criarVerso(cena: Phaser.Scene, x: number, y: number, larg: number): Phaser.GameObjects.Container {
  const alt = larg * 1.45;
  const cont = cena.add.container(x, y);
  const g = cena.add.graphics();
  g.fillStyle(0x000000, 0.35).fillRoundedRect(-larg / 2 + 3, -alt / 2 + 5, larg, alt, larg * 0.08);
  g.fillStyle(0x7a1f1f).fillRoundedRect(-larg / 2, -alt / 2, larg, alt, larg * 0.08);
  // Losangos dourados, como um poncho, e um medalhão no meio.
  const m = larg * 0.12;
  const passo = larg * 0.19;
  g.lineStyle(Math.max(1, larg * 0.018), CORES.ouro, 0.55);
  for (let yy = -alt / 2 + m + passo / 2; yy < alt / 2 - m; yy += passo) {
    for (let xx = -larg / 2 + m + passo / 2; xx < larg / 2 - m; xx += passo) {
      const r = passo * 0.42;
      g.strokePoints([{ x: xx, y: yy - r }, { x: xx + r, y: yy }, { x: xx, y: yy + r }, { x: xx - r, y: yy }] as Phaser.Math.Vector2[], true);
    }
  }
  g.lineStyle(Math.max(2, larg * 0.03), CORES.papel).strokeRoundedRect(-larg / 2 + larg * 0.07, -alt / 2 + larg * 0.07, larg * 0.86, alt - larg * 0.14, larg * 0.05);
  g.fillStyle(CORES.papel).fillCircle(0, 0, larg * 0.22);
  g.fillStyle(0x7a1f1f).fillCircle(0, 0, larg * 0.18);
  g.lineStyle(Math.max(1, larg * 0.02), CORES.ouro).strokeCircle(0, 0, larg * 0.15);
  cont.add(g);
  cont.add(
    cena.add
      .text(0, larg * 0.01, 'T', { fontFamily: FONTE_TITULO, fontSize: `${Math.round(larg * 0.2)}px`, color: '#ffd76a', resolution: res() })
      .setOrigin(0.5),
  );
  cont.setSize(larg, alt);
  return cont;
}
/** Teclas que os botões comuns ganham sozinhos (Esc fecha, Enter segue). */
export function teclasDoRotulo(rotulo: string): string[] {
  if (['Fechar', 'Voltar', 'Cancelar', 'Menu'].includes(rotulo)) return ['escape'];
  if (rotulo === 'Pronto') return ['enter', 'escape'];
  if (rotulo === 'Continuar') return ['enter', 'escape'];
  if (['Sentar à mesa', 'Continuar corrida', 'Seguir viagem'].includes(rotulo)) return ['enter'];
  if (rotulo === '← Antes') return ['arrowleft'];
  if (rotulo === 'Depois →') return ['arrowright'];
  return [];
}

/** Etiqueta pequena com o nome da tecla; (x, y) é o seu canto de cima à direita (só no computador). */
export function seloTecla(cena: Phaser.Scene, x: number, y: number, tecla: string): Phaser.GameObjects.Container {
  const nome = nomeTecla(tecla);
  const t = texto(cena, 0, 0, nome, 15, '#f4ead2', { fontStyle: 'bold' });
  const larg = Math.max(24, t.width + 12);
  const g = cena.add.graphics();
  g.fillStyle(0x1a120c, 0.85).fillRoundedRect(-larg / 2, -12, larg, 24, 6);
  g.lineStyle(1.5, CORES.ouro, 0.8).strokeRoundedRect(-larg / 2, -12, larg, 24, 6);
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
  aoTocar: () => void,
  teclas: string[] = teclasDoRotulo(rotulo),
): Phaser.GameObjects.Container {
  const cont = cena.add.container(x, y);
  const g = cena.add.graphics();
  const raio = Math.min(16, alt * 0.28);
  const desenhar = (apertado: boolean) => {
    g.clear();
    const dy = apertado ? 4 : 0;
    // Sombra e "espessura" do botão, como uma plaqueta de couro.
    g.fillStyle(0x000000, 0.45).fillRoundedRect(-larg / 2 + 1, -alt / 2 + 8, larg, alt, raio);
    g.fillStyle(tom(cor, -0.45)).fillRoundedRect(-larg / 2, -alt / 2 + 5, larg, alt, raio);
    g.fillStyle(cor).fillRoundedRect(-larg / 2, -alt / 2 + dy, larg, alt, raio);
    // Brilho em cima.
    g.fillStyle(0xffffff, 0.12).fillRoundedRect(-larg / 2 + 3, -alt / 2 + dy + 3, larg - 6, alt * 0.42, { tl: raio - 2, tr: raio - 2, bl: 4, br: 4 });
    pesponto(g, -larg / 2 + 6, -alt / 2 + dy + 6, larg - 12, alt - 12, Math.max(2, raio - 6), 0xffffff, 0.3, 12, 1.5);
    g.lineStyle(2, tom(cor, -0.5), 0.9).strokeRoundedRect(-larg / 2, -alt / 2 + dy, larg, alt, raio);
  };
  desenhar(false);
  const t = texto(cena, 0, 0, rotulo, Math.min(32, Math.round(alt * 0.37)), CORES.textoClaro, {
    fontStyle: 'bold',
    align: 'center',
    wordWrap: { width: larg - 16 },
    shadow: { offsetX: 0, offsetY: 2, color: '#000000', blur: 2, fill: true },
  });
  encaixarRotulo(t, larg - 16, alt - 10);
  cont.add([g, t]);
  cont.setSize(larg, alt);
  cont.setInteractive({ useHandCursor: true });
  cont.on('pointerdown', () => {
    desenhar(true);
    t.y = 4;
  });
  // No computador, o botão clareia com o mouse por cima (só enfeite: o toque não depende disso).
  cont.on('pointerover', (p: Phaser.Input.Pointer) => {
    if (!p.wasTouch) g.setAlpha(0.88);
  });
  cont.on('pointerout', () => {
    desenhar(false);
    g.setAlpha(1);
    t.y = 0;
  });
  cont.on('pointerup', () => {
    desenhar(false);
    t.y = 0;
    if (arrastou) return;
    aoTocar();
  });
  atalho(cont, teclas, aoTocar);
  if (temMouse() && teclas.length) cont.add(seloTecla(cena, larg / 2 + 8, -alt / 2 - 12, teclas[0]!));
  return cont;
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
  aoTocar: () => void,
  tecla?: string,
): Phaser.GameObjects.Container {
  const cont = cena.add.container(x, y);
  const g = cena.add.graphics();
  const r = 26;
  g.fillStyle(0x000000, 0.4).fillCircle(1, 4, r);
  g.fillStyle(tom(cor, -0.4)).fillCircle(0, 3, r);
  g.fillStyle(cor).fillCircle(0, 0, r);
  g.lineStyle(2, CORES.ouro, 0.8).strokeCircle(0, 0, r);
  g.fillStyle(CORES.papel);
  g.lineStyle(2, CORES.papel);
  if (desenho === 'cartas') {
    g.fillStyle(tom(CORES.papel, -0.25)).fillRoundedRect(-13, -12, 15, 21, 3);
    g.fillStyle(CORES.papel).fillRoundedRect(-4, -9, 15, 21, 3);
    g.fillStyle(cor).fillCircle(3.5, 1.5, 3.5);
  } else if (desenho === 'lista') {
    for (const yy of [-8, 0, 8]) {
      g.fillCircle(-9, yy, 2.2);
      g.lineBetween(-4, yy, 11, yy);
    }
  } else if (desenho === 'causo') {
    // Balão de conversa: quem conta um causo.
    g.fillRoundedRect(-13, -12, 26, 18, 6);
    g.fillTriangle(-6, 5, 2, 5, -9, 13);
    g.fillStyle(cor);
    for (const xx of [-6, 0, 6]) g.fillCircle(xx, -3, 2.2);
  } else {
    g.fillRoundedRect(-2.5, -13, 5, 16, 2);
    g.fillCircle(0, 9, 3);
  }
  cont.add(g);
  const legenda = texto(cena, 0, r + 12, rotulo, 15, '#e8dcb5');
  encaixarRotulo(legenda, 72, 24); // não encosta na legenda do atalho vizinho
  cont.add(legenda);
  cont.setSize(r * 2 + 8, r * 2 + 24);
  cont.setInteractive({ useHandCursor: true });
  cont.on('pointerdown', () => cont.setScale(0.92));
  cont.on('pointerout', () => cont.setScale(1));
  cont.on('pointerup', () => {
    cont.setScale(1);
    aoTocar();
  });
  if (tecla) {
    atalho(cont, [tecla], aoTocar);
    if (temMouse()) cont.add(seloTecla(cena, r + 10, -r - 10, tecla));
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
  g.fillStyle(0x000000, 0.5).fillRoundedRect(x, y, larg, alt, alt / 2);
  g.lineStyle(2, 0x000000, 0.4).strokeRoundedRect(x, y, larg, alt, alt / 2);
  const f = Math.max(0, Math.min(1, fracao));
  if (f > 0) {
    const l = Math.max(alt, larg * f);
    g.fillStyle(cor).fillRoundedRect(x, y, l, alt, alt / 2);
    g.fillStyle(0xffffff, 0.25).fillRoundedRect(x + 3, y + 2, l - 6, alt * 0.35, alt * 0.18);
  }
}

/** Tamanho de desenho em pé. Os painéis são sempre desenhados nesse tamanho. */
export const LARGURA = 720;
export const ALTURA = 1280;

/**
 * Tamanho real da tela de jogo: 720×1280 em pé ou 1280×720 deitada. As cenas usam
 * estes valores; os painéis continuam em 720×1280 e são centralizados (ou rolam).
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

/**
 * As cenas são desenhadas em 1280×720 (ou 720×1280), mas num monitor grande ou num celular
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
  TELA_A = deitada ? LARGURA : ALTURA;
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

/** Painel claro por cima da tela, com fundo escurecido que bloqueia toques. */
/** Papel envelhecido: bordas mais escuras, moldura dourada dupla e cantos enfeitados. */
export function desenharPergaminho(g: Phaser.GameObjects.Graphics, esquerda: number, topo: number, larg: number, alt: number) {
  g.fillStyle(0x000000, 0.5).fillRoundedRect(esquerda + 4, topo + 12, larg, alt, 28);
  g.fillStyle(CORES.papel).fillRoundedRect(esquerda, topo, larg, alt, 28);
  for (let i = 0; i < 8; i++) {
    g.lineStyle(5, 0x8a5a2a, 0.035).strokeRoundedRect(esquerda + 4 + i * 4, topo + 4 + i * 4, larg - 8 - i * 8, alt - 8 - i * 8, 26 - i * 2);
  }
  g.lineStyle(6, CORES.madeiraEscura).strokeRoundedRect(esquerda, topo, larg, alt, 28);
  g.lineStyle(3, CORES.ouro).strokeRoundedRect(esquerda + 4, topo + 4, larg - 8, alt - 8, 24);
  g.lineStyle(1.5, CORES.ouro, 0.7).strokeRoundedRect(esquerda + 14, topo + 14, larg - 28, alt - 28, 16);
  g.fillStyle(CORES.ouro);
  for (const [cx, cy] of [[esquerda + 14, topo + 14], [esquerda + larg - 14, topo + 14], [esquerda + 14, topo + alt - 14], [esquerda + larg - 14, topo + alt - 14]]) {
    g.fillPoints([{ x: cx!, y: cy! - 9 }, { x: cx! + 9, y: cy! }, { x: cx!, y: cy! + 9 }, { x: cx! - 9, y: cy! }] as Phaser.Math.Vector2[], true);
  }
}

export function abrirPainel(
  cena: Phaser.Scene,
  alt: number,
  larg = LARGURA - 80,
  folgaTopo = 0,
): { cont: Phaser.GameObjects.Container; topo: number; esquerda: number } {
  const cont = cena.add.container(0, 0).setDepth(100);
  const fundo = cena.add.rectangle(LARGURA / 2, ALTURA / 2, 4000, 4000, 0x000000, 0.65).setInteractive();
  const g = cena.add.graphics();
  const topo = (ALTURA - alt) / 2;
  const esquerda = (LARGURA - larg) / 2;
  desenharPergaminho(g, esquerda, topo, larg, alt);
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

/** Cor e sigla de um amuleto, pela raridade. */
export const COR_RARIDADE: Record<string, number> = { comum: 0x6b7a5a, incomum: 0x2c4f7c, raro: 0x7a4a8c, epico: 0xa8562a, lendario: 0xb8901c };

export function sigla(nome: string): string {
  return nome
    .split(' ')
    .filter((p) => !['de', 'do', 'da', 'dos', 'das'].includes(p.toLowerCase()))
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

/** Ficha redonda de amuleto. */
/** Cores do anel de cada acabamento de amuleto. */
export const COR_ACABAMENTO: Record<string, number> = { prateado: 0xdfe7ec, dourado: 0xffcf3a, encantado: 0xc77dff, assombrado: 0x7fe0c8 };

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
  g.fillStyle(0x000000, 0.35).fillCircle(2, 4, raio);
  const base = COR_RARIDADE[raridade] ?? 0x555555;
  g.fillStyle(tom(base, -0.35)).fillCircle(0, 0, raio);
  g.fillStyle(base).fillCircle(0, -raio * 0.04, raio * 0.94);
  const id = Object.entries(AMULETOS).find(([, d]) => d.nome === nome)?.[0];
  const icone = id && cena.textures.exists(`item-${id}`) ? `item-${id}` : null;
  if (icone) {
    // Disco de papel com o desenho; a cor da raridade fica no anel.
    g.fillStyle(CORES.papel).fillCircle(0, 0, raio * 0.76);
    g.lineStyle(Math.max(1, raio * 0.05), tom(base, -0.4)).strokeCircle(0, 0, raio * 0.76);
  } else g.fillStyle(0xffffff, 0.14).fillEllipse(0, -raio * 0.42, raio * 1.3, raio * 0.7);
  g.lineStyle(3, CORES.ouro).strokeCircle(0, 0, raio);
  if (acabamento === 'encantado') {
    // Anel de várias cores, como um arco-íris.
    const cores = [0xff6b6b, 0xffc93c, 0x6bcb77, 0x4d96ff, 0xc77dff, 0xff6bd6];
    cores.forEach((cor, k) => {
      g.lineStyle(Math.max(3, raio * 0.14), cor).beginPath();
      g.arc(0, 0, raio + 2, (k * Math.PI) / 3, ((k + 1) * Math.PI) / 3).strokePath();
    });
  } else if (acabamento && COR_ACABAMENTO[acabamento]) {
    g.lineStyle(Math.max(3, raio * 0.14), COR_ACABAMENTO[acabamento]!).strokeCircle(0, 0, raio + 2);
    if (acabamento !== 'assombrado') {
      // Brilho pequeno no alto, à direita.
      g.fillStyle(0xffffff, 0.9).fillCircle(raio * 0.62, -raio * 0.62, Math.max(2, raio * 0.1));
    }
  }
  cont.add(g);
  if (icone) cont.add(cena.add.image(0, 0, icone).setDisplaySize(raio * 1.5, raio * 1.5));
  else cont.add(texto(cena, 0, 0, sigla(nome), Math.round(raio * 0.8), CORES.textoClaro, { fontStyle: 'bold' }));
  if (extra) cont.add(texto(cena, raio * 0.75, raio * 0.75, extra, Math.round(raio * 0.5), '#ffd76a', { fontStyle: 'bold', stroke: '#000', strokeThickness: 3 }));
  if (acabamento === 'assombrado') cont.setAlpha(0.72);
  cont.setSize(raio * 2, raio * 2);
  return cont;
}

/** Ícones pequenos desenhados à mão para os selos dos painéis. */
export type IconeSelo = 'gloria' | 'tentos' | 'pila' | 'mao';

export function desenharIconeSelo(g: Phaser.GameObjects.Graphics, icone: IconeSelo, x: number, y: number, r: number) {
  if (icone === 'gloria') {
    // Estrela de cinco pontas dourada.
    const pts: { x: number; y: number }[] = [];
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const rr = k % 2 ? r * 0.45 : r;
      pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
    }
    g.fillStyle(0x8a5a08).fillPoints(pts.map((p) => ({ x: p.x + 1, y: p.y + 2 })) as Phaser.Math.Vector2[], true);
    g.fillStyle(CORES.ouro).fillPoints(pts as Phaser.Math.Vector2[], true);
  } else if (icone === 'tentos') {
    // Três tentos (grãos de feijão) vermelhos.
    for (const [dx, dy] of [[-0.45, 0.25], [0.45, 0.25], [0, -0.4]]) {
      g.fillStyle(0x5a1a14).fillCircle(x + dx! * r, y + dy! * r + 2, r * 0.42);
      g.fillStyle(0xc4453a).fillCircle(x + dx! * r, y + dy! * r, r * 0.42);
      g.fillStyle(0xffffff, 0.35).fillCircle(x + dx! * r - r * 0.12, y + dy! * r - r * 0.14, r * 0.12);
    }
  } else if (icone === 'pila') {
    g.fillStyle(0x8a5a08).fillCircle(x, y + 2, r);
    g.fillStyle(0xe8b923).fillCircle(x, y, r * 0.86);
    g.lineStyle(2, 0xb8860b).strokeCircle(x, y, r * 0.55);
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
      g.fillStyle(0xfaf3e0).fillPoints(pts as Phaser.Math.Vector2[], true);
      g.lineStyle(1.5, 0x5a4030).strokePoints(pts as Phaser.Math.Vector2[], true);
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
  corValor = CORES.tinta,
): Phaser.GameObjects.Container {
  const alt = 96;
  const cont = cena.add.container(x, y);
  const g = cena.add.graphics();
  g.fillStyle(CORES.papelSombra, 0.55).fillRoundedRect(-larg / 2, -alt / 2, larg, alt, 18);
  g.lineStyle(2, 0x8a5a2a, 0.35).strokeRoundedRect(-larg / 2, -alt / 2, larg, alt, 18);
  desenharIconeSelo(g, icone, -larg / 2 + 44, 0, 22);
  cont.add(g);
  cont.add(cabecalho(cena, -larg / 2 + 84, -12, valor, 44, corValor).setOrigin(0, 0.5));
  cont.add(texto(cena, -larg / 2 + 86, 26, rotulo, 19, '#7a5a2a').setOrigin(0, 0.5));
  return cont;
}

/** Chama `fn` quando a tela gira (em pé ↔ deitada) enquanto a cena está aberta. */
export function aoGirar(cena: Phaser.Scene, fn: () => void) {
  cena.events.on('tela', fn);
  cena.events.once('shutdown', () => cena.events.off('tela', fn));
}
