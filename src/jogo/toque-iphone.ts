/**
 * Toque curto do iPhone. Nele não dá para contar com `navigator.vibrate`; o único jeito de sentir algo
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
  if (temToqueDoIphone()) jogo.events.on(Phaser.Core.Events.POST_RENDER, () => acompanhar(jogo));
}

function acompanhar(jogo: Phaser.Game) {
  if (!alvos.size && !interruptores.size) return;
  for (const [obj, el] of interruptores) {
    if (config.vibrar && alvos.has(obj) && alcancavel(obj)) continue;
    interruptores.delete(obj);
    if (tocados.has(el)) setTimeout(() => el.remove(), SOBREVIDA);
    else el.remove();
  }
  if (!config.vibrar) return;
  const { canvas } = jogo;
  const r = canvas.getBoundingClientRect();
  for (const obj of alvos) {
    if (!alcancavel(obj)) continue;
    let el = interruptores.get(obj);
    if (!el) interruptores.set(obj, (el = criarInterruptor(jogo)));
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

function criarInterruptor(jogo: Phaser.Game): HTMLInputElement {
  const el = document.createElement('input');
  el.type = 'checkbox';
  el.setAttribute('switch', '');
  el.setAttribute('aria-hidden', 'true');
  el.tabIndex = -1;
  // O toque de verdade fica no interruptor (cancelar aqui tiraria o toquinho); o jogo é avisado por fora.
  const ouvir = (tipo: 'touchstart' | 'touchend' | 'touchcancel', avisar: (ev: TouchEvent) => void) =>
    el.addEventListener(
      tipo,
      (ev) => {
        ev.stopPropagation();
        avisar(ev);
      },
      { passive: true },
    );
  ouvir('touchstart', (ev) => {
    tocados.add(el);
    repassar(jogo, 'onTouchStart', ev.changedTouches);
  });
  ouvir('touchend', (ev) => repassar(jogo, 'onTouchEnd', ev.changedTouches));
  ouvir('touchcancel', (ev) => repassar(jogo, 'onTouchCancel', ev.changedTouches));
  // O navegador ainda inventa um clique de mouse depois do toque: ele não pode virar outro lance.
  for (const tipo of ['touchmove', 'mousedown', 'mousemove', 'mouseup', 'click']) el.addEventListener(tipo, (ev) => ev.stopPropagation(), { passive: true });
  document.body.append(el);
  return el;
}

/**
 * Entrega o toque direto à entrada do Phaser, como se o dedo estivesse no canvas. É melhor
 * que mandar uma cópia do evento: nem toda versão do Safari deixa criar `Touch` e `TouchEvent`.
 */
function repassar(jogo: Phaser.Game, aviso: 'onTouchStart' | 'onTouchEnd' | 'onTouchCancel', lista: TouchList) {
  if (!jogo.input.enabled) return;
  // Se a tela acabou de mudar de lugar, o Phaser ainda pode estar com a posição antiga.
  jogo.scale.updateBounds();
  const changedTouches = Array.from(lista, (t) => ({ identifier: t.identifier, target: jogo.canvas, pageX: t.pageX, pageY: t.pageY }));
  // São métodos internos do Phaser: não aparecem nos tipos dele.
  const entrada = jogo.input as unknown as Record<typeof aviso, (ev: object) => void>;
  entrada[aviso]({ type: aviso, timeStamp: performance.now(), changedTouches });
}
