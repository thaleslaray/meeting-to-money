// Dublê: só o token "jwt-ana" é um usuário.
export const createClient = () => ({
  auth: {
    getUser: (token: string) =>
      Promise.resolve(token === 'jwt-ana' ? { data: { user: { id: 'ana' } }, error: null } : { data: { user: null }, error: true }),
  },
});
