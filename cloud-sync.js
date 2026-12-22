/* World Bites — sincronização dos dados da conta com o Supabase */
(function () {
  'use strict';

  var client = window.WB_CLOUD && window.WB_CLOUD.client;
  var timer = null;
  var currentState = null;
  var isEnabled = false;
  var isPushing = false;
  var queued = false;

  function active() { return !!client && isEnabled; }

  function userId() {
    if (!client) return Promise.resolve('');
    return client.auth.getSession().then(function (result) {
      var session = result && result.data && result.data.session;
      return session && session.user ? session.user.id : '';
    }).catch(function () { return ''; });
  }

  function pull() {
    if (!client) return Promise.reject(new Error('Sem ligação ao Supabase.'));
    return userId().then(function (id) {
      if (!id) throw new Error('Sessão indisponível.');
      return Promise.all([
        client.from('profiles').select('display_name,email,favorite_regions,diet_ids').eq('id', id).maybeSingle(),
        client.from('favorites').select('recipe_id').eq('profile_id', id),
        client.from('shopping_list_items').select('recipe_id,label,quantity,is_checked').eq('profile_id', id).order('created_at'),
        client.from('subscriptions').select('plan,status,current_period_end').eq('profile_id', id).order('created_at', { ascending: false }).limit(1)
      ]).then(function (results) {
        if (results[0].error) throw results[0].error;
        if (results[1].error) throw results[1].error;
        if (results[2].error) throw results[2].error;
        if (results[3].error) throw results[3].error;
        return {
          userId: id,
          profile: results[0].data || null,
          favorites: (results[1].data || []).map(function (row) { return row.recipe_id; }),
          shopping: results[2].data || [],
          subscription: (results[3].data || [])[0] || null
        };
      });
    });
  }

  function push(state) {
    if (!active() || !state) return Promise.resolve();
    if (isPushing) { queued = true; return Promise.resolve(); }
    isPushing = true;

    return userId().then(function (id) {
      if (!id) return null;
      var profile = {
        display_name: String(state.name || 'Viajante').slice(0, 40),
        email: String((state.auth && state.auth.email) || state.email || '').slice(0, 160),
        favorite_regions: (state.favoriteRegions || []).slice(0, 20),
        diet_ids: (state.restrictions || []).slice(0, 20)
      };
      var recipeIds = (state.favorites || []).filter(function (recipeId, index, list) {
        return list.indexOf(recipeId) === index;
      });
      var shoppingRows = [];
      (state.shopping || []).forEach(function (group) {
        (group.items || []).forEach(function (item) {
          if (!item || !item.n) return;
          shoppingRows.push({
            profile_id: id,
            recipe_id: group.recipeId || null,
            label: String(item.n).slice(0, 200),
            quantity: String(item.q || '').slice(0, 80),
            is_checked: !!item.checked
          });
        });
      });

      return Promise.all([
        client.from('profiles').update(profile).eq('id', id),
        client.from('favorites').delete().eq('profile_id', id),
        client.from('shopping_list_items').delete().eq('profile_id', id)
      ]).then(function (results) {
        var error = results[0].error || results[1].error || results[2].error;
        if (error) throw error;
        var writes = [];
        if (recipeIds.length) {
          writes.push(client.from('favorites').insert(recipeIds.map(function (recipeId) {
            return { profile_id: id, recipe_id: recipeId };
          })));
        }
        if (shoppingRows.length) {
          writes.push(client.from('shopping_list_items').insert(shoppingRows));
        }
        return Promise.all(writes);
      }).then(function (results) {
        results.forEach(function (result) {
          if (result && result.error) throw result.error;
        });
      });
    }).catch(function (error) {
      if (window.console && console.warn) console.warn('World Bites: sincronização falhou.', error && error.message);
    }).then(function () {
      isPushing = false;
      if (queued) { queued = false; schedule(currentState); }
    });
  }

  function schedule(state) {
    if (!active() || !state) return;
    currentState = state;
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () {
      timer = null;
      push(currentState);
    }, 900);
  }

  function enable() { isEnabled = true; }
  function disable() {
    isEnabled = false;
    queued = false;
    if (timer) clearTimeout(timer);
    timer = null;
  }

  window.WB_SYNC = {
    pull: pull,
    push: push,
    schedule: schedule,
    enable: enable,
    disable: disable,
    enabled: active
  };
})();
