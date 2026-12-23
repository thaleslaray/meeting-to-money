// deno test --no-config --no-lock --node-modules-dir=none --import-map=supabase/tests/import_map.json --allow-env --allow-read --no-check supabase/tests/funcoes_test.ts
import { registrado } from './stub_servidor.ts';

const chamar = (token: string) =>
  registrado.handler!(new Request('http://local', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: '{}' }));

for (const nome of ['analyze-diagnostic', 'generate-work-plan']) {
  Deno.test(`${nome} exige usuário`, async () => {
    Deno.env.set('SUPABASE_URL', 'http://local');
    Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'x');
    await import(`../functions/${nome}/index.ts`);
    const publica = await chamar('chave-publica');
    await publica.body?.cancel();
    if (publica.status !== 401) throw new Error(`chave pública recebeu ${publica.status}`);
    // Com usuário a função segue (e recusa o corpo vazio).
    const logada = await chamar('jwt-ana');
    await logada.body?.cancel();
    if (logada.status === 401) throw new Error('usuário logado foi recusado');
  });
}
