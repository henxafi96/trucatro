import Phaser from 'phaser';
import { type Carta, type Marca, type Naipe, forca } from '../regras';
import { config } from './configuracoes';

export const CORES = {
  feltro: 0x1f3a28,
  feltroEscuro: 0x16241a,
  madeira: 0x5a3a22,
  papel: 0xf4ead2,
  papelSombra: 0xd9c9a3,
  ouro: 0xc9a227,
  tinta: '#2b1d12',
  textoClaro: '#f4ead2',
  vermelho: 0x9b2a2a,
  azul: 0x2c4f7c,
  verde: 0x3f6b3a,
};

export const FONTE = 'Georgia, "Times New Roman", serif';
const RES = Math.min(3, Math.max(1, window.devicePixelRatio || 1));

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
    .text(x, y, conteudo, { fontFamily: FONTE, fontSize: `${tamanho}px`, color: cor, resolution: RES, ...extra })
    .setOrigin(0.5);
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
  const mata = forca(c) >= 11; // espadão, pauzão e os dois 7 bons
  g.fillStyle(0x000000, 0.35).fillRoundedRect(-larg / 2 + 4, -alt / 2 + 6, larg, alt, larg * 0.08);
  g.fillStyle(CORES.papel).fillRoundedRect(-larg / 2, -alt / 2, larg, alt, larg * 0.08);
  g.lineStyle(Math.max(2, larg * 0.03), mata ? CORES.ouro : CORES.papelSombra);
  g.strokeRoundedRect(-larg / 2, -alt / 2, larg, alt, larg * 0.08);
  if (mata) {
    g.lineStyle(1.5, CORES.ouro, 0.7).strokeRoundedRect(-larg / 2 + larg * 0.06, -alt / 2 + larg * 0.06, larg * 0.88, alt - larg * 0.12, larg * 0.05);
  }
  desenharNaipe(g, c.naipe, 0, -alt * 0.02, larg * (c.numero === 1 ? 0.62 : 0.46));
  cont.add(g);
  const tam = Math.round(larg * 0.2);
  cont.add(texto(cena, -larg / 2 + larg * 0.16, -alt / 2 + larg * 0.17, ROTULO[c.numero]!, tam, CORES.tinta, { fontStyle: 'bold' }));
  cont.add(texto(cena, larg / 2 - larg * 0.16, alt / 2 - larg * 0.17, ROTULO[c.numero]!, tam, CORES.tinta, { fontStyle: 'bold' }).setAngle(180));
  const figura = FIGURA[c.numero];
  if (figura) cont.add(texto(cena, 0, alt * 0.32, figura, Math.round(larg * 0.13), CORES.tinta, { fontStyle: 'italic' }));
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

/** Verso da carta. */
export function criarVerso(cena: Phaser.Scene, x: number, y: number, larg: number): Phaser.GameObjects.Container {
  const alt = larg * 1.45;
  const cont = cena.add.container(x, y);
  const g = cena.add.graphics();
  g.fillStyle(0x000000, 0.35).fillRoundedRect(-larg / 2 + 3, -alt / 2 + 5, larg, alt, larg * 0.08);
  g.fillStyle(CORES.vermelho).fillRoundedRect(-larg / 2, -alt / 2, larg, alt, larg * 0.08);
  g.lineStyle(3, CORES.papel).strokeRoundedRect(-larg / 2 + 6, -alt / 2 + 6, larg - 12, alt - 12, larg * 0.06);
  g.lineStyle(2, CORES.ouro, 0.8);
  for (let i = -3; i <= 3; i++) g.lineBetween(-larg / 2 + 12, i * alt * 0.12, larg / 2 - 12, i * alt * 0.12 + alt * 0.08);
  cont.add(g);
  cont.setSize(larg, alt);
  return cont;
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
): Phaser.GameObjects.Container {
  const cont = cena.add.container(x, y);
  const g = cena.add.graphics();
  const desenhar = (apertado: boolean) => {
    g.clear();
    g.fillStyle(0x000000, 0.4).fillRoundedRect(-larg / 2, -alt / 2 + (apertado ? 2 : 6), larg, alt, 14);
    g.fillStyle(cor).fillRoundedRect(-larg / 2, -alt / 2 + (apertado ? 4 : 0), larg, alt, 14);
    g.lineStyle(2, 0xffffff, 0.25).strokeRoundedRect(-larg / 2, -alt / 2 + (apertado ? 4 : 0), larg, alt, 14);
  };
  desenhar(false);
  const t = texto(cena, 0, 0, rotulo, Math.min(30, Math.round(alt * 0.36)), CORES.textoClaro, {
    fontStyle: 'bold',
    align: 'center',
    wordWrap: { width: larg - 12 },
  });
  cont.add([g, t]);
  cont.setSize(larg, alt);
  cont.setInteractive({ useHandCursor: true });
  cont.on('pointerdown', () => {
    desenhar(true);
    t.y = 4;
  });
  cont.on('pointerout', () => {
    desenhar(false);
    t.y = 0;
  });
  cont.on('pointerup', () => {
    desenhar(false);
    t.y = 0;
    aoTocar();
  });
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
  g.fillStyle(0x000000, 0.45).fillRoundedRect(x, y, larg, alt, alt / 2);
  const f = Math.max(0, Math.min(1, fracao));
  if (f > 0) g.fillStyle(cor).fillRoundedRect(x, y, Math.max(alt, larg * f), alt, alt / 2);
}

export const LARGURA = 720;
export const ALTURA = 1280;

/** Painel claro por cima da tela, com fundo escurecido que bloqueia toques. */
export function abrirPainel(cena: Phaser.Scene, alt: number, larg = LARGURA - 80): { cont: Phaser.GameObjects.Container; topo: number; esquerda: number } {
  const cont = cena.add.container(0, 0).setDepth(100);
  const fundo = cena.add.rectangle(LARGURA / 2, ALTURA / 2, LARGURA, ALTURA, 0x000000, 0.65).setInteractive();
  const g = cena.add.graphics();
  const topo = (ALTURA - alt) / 2;
  const esquerda = (LARGURA - larg) / 2;
  g.fillStyle(CORES.papel).fillRoundedRect(esquerda, topo, larg, alt, 28);
  g.lineStyle(5, CORES.ouro).strokeRoundedRect(esquerda, topo, larg, alt, 28);
  cont.add([fundo, g]);
  cont.setAlpha(0);
  cena.tweens.add({ targets: cont, alpha: 1, duration: 180 });
  return { cont, topo, esquerda };
}

/** Cor e sigla de um amuleto, pela raridade. */
export const COR_RARIDADE: Record<string, number> = { comum: 0x6b7a5a, incomum: 0x2c4f7c, raro: 0x7a4a8c };

export function sigla(nome: string): string {
  return nome
    .split(' ')
    .filter((p) => !['de', 'do', 'da', 'dos', 'das'].includes(p.toLowerCase()))
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

/** Ficha redonda de amuleto. */
export function criarFichaAmuleto(cena: Phaser.Scene, x: number, y: number, raio: number, nome: string, raridade: string, extra = ''): Phaser.GameObjects.Container {
  const cont = cena.add.container(x, y);
  const g = cena.add.graphics();
  g.fillStyle(0x000000, 0.35).fillCircle(2, 4, raio);
  g.fillStyle(COR_RARIDADE[raridade] ?? 0x555555).fillCircle(0, 0, raio);
  g.lineStyle(3, CORES.ouro).strokeCircle(0, 0, raio);
  cont.add(g);
  cont.add(texto(cena, 0, 0, sigla(nome), Math.round(raio * 0.8), CORES.textoClaro, { fontStyle: 'bold' }));
  if (extra) cont.add(texto(cena, raio * 0.75, raio * 0.75, extra, Math.round(raio * 0.5), '#ffd76a', { fontStyle: 'bold', stroke: '#000', strokeThickness: 3 }));
  cont.setSize(raio * 2, raio * 2);
  return cont;
}
