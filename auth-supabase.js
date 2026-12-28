/* World Bites — adaptador de autenticação Supabase */
(function () {
  'use strict';

  var config = window.WB_AUTH_CONFIG || {};
  if (!config.supabaseUrl || !config.supabaseAnonKey || !window.supabase || typeof window.supabase.createClient !== 'function') return;

  var client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce'
    }
  });

  window.WB_CLOUD = { client: client, configured: true };

  function displayName(user) {
    var metadata = user && user.user_metadata ? user.user_metadata : {};
    return String(metadata.display_name || metadata.name || (user && user.email ? user.email.split('@')[0] : '') || '').trim().slice(0, 40);
  }

  function mapUser(user) {
    if (!user) return null;
    return {
      id: user.id,
      email: user.email || '',
      name: displayName(user),
      provider: (user.app_metadata && user.app_metadata.provider) || 'email'
    };
  }

  function friendlyError(error) {
    var message = String(error && error.message || 'Não foi possível continuar.');
    if (/invalid login credentials/i.test(message)) return new Error('Email ou palavra-passe incorretos.');
    if (/user already registered/i.test(message)) return new Error('Já existe uma conta com este email. Tenta entrar.');
    if (/email not confirmed/i.test(message)) return new Error('Confirma o teu email antes de entrares.');
    if (/password should be at least/i.test(message)) return new Error('A palavra-passe precisa de pelo menos 8 caracteres.');
    if (/should be different|same_password/i.test(message)) return new Error('A palavra-passe nova tem de ser diferente da atual.');
    if (/unable to validate email address/i.test(message)) return new Error('Indica um email válido.');
    if (/rate limit/i.test(message)) return new Error('Demasiadas tentativas. Espera um pouco e tenta outra vez.');
    if (/auth session missing|session.*(missing|expired)/i.test(message)) return new Error('A sessão expirou. Pede um novo email de recuperação e tenta outra vez.');
    return new Error(message);
  }

  function notifyRestore(session) {
    if (session && session.user && typeof window.WB_AUTH_ON_RESTORE === 'function') {
      window.WB_AUTH_ON_RESTORE(mapUser(session.user));
    }
  }

  function restoreSession() {
    client.auth.getSession().then(function (result) {
      if (result && result.data && result.data.session) notifyRestore(result.data.session);
    }).catch(function () {});
  }

  if (window.WB_APP_READY) restoreSession();
  else document.addEventListener('wb:app-ready', restoreSession, { once: true });

  client.auth.onAuthStateChange(function (event, session) {
    if (event === 'SIGNED_OUT' && typeof window.WB_AUTH_ON_SIGNOUT === 'function') {
      window.WB_AUTH_ON_SIGNOUT();
    }
    if (event === 'TOKEN_REFRESHED' && session) notifyRestore(session);
    if (event === 'PASSWORD_RECOVERY' && typeof window.WB_AUTH_ON_RECOVERY === 'function') {
      window.WB_AUTH_ON_RECOVERY(session ? mapUser(session.user) : null);
    }
  });

  window.WB_AUTH_ADAPTER = {
    signInWithEmail: function (options) {
      var mode = options && options.mode === 'login' ? 'login' : 'signup';
      var email = String(options && options.email || '').trim().toLowerCase();
      var password = String(options && options.password || '');
      var name = String(options && options.name || '').trim().slice(0, 40);

      if (mode === 'signup') {
        return client.auth.signUp({
          email: email,
          password: password,
          options: {
            data: {
              display_name: name,
              /* A base de dados recusa criar a conta sem esta aceitação: o
                 registo tem de a trazer já no pedido. */
              terms_accepted: 'true',
              terms_version: '2026-11-20'
            }
          }
        }).then(function (result) {
          if (result.error) throw friendlyError(result.error);
          if (result.data.session) return mapUser(result.data.session.user);
          // Email já registado: o Supabase devolve um utilizador sem identidades
          // para não revelar que a conta existe. Aqui dizemos a verdade.
          var user = result.data.user;
          if (user && Array.isArray(user.identities) && user.identities.length === 0) {
            throw new Error('Já existe uma conta com este email. Tenta entrar.');
          }
          return null;
        });
      }

      return client.auth.signInWithPassword({ email: email, password: password }).then(function (result) {
        if (result.error) throw friendlyError(result.error);
        return mapUser(result.data.user);
      });
    },

    signInWithOAuth: function (provider) {
      return client.auth.signInWithOAuth({
        provider: provider,
        options: { redirectTo: window.location.origin + window.location.pathname }
      }).then(function (result) {
        if (result.error) throw friendlyError(result.error);
        return result;
      });
    },

    /* Pede o email de recuperação. O link volta para o site, onde a pessoa
       escolhe a palavra-passe nova. */
    resetPassword: function (email) {
      var clean = String(email || '').trim().toLowerCase();
      if (!clean) return Promise.reject(new Error('Indica o teu email.'));
      return client.auth.resetPasswordForEmail(clean, {
        redirectTo: window.location.origin + window.location.pathname
      }).then(function (result) {
        if (result.error) throw friendlyError(result.error);
        return true;
      });
    },

    /* Grava a palavra-passe nova depois de o link de recuperação abrir o site. */
    updatePassword: function (password) {
      return client.auth.updateUser({ password: String(password || '') }).then(function (result) {
        if (result.error) throw friendlyError(result.error);
        return mapUser(result.data && result.data.user);
      });
    },

    signOut: function () {
      return client.auth.signOut().then(function (result) {
        if (result.error) throw friendlyError(result.error);
        return result;
      });
    }
  };
})();
