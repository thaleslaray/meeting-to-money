// verify_jwt aceita a chave pública do app; aqui se exige um usuário de verdade.
// `supabase` é um cliente com a chave service_role.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function requireUser(req: Request, supabase: any, cors: Record<string, string>): Promise<Response | null> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data, error } = token ? await supabase.auth.getUser(token) : { data: null, error: true };
  if (!error && data?.user) return null;
  return new Response(JSON.stringify({ error: 'Não autenticado' }), {
    status: 401,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}
