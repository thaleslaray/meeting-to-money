// deno test --no-config --no-lock --node-modules-dir=none --import-map=supabase/tests/import_map.json --allow-env --allow-read --no-check supabase/tests/funcoes_test.ts
import { registrado } from './stub_servidor.ts';
import { cota } from './stub_supabase.ts';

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

const casos = [
  ['analyze-diagnostic', { inputText: 'reunião', sector: 'vendas' }, 'check_and_increment_usage'],
  ['generate-work-plan', { automations: [{ name: 'a', description: 'b', estimatedDays: 1 }] }, 'check_and_increment_plan_usage'],
] as const;

for (const [nome, corpo, funcao] of casos) {
  Deno.test(`${nome} cobra a cota no servidor antes da IA`, async () => {
    for (const k of ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'LOVABLE_API_KEY']) Deno.env.set(k, 'x');
    await import(`../functions/${nome}/index.ts?cota`);
    const original = globalThis.fetch;
    let ia = 0;
    globalThis.fetch = () => (ia++, Promise.resolve(new Response('{}', { status: 500 })));
    const chamar = async () => {
      cota.chamadas.length = 0;
      const res = await registrado.handler!(new Request('http://local', {
        method: 'POST',
        headers: { Authorization: 'Bearer jwt-ana' },
        body: JSON.stringify({ ...corpo, userId: 'outra' }),
      }));
      await res.body?.cancel();
      return res.status;
    };
    try {
      cota.permitida = false;
      const semCota = await chamar();
      if (semCota !== 429 || ia !== 0) throw new Error(`sem cota: ${semCota}, chamadas à IA: ${ia}`);
      cota.permitida = true;
      await chamar();
      const esperado = JSON.stringify([[funcao, { p_user_id: 'ana' }]]);
      if (JSON.stringify(cota.chamadas) !== esperado || ia !== 1) {
        throw new Error(`cobrança: ${JSON.stringify(cota.chamadas)}, IA: ${ia}`);
      }
    } finally {
      globalThis.fetch = original;
    }
  });
}
