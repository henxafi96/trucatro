// Testa a entrada no versus: cada um põe nome e retrato antes de entrar na sala, e o outro vê os dois.
// Precisa do Playwright. Rode com: node scripts/rede/testar-perfil.cjs [pasta das imagens]
const { spawn } = require('node:child_process');
const { join } = require('node:path');
const { chromium } = require('playwright');
const { PeerServer } = require('peer');

const PORTA_SALAS = 9124;
const PORTA_JOGO = 5198;
const URL = `http://localhost:${PORTA_JOGO}/`;
const PASTA = process.argv[2];
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function ate(oQue, condicao, limite = 20000) {
  for (const fim = Date.now() + limite; Date.now() < fim; await dormir(150)) {
    const v = await condicao().catch(() => null);
    if (v) return v;
  }
  throw new Error(`Não aconteceu: ${oQue}`);
}
const cenaAtiva = (p, cena) => ate(`cena ${cena}`, () => p.evaluate((c) => window.trucatro?.scene.isActive(c), cena));

/** Toca no texto (ou no retrato) que aparece na cena, pela posição dele na tela. */
async function tocar(p, cena, alvo) {
  const [x, y] = await ate(`"${alvo}" na tela`, () =>
    p.evaluate(
      ([cena, alvo]) => {
        const c = window.trucatro.scene.getScene(cena);
        const achar = (lista) => {
          for (const o of [...lista].reverse()) {
            if (o.text === alvo || o.texture?.key === alvo) return o;
            const dentro = o.list && achar(o.list);
            if (dentro) return dentro;
          }
          return null;
        };
        const o = achar(c.children.list);
        if (!o) return null;
        const b = o.getBounds();
        const cam = c.cameras.main;
        const q = window.trucatro.canvas.getBoundingClientRect();
        return [
          q.x + ((b.centerX - cam.worldView.x) * cam.zoom * q.width) / window.trucatro.scale.width,
          q.y + ((b.centerY - cam.worldView.y) * cam.zoom * q.height) / window.trucatro.scale.height,
        ];
      },
      [cena, alvo],
    ),
  );
  await p.mouse.move(x, y);
  await dormir(80);
  await p.mouse.down();
  await dormir(80);
  await p.mouse.up();
  await dormir(350);
}

async function apresentar(p, nome, retrato, botao, imagem) {
  await tocar(p, 'sala', 'Escreva seu nome');
  await p.fill('#nome-do-jogador', nome);
  await p.click('form button');
  await dormir(300);
  if (await p.$('#nome-do-jogador')) throw new Error('O campo do nome continuou aberto.');
  await tocar(p, 'sala', `retrato-${retrato}`);
  if (PASTA) await p.screenshot({ path: join(PASTA, imagem) });
  await tocar(p, 'sala', botao);
}

(async () => {
  PeerServer({ port: PORTA_SALAS, host: '127.0.0.1', path: '/' });
  const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(PORTA_JOGO), '--strictPort'], {
    env: { ...process.env, VITE_SERVIDOR_SALAS: `localhost:${PORTA_SALAS}` },
    stdio: 'ignore',
  });
  let navegador;
  const paginas = [];
  let falhou = false;
  try {
    await ate('o vite subir', () => fetch(URL).then((r) => r.ok));
    navegador = await chromium.launch();
    const nova = async (width, height) => {
      const p = await (await navegador.newContext({ viewport: { width, height }, deviceScaleFactor: 2 })).newPage();
      paginas.push(p);
      // Quem já esteve aqui não vê a pergunta da primeira visita.
      await p.addInitScript(() => localStorage.setItem('trucatro.config.v1', '{}'));
      p.on('pageerror', (e) => ((falhou = true), console.error('Erro na página:', e.message)));
      return p;
    };
    const ana = await nova(390, 844);
    const beto = await nova(844, 390);
    await ana.goto(URL);
    await cenaAtiva(ana, 'inicio');
    await ate('a arte chegar', () => ana.evaluate(() => window.trucatro.registry.get('carregado')));
    await ana.evaluate(() => window.trucatro.scene.getScene('inicio').scene.start('sala'));
    await cenaAtiva(ana, 'sala');
    await tocar(ana, 'sala', 'Criar sala');
    await apresentar(ana, 'Ana', 'prenda', 'Criar sala', 'perfil-em-pe.png');
    const codigo = await ate('o código da sala', () => ana.evaluate(() => { const s = window.trucatro.scene.getScene('sala').sessao?.sala; return s?.estado === 'esperando' && s.codigo; }));

    await beto.goto(`${URL}?sala=${codigo}`);
    await cenaAtiva(beto, 'sala');
    if (await beto.evaluate(() => !!window.trucatro.scene.getScene('sala').sessao)) throw new Error('O visitante entrou sem dizer quem é.');
    await apresentar(beto, 'Beto', 'cavalo', 'Entrar na sala', 'perfil-deitado.png');

    const visto = (p) => ate('a luta começar', () => p.evaluate(() => { const g = window.trucatro.scene; const a = g.isActive('luta') && g.getScene('luta').sessao?.duelo.adversario; return a && `${a.nome}/${a.retrato}`; }));
    const [deAna, deBeto] = [await visto(ana), await visto(beto)];
    if (deAna !== 'Beto/cavalo' || deBeto !== 'Ana/prenda') throw new Error(`Perfis trocados errado: ${deAna}, ${deBeto}`);
    await dormir(1200);
    if (PASTA) await ana.screenshot({ path: join(PASTA, 'perfil-luta.png') });
    console.log('Os dois escolheram nome e retrato, e cada um vê o do outro.');
  } catch (e) {
    falhou = true;
    console.error(e.message);
    if (PASTA) for (const [i, p] of paginas.entries()) await p.screenshot({ path: join(PASTA, `falha-${i + 1}.png`) });
  } finally {
    await navegador?.close();
    vite.kill();
    process.exit(falhou ? 1 : 0);
  }
})();
