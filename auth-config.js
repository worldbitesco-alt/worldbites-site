/* World Bites — configuração de autenticação
 *
 * Este ficheiro é público. Nunca coloques aqui a service_role key nem
 * segredos OAuth. Apenas a URL do projeto e a chave pública.
 */
window.WB_AUTH_CONFIG = {
  supabaseUrl: 'https://usoeyqnntmrjzqftcscx.supabase.co',
  supabaseAnonKey: 'sb_publishable_bV_JM2OeoB6W2iYUZcKpUQ_Tv1SC2zc',
  googleEnabled: false,
  appleEnabled: false,
  stripeEnabled: false,
  stripeCheckoutUrl: 'https://usoeyqnntmrjzqftcscx.supabase.co/functions/v1/stripe/checkout',
  stripePortalUrl: 'https://usoeyqnntmrjzqftcscx.supabase.co/functions/v1/stripe/portal',
  required: false
};

/* O adaptador concreto é definido em auth-supabase.js, carregado antes de app.js. */
window.WB_AUTH_ADAPTER = window.WB_AUTH_ADAPTER || null;
