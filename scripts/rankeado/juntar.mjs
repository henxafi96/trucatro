// Junta a função do servidor num arquivo só: supabase/functions/jogo/jogo.js.
import { build } from 'rolldown';

await build({
  input: 'supabase/functions/jogo/index.ts',
  platform: 'neutral',
  output: { file: 'supabase/functions/jogo/jogo.js', format: 'esm', minify: true },
});
