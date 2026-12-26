import Phaser from 'phaser';

/**
 * Atalhos de teclado para quem joga no computador. Tudo continua funcionando só com toque:
 * o teclado é um jeito a mais de apertar os mesmos botões.
 *
 * Cada atalho fica preso a um objeto da tela (botão, carta) e some junto com ele. Com um
 * painel aberto, só valem os atalhos de dentro do painel mais recente.
 */

interface Entrada {
  obj: Phaser.GameObjects.GameObject;
  teclas: string[];
  acao: () => void;
}

const entradas: Entrada[] = [];
const paineis: Phaser.GameObjects.Container[] = [];

/** O aparelho tem mouse (computador)? Só então as dicas de tecla aparecem. */
export function temMouse(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
}

/** Nome curto da tecla para mostrar no botão. */
export function nomeTecla(tecla: string): string {
  return ({ escape: 'Esc', enter: 'Enter', arrowleft: '←', arrowright: '→', ' ': 'Espaço' } as Record<string, string>)[tecla] ?? tecla.toUpperCase();
}

/** Liga `teclas` (nomes de `KeyboardEvent.key` em minúsculas) ao objeto. */
export function atalho(obj: Phaser.GameObjects.GameObject, teclas: string[], acao: () => void) {
  if (!teclas.length) return;
  const e: Entrada = { obj, teclas, acao };
  entradas.push(e);
  obj.once(Phaser.GameObjects.Events.DESTROY, () => {
    const i = entradas.indexOf(e);
    if (i >= 0) entradas.splice(i, 1);
  });
}

export const temPainelAberto = () => paineis.length > 0;

/** Marca um painel aberto: enquanto existir, só os atalhos dentro dele valem. */
export function registrarPainel(cont: Phaser.GameObjects.Container) {
  paineis.push(cont);
  cont.once(Phaser.GameObjects.Events.DESTROY, () => {
    const i = paineis.indexOf(cont);
    if (i >= 0) paineis.splice(i, 1);
  });
}

function dentroDe(obj: Phaser.GameObjects.GameObject, cont: Phaser.GameObjects.Container): boolean {
  for (let p = obj.parentContainer; p; p = p.parentContainer) if (p === cont) return true;
  return false;
}

function visivel(obj: Phaser.GameObjects.GameObject): boolean {
  if (!obj.active || !obj.scene?.sys.isActive()) return false;
  for (let o: Phaser.GameObjects.GameObject | null = obj; o; o = o.parentContainer) {
    if ((o as unknown as { visible?: boolean }).visible === false) return false;
  }
  return true;
}

/** Está na tela e, com um painel aberto, dentro do mais recente? */
export function alcancavel(obj: Phaser.GameObjects.GameObject): boolean {
  const topo = paineis.filter((p) => p.active && p.scene?.sys.isActive()).at(-1);
  return visivel(obj) && (!topo || dentroDe(obj, topo));
}

/** Procura, do mais novo para o mais antigo, quem atende a tecla. */
export function quemAtende(tecla: string): (() => void) | null {
  for (let i = entradas.length - 1; i >= 0; i--) {
    const e = entradas[i]!;
    if (!e.teclas.includes(tecla) || !alcancavel(e.obj)) continue;
    return e.acao;
  }
  return null;
}

/** Alterna a tela cheia (só funciona a partir de um toque ou tecla do jogador). */
export function alternarTelaCheia() {
  if (typeof document === 'undefined') return;
  if (document.fullscreenElement) void document.exitFullscreen?.();
  else void document.documentElement.requestFullscreen?.().catch(() => {});
}

export function telaCheiaDisponivel(): boolean {
  return typeof document !== 'undefined' && !!document.fullscreenEnabled;
}

/** Liga o teclado uma vez, no começo do jogo. */
export function ligarTeclado() {
  window.addEventListener('keydown', (ev) => {
    if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const tecla = ev.key.toLowerCase();
    if (tecla === 'f11' || tecla === 'f') {
      ev.preventDefault();
      alternarTelaCheia();
      return;
    }
    const acao = quemAtende(tecla);
    if (!acao) return;
    ev.preventDefault();
    acao();
  });
}
