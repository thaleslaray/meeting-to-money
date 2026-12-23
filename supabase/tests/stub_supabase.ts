// Dublê: só o token "jwt-ana" é um usuário. `cota` controla e registra a cobrança.
export const cota = { permitida: true, chamadas: [] as unknown[] };
export const createClient = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const q: any = { select: () => q, eq: () => q, or: () => Promise.resolve({ data: [] }), single: () => Promise.resolve({ data: null }) };
  return {
    auth: {
      getUser: (token: string) =>
        Promise.resolve(token === 'jwt-ana' ? { data: { user: { id: 'ana' } }, error: null } : { data: { user: null }, error: true }),
    },
    from: () => q,
    rpc: (fn: string, args: unknown) => {
      cota.chamadas.push([fn, args]);
      return Promise.resolve({ data: { allowed: cota.permitida, current: 1, limit: 30 }, error: null });
    },
  };
};
