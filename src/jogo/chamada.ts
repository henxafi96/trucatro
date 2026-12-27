import Phaser from 'phaser';
import type { CenaLuta } from './cena-luta';
import { CORES, LARGURA, TOQUE_MIN, abrirPainel, aoGirar, cabecalho, criarBotao, encaixarCamera, texto } from './desenho';
import { avisar } from './paineis';
import { PALETA } from './paleta';
import { naConta } from './servidor';
import { tocar, vibrar } from './som';
import { comToque } from './toque-iphone';

/** Tempo para aceitar. O servidor dá 30 s para os dois chegarem. */
const PRAZO_MS = 25_000;
/** Um toque que já ia para a mesa não pode aceitar nem recusar sem querer. */
const ARMA_MS = 500;
/** O recado de quem saiu da fila fica este tempo por cima da tela. */
const RECADO_MS = 3000;

interface Dados {
  partida: string;
  origem: 'fila' | 'sala';
  /** Cenas que ficaram paradas embaixo do aviso. */
  pausadas: string[];
}

/** "Achamos um adversário!": o aviso por cima de quem passa o tempo enquanto espera na fila. */
export class CenaChamada extends Phaser.Scene {
  private dados!: Dados;
  private desde = 0;
  private painel: Phaser.GameObjects.Container | null = null;
  private contagem: Phaser.GameObjects.Text | null = null;

  constructor() {
    super('chamada');
  }

  init(dados: Dados) {
    this.dados = dados;
    this.desde = Date.now();
  }

  create() {
    // Girou o celular: a tela parada embaixo acompanha; ela se redesenha quando voltar.
    aoGirar(this, () => {
      for (const chave of this.dados.pausadas) if (this.scene.isPaused(chave)) encaixarCamera(this.scene.get(chave));
    });
    const { cont, topo } = abrirPainel(this, 560);
    this.painel = cont;
    const armado = (f: () => void) => () => {
      if (Date.now() - this.desde >= ARMA_MS) f();
    };
    cont.add([
      cabecalho(this, LARGURA / 2, topo + 66, 'Achamos um adversário!', 42, PALETA.tinta),
      texto(this, LARGURA / 2, topo + 142, this.frase(), 25, PALETA.tinta, { align: 'center', wordWrap: { width: 540 } }),
    ]);
    this.contagem = cabecalho(this, LARGURA / 2, topo + 250, '', 80, PALETA.coloradoEscuro);
    cont.add(this.contagem);
    cont.add(comToque(criarBotao(this, LARGURA / 2, topo + 372, 460, 96, 'Ir para a partida', CORES.principal, armado(() => this.aceitar()), ['enter'])));
    cont.add(comToque(criarBotao(this, LARGURA / 2, topo + 486, 460, TOQUE_MIN, 'Agora não', CORES.neutro, armado(() => this.recusar()), [])));
    this.update();
    tocar('chefe');
    vibrar([200, 100, 200]);
  }

  private frase(): string {
    for (const chave of this.dados.pausadas) {
      if (chave === 'torre' || (chave === 'luta' && (this.scene.get(chave) as CenaLuta).naTorre)) return 'Vale elo. A luta da torre fica guardada.';
      if (chave === 'luta' && (this.scene.get(chave) as CenaLuta).noJogoRapido) return 'Vale elo. O jogo contra a máquina para aqui.';
    }
    return 'Vale elo.';
  }

  override update() {
    if (!this.painel) return;
    const resta = PRAZO_MS - (Date.now() - this.desde);
    if (resta <= 0) return this.recusar();
    const s = `${Math.ceil(resta / 1000)} s`;
    if (this.contagem!.text !== s) this.contagem!.setText(s);
  }

  private aceitar() {
    const { partida, origem, pausadas } = this.dados;
    this.painel = null;
    for (const chave of pausadas) this.scene.stop(chave);
    this.scene.start('rapida', { partida, origem });
  }

  /** Sai da partida (ainda não começou: não mexe no elo) e devolve o jogo de onde parou. */
  private recusar() {
    const { partida, origem, pausadas } = this.dados;
    this.painel?.destroy();
    this.painel = null;
    void naConta('desistir', { partida }).catch(() => {});
    for (const chave of pausadas) {
      if (!this.scene.isPaused(chave)) continue;
      const cena = this.scene.get(chave);
      encaixarCamera(cena);
      cena.scene.resume();
      // Redesenha: o celular pode ter girado, e o "na fila" saiu do alto.
      cena.events.emit('tela');
    }
    avisar(this, origem === 'fila' ? 'Você saiu da fila. Seu elo não mudou.' : 'Você fechou a sala. Seu elo não mudou.', undefined, RECADO_MS - 500);
    this.time.delayedCall(RECADO_MS, () => this.scene.stop());
  }
}
