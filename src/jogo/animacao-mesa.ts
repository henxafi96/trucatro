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
/** Quanto duram, no total, as animações da vaza que acabou de ser vencida. */
const TEMPO_VAZA = 700;

export class AnimacaoDaMesa {
  private voo: { jogada: object; de: Origem; inicio: number } | null = null;
  private vaza: { vaza: object; inicio: number } | null = null;

  constructor(private readonly cena: Phaser.Scene) {}

  /** A carta sai de onde estava e desliza até a vaza, uma vez só para cada `jogada`. */
  voar(jogada: object, carta: Phaser.GameObjects.Container, de: Origem, ate: Lugar, angulo = 0) {
    const agora = this.cena.time.now;
    if (this.voo?.jogada !== jogada) this.voo = { jogada, de, inicio: agora };
    const passou = agora - this.voo.inicio;
    if (passou >= TEMPO_VOO) return;
    const o = this.voo.de;
    // Quem vem do adversário vira enquanto vem.
    carta.setPosition(o.x, o.y).setScale(o.dele ? 0.01 : o.escala, o.escala).setAngle(angulo);
    this.seguir(carta, { x: ate.x, y: ate.y, scaleX: 1, scaleY: 1, angle: 0 }, { duration: TEMPO_VOO, ease: 'Cubic.easeOut' }, passou);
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
