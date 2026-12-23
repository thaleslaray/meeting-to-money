// Prova as regras de acesso das migrations. Saída diferente de 0 = há buraco.
import { load, as } from './banco.mjs';

const db = await load(decodeURIComponent(new URL('../..', import.meta.url).pathname), { quiet: true });
const ANA = '00000000-0000-0000-0000-00000000000a';
const BIA = '00000000-0000-0000-0000-00000000000b';
let falhas = 0;
const check = (nome, ok) => { if (!ok) falhas++; console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome}`); };
const nega = (r) => /row-level security|permission denied|forbidden/.test(r.error ?? '');
await db.query(`insert into auth.users(id, email) values ($1,'ana@example.com'), ($2,'bia@example.com')`, [ANA, BIA]);

for (const [role, sub] of [['anon', null], ['authenticated', ANA]]) {
  check(`${role}: não promove admin`, nega(await as(db, role, sub, `select assign_admin_to_user('ana@example.com')`)));
  check(`${role}: não consome a cota de outro`, nega(await as(db, role, sub, `select check_and_increment_usage('${BIA}')`)));
}
const uso = await as(db, 'authenticated', ANA, `select check_and_increment_usage('${ANA}') r`);
check('usuário consome a própria cota', uso.rows?.[0].r.current === 1);
const zera = await as(db, 'authenticated', ANA, `update usage_limits set diagnostics_count = 0 returning 1`);
check('usuário não zera o contador', nega(zera) || zera.rows?.length === 0);
check('usuário vê o próprio uso', (await as(db, 'authenticated', ANA, `select 1 from usage_limits`)).rows?.length === 1);

for (const [role, sub] of [['anon', null], ['authenticated', ANA]]) {
  check(`${role}: não consome cota de plano`, nega(await as(db, role, sub, `select check_and_increment_plan_usage('${BIA}')`)));
}
const plano = () => as(db, 'service_role', null, `select check_and_increment_plan_usage('${BIA}') r`);
check('servidor cobra um plano', (await plano()).rows?.[0].r.current === 1);
await db.exec(`update usage_limits set work_plans_count = 300 where user_id='${BIA}'`).catch(() => {});
check('plano acima do teto é recusado', (await plano()).rows?.[0].r.allowed === false);

console.log(falhas ? `${falhas} falha(s)` : 'tudo certo');
process.exit(falhas ? 1 : 0);
