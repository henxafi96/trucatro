import Phaser from 'phaser';
import { desenharFesta, desenharNoite, FOGO_FESTA, fundoFixo } from './cenario';
import { fatorEspera } from './configuracoes';
import { cabecalho, CORES, criarBotao, desenharPergaminho, LARGURA, PAISAGEM, TELA_A, TELA_L, texto } from './desenho';

/**
 * Telas de fim: mesa vencida (rancho em festa), campeão do pampa (festa com fogos)
 * e fim da corrida (o pampa à noite). Cada linha do resumo entra com a contagem
 * subindo; um toque em qualquer lugar mostra tudo de uma vez.
 */

export type TipoFim = 'mesa' | 'campeao' | 'derrota';

export interface LinhaFim {
  rotulo: string;
  /** Número contado de 0 até ele. */
  valor?: number;
  /** Texto fixo no lugar do número (ex.: "8 de 8"). */
  fixo?: string;
  sinal?: boolean;
}

export interface OpcoesFim {
  tipo: TipoFim;
  titulo: string;
  subtitulo: string;
  retrato: string | null;
  nomeRetrato: string;
  tituloLista: string;
  linhas: LinhaFim[];
  /** Pila: total ganho e o que fica no bolso. */
  pila?: { ganho: number; antes: number; depois: number };
  frase?: string;
  botao: { rotulo: string; cor: number; aoTocar: () => void };
  /** Já foi mostrada e só mudou um detalhe: aparece inteira, sem a contagem. */
  semAnimacao?: boolean;
}

interface Passo {
  /** Mostra o passo; `rapido` pula a animação. */
  mostrar(rapido: boolean): void;
  espera: number;
}

const TOPO_PAINEL = 650;

function moeda(cena: Phaser.Scene, x: number, y: number, raio: number): Phaser.GameObjects.Graphics {
  const g = cena.add.graphics({ x, y });
  g.fillStyle(0x8a5a08).fillCircle(0, 2, raio);
  g.fillStyle(0xe8b923).fillCircle(0, 0, raio * 0.86);
  g.lineStyle(Math.max(1.5, raio * 0.12), 0xb8860b, 0.9).strokeCircle(0, 0, raio * 0.6);
  g.fillStyle(0xfff0b0, 0.7).fillEllipse(-raio * 0.3, -raio * 0.35, raio * 0.45, raio * 0.25);
  return g;
}

function com(sinal: boolean | undefined, v: number) {
  const n = Math.round(v);
  return sinal && n > 0 ? `+${n}` : `${n}`;
}

export function mostrarTelaFim(cena: Phaser.Scene, o: OpcoesFim): Phaser.GameObjects.Container {
  const cont = cena.add.container(0, 0).setDepth(100);
  const f = fatorEspera();
  const festa = o.tipo !== 'derrota';
  const add = <T extends Phaser.GameObjects.GameObject>(obj: T): T => {
    cont.add(obj);
    return obj;
  };
  const timers: Phaser.Time.TimerEvent[] = [];
  const tweens: Phaser.Tweens.Tween[] = [];
  const animar = (cfg: Phaser.Types.Tweens.TweenBuilderConfig) => {
    const t = cena.tweens.add(cfg);
    tweens.push(t);
    return t;
  };
  /** Animações de entrada: ao pular, param e vão direto ao estado final. */
  const finais: { t: Phaser.Tweens.Tween; fim: () => void }[] = [];
  const entrada = (cfg: Phaser.Types.Tweens.TweenBuilderConfig, fim: () => void) => {
    const t = animar(cfg);
    finais.push({ t, fim });
    return t;
  };

  // Fundo da cena (desenhado uma vez só) e toque para pular.
  const fundo = add(
    festa ? fundoFixo(cena, 'fundo-festa', (g) => desenharFesta(g)) : fundoFixo(cena, 'fundo-noite', (g) => desenharNoite(g)),
  );
  fundo.setInteractive();

  // Camada animada, atrás do título.
  const vivo = add(cena.add.container(0, 0));
  if (festa) animarFogo(cena, vivo, timers, animar);
  if (o.tipo === 'campeao') animarFogos(cena, vivo, timers);
  if (!festa) animarNoite(cena, vivo, timers, animar);

  // Título e retrato: em cima (em pé) ou à esquerda (deitada).
  const CX = PAISAGEM ? 330 : LARGURA / 2;
  // Título e retrato.
  const corTitulo = festa ? '#ffd76a' : '#dfe6f2';
  const titulo = add(
    cabecalho(cena, CX, PAISAGEM ? 70 : 92, o.titulo, o.titulo.length > 14 ? 56 : 64, corTitulo, {
      stroke: festa ? '#2a1408' : '#05070f',
      strokeThickness: 8,
      shadow: { offsetX: 0, offsetY: 4, color: '#000000', blur: 6, fill: true },
    }),
  );
  titulo.setScale(0.6).setAlpha(0);
  entrada({ targets: titulo, scale: 1, alpha: 1, duration: 420, ease: 'Back.easeOut' }, () => titulo.setScale(1).setAlpha(1));
  add(texto(cena, CX, PAISAGEM ? 128 : 156, o.subtitulo, 24, festa ? '#f6e3b8' : '#b8c4d8', { fontStyle: 'italic', stroke: '#000000', strokeThickness: 4 }));

  const ry = PAISAGEM ? 270 : 290;
  const moldura = add(cena.add.graphics());
  moldura.fillStyle(0x000000, 0.4).fillCircle(CX + 3, ry + 8, 96);
  moldura.fillStyle(festa ? 0x8a6408 : 0x3a4458).fillCircle(CX, ry, 96);
  moldura.lineStyle(4, festa ? CORES.ouro : 0x8a96b0).strokeCircle(CX, ry, 92);
  if (o.retrato) add(cena.add.image(CX, ry, o.retrato).setDisplaySize(176, 176));
  // Faixa com o nome.
  const fy = ry + 92;
  const faixa = add(cena.add.graphics());
  const corFaixa = festa ? CORES.vermelho : 0x2c3448;
  faixa.fillStyle(0x000000, 0.35).fillRect(CX - 128, fy - 16, 256, 40);
  faixa.fillStyle(Phaser.Display.Color.IntegerToColor(corFaixa).darken(25).color);
  faixa.fillTriangle(CX - 150, fy - 14, CX - 120, fy + 4, CX - 150, fy + 22);
  faixa.fillTriangle(CX + 150, fy - 14, CX + 120, fy + 4, CX + 150, fy + 22);
  faixa.fillRect(CX - 150, fy - 14, 30, 36).fillRect(CX + 120, fy - 14, 30, 36);
  faixa.fillStyle(corFaixa).fillRect(CX - 128, fy - 20, 256, 40);
  faixa.lineStyle(1.5, festa ? CORES.ouro : 0x8a96b0, 0.8).strokeRect(CX - 122, fy - 15, 244, 30);
  add(texto(cena, CX, fy, o.nomeRetrato, o.nomeRetrato.length > 18 ? 18 : 22, '#f6ecd6', { fontStyle: 'bold' }));

  // Painel de pergaminho com o resumo.
  const esq = PAISAGEM ? 660 : 40;
  const larg = PAISAGEM ? 580 : LARGURA - 80;
  const meio = esq + larg / 2;
  const passo = o.linhas.length > 5 ? (PAISAGEM ? 40 : 44) : PAISAGEM ? 46 : 50;
  const conteudo = 104 + o.linhas.length * passo + (o.pila ? 130 : 0) + (o.frase ? 80 : 0);
  const alt = conteudo + 150;
  // Painel alto sobe um pouco por cima da cena, sem passar do retrato.
  const topo = PAISAGEM ? Math.max(16, (TELA_A - alt) / 2) : Math.max(450, Math.min(TOPO_PAINEL, TELA_A - 40 - alt));
  const papel = add(cena.add.graphics());
  desenharPergaminho(papel, esq, topo, larg, alt);
  papel.y = 60;
  papel.alpha = 0;
  entrada({ targets: papel, y: 0, alpha: 1, duration: 360, delay: 150, ease: 'Cubic.easeOut' }, () => papel.setY(0).setAlpha(1));
  const cabLista = add(texto(cena, meio, topo + 50, o.tituloLista.toUpperCase(), 20, '#7a5a2a', { fontStyle: 'bold', letterSpacing: 3 }));
  cabLista.setAlpha(0);
  entrada({ targets: cabLista, alpha: 1, duration: 300, delay: 350 }, () => cabLista.setAlpha(1));

  // Passos do resumo, um depois do outro.
  const passos: Passo[] = [];
  const contar = (alvo: Phaser.GameObjects.Text, de: number, ate: number, fmt: (v: number) => string, rapido: boolean, dur = 380) => {
    if (rapido || de === ate) {
      alvo.setText(fmt(ate));
      return;
    }
    alvo.setText(fmt(de));
    const t = cena.tweens.addCounter({ from: de, to: ate, duration: dur * f, ease: 'Cubic.easeOut', onUpdate: (tw) => alvo.setText(fmt(tw.getValue() ?? ate)) });
    tweens.push(t);
    finais.push({ t, fim: () => alvo.setText(fmt(ate)) });
  };
  const entrar = (objs: Phaser.GameObjects.GameObject[], rapido: boolean) => {
    for (const obj of objs) {
      const go = obj as Phaser.GameObjects.Text;
      if (rapido) {
        go.setAlpha(1);
        continue;
      }
      const x = go.x;
      go.setAlpha(0).setX(x - 24);
      entrada({ targets: go, alpha: 1, x, duration: 220 * f, ease: 'Cubic.easeOut' }, () => go.setAlpha(1).setX(x));
    }
  };

  o.linhas.forEach((l, i) => {
    const y = topo + 104 + i * passo;
    passos.push({
      espera: 300,
      mostrar: (rapido) => {
        const rot = add(texto(cena, esq + 52, y, l.rotulo, 25, CORES.tinta).setOrigin(0, 0.5));
        const negativo = (l.valor ?? 0) < 0;
        const val = add(texto(cena, esq + larg - 52, y, '', 26, negativo ? '#9b2a2a' : '#8a6408', { fontStyle: 'bold' }).setOrigin(1, 0.5));
        // Pontilhado entre o rótulo e o número.
        const pont = add(cena.add.graphics());
        pont.fillStyle(0x8a5a2a, 0.35);
        for (let x = esq + 60 + rot.width + 12; x < esq + larg - 140; x += 10) pont.fillCircle(x, y + 8, 1.6);
        entrar([rot, val, pont], rapido);
        if (l.fixo !== undefined) val.setText(l.fixo);
        else contar(val, 0, l.valor ?? 0, (v) => com(l.sinal, v), rapido);
      },
    });
  });

  let yFim = topo + 104 + o.linhas.length * passo;
  if (o.pila) {
    const pila = o.pila;
    const ySep = yFim - 8;
    const yTotal = yFim + 40;
    const yBolso = yFim + 92;
    yFim += 130;
    passos.push({
      espera: 450,
      mostrar: (rapido) => {
        const sep = add(cena.add.graphics());
        sep.lineStyle(2, 0x8a5a2a, 0.5).lineBetween(esq + 52, ySep, esq + larg - 52, ySep);
        const rot = add(cabecalho(cena, esq + 52, yTotal, 'Total', 34, CORES.tinta).setOrigin(0, 0.5));
        const m = add(moeda(cena, esq + larg - 64, yTotal, 18));
        const val = add(cabecalho(cena, esq + larg - 94, yTotal, '', 40, pila.ganho < 0 ? '#9b2a2a' : '#8a6408').setOrigin(1, 0.5));
        entrar([sep, rot, val], rapido);
        contar(val, 0, pila.ganho, (v) => com(true, v), rapido, 600);
        if (!rapido) {
          m.setScale(0);
          entrada({ targets: m, scale: 1, duration: 300 * f, ease: 'Back.easeOut' }, () => m.setScale(1));
        }
      },
    });
    passos.push({
      espera: 600,
      mostrar: (rapido) => {
        const rot = add(texto(cena, esq + 52, yBolso, 'No bolso', 24, '#5a4030', { fontStyle: 'italic' }).setOrigin(0, 0.5));
        const m = add(moeda(cena, esq + larg - 62, yBolso, 13));
        const val = add(texto(cena, esq + larg - 86, yBolso, '', 26, CORES.tinta, { fontStyle: 'bold' }).setOrigin(1, 0.5));
        entrar([rot, val], rapido);
        contar(val, pila.antes, pila.depois, (v) => `${Math.round(v)} pila`, rapido, 700);
        if (!rapido) entrada({ targets: m, scale: { from: 1.5, to: 1 }, duration: 400 * f, delay: 650 * f, ease: 'Back.easeOut' }, () => m.setScale(1));
      },
    });
  }
  if (o.frase) {
    const yFrase = yFim + 20;
    yFim += 80;
    passos.push({
      espera: 300,
      mostrar: (rapido) => {
        const t = add(texto(cena, meio, yFrase, o.frase!, 22, '#5a4030', { fontStyle: 'italic', align: 'center', wordWrap: { width: larg - 110 } }));
        if (!rapido) {
          t.setAlpha(0);
          entrada({ targets: t, alpha: 1, duration: 500 * f }, () => t.setAlpha(1));
        }
      },
    });
  }
  let botaoPronto = false;
  passos.push({
    espera: 0,
    mostrar: (rapido) => {
      botaoPronto = true;
      const b = add(criarBotao(cena, meio, topo + alt - 76, 340, 88, o.botao.rotulo, o.botao.cor, o.botao.aoTocar));
      if (!rapido) {
        b.setScale(0.8).setAlpha(0);
        entrada({ targets: b, scale: 1, alpha: 1, duration: 260 * f, ease: 'Back.easeOut' }, () => b.setScale(1).setAlpha(1));
      }
    },
  });

  // Roda os passos em sequência; um toque mostra o resto na hora.
  let i = 0;
  let pendente: Phaser.Time.TimerEvent | null = null;
  const seguir = () => {
    pendente = null;
    const p = passos[i++];
    if (!p) return;
    p.mostrar(false);
    if (i < passos.length) pendente = cena.time.delayedCall(p.espera * f, seguir);
  };
  pendente = cena.time.delayedCall(650 * f, seguir);
  const mostrarTudo = () => {
    if (botaoPronto) return;
    pendente?.remove(false);
    pendente = null;
    for (const { t, fim } of finais.splice(0)) {
      if (!t.isDestroyed()) t.stop();
      fim();
    }
    while (i < passos.length) passos[i++]!.mostrar(true);
  };
  fundo.on('pointerup', mostrarTudo);
  if (o.semAnimacao) mostrarTudo();

  cont.once('destroy', () => {
    pendente?.remove(false);
    for (const t of timers) t.remove(false);
    for (const t of tweens) if (!t.isDestroyed()) t.stop();
  });
  cont.setAlpha(0);
  cena.tweens.add({ targets: cont, alpha: 1, duration: 300 });
  return cont;
}

/** Chamas que dançam e fagulhas subindo do fogo de chão. */
function animarFogo(
  cena: Phaser.Scene,
  vivo: Phaser.GameObjects.Container,
  timers: Phaser.Time.TimerEvent[],
  animar: (c: Phaser.Types.Tweens.TweenBuilderConfig) => Phaser.Tweens.Tween,
) {
  const { x, y } = FOGO_FESTA;
  const brilho = cena.add.ellipse(x, y - 20, 260, 140, 0xff9a40, 0.12);
  vivo.add(brilho);
  animar({ targets: brilho, alpha: 0.2, scaleX: 1.08, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  const chamas: [number, number, number, number, number][] = [
    // dx, largura, altura, cor, duração
    [-16, 30, 58, 0xd8401c, 380],
    [14, 28, 52, 0xd8401c, 450],
    [0, 36, 76, 0xf07a22, 330],
    [-6, 22, 50, 0xffc040, 290],
    [6, 14, 32, 0xfff0a0, 260],
  ];
  for (const [dx, l, a, cor, dur] of chamas) {
    const g = cena.add.graphics({ x: x + dx, y: y - 4 });
    g.fillStyle(cor, 0.95);
    g.fillEllipse(0, -l * 0.35, l, l * 0.8);
    g.fillTriangle(-l / 2, -l * 0.35, l / 2, -l * 0.35, 0, -a);
    vivo.add(g);
    animar({ targets: g, scaleY: { from: 0.8, to: 1.12 }, scaleX: { from: 1.05, to: 0.9 }, angle: { from: -4, to: 4 }, duration: dur, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  timers.push(
    cena.time.addEvent({
      delay: 120,
      loop: true,
      callback: () => {
        const c = cena.add.circle(x + Phaser.Math.Between(-20, 20), y - 30, Phaser.Math.FloatBetween(1.5, 3), 0xffc060, 1);
        vivo.add(c);
        cena.tweens.add({
          targets: c,
          y: c.y - Phaser.Math.Between(90, 180),
          x: c.x + Phaser.Math.Between(-40, 40),
          alpha: 0,
          duration: Phaser.Math.Between(900, 1500),
          ease: 'Sine.easeOut',
          onComplete: () => c.destroy(),
        });
      },
    }),
  );
}

/** Fogos de artifício estourando no céu (campeão). */
function animarFogos(cena: Phaser.Scene, vivo: Phaser.GameObjects.Container, timers: Phaser.Time.TimerEvent[]) {
  const cores = [0xffd76a, 0xff6a4a, 0x7ad0ff, 0xb6ff8a, 0xff9ae0, 0xffffff];
  const estourar = () => {
    const cx = Phaser.Math.Between(80, TELA_L - 80);
    const cy = Phaser.Math.Between(60, 420);
    const cor = Phaser.Utils.Array.GetRandom(cores) as number;
    const n = 24;
    const raio = Phaser.Math.Between(90, 140);
    for (let k = 0; k < n; k++) {
      const ang = (k / n) * Math.PI * 2;
      const p = cena.add.circle(cx, cy, 5.5, cor, 1);
      const rastro = cena.add.circle(cx, cy, 3, cor, 0.5);
      vivo.add([rastro, p]);
      cena.tweens.add({
        targets: rastro,
        x: cx + Math.cos(ang) * raio * 0.7,
        y: cy + Math.sin(ang) * raio * 0.7 + 16,
        alpha: 0,
        duration: 1100,
        ease: 'Cubic.easeOut',
        onComplete: () => rastro.destroy(),
      });
      cena.tweens.add({
        targets: p,
        x: cx + Math.cos(ang) * raio,
        y: cy + Math.sin(ang) * raio + 30,
        alpha: 0,
        scale: 0.4,
        duration: 1300,
        ease: 'Cubic.easeOut',
        onComplete: () => p.destroy(),
      });
    }
    const clarao = cena.add.circle(cx, cy, 26, 0xffffff, 0.6);
    vivo.add(clarao);
    cena.tweens.add({ targets: clarao, scale: 2.5, alpha: 0, duration: 400, onComplete: () => clarao.destroy() });
  };
  estourar();
  timers.push(cena.time.addEvent({ delay: 700, loop: true, callback: estourar }));
}

/** Estrelas piscando, neblina rasteira e uma estrela cadente de vez em quando. */
function animarNoite(
  cena: Phaser.Scene,
  vivo: Phaser.GameObjects.Container,
  timers: Phaser.Time.TimerEvent[],
  animar: (c: Phaser.Types.Tweens.TweenBuilderConfig) => Phaser.Tweens.Tween,
) {
  const lugares = [[60, 80], [180, 40], [250, 200], [330, 110], [420, 60], [660, 70], [640, 300], [90, 300], [470, 250], [700, 200], [30, 170], [380, 380]];
  lugares.forEach(([x, y], k) => {
    const e = cena.add.star(x!, y!, 4, 1, 5, 0xf4f6ff, 1);
    vivo.add(e);
    animar({ targets: e, alpha: { from: 1, to: 0.15 }, scale: { from: 1, to: 0.6 }, duration: 900 + k * 130, delay: k * 170, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  });
  for (const [y, d] of [[560, 7000], [628, 9000]] as [number, number][]) {
    const n = cena.add.ellipse(TELA_L / 2, y, TELA_L * 1.3, 60, 0xb8c8e0, 0.07);
    vivo.add(n);
    animar({ targets: n, x: TELA_L / 2 + 70, duration: d, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  const cadente = () => {
    const x = Phaser.Math.Between(120, 520);
    const y = Phaser.Math.Between(40, 200);
    const l = cena.add.rectangle(x, y, 70, 2, 0xffffff, 0.9).setAngle(24).setOrigin(1, 0.5);
    vivo.add(l);
    cena.tweens.add({ targets: l, x: x + 200, y: y + 90, alpha: 0, scaleX: 0.3, duration: 700, ease: 'Cubic.easeIn', onComplete: () => l.destroy() });
  };
  timers.push(cena.time.addEvent({ delay: 3800, startAt: 2600, loop: true, callback: cadente }));
}
