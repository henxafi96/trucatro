/**
 * Animações da carta jogada e da vaza vencida. A mesa é redesenhada inteira a cada mudança (o
 * adversário começou a pensar, abriu o "Envido…"), e cada animação precisa seguir do ponto em que
 * estava: recomeçar faz a carta parecer jogada várias vezes.
 */
import type Phaser from 'phaser';

type Lugar = { x: number; y: number };
type Origem = Lugar & { escala: number; dele: boolean };
/** Uma mudança animada: os valores finais e quando ela acontece, em milissegundos. */
type Mudanca = { x?: number; y?: number; scale?: number; scaleX?: number; scaleY?: number; angle?: number; alpha?: number };
type Tempo = { delay?: number; duration: number; ease?: string; yoyo?: boolean };

const TEMPO_VOO = 300;
/** A carta virada do Fantasma vem flutuando. */
const TEMPO_VOO_LENTO = 640;
const TEMPO_DESVIRAR = 420;
/** Quanto duram, no total, as animações da vaza que acabou de ser vencida. */
const TEMPO_VAZA = 700;

export class AnimacaoDaMesa {
  private voo: { jogada: object; de: Origem; inicio: number } | null = null;
  private desviradas = new WeakMap<object, number>();
  private vaza: { vaza: object; inicio: number } | null = null;

  constructor(private readonly cena: Phaser.Scene) {}

  /** A carta sai de onde estava e desliza até a vaza, uma vez só para cada `jogada`. Devolve se ela saiu agora. */
  voar(jogada: object, carta: Phaser.GameObjects.Container, de: Origem, ate: Lugar, angulo = 0, lento = false): boolean {
    const agora = this.cena.time.now;
    const saiuAgora = this.voo?.jogada !== jogada;
    if (this.voo?.jogada !== jogada) this.voo = { jogada, de, inicio: agora };
    const tempo = lento ? TEMPO_VOO_LENTO : TEMPO_VOO;
    const passou = agora - this.voo.inicio;
    if (passou >= tempo) return saiuAgora;
    const o = this.voo.de;
    // Quem vem do adversário vira enquanto vem.
    carta.setPosition(o.x, o.y).setScale(o.dele ? 0.01 : o.escala, o.escala).setAngle(angulo);
    this.seguir(carta, { x: ate.x, y: ate.y, scaleX: 1, scaleY: 1, angle: 0 }, { duration: tempo, ease: lento ? 'Sine.easeInOut' : 'Cubic.easeOut' }, passou);
    return saiuAgora;
  }

  /** A carta que estava de costas na vaza se abre. `agora`: ela acabou de ser revelada. */
  desvirar(c: object, carta: Phaser.GameObjects.Container, agora: boolean) {
    if (agora) this.desviradas.set(c, this.cena.time.now);
    const inicio = this.desviradas.get(c);
    if (inicio === undefined) return;
    const passou = this.cena.time.now - inicio;
    if (passou >= TEMPO_DESVIRAR) return;
    carta.scaleX = 0.01;
    this.seguir(carta, { scaleX: 1 }, { duration: TEMPO_DESVIRAR, ease: 'Back.easeOut' }, passou);
  }

  /** Esta vaza ainda está sendo destacada? `agora`: ela acabou de ser resolvida. */
  destacando(vaza: object, agora: boolean): boolean {
    if (agora && this.vaza?.vaza !== vaza) this.vaza = { vaza, inicio: this.cena.time.now };
    return this.vaza?.vaza === vaza && this.cena.time.now - this.vaza.inicio < TEMPO_VAZA;
  }

  /** Anima algo da vaza em destaque, no ponto em que o destaque está. */
  destacar(alvo: Phaser.GameObjects.GameObject, ate: Mudanca, tempo: Tempo) {
    if (this.vaza) this.seguir(alvo, ate, tempo, this.cena.time.now - this.vaza.inicio);
  }

  private seguir(alvo: Phaser.GameObjects.GameObject, ate: Mudanca, tempo: Tempo, passou: number) {
    if (passou >= (tempo.delay ?? 0) + tempo.duration * (tempo.yoyo ? 2 : 1)) {
      if (!tempo.yoyo) Object.assign(alvo, ate);
      return;
    }
    const t = this.cena.tweens.add({ targets: alvo, ...ate, ...tempo });
    if (passou > 0) t.seek(passou);
  }
}
