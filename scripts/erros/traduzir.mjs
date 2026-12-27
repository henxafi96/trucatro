// Diz em que arquivo e linha do código aconteceu um erro da tabela `erros`.
// 1. Volte ao commit da versão do erro (o fim de "2026-12-27-4093a23") numa cópia à parte:
//      git worktree add /tmp/versao 4093a23 && cd /tmp/versao && npm ci
// 2. npx vite build --sourcemap --outDir /tmp/mapas
// 3. node scripts/erros/traduzir.mjs /tmp/mapas "<pilha>"
import { existsSync, readFileSync } from 'node:fs';
import { SourceMap } from 'node:module';
import { join } from 'node:path';

const [pasta, pilha] = process.argv.slice(2);
const mapas = new Map();
for (const linha of pilha.split('\n')) {
  const m = /([\w.-]+\.js):(\d+):(\d+)/.exec(linha);
  const caminho = m && join(pasta, 'assets', `${m[1]}.map`);
  if (!m || !existsSync(caminho)) {
    console.log(linha);
    continue;
  }
  if (!mapas.has(caminho)) mapas.set(caminho, new SourceMap(JSON.parse(readFileSync(caminho, 'utf8'))));
  const e = mapas.get(caminho).findEntry(Number(m[2]) - 1, Number(m[3]) - 1);
  console.log(`${linha.trim()}  →  ${e.originalSource?.replace(/^(\.\.\/)+/, '')}:${e.originalLine + 1}`);
}
