/**
 * Toque curto do iPhone. O navegador dele não tem `navigator.vibrate`; o único jeito de sentir algo
 * é o dedo encostar num interruptor do próprio sistema (`<input type="checkbox" switch>`). Por isso
 * cada carta e botão da mesa ganha um interruptor invisível por cima. O toque passa por ele, o
 * aparelho dá o toquinho e o mesmo toque é repassado ao jogo.
 * Não dá para vibrar sem o dedo (no truco do adversário, por exemplo), nem para repetir ou alongar.
 */
import Phaser from 'phaser';
import { config } from './configuracoes';
import { alcancavel } from './teclado';

/** Depois de soltar o dedo, o interruptor ainda precisa existir por um instante para dar o toque. */
const SOBREVIDA = 400;

const alvos = new Set<Phaser.GameObjects.Container>();
const interruptores = new Map<Phaser.GameObjects.Container, HTMLInputElement>();
const tocados = new WeakSet<HTMLInputElement>();

export const temToqueDoIphone = () => typeof document !== 'undefined' && /iPhone/.test(navigator.userAgent) && 'switch' in document.createElement('input');

/** Marca uma carta ou um botão que deve dar o toque no iPhone enquanto estiver na tela. */
export function comToque<T extends Phaser.GameObjects.Container>(obj: T): T {
  if (temToqueDoIphone()) {
    alvos.add(obj);
    obj.once(Phaser.GameObjects.Events.DESTROY, () => alvos.delete(obj));
  }
  return obj;
}

/** Liga uma vez, no começo do jogo: a cada quadro, os interruptores seguem as cartas e os botões. */
export function ligarToqueDoIphone(jogo: Phaser.Game) {
  if (temToqueDoIphone()) jogo.events.on(Phaser.Core.Events.POST_RENDER, () => acompanhar(jogo.canvas));
}

function acompanhar(canvas: HTMLCanvasElement) {
  if (!alvos.size && !interruptores.size) return;
  for (const [obj, el] of interruptores) {
    if (config.vibrar && alvos.has(obj) && alcancavel(obj)) continue;
    interruptores.delete(obj);
    if (tocados.has(el)) setTimeout(() => el.remove(), SOBREVIDA);
    else el.remove();
  }
  if (!config.vibrar) return;
  const r = canvas.getBoundingClientRect();
  for (const obj of alvos) {
    if (!alcancavel(obj)) continue;
    let el = interruptores.get(obj);
    if (!el) interruptores.set(obj, (el = criarInterruptor(canvas)));
    const cam = obj.scene.cameras.main;
    const k = (r.width / canvas.width) * cam.zoom;
    const m = obj.getWorldTransformMatrix();
    const larg = obj.width * m.scaleX * k;
    const alt = obj.height * m.scaleY * k;
    const css = `left:${(r.left + (m.tx - cam.worldView.x) * k - larg / 2).toFixed(1)}px;top:${(r.top + (m.ty - cam.worldView.y) * k - alt / 2).toFixed(1)}px;width:${larg.toFixed(1)}px;height:${alt.toFixed(1)}px`;
    if (el.dataset.lugar !== css) {
      el.dataset.lugar = css;
      el.style.cssText = `position:fixed;margin:0;opacity:0;touch-action:manipulation;${css}`;
    }
  }
}

function criarInterruptor(canvas: HTMLCanvasElement): HTMLInputElement {
  const el = document.createElement('input');
  el.type = 'checkbox';
  el.setAttribute('switch', '');
  el.setAttribute('aria-hidden', 'true');
  el.tabIndex = -1;
  // O toque de verdade fica no interruptor (cancelar aqui tiraria o toquinho); o jogo recebe uma cópia.
  for (const tipo of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) {
    el.addEventListener(
      tipo,
      (ev) => {
        ev.stopPropagation();
        if (tipo === 'touchstart') tocados.add(el);
        repassar(ev, canvas);
      },
      { passive: true },
    );
  }
  // O navegador ainda inventa um clique de mouse depois do toque: ele não pode virar outro lance.
  for (const tipo of ['mousedown', 'mousemove', 'mouseup', 'click']) el.addEventListener(tipo, (ev) => ev.stopPropagation());
  document.body.append(el);
  return el;
}

function repassar(ev: TouchEvent, canvas: HTMLCanvasElement) {
  const copia = (lista: TouchList) => Array.from(lista, (t) => new Touch({ identifier: t.identifier, target: canvas, clientX: t.clientX, clientY: t.clientY, pageX: t.pageX, pageY: t.pageY, screenX: t.screenX, screenY: t.screenY }));
  canvas.dispatchEvent(new TouchEvent(ev.type, { cancelable: true, touches: copia(ev.touches), targetTouches: copia(ev.targetTouches), changedTouches: copia(ev.changedTouches) }));
}
