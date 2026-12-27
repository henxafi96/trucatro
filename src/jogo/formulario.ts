import type Phaser from 'phaser';
import { PALETA } from './paleta';
import { registrarPainel } from './teclado';

export interface CampoDeTexto {
  id: string;
  rotulo: string;
  maximo: number;
  /** Várias linhas. */
  grande?: boolean;
  valor?: string;
  dica?: string;
  /** Abre o teclado de números. */
  numeros?: boolean;
}

let fecharAberto: (() => void) | null = null;

/** Tira o formulário da frente como o "Voltar" faria: algo mais urgente apareceu. */
export function fecharFormulario(): void {
  fecharAberto?.();
}

/**
 * Formulário do navegador por cima do jogo: o teclado do celular só abre com um campo de verdade.
 * `aoEnviar` devolve o recado de erro, ou nada se deu certo (aí ele fecha).
 */
export function abrirFormulario(
  cena: Phaser.Scene,
  o: { titulo: string; aviso?: string; campos: CampoDeTexto[]; botao: string },
  aoEnviar: (valores: Record<string, string>) => Promise<string | void>,
  aoFechar: () => void,
): void {
  if (document.getElementById('formulario')) return;
  const letra = (peso: number, px: number) => `${peso} ${px}px Bitter,Georgia,serif`;
  const f = document.createElement('form');
  f.id = 'formulario';
  f.style.cssText = `position:fixed;inset:0;z-index:10;overflow-y:auto;background:${PALETA.tinta};touch-action:auto;padding:calc(max(env(safe-area-inset-top), var(--folga-topo, 0px)) + 20px) 16px 20px;box-sizing:border-box`;
  const caixa = document.createElement('div');
  caixa.style.cssText = `max-width:520px;margin:0 auto;background:${PALETA.papel};border:4px solid ${PALETA.tinta};outline:2px solid ${PALETA.papel};padding:18px;box-sizing:border-box;color:${PALETA.tinta}`;
  const titulo = document.createElement('h1');
  titulo.textContent = o.titulo;
  titulo.style.cssText = `font:${letra(900, 28)};margin:0 0 10px;text-align:center`;
  caixa.append(titulo);
  if (o.aviso) {
    const p = document.createElement('p');
    p.textContent = o.aviso;
    p.style.cssText = `font:${letra(600, 16)};margin:0 0 14px;line-height:1.35`;
    caixa.append(p);
  }
  const campos = o.campos.map((c) => {
    const rotulo = document.createElement('label');
    rotulo.textContent = c.rotulo;
    rotulo.htmlFor = `campo-${c.id}`;
    rotulo.style.cssText = `display:block;font:${letra(800, 17)};margin:0 0 6px`;
    const campo = document.createElement(c.grande ? 'textarea' : 'input');
    campo.id = `campo-${c.id}`;
    campo.maxLength = c.maximo;
    campo.value = c.valor ?? '';
    campo.placeholder = c.dica ?? '';
    campo.autocomplete = 'off';
    if (c.numeros) campo.inputMode = 'numeric';
    // Menos de 16 px faz o iPhone dar zoom na página.
    campo.style.cssText = `display:block;width:100%;box-sizing:border-box;font:${letra(600, 18)};padding:10px;margin:0 0 14px;border-radius:0;border:3px solid ${PALETA.tinta};background:${PALETA.papel};color:${PALETA.tinta};user-select:text;-webkit-user-select:text;resize:none${c.grande ? ';height:130px' : ''}`;
    caixa.append(rotulo, campo);
    return campo;
  });
  const erro = document.createElement('p');
  erro.setAttribute('role', 'alert');
  erro.style.cssText = `font:${letra(800, 16)};color:${PALETA.coloradoEscuro};margin:0 0 12px;min-height:20px`;
  const linha = document.createElement('div');
  linha.style.cssText = 'display:flex;gap:12px';
  const botao = (texto: string, tipo: 'button' | 'submit', fundo: string) => {
    const b = document.createElement('button');
    b.type = tipo;
    b.textContent = texto;
    b.style.cssText = `flex:1;font:${letra(800, 20)};padding:13px 6px;border-radius:0;border:0;background:${fundo};color:${PALETA.papel}`;
    return b;
  };
  const voltar = botao('Voltar', 'button', PALETA.tinta);
  const ok = botao(o.botao, 'submit', PALETA.colorado);
  linha.append(voltar, ok);
  caixa.append(erro, linha);
  f.append(caixa);

  // O Phaser ouve a janela inteira: sem isto, o toque aqui também vale para o que está embaixo.
  cena.input.enabled = false;
  // Conta como painel aberto: o jogo não se atualiza sozinho no meio da escrita.
  const marca = cena.add.container(0, 0);
  registrarPainel(marca);
  const fechar = () => {
    f.remove();
    marca.destroy();
    cena.input.enabled = true;
    aoFechar();
  };
  fecharAberto = fechar;
  marca.once('destroy', () => {
    f.remove();
    fecharAberto = null;
  });
  voltar.addEventListener('click', fechar);
  f.addEventListener('keydown', (e) => e.stopPropagation());
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    ok.disabled = true;
    ok.textContent = 'Um momento...';
    erro.textContent = '';
    void aoEnviar(Object.fromEntries(o.campos.map((c, i) => [c.id, campos[i]!.value]))).then((msg) => {
      if (!msg) return fechar();
      erro.textContent = msg;
      ok.disabled = false;
      ok.textContent = o.botao;
    });
  });
  document.body.append(f);
  campos[0]?.focus();
}
