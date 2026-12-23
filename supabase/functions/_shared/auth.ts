// verify_jwt aceita a chave pública do app; aqui se exige um usuário de verdade.
// `supabase` é um cliente com a chave service_role.
const json = (status: number, body: unknown, cors: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// Devolve o id do usuário do token, ou a resposta de recusa.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function requireUser(req: Request, supabase: any, cors: Record<string, string>): Promise<string | Response> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data, error } = token ? await supabase.auth.getUser(token) : { data: null, error: true };
  return !error && data?.user ? data.user.id : json(401, { error: 'Não autenticado' }, cors);
}

// Cobra a cota antes da chamada de IA. Devolve a recusa, ou null se pode seguir.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function denyOverQuota(supabase: any, fn: string, userId: string, cors: Record<string, string>): Promise<Response | null> {
  const { data, error } = await supabase.rpc(fn, { p_user_id: userId });
  if (error) return json(500, { error: 'Erro ao verificar o limite' }, cors);
  return data?.allowed ? null : json(429, { error: 'Limite mensal atingido', ...data }, cors);
}
