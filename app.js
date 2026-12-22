/* World Bites — lógica da aplicação */
(function () {
  'use strict';

  var DATA = window.WB_DATA;
  var countries = DATA.countries;
  var regions = DATA.regions || [];
  var mealTypes = DATA.mealTypes || [];
  var restrictions = DATA.restrictions;
  var recipes = DATA.recipes;
  var recipeVersions = DATA.recipeVersions || [];

  /* Receitas virais no TikTok: etiqueta no cartão, no detalhe e na pesquisa. */
  var VIRAL_TIKTOK = ['baked-feta-pasta', 'bao-de-porco', 'birria-tacos', 'cheesecake', 'cloud-bread', 'dalgona-coffee', 'penne-alla-vodka', 'salada-pepino-esmagado', 'smash-burger'];
  recipes.forEach(function (recipe) {
    if (VIRAL_TIKTOK.indexOf(recipe.id) !== -1) recipe.viral = 'TikTok';
  });
  var nutritionRows = DATA.nutrition || [];

  var countryById = {};
  countries.forEach(function (c) { countryById[c.id] = c; });
  var regionById = {};
  regions.forEach(function (r) { regionById[r.id] = r; });

  /* O catálogo da nuvem não traz a zona de cada receita; derivamos do país para
     as páginas de zona e os filtros por zona funcionarem. */
  recipes.forEach(function (recipe) {
    if (!recipe.regionId) {
      var recipeCountry = countryById[recipe.country];
      if (recipeCountry) recipe.regionId = recipeCountry.regionId;
    }
  });

  /* Zona extra de navegação: virais do TikTok. Não é um país nem uma zona geográfica. */
  var TIKTOK_ZONE = {
    id: 'tiktok',
    name: 'Virais do TikTok',
    emoji: '🎵',
    description: 'Pratos que ficaram virais no TikTok, de várias cozinhas do mundo.',
    countryIds: [],
    isTikTok: true
  };
  var browseZones = regions.concat([TIKTOK_ZONE]);

  function zoneById(id) {
    if (!id) return null;
    if (id === TIKTOK_ZONE.id) return TIKTOK_ZONE;
    return regionById[id] || null;
  }

  function inZone(recipe, zone) {
    if (!zone) return true;
    if (zone.isTikTok) return !!recipe.viral;
    return recipe.regionId === zone.id;
  }
  var mealTypeById = {};
  mealTypes.forEach(function (m) { mealTypeById[m.id] = m; });
  var restrictionById = {};
  restrictions.forEach(function (r) { restrictionById[r.id] = r; });
  var recipeById = {};
  recipes.forEach(function (r) { recipeById[r.id] = r; });
  /* Submissão: a pessoa escolhe a zona do mundo e depois o país do catálogo.
     É do catálogo que sai a receita publicada, por isso os dois andam juntos. */
  var submissionZones = regions.map(function (region) {
    return { id: region.id, name: region.name, emoji: region.emoji || '🌍' };
  }).concat([{ id: 'tiktok', name: 'Virais do TikTok', emoji: '🎵' }]);
  var submissionZoneById = {};
  submissionZones.forEach(function (zone) { submissionZoneById[zone.id] = zone; });
  var submissionCountries = countries.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'pt'); });
  var submissionCountryById = {};
  submissionCountries.forEach(function (item) { submissionCountryById[item.id] = item; });
  var DEFAULT_SUBMISSION_ZONE = (countryById.pt && countryById.pt.regionId) || submissionZones[0].id;
  function submissionCountriesForZone(zoneId) {
    if (!zoneId || zoneId === 'tiktok') return submissionCountries;
    var list = submissionCountries.filter(function (country) { return country.regionId === zoneId; });
    return list.length ? list : submissionCountries;
  }
  var versionById = {};
  recipeVersions.forEach(function (v) { versionById[v.id] = v; });
  var nutritionById = {};
  nutritionRows.forEach(function (row) { nutritionById[row.recipeId] = row; });

  var FEATURED = ['bacalhau-natas', 'pastel-nata', 'carbonara', 'ramen', 'tacos', 'curry-frango', 'schnitzel', 'pao-queijo'];
  var POPULAR = ['carbonara', 'paella', 'sushi', 'tacos', 'ramen', 'pad-thai', 'feijoada', 'pastel-nata', 'curry-frango', 'fish-chips'];
  var STORE = 'worldbites.v2';
  var AD_SECONDS = 5;
  var INTERSTITIAL_EVERY = 3;
  /* Todas as receitas e filtros são gratuitos; a app é financiada por anúncios. */
  var ADS_ENABLED = true;
  var AUTH_CONFIG = window.WB_AUTH_CONFIG || {};
  /* Versão dos termos aceites no registo. Atualizar quando os documentos mudarem. */
  var TERMS_VERSION = '2026-11-20';
  var TERMS_FLAG = 'worldbites.terms.pending';
  var authGateMode = 'signup';
  var authGateBusy = false;
  var recoveryBusy = false;
  var DAYS = [
    { id: 'seg', short: 'Seg', long: 'segunda-feira' },
    { id: 'ter', short: 'Ter', long: 'terça-feira' },
    { id: 'qua', short: 'Qua', long: 'quarta-feira' },
    { id: 'qui', short: 'Qui', long: 'quinta-feira' },
    { id: 'sex', short: 'Sex', long: 'sexta-feira' },
    { id: 'sab', short: 'Sáb', long: 'sábado' },
    { id: 'dom', short: 'Dom', long: 'domingo' }
  ];
  var DEFAULT_STATE = {
    onboarded: false,
    name: 'Viajante',
    email: '',
    avatar: '',
    restrictions: [],
    favoriteRegions: [],
    favorites: [],
    shopping: [],
    mealPlan: {},
    substitutions: {},
    recipeDiets: {},
    adaptations: [],
    submissions: [],
    recipeOpenCount: 0,
    pendingInterstitial: false,
    seenRecipes: [],
    substitutionIdeas: [],
    accountCreated: false,
    auth: { signedIn: false, provider: '', email: '', name: '', userId: '', isAdmin: false }
  };


  var state = loadState();
  var ui = { tab: 'home', exploreTags: [], countryOpen: null, regionOpen: null, searchQuery: '', detailServings: null, swapOpen: null, adOverlay: null, adRewardRecipe: null };
  var detailId = null;
  var submissionImage = '';
  var lastFocus = null;
  var adTimer = null;
  var adSeconds = 0;
  var adBannerVisible = false;
  var obStep = 1;
  var obSelected = [];
  var obRegions = [];
  var obAuthMode = 'signup';
  var toastTimer = null;
  var adminQueue = { loaded: false, loading: false, publishing: false, submissions: [], suggestions: [], approved: [], reports: [], error: '' };

  function normalizeTikTok(value) {
    var raw = String(value || '').trim();
    if (!raw) return '';
    if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
    try {
      var url = new URL(raw);
      if (!/^(https?:)$/i.test(url.protocol)) return '';
      if (!/(^|\.)tiktok\.com$/i.test(url.hostname)) return '';
      return url.toString().slice(0, 240);
    } catch (error) {
      return '';
    }
  }

  /* ---------- estado ---------- */
  function loadState() {
    var base = Object.assign({}, DEFAULT_STATE);
    base.auth = Object.assign({}, DEFAULT_STATE.auth);
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return base;
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed.restrictions)) {
        base.restrictions = parsed.restrictions.filter(function (id) { return restrictionById[id]; });
      }
      if (Array.isArray(parsed.favoriteRegions)) {
        base.favoriteRegions = parsed.favoriteRegions.filter(function (id) { return regionById[id]; });
      } else if (Array.isArray(parsed.favoriteCountries)) {
        parsed.favoriteCountries.forEach(function (countryId) {
          var country = countryById[countryId];
          if (country && country.regionId && base.favoriteRegions.indexOf(country.regionId) === -1) base.favoriteRegions.push(country.regionId);
        });
      }
      if (Array.isArray(parsed.favorites)) {
        base.favorites = parsed.favorites.filter(function (id) { return recipeById[id]; });
      }
      if (Array.isArray(parsed.shopping)) {
        base.shopping = parsed.shopping
          .filter(function (g) { return g && recipeById[g.recipeId]; })
          .map(function (g) {
            var recipe = recipeById[g.recipeId];
            return {
              recipeId: g.recipeId,
              servings: Math.max(1, Math.min(12, Number(g.servings) || recipe.servings)),
              items: (g.items || [])
                .filter(function (it) { return it && it.n; })
                .map(function (it) {
                  var q = it.q || '';
                  return { q: q, baseQ: typeof it.baseQ === 'string' ? it.baseQ : q, n: it.n, checked: !!it.checked };
                })
            };
          });
      }
      if (typeof parsed.name === 'string' && parsed.name.trim()) base.name = parsed.name.trim().slice(0, 24);
      if (typeof parsed.email === 'string') base.email = parsed.email.trim().slice(0, 120);
      if (typeof parsed.avatar === 'string' && /^data:image\/(jpeg|png|webp);base64,/i.test(parsed.avatar)) base.avatar = parsed.avatar;
      if (typeof parsed.recipeOpenCount === 'number' && parsed.recipeOpenCount >= 0) {
        base.recipeOpenCount = Math.floor(parsed.recipeOpenCount);
      }
      base.pendingInterstitial = false;
      if (parsed.mealPlan && typeof parsed.mealPlan === 'object') {
        var loadedPlan = {};
        DAYS.forEach(function (day) {
          if (recipeById[parsed.mealPlan[day.id]]) loadedPlan[day.id] = parsed.mealPlan[day.id];
        });
        base.mealPlan = loadedPlan;
      }
      if (Array.isArray(parsed.adaptations)) {
        base.adaptations = parsed.adaptations.filter(function (item) {
          return item && typeof item.id === 'string' && recipeById[item.recipeId] && item.changes && typeof item.changes === 'object' && typeof item.createdAt === 'number';
        });
      }
      if (Array.isArray(parsed.submissions)) {
        base.submissions = parsed.submissions.filter(function (item) {
          return item && typeof item.id === 'string' && typeof item.title === 'string' && item.title.trim();
        }).map(function (item) {
          return Object.assign({}, item, {
            image: typeof item.image === 'string' && /^data:image\/(jpeg|png|webp);base64,/i.test(item.image) ? item.image : '',
            countryName: typeof item.countryName === 'string' ? item.countryName.slice(0, 80) : (countryById[item.country] || {}).name || '',
            tiktok: typeof item.tiktok === 'string' ? normalizeTikTok(item.tiktok) : '',
            chefName: typeof item.chefName === 'string' ? item.chefName.trim().slice(0, 40) : '',
            showName: !!item.showName
          });
        }).slice(0, 20);
      }
      if (parsed.substitutions && typeof parsed.substitutions === 'object') {
        var loadedSubs = {};
        Object.keys(parsed.substitutions).forEach(function (recipeId) {
          var recipe = recipeById[recipeId];
          var source = parsed.substitutions[recipeId];
          if (!recipe || !source || typeof source !== 'object') return;
          var items = {};
          Object.keys(source).forEach(function (index) {
            var value = source[index];
            if (!recipe.ingredients[Number(index)] || !value || typeof value.n !== 'string' || !value.n.trim()) return;
            items[index] = {
              n: value.n.trim().slice(0, 120),
              q: typeof value.q === 'string' ? value.q.slice(0, 40) : '',
              note: typeof value.note === 'string' ? value.note.slice(0, 180) : ''
            };
          });
          if (Object.keys(items).length) loadedSubs[recipeId] = items;
        });
        base.substitutions = loadedSubs;
      }
      if (parsed.recipeDiets && typeof parsed.recipeDiets === 'object') {
        var loadedDiets = {};
        Object.keys(parsed.recipeDiets).forEach(function (recipeId) {
          if (!recipeById[recipeId] || !Array.isArray(parsed.recipeDiets[recipeId])) return;
          var ids = parsed.recipeDiets[recipeId].filter(function (id) { return restrictionById[id]; });
          if (ids.length) loadedDiets[recipeId] = ids;
        });
        base.recipeDiets = loadedDiets;
      }
      if (Array.isArray(parsed.seenRecipes)) {
        base.seenRecipes = parsed.seenRecipes.filter(function (id) { return recipeById[id]; }).slice(-120);
      }
      if (Array.isArray(parsed.substitutionIdeas)) {
        base.substitutionIdeas = parsed.substitutionIdeas.filter(function (item) {
          return item && typeof item.id === 'string' && recipeById[item.recipeId] && restrictionById[item.dietId] &&
            typeof item.ingredient === 'string' && item.ingredient.trim() &&
            typeof item.suggestion === 'string' && item.suggestion.trim();
        }).map(function (item) {
          return {
            id: item.id,
            recipeId: item.recipeId,
            dietId: item.dietId,
            ingredient: item.ingredient.trim().slice(0, 80),
            suggestion: item.suggestion.trim().slice(0, 80),
            note: typeof item.note === 'string' ? item.note.trim().slice(0, 140) : '',
            status: item.status === 'pending' ? 'pending' : 'draft',
            createdAt: Number(item.createdAt) || Date.now()
          };
        }).slice(-60);
      }
      if (parsed.auth && typeof parsed.auth === 'object') {
        var provider = ['google', 'apple', 'email'].indexOf(parsed.auth.provider) !== -1 ? parsed.auth.provider : '';
        base.auth = {
          signedIn: !!parsed.auth.signedIn && !!provider,
          provider: provider,
          email: typeof parsed.auth.email === 'string' ? parsed.auth.email.trim().slice(0, 120) : '',
          name: typeof parsed.auth.name === 'string' ? parsed.auth.name.trim().slice(0, 40) : '',
          userId: typeof parsed.auth.userId === 'string' ? parsed.auth.userId.slice(0, 80) : ''
        };
      }
      base.accountCreated = !!parsed.accountCreated || base.auth.signedIn;
      base.onboarded = !!parsed.onboarded;
    } catch (error) {
      return Object.assign({}, DEFAULT_STATE);
    }
    return base;
  }

  function saveState() {
    try {
      localStorage.setItem(STORE, JSON.stringify({
        onboarded: state.onboarded,
        name: state.name,
        email: state.email,
        avatar: state.avatar,
        restrictions: state.restrictions,
        favoriteRegions: state.favoriteRegions,
        favorites: state.favorites,
        shopping: state.shopping,
        mealPlan: state.mealPlan,
        substitutions: state.substitutions,
        recipeDiets: state.recipeDiets,
        adaptations: state.adaptations,
        submissions: state.submissions,
        seenRecipes: state.seenRecipes,
        substitutionIdeas: state.substitutionIdeas,
        recipeOpenCount: state.recipeOpenCount,
        pendingInterstitial: state.pendingInterstitial,
        accountCreated: state.accountCreated,
        auth: state.auth
      }));
    } catch (error) { /* armazenamento pode estar indisponível */ }
    if (window.WB_SYNC && window.WB_SYNC.enabled()) window.WB_SYNC.schedule(state);
  }

  /* ---------- conta na cloud ---------- */
  function applyCloudUserData(data) {
    if (!data) return;
    var profile = data.profile || {};
    if (profile.display_name && String(profile.display_name).trim()) {
      state.name = String(profile.display_name).trim().slice(0, 24);
      if (state.auth) state.auth.name = state.name;
    }
    if (Array.isArray(profile.diet_ids) && profile.diet_ids.length) {
      state.restrictions = profile.diet_ids.filter(function (id) { return restrictionById[id]; });
    }
    if (Array.isArray(profile.favorite_regions)) {
      profile.favorite_regions.forEach(function (id) {
        if (regionById[id] && state.favoriteRegions.indexOf(id) === -1) state.favoriteRegions.push(id);
      });
    }
    (data.favorites || []).forEach(function (id) {
      if (recipeById[id] && state.favorites.indexOf(id) === -1) state.favorites.push(id);
    });
    /* Nesta fase tudo é gratuito; a subscrição fica para mais tarde. */
    if (data.shopping && data.shopping.length) {
      var groups = {};
      data.shopping.forEach(function (row) {
        var recipe = recipeById[row.recipe_id];
        if (!recipe) return;
        if (!groups[row.recipe_id]) groups[row.recipe_id] = { recipeId: row.recipe_id, servings: recipe.servings, items: [] };
        groups[row.recipe_id].items.push({
          q: row.quantity || '',
          baseQ: row.quantity || '',
          n: row.label || '',
          checked: !!row.is_checked
        });
      });
      var cloudGroups = Object.keys(groups).map(function (id) { return groups[id]; });
      if (cloudGroups.length) state.shopping = cloudGroups;
    }
    state.accountCreated = true;
  }

  function pullCloudUserData() {
    if (!window.WB_SYNC) return;
    window.WB_SYNC.disable();
    var attempt = function (retry) {
      window.WB_SYNC.pull().then(function (data) {
        if (!data.profile && retry) {
          setTimeout(function () { attempt(false); }, 700);
          return;
        }
        applyCloudUserData(data);
        window.WB_SYNC.enable();
        saveState();
        renderAll();
      }).catch(function (error) {
        if (window.console && console.warn) console.warn('World Bites: não foi possível carregar os dados da conta.', error && error.message);
      });
    };
    attempt(true);
  }

  function accessToken() {
    if (!window.WB_CLOUD || !window.WB_CLOUD.client) return Promise.reject(new Error('Conta indisponível.'));
    return window.WB_CLOUD.client.auth.getSession().then(function (result) {
      var session = result && result.data && result.data.session;
      if (!session || !session.access_token) throw new Error('Inicia sessão para continuares.');
      return session.access_token;
    });
  }

  /* ---------- utilitários ---------- */
  function $(selector, root) { return (root || document).querySelector(selector); }
  function $$(selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function norm(value) {
    return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  function plural(n, one, many) { return n === 1 ? one : many; }

  function isExclusive(recipe) {
    return !!recipe && recipe.isExclusive !== false;
  }

  function regionFor(recipe) {
    if (!recipe) return null;
    return regionById[recipe.regionId] || regionById[(countryById[recipe.country] || {}).regionId] || null;
  }

  function isAdvancedDiet(dietId) {
    return !!(restrictionById[dietId] && restrictionById[dietId].tier === 'advanced');
  }

  function canUseDiet(dietId) {
    return !!restrictionById[dietId];
  }

  function adaptationsFor(recipeId) {
    return state.adaptations.filter(function (item) { return item.recipeId === recipeId; });
  }

  function nutritionFor(recipe) {
    return nutritionById[recipe.id] || {
      recipeId: recipe.id,
      calories: recipe.calories,
      servingGrams: 0,
      carbs: 0,
      protein: 0,
      fat: 0,
      fiber: 0,
      sugar: 0,
      sodium: 0,
      estimated: true,
      source: 'Estimativa World Bites'
    };
  }

  function clampServings(value, fallback) {
    var n = Math.floor(Number(value) || Number(fallback) || 1);
    return Math.max(1, Math.min(12, n));
  }

  function currentServings(recipe) {
    return clampServings(ui.detailServings, recipe.servings);
  }

  function formatQuantity(value) {
    if (!isFinite(value)) return '';
    if (value >= 100) return String(Math.round(value));
    if (value >= 10) return String(Math.round(value * 2) / 2).replace('.', ',');
    return String(Math.round(value * 10) / 10).replace('.', ',');
  }

  function scaleQuantity(q, factor) {
    var text = String(q == null ? '' : q).trim();
    if (!text || factor === 1 || !/[\d½¼¾⅓⅔]/.test(text)) return text;
    var fractions = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
    return text.replace(/([½¼¾⅓⅔]|\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+))?/g, function (match, number, denominator) {
      var value = fractions[number] != null ? fractions[number] : Number(String(number).replace(',', '.'));
      if (denominator) value = value / Number(denominator);
      return formatQuantity(value * factor);
    });
  }

  function effectiveIngredient(recipe, index) {
    var original = recipe.ingredients[index];
    var override = state.substitutions[recipe.id] && state.substitutions[recipe.id][index];
    if (!override) return { q: original.q, n: original.n, note: '', substituted: false };
    return { q: override.q || original.q, n: override.n, note: override.note || '', substituted: true };
  }

  function timeLabel(minutes) {
    if (minutes < 60) return minutes + ' min';
    var h = Math.floor(minutes / 60);
    var m = minutes % 60;
    return h + ' h' + (m ? ' ' + m + ' min' : '');
  }

  function initials(name) {
    var clean = String(name || '').trim();
    if (!clean) return 'WB';
    return clean.split(/\s+/).slice(0, 2).map(function (word) { return word.charAt(0); }).join('').toUpperCase();
  }

  function firstName() {
    return String(state.name || 'Viajante').trim().split(/\s+/)[0] || 'Viajante';
  }

  function activeDietIds(recipe) {
    return state.recipeDiets[recipe.id] || [];
  }

  function isRecipeAdapted(recipe) {
    return !!(activeDietIds(recipe).length || (state.substitutions[recipe.id] && Object.keys(state.substitutions[recipe.id]).length));
  }

  function recipeTagIds(recipe) {
    var ids = recipe.tags.slice();
    activeDietIds(recipe).forEach(function (id) {
      if (ids.indexOf(id) === -1) ids.push(id);
    });
    return ids;
  }

  function isCompatible(recipe) {
    var tags = recipeTagIds(recipe);
    return state.restrictions.every(function (tag) { return tags.indexOf(tag) !== -1; });
  }

  function matchingRecipes() {
    return recipes.filter(isCompatible);
  }

  function countForRestrictions(selected) {
    return recipes.filter(function (recipe) {
      return selected.every(function (tag) { return recipe.tags.indexOf(tag) !== -1; });
    }).length;
  }

  function uniqueById(list) {
    var seen = {};
    return list.filter(function (recipe) {
      if (!recipe || seen[recipe.id]) return false;
      seen[recipe.id] = true;
      return true;
    });
  }

  function flagImg(country, className) {
    return '<img class="' + (className || 'flag-img') + '" src="assets/flags/' + country.id + '.png" alt="" width="22" height="16" loading="lazy">';
  }

  function orderedTags(recipe) {
    var selected = state.restrictions;
    return recipeTagIds(recipe).sort(function (a, b) {
      var sa = selected.indexOf(a) !== -1 ? 1 : 0;
      var sb = selected.indexOf(b) !== -1 ? 1 : 0;
      return sb - sa;
    });
  }

  function tagPill(tagId) {
    var tag = restrictionById[tagId];
    if (!tag) return '';
    return '<span class="tag" data-tag="' + tag.id + '">' + esc(tag.label) + '</span>';
  }

  function difficultyClass(difficulty) {
    if (difficulty === 'Fácil') return 'is-easy';
    if (difficulty === 'Difícil') return 'is-hard';
    return 'is-medium';
  }

  function restrictionCard(item, active, attribute) {
    return '<button type="button" class="restriction-card ' + (active ? 'is-on' : '') + '" ' + attribute + '="' + item.id + '" aria-pressed="' + !!active + '">' +
      '<span class="r-emoji" aria-hidden="true">' + item.emoji + '</span>' +
      '<span class="r-label">' + esc(item.label) + '</span>' +
      '<span class="r-note">' + esc(item.note) + '</span>' +
      '<span class="r-check" aria-hidden="true">' + ICON.check + '</span>' +
      '</button>';
  }

  function regionChoiceCard(item, active) {
    return '<button type="button" class="restriction-card restriction-card--country ' + (active ? 'is-on' : '') + '" data-ob-region="' + item.id + '" aria-pressed="' + !!active + '">' +
      '<span class="r-emoji" aria-hidden="true">' + item.emoji + '</span>' +
      '<span class="r-label">' + esc(item.name) + '</span>' +
      '<span class="r-note">Receitas da zona</span>' +
      '<span class="r-check" aria-hidden="true">' + ICON.check + '</span>' +
      '</button>';
  }

  function emptyState(options) {
    return '<div class="empty">' +
      '<div class="empty-emoji" aria-hidden="true">' + options.emoji + '</div>' +
      '<h3>' + esc(options.title) + '</h3>' +
      '<p>' + esc(options.text) + '</p>' +
      (options.action || '') +
      '</div>';
  }

  var ICON = {
    tiktok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4v10.2a3.3 3.3 0 1 1-3-3.3"/><path d="M14 4c.4 2.3 1.9 3.8 4.2 4"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    plate: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11h16"/><path d="M12 11a8 8 0 0 1 8 8H4a8 8 0 0 1 8-8Z"/><path d="M9 7c0-1.6 1-2 1.5-3M14 7c0-1.6 1-2 1.5-3"/></svg>',
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 1 0-7.8 7.8l8.9 8.9 8.8-8.9a5.5 5.5 0 0 0 0-7.8Z"/></svg>',
    arrowLeft: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7"/></svg>',
    bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16l-1.4 9.5a2 2 0 0 1-2 1.5H7.4a2 2 0 0 1-2-1.5L4 9Z"/><path d="M8.5 9 11 4M15.5 9 13 4"/></svg>',
    monogram: '<img src="assets/logo-monogram.svg" alt="" width="30" height="30">'
  };

  var SUBSTITUTION_RULES = [
    { test: /caldo de peixe/i, options: [
      { n: 'água com açafrão, louro e alga', q: '1 l', note: 'Ferve a água com uma pitada de açafrão, uma folha de louro e uma tira de alga. Ajusta o sal no fim.' },
      { n: 'caldo de legumes com açafrão', q: '1 l', note: 'Mais neutro; junta açafrão e uma tira de alga para dar sabor marinho.' }
    ] },
    { test: /molho de peixe/i, options: [
      { n: 'molho de coco amino com limão', q: '3 col. sopa', note: 'Sem peixe e sem soja. Junta sumo de limão e prova antes de servir.' },
      { n: 'caldo de legumes com limão', q: '3 col. sopa', note: 'Mais suave; ajusta o sal e o ácido no fim.' }
    ] },
    { test: /caldo de frango/i, options: [
      { n: 'caldo de legumes', note: 'Mantém o corpo do caldo; confirma o rótulo.' },
      { n: 'água com louro e pimenta', note: 'Junta mais especiarias porque perdes o sabor da carne.' }
    ] },
    { test: /caldo de legumes/i, options: [
      { n: 'água com ervas aromáticas', note: 'Junta louro, pimenta e uma cenoura para compensar.' },
      { n: 'caldo de cogumelos', note: 'Mais profundo; confirma o rótulo.' }
    ] },
    { test: /leite de coco/i, options: [
      { n: 'natas de coco', note: 'Mantém a cremosidade; confirma se não tem leite.' },
      { n: 'bebida de aveia', note: 'Fica mais líquido; usa menos quantidade.' }
    ] },
    { test: /natas/i, options: [
      { n: 'natas de coco', note: 'Usa as partes mais sólidas para engrossar.' },
      { n: 'iogurte vegetal', note: 'Junta no fim para não talhar.' }
    ] },
    { test: /leite/i, options: [
      { n: 'bebida de aveia', note: 'Alternativa vegetal sem lactose.' },
      { n: 'bebida de arroz', note: 'Sabor mais neutro; confirma o rótulo.' }
    ] },
    { test: /iogurte/i, options: [
      { n: 'iogurte de coco', note: 'Confirma que não tem leite nem frutos secos.' },
      { n: 'iogurte de soja', note: 'Evita se precisares de evitar soja.' }
    ] },
    { test: /manteiga/i, options: [
      { n: 'margarina vegetal', note: 'Escolhe uma versão sem leite.' },
      { n: 'azeite', note: 'Usa um pouco menos; muda o sabor.' }
    ] },
    { test: /massa folhada/i, options: [
      { n: 'massa folhada sem glúten', note: 'Confirma sempre o rótulo.' },
      { n: 'massa filo', note: 'Fica mais crocante e leve.' }
    ] },
    { test: /pão ralado/i, options: [
      { n: 'pão ralado sem glúten', note: 'Tosta e tritura pão sem glúten.' },
      { n: 'flocos de milho sem glúten', note: 'Tritura fino para manter a crosta.' }
    ] },
    { test: /pães? brioche|pão brioche/i, options: [
      { n: 'pão sem glúten', note: 'Escolhe um pão macio para o hambúrguer.' },
      { n: 'folhas de alface', note: 'Opção low carb; usa duas folhas por hambúrguer.' }
    ] },
    { test: /tortilhas de milho/i, options: [
      { n: 'tortilhas de milho certificadas sem glúten', note: 'Confirma o rótulo: nem todas são certificadas.' },
      { n: 'folhas de alface', note: 'Opção low carb; fica mais leve.' }
    ] },
    { test: /pão/i, options: [
      { n: 'pão sem glúten', note: 'Tosta antes para melhorar a textura.' }
    ] },
    { test: /farinha/i, options: [
      { n: 'farinha sem glúten para todos os usos', note: 'Junta uma colher de psílio se precisares de ligar.' },
      { n: 'farinha de arroz', note: 'Textura mais fina; pode pedir mais líquido.' }
    ] },
    { test: /spaghetti|macarrão|massa/i, options: [
      { n: 'massa sem glúten', note: 'Cozinha um minuto menos que o indicado.' },
      { n: 'massa de arroz', note: 'Confirma que não leva trigo.' }
    ] },
    { test: /noodles/i, options: [
      { n: 'noodles de arroz', note: 'Confirma o rótulo; coze só até ficarem soltos.' },
      { n: 'courgette em espiral', note: 'Opção low carb; junta no fim para não perder textura.' }
    ] },
    { test: /\bovos?\b|\bgemas?\b/i, options: [
      { n: 'ovo de linhaça', q: '1 colher de sopa + 3 de água', note: 'Deixa repousar 5 minutos antes de usar.' },
      { n: 'ovo de chia', q: '1 colher de sopa + 3 de água', note: 'Deixa repousar 5 minutos antes de usar.' }
    ] },
    { test: /parmesão|pecorino|queijo|cheddar|feta|mozarela/i, options: [
      { n: 'queijo vegetal', note: 'Escolhe uma versão sem lactose e sem frutos secos.' },
      { n: 'levedura nutricional', q: '2 colheres de sopa', note: 'Dá sabor a queijo sem laticínios.' }
    ] },
    { test: /camarão|mexilhões|lulas|amêijoas|marisco/i, options: [
      { n: 'cogumelos salteados', note: 'Textura parecida; salteia em azeite.' },
      { n: 'grão-de-bico', note: 'Escorre bem e tempera com limão e alga.' }
    ] },
    { test: /bacalhau|pescada|salmão|filetes? de peixe|\bpeixe\b/i, options: [
      { n: 'tofu firme marinado', note: 'Marina com limão e alga; prensa antes de cozinhar.' },
      { n: 'cogumelos grandes', note: 'Mantém a textura do filete; tempera bem.' }
    ] },
    { test: /frango/i, options: [
      { n: 'grão-de-bico', note: 'Escorre bem e tempera antes de cozinhar.' },
      { n: 'tofu firme', note: 'Prensa antes para ficar mais firme.' }
    ] },
    { test: /chouriço|entremeada|bacon|guanciale|presunto|carne seca|carne picada|bifes?|vitela|porco|borrego|salsicha/i, options: [
      { n: 'cogumelos fumados', note: 'Dão profundidade sem carne.' },
      { n: 'proteína de ervilha', note: 'Confirma o rótulo e o modo de preparação.' }
    ] },
    { test: /noz-moscada/i, options: [
      { n: 'pimenta da Jamaica', note: 'Use metade da quantidade; o sabor é mais quente.' },
      { n: 'canela', note: 'Use um pouco menos para não adoçar demasiado.' }
    ] },
    { test: /\bamêndoa|\bnoz\b|pistácio|avelã|castanha|pinh(?:ão|ões)|amendoins?|frutos secos/i, options: [
      { n: 'sementes de girassol', note: 'Tosta ligeiramente para mais sabor.' },
      { n: 'sementes de abóbora', note: 'Boa alternativa crocante; confirma o rótulo.' }
    ] },
    { test: /rebentos de soja/i, options: [
      { n: 'tiras de pimento', note: 'Mantém o crocante; junta no fim.' },
      { n: 'cenoura ralada', note: 'Doce e crocante; confirma o rótulo.' }
    ] },
    { test: /tofu/i, options: [
      { n: 'grão-de-bico', note: 'Escorre bem e tempera antes de usar.' },
      { n: 'cogumelos salteados', note: 'Textura firme; salteia em azeite.' }
    ] },
    { test: /soja|tamari|molho de soja/i, options: [
      { n: 'molho de coco amino', note: 'Sabor semelhante, sem soja.' },
      { n: 'caldo de legumes', note: 'Mais suave; ajusta o sal.' }
    ] },
    { test: /tahini/i, options: [
      { n: 'pasta de sementes de girassol', note: 'Confirma que não tem sésamo nem frutos secos.' },
      { n: 'iogurte vegetal', note: 'Mais leve; usa menos para não diluir.' }
    ] },
    { test: /missô/i, options: [
      { n: 'caldo de legumes', note: 'Mais suave; ajusta o sal no fim.' },
      { n: 'pasta de cogumelos', note: 'Dá profundidade sem soja.' }
    ] },
    { test: /óleo de sésamo/i, options: [
      { n: 'azeite', note: 'Sabor diferente, mas funciona no salteado.' },
      { n: 'óleo de girassol', note: 'Mais neutro; confirma o rótulo.' }
    ] },
    { test: /batatas?/i, options: [
      { n: 'batata-doce', note: 'Fica mais doce; ajusta o tempo de cozedura.' },
      { n: 'couve-flor', note: 'Opção low carb; coze até ficar macia.' }
    ] },
    { test: /cebolas?/i, options: [
      { n: 'alho-francês', note: 'Sabor mais suave; usa a parte branca.' },
      { n: 'cebola roxa', note: 'Um pouco mais doce; funciona em refogados.' }
    ] },
    { test: /alho/i, options: [
      { n: 'alho em pó', note: 'Usa meia colher de chá por dente.' },
      { n: 'alho-francês', note: 'Mais suave; usa a parte branca picada.' }
    ] },
    { test: /azeite/i, options: [
      { n: 'óleo de girassol', note: 'Mais neutro; serve para saltear.' },
      { n: 'óleo de coco', note: 'Muda o aroma; usa menos.' }
    ] },
    { test: /tomates?/i, options: [
      { n: 'tomate pelado', note: 'Escorre bem; usa a mesma quantidade.' },
      { n: 'pimento assado', note: 'Mais doce; reduz um pouco o açúcar da receita.' }
    ] },
    { test: /pimentos?/i, options: [
      { n: 'cenoura', note: 'Mais doce e firme; corta em tiras.' },
      { n: 'tomate', note: 'Mais húmido; ajusta o líquido da receita.' }
    ] },
    { test: /beringelas?/i, options: [
      { n: 'curgete', note: 'Cozinha mais depressa; junta no fim.' },
      { n: 'cogumelos', note: 'Textura mais firme; salteia em azeite.' }
    ] },
    { test: /curgetes?|courgette/i, options: [
      { n: 'beringela', note: 'Mais firme; precisa de mais tempo.' },
      { n: 'feijão verde', note: 'Mantém o crocante; coze al dente.' }
    ] },
    { test: /cogumelos?/i, options: [
      { n: 'beringela', note: 'Textura macia; corta em cubos.' },
      { n: 'grão-de-bico', note: 'Mais proteína; escorre bem.' }
    ] },
    { test: /lim(ão|ões)/i, options: [
      { n: 'lima', note: 'Sabor parecido; usa a mesma quantidade.' },
      { n: 'vinagre', note: 'Usa metade e prova antes de repetir.' }
    ] },
    { test: /coentros?/i, options: [
      { n: 'salsa', note: 'Sabor mais suave; junta no fim.' },
      { n: 'manjericão', note: 'Aroma diferente; usa menos.' }
    ] },
    { test: /gengibre/i, options: [
      { n: 'raspa de limão', note: 'Dá frescura; usa metade da quantidade.' },
      { n: 'gengibre em pó', note: 'Mais intenso; usa uma pitada.' }
    ] },
    { test: /arroz/i, options: [
      { n: 'quinoa', note: 'Mais proteína; lava antes de cozer.' },
      { n: 'arroz basmati', note: 'Mais solto; ajusta o tempo de cozedura.' }
    ] },
    { test: /azeitonas?/i, options: [
      { n: 'alcaparras', note: 'Mais salgadas; enxagua antes.' }
    ] },
    { test: /vinho branco/i, options: [
      { n: 'caldo de legumes com limão', note: 'Usa a mesma quantidade; ajusta o sal.' },
      { n: 'água com uma folha de louro', note: 'Mais suave; junta mais especiarias.' }
    ] },
    { test: /baunilha/i, options: [
      { n: 'extrato de baunilha', note: 'Usa uma colher de chá por vagem.' },
      { n: 'raspa de laranja', note: 'Aroma cítrico; usa menos.' }
    ] },
    { test: /pasta de achiote/i, options: [
      { n: 'colorau', note: 'Dá cor; junta uma pitada de cominhos.' },
      { n: 'paprika fumada', note: 'Mais intensa; usa metade.' }
    ] },
    { test: /pasta de curry verde/i, options: [
      { n: 'curry em pó', note: 'Mais suave; ajusta a quantidade ao gosto.' },
      { n: 'pasta de caril vermelha', note: 'Mais picante; usa menos.' }
    ] },
    { test: /ketchup/i, options: [
      { n: 'polpa de tomate com vinagre', note: 'Mais natural; tempera com açúcar a gosto.' },
      { n: 'molho de tomate', note: 'Mais líquido; reduz um pouco ao lume.' }
    ] },
    { test: /óleo(?! de sésamo)/i, options: [
      { n: 'azeite', note: 'Mais sabor; baixa um pouco o lume.' },
      { n: 'óleo de coco', note: 'Muda o aroma; usa menos.' }
    ] },
    { test: /açúcar/i, options: [
      { n: 'eritritol', note: 'Usa menos; mede a gosto e confirma o rótulo.' },
      { n: 'xarope de agave', note: 'Tem açúcar: evita se controlas a glicemia.' }
    ] },
    { test: /\bmel\b/i, options: [
      { n: 'xarope de ácer', note: 'Usa a mesma quantidade.' },
      { n: 'xarope de agave', note: 'Mais doce; usa um pouco menos.' }
    ] },
    { test: /cerveja/i, options: [
      { n: 'água com gás bem fria', note: 'Mantém a crosta leve do polme.' },
      { n: 'caldo de legumes', note: 'Mais sabor; ajusta o sal.' }
    ] },
    { test: /maionese/i, options: [
      { n: 'maionese vegana', note: 'Confirma que não tem ovo nem leite.' },
      { n: 'iogurte vegetal', note: 'Mais leve; tempera com limão e mostarda.' }
    ] },
    { test: /chocolate/i, options: [
      { n: 'chocolate sem leite', note: 'Confirma o rótulo e o risco de contaminação.' },
      { n: 'alfarroba', note: 'Sabor mais torrado; usa menos açúcar.' }
    ] },
    { test: /vinagre/i, options: [
      { n: 'sumo de limão', note: 'Usa a mesma quantidade e prova.' }
    ] },
    { test: /amido de milho|maizena/i, options: [
      { n: 'amido de batata', note: 'Dissolve em água fria antes de juntar.' }
    ] },
    { test: /gelatina/i, options: [
      { n: 'gelatina vegetal', note: 'Confirma as instruções do fabricante.' }
    ] }
  ];

  function substitutionsFor(name) {
    for (var i = 0; i < SUBSTITUTION_RULES.length; i += 1) {
      if (SUBSTITUTION_RULES[i].test.test(name)) return SUBSTITUTION_RULES[i].options;
    }
    return [];
  }

  /* ---------- adaptação por restrição ---------- */
  var DIET_PATTERNS = {
    meat: /frango|carne|bife|vitela|porco|borrego|chouriço|entremeada|bacon|guanciale|presunto|salsicha|hambúrguer/i,
    fish: /bacalhau|pescada|salmão|filetes? de peixe|\bpeixe\b|atum|sardinha/i,
    seafood: /camarão|mexilhões|lulas|amêijoas|marisco|polvo/i,
    dairy: /\bleite\b|natas|manteiga|queijo|cheddar|parmesão|pecorino|feta|mozarela|iogurte/i,
    eggs: /\bovos?\b|\bgemas?\b|maionese/i,
    nuts: /amêndoa|\bnoz\b|pistácio|avelã|castanha|pinh(?:ão|ões)|amendoins?|frutos secos/i,
    soy: /soja|tamari|missô|tofu/i,
    gluten: /farinha|pã(?:o|es)|massa|spaghetti|macarrão|noodles|cerveja|sêmola|cuscuz|panko/i,
    carbs: /batata|arroz|massa|pão|farinha|açúcar|mel|noodles/i,
    sugar: /açúcar|mel|xarope/i
  };
  var DIET_OPTION_PREFERENCE = {
    'sem-gluten': /sem glúten|arroz|milho|alface|couve-flor|quinoa|batata-doce|girassol/i,
    'sem-lactose': /vegetal|aveia|arroz|coco|azeite|margarina|levedura|limão/i,
    'sem-ovos': /linhaça|chia/i,
    'sem-frutos-secos': /girassol|abóbora/i,
    'sem-marisco': /cogumelos|grão-de-bico|tofu/i,
    'sem-soja': /coco amino|caldo de legumes|pasta de cogumelos/i,
    'vegetariano': /grão-de-bico|tofu|cogumelos|proteína de ervilha/i,
    'vegano': /grão-de-bico|tofu|cogumelos|vegetal|aveia|coco|azeite|margarina|linhaça|chia|levedura/i,
    'low-carb': /couve-flor|alface|courgette|quinoa|batata-doce|azeite/i,
    'diabetes': /quinoa|batata-doce|aveia|centeio|legumes|azeite|eritritol/i
  };

  function isPlantMilk(name) {
    return /leite de coco|bebida de (aveia|arroz|amêndoa|soja|coco)|natas de coco|iogurte de coco/i.test(name);
  }

  function dietAppliesToIngredient(dietId, name) {
    if (!name) return false;
    if (dietId === 'vegetariano') return DIET_PATTERNS.meat.test(name) || DIET_PATTERNS.fish.test(name) || DIET_PATTERNS.seafood.test(name);
    if (dietId === 'vegano') return dietAppliesToIngredient('vegetariano', name) || (!isPlantMilk(name) && (DIET_PATTERNS.dairy.test(name) || DIET_PATTERNS.eggs.test(name))) || /\bmel\b/i.test(name);
    if (dietId === 'sem-lactose') return !isPlantMilk(name) && DIET_PATTERNS.dairy.test(name);
    if (dietId === 'sem-ovos') return DIET_PATTERNS.eggs.test(name);
    if (dietId === 'sem-frutos-secos') return DIET_PATTERNS.nuts.test(name);
    if (dietId === 'sem-marisco') return DIET_PATTERNS.seafood.test(name);
    if (dietId === 'sem-soja') return DIET_PATTERNS.soy.test(name);
    if (dietId === 'sem-gluten') return DIET_PATTERNS.gluten.test(name);
    if (dietId === 'low-carb' || dietId === 'diabetes') return DIET_PATTERNS.carbs.test(name) || DIET_PATTERNS.sugar.test(name);
    return false;
  }

  function dietOptionFor(dietId, name) {
    var options = substitutionsFor(name);
    if (!options.length) return null;
    var preference = DIET_OPTION_PREFERENCE[dietId];
    if (preference) {
      for (var i = 0; i < options.length; i += 1) {
        if (preference.test(options[i].n + ' ' + (options[i].note || ''))) return options[i];
      }
    }
    return options[0];
  }

  function versionForDiet(recipe, dietId) {
    var ids = recipe.versionIds || [];
    for (var i = 0; i < ids.length; i += 1) {
      var version = versionById[ids[i]];
      if (version && version.dietIds && version.dietIds.indexOf(dietId) !== -1) return version;
    }
    return null;
  }

  function adaptationPlanFor(recipe, dietId) {
    var version = versionForDiet(recipe, dietId);
    if (version) {
      return { version: version, changes: version.changes.filter(function (change) { return recipe.ingredients[change.index]; }), unresolved: [] };
    }
    var changes = [];
    var unresolved = [];
    recipe.ingredients.forEach(function (item, index) {
      if (!dietAppliesToIngredient(dietId, item.n)) return;
      var option = dietOptionFor(dietId, item.n);
      if (!option) { unresolved.push(item.n); return; }
      changes.push({ index: index, n: option.n, q: option.q || item.q, note: option.note || '' });
    });
    return { version: null, changes: changes, unresolved: unresolved };
  }

  function applyDietAdaptation(recipe, dietId) {
    var restriction = restrictionById[dietId];
    if (!restriction) return;
    if (recipe.tags.indexOf(dietId) !== -1) {
      toast('Esta receita já é ' + restriction.label.toLowerCase() + '.');
      return;
    }
    var plan = adaptationPlanFor(recipe, dietId);
    if (!plan.changes.length) {
      toast('Ainda não há trocas automáticas para ' + restriction.label.toLowerCase() + ' nesta receita. Confirma os rótulos ou usa uma versão.');
      return;
    }
    if (!state.substitutions[recipe.id]) state.substitutions[recipe.id] = {};
    plan.changes.forEach(function (change) {
      state.substitutions[recipe.id][change.index] = { n: change.n, q: change.q, note: change.note };
    });
    var active = (state.recipeDiets[recipe.id] || []).slice();
    var activate = plan.version ? plan.version.dietIds : (plan.unresolved.length ? [] : [dietId]);
    activate.forEach(function (id) { if (active.indexOf(id) === -1) active.push(id); });
    if (active.length) state.recipeDiets[recipe.id] = active;
    else delete state.recipeDiets[recipe.id];
    saveState();
    refreshDetail();
    if (plan.unresolved.length) {
      toast('Adaptação parcial: faltam ' + plan.unresolved.length + ' ingrediente' + (plan.unresolved.length === 1 ? '' : 's') + ' por confirmar. Revê os rótulos.');
    } else {
      toast('Adaptação aplicada: ' + restriction.label + '. Confirma os rótulos.');
    }
  }

  function resetRecipeAdaptation(recipeId) {
    if (state.substitutions[recipeId]) delete state.substitutions[recipeId];
    if (state.recipeDiets[recipeId]) delete state.recipeDiets[recipeId];
    saveState();
    refreshDetail();
    toast('Receita original reposta');
  }

  /* ---------- confiança alimentar ---------- */
  var ALLERGEN_ITEMS = [
    { id: 'sem-gluten', label: 'Glúten', icon: '🌾' },
    { id: 'sem-lactose', label: 'Leite / lactose', icon: '🥛' },
    { id: 'sem-ovos', label: 'Ovos', icon: '🥚' },
    { id: 'sem-frutos-secos', label: 'Frutos secos', icon: '🥜' },
    { id: 'sem-marisco', label: 'Marisco', icon: '🦐' },
    { id: 'sem-soja', label: 'Soja', icon: '🫘' },
    { id: 'peixe', label: 'Peixe', icon: '🐟' },
    { id: 'sesamo', label: 'Sésamo', icon: '🌰' },
    { id: 'mostarda', label: 'Mostarda', icon: '🌭' },
    { id: 'aipo', label: 'Aipo', icon: '🌿' },
    { id: 'sulfitos', label: 'Sulfitos', icon: '🍷' }
  ];

  function ingredientIsExplicitlyFree(id, name) {
    if (id === 'sem-gluten' && /sem glúten/i.test(name)) return true;
    if (id === 'sem-lactose' && /sem lactose|queijo vegetal|levedura nutricional/i.test(name)) return true;
    if (id === 'sem-ovos' && /sem ovos|ovo de linhaça|ovo de chia|ovo vegetal/i.test(name)) return true;
    if (id === 'sem-frutos-secos' && /sem frutos secos/i.test(name)) return true;
    if (id === 'sem-marisco' && /sem marisco/i.test(name)) return true;
    if (id === 'sem-soja' && /sem soja|molho de coco amino/i.test(name)) return true;
    return false;
  }

  function ingredientHasAllergen(id, name) {
    if (!name) return false;
    if (ingredientIsExplicitlyFree(id, name)) return false;
    if (id === 'sem-frutos-secos' && /noz-moscada/i.test(name)) return false;
    if (id === 'sem-gluten') return /trigo|centeio|cevada|espelta|malte|farinha(?!\s+de\s+(arroz|milho|batata|mandioca|quinoa|grão-de-bico|castanha|amêndoa))|pã(?:o|es)|massa|spaghetti|macarrão|noodles(?!\s+de\s+arroz)|cerveja|sêmola|cuscuz|panko|bolacha|biscoito|molho de soja|shoyu|tamari/i.test(name);
    if (id === 'peixe') return DIET_PATTERNS.fish.test(name);
    if (id === 'sesamo') return /sésamo|gergelim|tahini/i.test(name);
    if (id === 'mostarda') return /mostarda/i.test(name);
    if (id === 'aipo') return /aipo/i.test(name);
    if (id === 'sulfitos') return /vinho|sulfit/i.test(name);
    return dietAppliesToIngredient(id, name);
  }

  function detectedAllergens(recipe) {
    var current = recipe.ingredients.map(function (item, index) { return effectiveIngredient(recipe, index); });
    var found = [];
    ALLERGEN_ITEMS.forEach(function (allergen) {
      var sources = [];
      current.forEach(function (item) {
        if (ingredientHasAllergen(allergen.id, item.n) && sources.indexOf(item.n) === -1) sources.push(item.n);
      });
      if (sources.length) found.push({ id: allergen.id, label: allergen.label, icon: allergen.icon, sources: sources });
    });
    return found;
  }

  function recipeOriginNoteHtml(recipe) {
    var adapted = isRecipeAdapted(recipe);
    return '<div class="recipe-origin-note ' + (adapted ? 'is-adapted' : 'is-original') + '">' +
      '<span class="origin-badge ' + (adapted ? 'is-adapted' : 'is-original') + '">' + (adapted ? 'Adaptada por ti' : 'Receita original') + '</span>' +
      '<p>' + (adapted
        ? 'Os ingredientes foram alterados nesta sessão. As etiquetas originais podem já não se aplicar: confirma os rótulos de cada substituto.'
        : 'Sem substituições tuas. As etiquetas vêm dos ingredientes desta receita; confirma sempre os rótulos.') + '</p>' +
    '</div>';
  }

  function allergenPanelHtml(recipe) {
    var found = detectedAllergens(recipe);
    var currentTags = recipeTagIds(recipe);
    var adapted = isRecipeAdapted(recipe);
    var conflicts = found.filter(function (item) {
      return currentTags.indexOf(item.id) !== -1 || currentTags.indexOf('sem-' + item.id) !== -1;
    });
    var items = found.map(function (item) {
      return '<div class="allergen-item">' +
        '<span class="allergen-icon" aria-hidden="true">' + item.icon + '</span>' +
        '<div><strong>' + esc(item.label) + '</strong><span>Detetado em: ' + item.sources.map(esc).join(', ') + '</span></div>' +
      '</div>';
    }).join('');
    return '<section class="detail-section allergen-section">' +
      '<h2>Alergénios a confirmar</h2>' +
      '<p class="sub">Leitura automática dos ingredientes ' + (adapted ? 'depois da tua adaptação' : 'da receita original') + '. Não substitui rótulos, análises laboratoriais nem aconselhamento médico.</p>' +
      (conflicts.length
        ? '<div class="allergen-alert"><strong>Etiqueta e ingredientes não coincidem.</strong><p>A receita diz “sem ' + esc(conflicts[0].label.toLowerCase()) + '”, mas detetámos ' + esc(conflicts[0].sources.join(', ')) + '. Confirma antes de cozinhar.</p></div>'
        : '') +
      (items
        ? '<div class="allergen-grid">' + items + '</div>'
        : '<div class="allergen-clear"><span aria-hidden="true">✓</span><p>Não detetámos nenhum dos alergénios que verificamos nos ingredientes. Confirma sempre os rótulos e a contaminação cruzada.</p></div>') +
    '</section>';
  }

  /* ---------- cartão de receita ---------- */
  function cardHtml(recipe, options) {
    var hideTime = !!(options && options.hideTime);
    var country = countryById[recipe.country];
    var fav = state.favorites.indexOf(recipe.id) !== -1;
    var tags = orderedTags(recipe);
    var shown = tags.slice(0, 3);
    var extra = tags.length - shown.length;
    var chips = shown.map(tagPill).join('');
    if (extra > 0) chips += '<span class="tag tag-more">+' + extra + '</span>';
    var adapted = isRecipeAdapted(recipe);

    return '<article class="recipe-card">' +
      '<button type="button" class="card-hit" data-open="' + recipe.id + '" aria-label="Ver receita: ' + esc(recipe.title) + '"></button>' +
      '<div class="card-media">' +
        '<img src="' + esc(recipe.image) + '" alt="' + esc(recipe.title) + '" loading="lazy">' +
        '<span class="flag-chip">' + flagImg(country) + esc(country.name) + '</span>' +
        '<button type="button" class="fav-btn ' + (fav ? 'is-active' : '') + '" data-fav="' + recipe.id + '" aria-pressed="' + fav + '" aria-label="' + (fav ? 'Remover dos favoritos' : 'Guardar nos favoritos') + ': ' + esc(recipe.title) + '">' + ICON.heart + '</button>' +
      '</div>' +
      '<div class="card-body">' +
        '<h3 class="card-title">' + esc(recipe.title) + '</h3>' +
        '<div class="card-meta">' +
          (hideTime ? '' : '<span class="meta-item">' + ICON.clock + timeLabel(recipe.minutes) + '</span>') +
          '<span class="meta-item">' + ICON.plate + recipe.servings + ' ' + plural(recipe.servings, 'porção', 'porções') + '</span>' +
          '<span class="meta-item meta-level ' + difficultyClass(recipe.difficulty) + '">' + esc(recipe.difficulty) + '</span>' +
        '</div>' +
        '<div class="card-tags">' +
          (recipe.viral ? '<span class="origin-tag is-viral">' + ICON.tiktok + 'TikTok</span>' : '') +
          (adapted ? '<span class="origin-tag is-adapted">Adaptada</span>' : '') +
          chips +
        '</div>' +
      '</div>' +
      '</article>';
  }

  /* ---------- início ---------- */
  function renderHome() {
    var compat = matchingRecipes();
    $('#heroName').textContent = firstName();
    var catalogMeta = $('#heroCatalogMeta');
    if (catalogMeta) catalogMeta.textContent = 'O mundo inteiro · ' + browseZones.length + ' zonas';
    renderTopbarAvatar();
    renderBanner(compat.length);
    renderHomeRegions();
    renderDiscoverPanel(compat);
    renderHomePicks(compat);
    renderHomePopular(compat);
  }

  function renderTopbarAvatar() {
    var photo = $('#avatarPhoto');
    var label = $('#avatarInitials');
    if (!photo || !label) return;
    if (state.avatar) {
      photo.src = state.avatar;
      photo.hidden = false;
      label.hidden = true;
    } else {
      photo.hidden = true;
      photo.removeAttribute('src');
      label.hidden = false;
      label.textContent = initials(state.name);
    }
  }

  function renderBanner(total) {
    var box = $('#compatBanner');
    if (!box) return;
    if (!state.restrictions.length) {
      box.innerHTML = '<div class="compat-banner compat-banner--plain">' +
        '<span class="dot"></span>' +
        '<div><strong>Estás a ver receitas de todos os países</strong>' +
        '<p class="compat-sub">Define restrições para vermos só o que é seguro para ti.</p></div>' +
        '<button type="button" class="text-btn" data-goto-profile>Definir restrições</button>' +
        '</div>';
      return;
    }
    box.innerHTML = '<div class="compat-banner">' +
      '<span class="dot"></span>' +
      '<div><strong>A mostrar apenas receitas compatíveis com o teu perfil</strong>' +
      '<div class="compat-tags">' + state.restrictions.map(tagPill).join('') + '</div></div>' +
      '<button type="button" class="text-btn" data-goto-profile>Ajustar</button>' +
      '</div>';
  }

  function renderHomeRegions() {
    $('#homeRegions').innerHTML = browseZones.map(function (zone) {
      return '<button type="button" class="chip' + (zone.isTikTok ? ' chip--viral' : '') + '" data-open-region="' + zone.id + '">' +
        '<span aria-hidden="true">' + zone.emoji + '</span>' + esc(zone.name) + '</button>';
    }).join('');
  }

  function renderDiscoverPanel(compat) {
    var box = $('#homeDiscover');
    if (!box) return;
    box.innerHTML = '<div class="discover-panel">' +
      '<span class="discover-kicker">O teu mapa de sabores</span>' +
      '<strong>Não sabes o que cozinhar hoje?</strong>' +
      '<p>Deixa a World Bites escolher por ti. Só aparecem receitas compatíveis com o teu perfil.</p>' +
      '<div class="discover-foot"><button type="button" class="btn btn-primary" data-surprise>Surpreende-me</button></div>' +
    '</div>';
  }

  function surpriseRecipe() {
    var pool = matchingRecipes();
    if (!pool.length) {
      toast('Ainda não há receitas compatíveis com o teu perfil.');
      return;
    }
    var seen = state.seenRecipes || [];
    var fresh = pool.filter(function (recipe) { return seen.indexOf(recipe.id) === -1; });
    var list = fresh.length ? fresh : pool;
    var pick = list[Math.floor(Math.random() * list.length)];
    openDetail(pick.id);
  }

  function nextRecipesHtml(recipe) {
    var region = regionFor(recipe);
    var pool = matchingRecipes();
    var sameRegion = pool.filter(function (item) {
      return item.id !== recipe.id && region && item.regionId === region.id;
    });
    var others = pool.filter(function (item) { return item.id !== recipe.id; });
    var list = uniqueById(sameRegion.concat(others)).slice(0, 3);
    if (!list.length) return '';
    return '<section class="next-section">' +
      '<div class="next-head"><h2>A seguir' + (region ? ' · ' + esc(region.name) : '') + '</h2><span>Continua a explorar</span></div>' +
      '<div class="next-list">' + list.map(function (item) {
        var country = countryById[item.country];
        return '<button type="button" class="next-card" data-open="' + item.id + '">' +
          '<img src="' + esc(item.image) + '" alt="" loading="lazy">' +
          '<span class="next-copy"><strong>' + esc(item.title) + '</strong><small>' + flagImg(country) + esc(country.name) + ' · ' + timeLabel(item.minutes) + '</small></span>' +
          '<span class="next-go" aria-hidden="true">→</span>' +
        '</button>';
      }).join('') + '</div>' +
      '<button type="button" class="text-btn next-surprise" data-surprise>Surpreende-me com outra →</button>' +
    '</section>';
  }

  function renderHomePicks(compat) {
    var favourites = compat.filter(function (recipe) {
      var region = regionFor(recipe);
      return region && state.favoriteRegions.indexOf(region.id) !== -1;
    });
    var featured = FEATURED.map(function (id) { return recipeById[id]; }).filter(function (recipe) {
      return recipe && isCompatible(recipe);
    });
    var list = uniqueById(favourites.concat(featured));
    if (list.length < 4) list = uniqueById(list.concat(compat));
    list = list.slice(0, 10);

    $('#homePicks').innerHTML = list.length ? list.map(cardHtml).join('') : emptyState({
      emoji: '🥲',
      title: 'Sem receitas compatíveis',
      text: 'Ajusta as tuas restrições ou envia-nos uma receita que funcione para ti.',
      action: '<div class="empty-actions"><button type="button" class="btn btn-ghost" data-goto-profile>Ajustar restrições</button><button type="button" class="btn btn-primary" data-goto-submit>Submeter receita</button></div>'
    });
  }

  function renderHomePopular(compat) {
    var list = POPULAR.map(function (id) { return recipeById[id]; }).filter(function (recipe) {
      return recipe && isCompatible(recipe);
    });
    if (list.length < 4) list = uniqueById(list.concat(compat));
    list = list.slice(0, 10);

    $('#homePopular').innerHTML = list.length ? list.map(cardHtml).join('') : emptyState({
      emoji: '🌍',
      title: 'O mundo está à espera',
      text: 'Ainda não há sugestões compatíveis com as tuas restrições.',
      action: '<div class="empty-actions"><button type="button" class="btn btn-ghost" data-goto-profile>Rever restrições</button><button type="button" class="btn btn-primary" data-goto-submit>Submeter receita</button></div>'
    });
  }

  /* ---------- anúncios (plano gratuito) ---------- */
  function refreshAdBanner() {
    var banner = $('#adBanner');
    if (!banner) return;

    var visible = state.onboarded && ADS_ENABLED &&
      (ui.tab === 'home' || ui.tab === 'explore') &&
      $('#onboarding').hidden &&
      $('#searchOverlay').hidden &&
      !detailId &&
      !ui.adOverlay;

    var native = window.WB_ADMOB && window.WB_ADMOB.isNative();
    if (native) {
      banner.hidden = true;
      document.body.classList.toggle('has-ad-banner', visible);
      if (visible !== adBannerVisible) {
        if (visible) window.WB_ADMOB.showBanner();
        else window.WB_ADMOB.hideBanner();
      }
      adBannerVisible = visible;
      return;
    }

    banner.hidden = !visible;
    document.body.classList.toggle('has-ad-banner', visible);
    adBannerVisible = visible;
  }

  function openAdOverlay(type) {
    ui.adOverlay = type;
    adSeconds = AD_SECONDS;
    $('#adOverlay').hidden = false;
    renderAdOverlay();
    syncLock();
    window.clearInterval(adTimer);
    adTimer = window.setInterval(function () {
      adSeconds = Math.max(0, adSeconds - 1);
      renderAdOverlay();
      if (adSeconds === 0) {
        window.clearInterval(adTimer);
        adTimer = null;
      }
    }, 1000);
  }

  function renderAdOverlay() {
    var box = $('#adContent');
    if (!box) return;

    var rewarded = ui.adOverlay === 'rewarded';
    var title = rewarded ? 'Desbloqueia esta receita' : 'Um pequeno intervalo';
    var text = rewarded
      ? 'Vê o anúncio até ao fim e ganha 24 horas de acesso a esta receita.'
      : 'Mesa Posta — panelas que duram. Cozinha que fica.';
    var progress = Math.round(((AD_SECONDS - adSeconds) / AD_SECONDS) * 100);
    var action = adSeconds > 0
      ? '<button type="button" class="btn btn-primary" disabled>Podes continuar em ' + adSeconds + 's</button>'
      : '<button type="button" class="btn btn-primary" data-ad-finish>' + (rewarded ? 'Ganhar recompensa' : 'Continuar para a World Bites') + '</button>';

    box.innerHTML =
      '<div class="ad-top"><span class="ad-label">Anúncio</span><span class="ad-demo">Demonstração</span></div>' +
      '<div class="ad-creative"><span class="ad-creative-mark" aria-hidden="true">MP</span><strong>Mesa Posta</strong><p>Panelas que duram. Cozinha que fica.</p></div>' +
      '<h2 id="adTitle">' + title + '</h2>' +
      '<p class="ad-text">' + text + '</p>' +
      '<div class="ad-progress" aria-hidden="true"><span style="width:' + progress + '%"></span></div>' +
      '<div class="ad-actions">' + action + (rewarded ? '<button type="button" class="text-btn" data-ad-cancel>Agora não</button>' : '') + '</div>' +
      '<p class="ad-fineprint">Anúncio de demonstração. Na versão nativa, este espaço é preenchido pelo Google AdMob.</p>';
  }

  function closeAdOverlay() {
    window.clearInterval(adTimer);
    adTimer = null;
    adSeconds = 0;
    ui.adOverlay = null;
    ui.adRewardRecipe = null;
    $('#adOverlay').hidden = true;
    syncLock();
  }

  function finishAd() {
    if (adSeconds > 0) return;
    var type = ui.adOverlay;
    closeAdOverlay();
  }

  function showInterstitial() {
    if (!ADS_ENABLED) return;
    if (window.WB_ADMOB && window.WB_ADMOB.isNative()) {
      window.WB_ADMOB.showInterstitial();
      return;
    }
    openAdOverlay('interstitial');
  }

  function maybeShowInterstitial() {
    if (!state.pendingInterstitial || !ADS_ENABLED) return;
    if (!$('#onboarding').hidden || detailId || !$('#adOverlay').hidden) return;
    state.pendingInterstitial = false;
    saveState();
    showInterstitial();
  }

  /* ---------- plano semanal ---------- */
  function renderMealPlan() {
    var box = $('#mealPlanBlock');
    if (!box) return;

    var compat = matchingRecipes().slice().sort(function (a, b) { return a.title.localeCompare(b.title, 'pt'); });
    var compatIds = {};
    compat.forEach(function (recipe) { compatIds[recipe.id] = true; });
    var planChanged = false;
    DAYS.forEach(function (day) {
      if (state.mealPlan[day.id] && !compatIds[state.mealPlan[day.id]]) {
        delete state.mealPlan[day.id];
        planChanged = true;
      }
    });
    if (planChanged) saveState();
    var planned = DAYS.filter(function (day) { return compatIds[state.mealPlan[day.id]]; }).length;
    var rows = DAYS.map(function (day) {
      var selected = recipeById[state.mealPlan[day.id]] ? state.mealPlan[day.id] : '';
      var options = '<option value="">Escolher receita</option>' + compat.map(function (recipe) {
        return '<option value="' + recipe.id + '" ' + (selected === recipe.id ? 'selected' : '') + '>' +
          esc(recipe.title) + ' · ' + esc(countryById[recipe.country].name) + '</option>';
      }).join('');
      return '<div class="mp-row">' +
        '<span class="mp-day">' + day.short + '</span>' +
        '<select class="mp-select" data-plan-day="' + day.id + '" aria-label="Refeição de ' + day.long + '">' + options + '</select>' +
        (selected
          ? '<button type="button" class="mp-open" data-plan-open="' + selected + '" aria-label="Abrir ' + esc(recipeById[selected].title) + '">→</button>'
          : '<span class="mp-open is-empty" aria-hidden="true">·</span>') +
        '</div>';
    }).join('');

    box.innerHTML = '<section class="meal-plan">' +
      '<div class="section-head">' +
        '<div><h2>Plano semanal</h2><p>' + planned + ' de 7 refeições planeadas · só receitas compatíveis.</p></div>' +
        '<div class="mp-actions"><button type="button" class="text-btn" data-plan-auto>Gerar plano</button><button type="button" class="text-btn" data-plan-shopping>Lista automática</button><button type="button" class="text-btn" data-plan-clear>Limpar</button></div>' +
      '</div>' +
      (compat.length ? '<div class="mp-grid">' + rows + '</div>' : '<p class="note-line">Ainda não há receitas compatíveis para planear. Ajusta as tuas restrições no perfil.</p>') +
      '<p class="mp-note">O plano fica guardado neste dispositivo. Podes mudar qualquer dia a qualquer momento.</p>' +
      '</section>';
  }

  function addPlanToShopping() {
    var planned = DAYS.map(function (day) { return state.mealPlan[day.id]; }).filter(function (id, index, list) {
      return id && recipeById[id] && list.indexOf(id) === index;
    });
    if (!planned.length) {
      toast('Escolhe pelo menos uma receita no plano semanal.');
      return;
    }
    var added = 0;
    planned.forEach(function (recipeId) {
      var exists = state.shopping.some(function (group) { return group.recipeId === recipeId; });
      if (exists) return;
      var recipe = recipeById[recipeId];
      state.shopping.push({
        recipeId: recipeId,
        servings: recipe.servings,
        items: recipe.ingredients.map(function (item, index) {
          var eff = effectiveIngredient(recipe, index);
          return { q: eff.q, baseQ: eff.q, n: eff.n, checked: false };
        })
      });
      added += 1;
    });
    saveState();
    showView('shopping');
    toast(added ? added + ' ' + plural(added, 'receita adicionada', 'receitas adicionadas') + ' à lista 🛒' : 'O plano já está todo na lista de compras.');
  }

  function autoMealPlan() {
    var compat = matchingRecipes();
    if (!compat.length) {
      toast('Não há receitas compatíveis para planear.');
      return;
    }
    var pool = compat.slice();
    for (var i = pool.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var temp = pool[i];
      pool[i] = pool[j];
      pool[j] = temp;
    }
    var plan = {};
    DAYS.forEach(function (day, index) { plan[day.id] = pool[index % pool.length].id; });
    state.mealPlan = plan;
    saveState();
    renderMealPlan();
    toast('Plano semanal gerado 🗓️');
  }

  /* ---------- explorar ---------- */
  function availableTags() {
    return restrictions.map(function (tag) { return tag.id; }).sort(function (a, b) {
      var sa = state.restrictions.indexOf(a) !== -1 ? 1 : 0;
      var sb = state.restrictions.indexOf(b) !== -1 ? 1 : 0;
      return sb - sa;
    });
  }

  function exploreList() {
    var zone = zoneById(ui.regionOpen);
    return matchingRecipes().filter(function (recipe) {
      if (zone && !inZone(recipe, zone)) return false;
      var tagsOk = ui.exploreTags.every(function (tag) { return recipeTagIds(recipe).indexOf(tag) !== -1; });
      return tagsOk;
    });
  }

  function emptySubmitAction(primary) {
    return '<div class="empty-actions">' + (primary || '') +
      '<button type="button" class="btn btn-primary" data-goto-submit>Submeter receita</button></div>';
  }

  function renderExplore() {
    var tags = availableTags();
    ui.exploreTags = ui.exploreTags.filter(function (tag) { return tags.indexOf(tag) !== -1; });
    if (ui.countryOpen && !countryById[ui.countryOpen]) ui.countryOpen = null;
    if (ui.regionOpen && !zoneById(ui.regionOpen)) ui.regionOpen = null;

    renderExploreTags(tags);

    var list = exploreList();
    var country = ui.countryOpen ? countryById[ui.countryOpen] : null;
    var zone = !country ? zoneById(ui.regionOpen) : null;
    var filtering = !country && !zone && ui.exploreTags.length > 0;
    var visible = country
      ? list.filter(function (recipe) { return recipe.country === country.id; })
      : list;

    $('#exploreHint').textContent = state.restrictions.length
      ? 'Só receitas compatíveis com o teu perfil'
      : '';

    $('#exploreHead').hidden = !!country || !!zone;
    $('#countryBackRow').hidden = !country;
    $('#regionBackRow').hidden = !zone;
    $('#exploreLanding').hidden = !!country || !!zone || filtering;
    $('#exploreFiltered').hidden = !filtering;
    $('#exploreCountry').hidden = !country;
    $('#exploreRegion').hidden = !zone;

    if (country) renderCountryPage(country, visible);
    else if (zone) renderRegionPage(zone, visible);
    else if (filtering) renderFilteredResults(visible);
    else {
      renderRegionGrid(list);
      renderCountryGrid(list);
    }
  }

  function renderFilteredResults(items) {
    var selected = ui.exploreTags.map(function (tagId) {
      var tag = restrictionById[tagId];
      return tag ? tag.label : '';
    }).filter(Boolean).join(' · ');

    var head = '<div class="filtered-head">' +
      '<div><h2>Receitas para ti</h2><p>' + esc(selected) + '</p></div>' +
      '<button type="button" class="text-btn" data-explore-clear>Limpar filtros</button>' +
    '</div>';

    if (!items.length) {
      $('#exploreFiltered').innerHTML = head + emptyState({
        emoji: '🔎',
        title: 'Ainda não temos receitas para esta restrição',
        text: 'Não encontrámos nenhum prato que cumpra estas escolhas. Podes enviar-nos uma receita que funcione para ti — a equipa revê e publica.',
        action: emptySubmitAction('<button type="button" class="btn btn-ghost" data-explore-clear>Limpar filtros</button>')
      });
      return;
    }

    $('#exploreFiltered').innerHTML = head + '<div class="recipe-grid">' + items.map(function (recipe) { return cardHtml(recipe, { hideTime: true }); }).join('') + '</div>';
  }

  function renderExploreTags(tags) {
    $('#exploreTags').innerHTML = tags.map(function (tagId) {
      var tag = restrictionById[tagId];
      if (!tag) return '';
      var active = ui.exploreTags.indexOf(tagId) !== -1;
      return '<button type="button" class="chip ' + (active ? 'is-active' : '') + '" data-explore-tag="' + tagId + '" aria-pressed="' + active + '">' +
        '<span aria-hidden="true">' + tag.emoji + '</span>' + esc(tag.label) + '</button>';
    }).join('');
  }

  function renderRegionGrid(list) {
    $('#exploreRegions').innerHTML = browseZones.map(function (zone) {
      var hasItems = list.some(function (recipe) { return inZone(recipe, zone); });
      var flags = zone.isTikTok ? '' : zone.countryIds.slice(0, 4).map(function (id) {
        return '<img src="assets/flags/' + id + '.png" alt="" width="22" height="16" loading="lazy">';
      }).join('');
      var sub = zone.isTikTok
        ? 'Receitas virais de várias cozinhas'
        : 'Cozinhas de vários países';
      return '<button type="button" class="region-card ' + (hasItems ? '' : 'is-muted') + (zone.isTikTok ? ' region-card--viral' : '') + '" data-open-region="' + zone.id + '">' +
        '<span class="region-emoji" aria-hidden="true">' + zone.emoji + '</span>' +
        '<span class="region-info"><strong>' + esc(zone.name) + '</strong><small>' + sub + '</small>' +
          '<em>' + esc(zone.description) + '</em></span>' +
        (flags ? '<span class="region-flags" aria-hidden="true">' + flags + '</span>' : '') +
        '<span class="country-arrow" aria-hidden="true">→</span>' +
      '</button>';
    }).join('');
  }

  function renderCountryGrid(list) {
    $('#exploreCountries').innerHTML = countries.map(function (country) {
      return '<button type="button" class="country-card" data-open-country="' + country.id + '">' +
        '<img class="country-flag" src="assets/flags/' + country.id + '.png" alt="" width="38" height="27" loading="lazy">' +
        '<span class="country-info"><strong>' + esc(country.name) + '</strong><small>Ver receitas</small></span>' +
        '<span class="country-arrow" aria-hidden="true">→</span>' +
        '</button>';
    }).join('');
    var note = $('#exploreCountriesNote');
    if (note) note.textContent = 'Toca num país para veres as receitas dessa cozinha.';
  }

  function renderRegionPage(zone, items) {
    var flags = zone.isTikTok
      ? uniqueById(items).map(function (recipe) { return countryById[recipe.country]; }).filter(Boolean)
        .slice(0, 8).map(function (country) { return flagImg(country); }).join('')
      : zone.countryIds.map(function (id) { return flagImg(countryById[id]); }).join('');
    $('#regionHero').innerHTML =
      '<span class="region-hero-emoji' + (zone.isTikTok ? ' is-viral' : '') + '" aria-hidden="true">' + zone.emoji + '</span>' +
      '<div><h1>' + esc(zone.name) + '</h1><p>' + esc(zone.description) + '</p><div class="region-hero-flags">' + flags + '</div></div>';

    if (items.length) {
      $('#regionResults').innerHTML = '<div class="recipe-grid">' + items.map(function (recipe) { return cardHtml(recipe, { hideTime: true }); }).join('') + '</div>';
      return;
    }

    var base = matchingRecipes().filter(function (recipe) { return inZone(recipe, zone); }).length;
    $('#regionResults').innerHTML = emptyState({
      emoji: base ? '🔎' : '🥲',
      title: base ? 'Sem resultados com esta restrição' : 'Nada compatível nesta zona',
      text: base
        ? 'Limpa a restrição para voltares a ver todas as receitas desta zona.'
        : 'Não há receitas desta zona que cumpram todas as tuas restrições. Se tens uma que funcione para ti, envia-nos.',
      action: base
        ? '<button type="button" class="btn btn-ghost" data-explore-clear>Limpar filtros</button>'
        : emptySubmitAction('<button type="button" class="btn btn-ghost" data-goto-profile>Ajustar restrições</button>')
    });
  }

  function dailyUsageInlineHtml() {
    return '';
  }

  function weeklyUsageHtml(country) {
    return dailyUsageInlineHtml();
  }

  function renderCountryPage(country, items) {
    $('#countryHero').innerHTML =
      '<img class="country-flag-lg" src="assets/flags/' + country.id + '.png" alt="" width="58" height="41">' +
      '<div><h1>' + esc(country.name) + '</h1><p>Cozinha de ' + esc(country.name) + '</p></div>';

    var weekly = weeklyUsageHtml(country);
    if (items.length) {
      $('#countryResults').innerHTML = weekly + '<div class="recipe-grid">' + items.map(function (recipe) { return cardHtml(recipe, { hideTime: true }); }).join('') + '</div>';
      return;
    }

    var base = matchingRecipes().filter(function (recipe) { return recipe.country === country.id; }).length;
    if (!base) {
      $('#countryResults').innerHTML = weekly + emptyState({
        emoji: '🥲',
        title: 'Nada compatível nesta cozinha',
        text: 'Não há receitas de ' + country.name + ' que cumpram todas as tuas restrições. Se tens uma que funcione para ti, envia-nos.',
        action: emptySubmitAction('<button type="button" class="btn btn-ghost" data-goto-profile>Ajustar restrições</button>')
      });
    } else {
      $('#countryResults').innerHTML = weekly + emptyState({
        emoji: '🔎',
        title: 'Sem resultados com esta restrição',
        text: 'Limpa a restrição para voltares a ver todas as receitas deste país.',
        action: '<button type="button" class="btn btn-ghost" data-explore-clear>Limpar filtros</button>'
      });
    }
  }

  /* ---------- pesquisa ---------- */
  function searchList() {
    var query = norm(ui.searchQuery.trim());
    if (!query) return [];
    return matchingRecipes().filter(function (recipe) {
      var country = countryById[recipe.country];
      var region = regionFor(recipe);
      var haystack = norm([
        recipe.title,
        recipe.description,
        country.name,
        region ? region.name : '',
        recipe.difficulty,
        recipe.viral ? 'tiktok viral tendencia' : ''
      ].concat(
        recipe.tags.map(function (tag) { return restrictionById[tag] ? restrictionById[tag].label : String(tag).replace(/-/g, ' '); }),
        recipe.mealTypeIds.map(function (id) { return mealTypeById[id] ? mealTypeById[id].name : ''; }),
        recipe.ingredients.map(function (item) { return item.n; })
      ).join(' '));
      return haystack.indexOf(query) !== -1;
    });
  }

  function renderSearch() {
    if ($('#searchOverlay').hidden) return;
    var query = ui.searchQuery.trim();
    var suggestions = ['TikTok', 'Ramen', 'Pastel de nata', 'Vegano', 'Sem glúten', 'Itália'];
    var suggestionsBox = $('#searchSuggestions');
    suggestionsBox.hidden = !!query;
    suggestionsBox.innerHTML = suggestions.map(function (term) {
      return '<button type="button" class="search-chip" data-search-term="' + esc(term) + '">' + esc(term) + '</button>';
    }).join('');

    var results = $('#searchResults');
    if (!query) {
      var popular = POPULAR.map(function (id) { return recipeById[id]; }).filter(function (recipe) {
        return recipe && isCompatible(recipe);
      }).slice(0, 6);
      results.innerHTML = '<p class="search-count">Populares no mundo</p>' +
        (popular.length ? '<div class="recipe-grid">' + popular.map(cardHtml).join('') + '</div>' : '');
      return;
    }

    var list = searchList();
    if (!list.length) {
      results.innerHTML = emptyState({
        emoji: '🔎',
        title: 'Não encontrámos nada',
        text: 'Tenta outro prato, país ou ingrediente — ou envia-nos a receita que procuras.',
        action: emptySubmitAction('<button type="button" class="btn btn-ghost" data-clear-search>Limpar pesquisa</button>')
      });
      return;
    }

    results.innerHTML = '<p class="search-count">Resultados para “' + esc(query) + '”</p>' +
      '<div class="recipe-grid">' + list.map(cardHtml).join('') + '</div>';
  }

  function openSearch() {
    ui.searchQuery = '';
    var input = $('#searchInput');
    if (input) input.value = '';
    $('#searchOverlay').hidden = false;
    renderSearch();
    syncLock();
    window.setTimeout(function () { if (input) input.focus(); }, 60);
  }

  function closeSearch() {
    $('#searchOverlay').hidden = true;
    syncLock();
  }

  function nutritionPanelHtml(recipe) {
    var n = nutritionFor(recipe);
    var grams = Number(n.servingGrams) || 0;
    return '<div class="nutrition-panel">' +
      '<div class="nutrition-panel-head"><strong>Valores aproximados</strong><span>por porção' + (grams ? ' · ≈ ' + grams + ' g' : '') + '</span></div>' +
      (grams ? '<div class="portion-weight"><strong>Porção ≈ ' + grams + ' g</strong><span>para atingir estes valores</span></div>' : '') +
      '<div class="nutrition-panel-grid">' +
        '<span><strong>~' + n.carbs + ' g</strong> hidratos</span>' +
        '<span><strong>~' + n.protein + ' g</strong> proteína</span>' +
        '<span><strong>~' + n.fiber + ' g</strong> fibra</span>' +
        '<span><strong>~' + n.calories + '</strong> kcal</span>' +
      '</div>' +
      '<p>Estimativa World Bites. A quantidade em gramas é aproximada e serve de referência; confirma sempre os rótulos.</p>' +
    '</div>';
  }

  /* ---------- detalhe da receita ---------- */
  function ingredientListHtml(recipe, servings) {
    var factor = servings / recipe.servings;
    return recipe.ingredients.map(function (item, index) {
      var eff = effectiveIngredient(recipe, index);
      return '<li' + (eff.substituted ? ' class="is-substituted"' : '') + '>' +
        '<span class="q">' + esc(scaleQuantity(eff.q, factor)) + '</span>' +
        '<span class="n">' + esc(eff.n) + (eff.substituted ? '<em class="sub-tag">adaptado</em>' : '') + '</span>' +
      '</li>';
    }).join('');
  }

  function adaptationPanelHtml(recipe) {
    var changes = state.substitutions[recipe.id] || {};
    var count = Object.keys(changes).length;
    var applied = state.recipeDiets[recipe.id] || [];
    var buttons = restrictions.map(function (diet) {
      var already = recipe.tags.indexOf(diet.id) !== -1;
      var active = already || applied.indexOf(diet.id) !== -1;
      var status = already ? '<small>já inclui</small>' : (active ? '<small>adaptada</small>' : '');
      return '<button type="button" class="diet-chip ' + (active ? 'is-active' : '') + '" data-adapt-diet="' + diet.id + '" aria-pressed="' + active + '" title="' + (already ? 'Esta receita já é ' : 'Adaptar para ') + esc(diet.label.toLowerCase()) + '">' +
        '<span class="diet-emoji" aria-hidden="true">' + diet.emoji + '</span>' +
        '<span class="diet-name">' + esc(diet.label) + status + '</span>' +
      '</button>';
    }).join('');
    var save = count
      ? '<div class="adaptation-save"><div class="adapt-actions"><button type="button" class="btn btn-ghost" data-save-adaptation="' + recipe.id + '">Guardar esta adaptação</button><button type="button" class="text-btn" data-adapt-reset="' + recipe.id + '">Repor original</button></div><span>' + count + ' ' + plural(count, 'ingrediente alterado', 'ingredientes alterados') + '.</span></div>'
      : '';
    return '<div class="adapt-box">' +
      '<div class="adapt-head"><div><strong>Adaptar a esta receita</strong><span>Escolhe as restrições que precisas — a receita ajusta os ingredientes.</span></div>' + (count ? '<span class="count-pill">' + count + '</span>' : '') + '</div>' +
      '<div class="diet-grid">' + buttons + '</div>' +
      save +
      savedAdaptationsHtml(recipe) +
      swapAskHtml(recipe) +
      suggestSwapHtml(recipe) +
      '<p class="sub-hint">As trocas são sugestões automáticas. Confirma sempre os rótulos e o risco de contaminação cruzada.</p>' +
    '</div>';
  }

  function recipeSwapIdeas(recipeId) {
    return (state.substitutionIdeas || []).filter(function (item) {
      return item.recipeId === recipeId;
    });
  }

  function suggestSwapHtml(recipe) {
    var ideas = recipeSwapIdeas(recipe.id);
    var pending = ideas.filter(function (idea) { return idea.status === 'pending'; });
    var fallbackDiet = (state.restrictions || []).filter(function (id) { return restrictionById[id]; })[0] || (restrictions[0] && restrictions[0].id) || 'sem-gluten';
    var dietOptions = restrictions.map(function (diet) {
      return '<option value="' + diet.id + '"' + (diet.id === fallbackDiet ? ' selected' : '') + '>' + esc(diet.label) + '</option>';
    }).join('');
    var ingredientOptions = recipe.ingredients.map(function (item) {
      return '<option value="' + esc(item.n) + '">' + esc(item.n) + '</option>';
    }).join('');
    var list = ideas.length
      ? '<ul class="swap-list">' + ideas.map(function (idea) {
          var diet = restrictionById[idea.dietId];
          return '<li><strong>' + esc(idea.ingredient) + '</strong> → ' + esc(idea.suggestion) +
            (diet ? '<span class="swap-diet-tag">' + esc(diet.label) + '</span>' : '') +
            '<span class="swap-status is-' + (idea.status === 'pending' ? 'pending' : 'draft') + '">' + (idea.status === 'pending' ? 'Em revisão' : 'Guardada') + '</span></li>';
        }).join('') + '</ul>'
      : '';
    var signedIn = !!(state.auth && state.auth.signedIn);
    var form = !signedIn
      ? '<button type="button" class="btn btn-ghost swap-open" data-open-auth>Iniciar sessão para sugerir</button>'
      : ui.swapOpen === 'general'
      ? '<form class="swap-form" id="swapFormAll" novalidate>' +
          '<label class="swap-field"><span>Para que restrição</span><select id="swapDietAll">' + dietOptions + '</select></label>' +
          '<label class="swap-field"><span>Ingrediente</span><select id="swapIngredientAll">' + ingredientOptions + '</select></label>' +
          '<label class="swap-field"><span>Substituir por</span><input id="swapSuggestionAll" type="text" maxlength="80" placeholder="Ex.: natas de soja" autocomplete="off"></label>' +
          '<label class="swap-field"><span>Nota (opcional)</span><input id="swapNoteAll" type="text" maxlength="140" placeholder="Quantidade, marca ou truque" autocomplete="off"></label>' +
          '<div class="swap-actions"><button type="submit" class="btn btn-primary">Enviar para revisão</button><button type="button" class="text-btn" data-cancel-swap>Cancelar</button></div>' +
          '<p class="swap-fineprint">A tua sugestão fica em revisão. Não é publicada automaticamente.</p>' +
        '</form>'
      : '<button type="button" class="btn btn-ghost swap-open" data-suggest-swap="general">Sugerir uma troca</button>';

    return '<div class="swap-ask swap-ask-general">' +
      '<div class="swap-ask-head"><span class="swap-emoji" aria-hidden="true">💡</span>' +
        '<div><strong>Sugerir uma troca</strong>' +
        '<p>Conheces um substituto para algum ingrediente? Propõe a troca e diz para que restrição serve — a equipa revê antes de entrar na app.</p></div>' +
      '</div>' +
      (pending.length ? '<p class="swap-note">Obrigado! Já tens ' + pending.length + ' ' + plural(pending.length, 'sugestão em revisão', 'sugestões em revisão') + ' nesta receita.</p>' : '') +
      list + form +
    '</div>';
  }

  function swapIdeasFor(recipeId, dietId) {
    return (state.substitutionIdeas || []).filter(function (item) {
      return item.recipeId === recipeId && item.dietId === dietId;
    });
  }

  function swapAskHtml(recipe) {
    var missing = state.restrictions.map(function (dietId) {
      return { dietId: dietId, plan: adaptationPlanFor(recipe, dietId) };
    }).filter(function (entry) {
      return entry.plan && !entry.plan.version && entry.plan.unresolved.length;
    });

    return missing.map(function (entry) {
      var diet = restrictionById[entry.dietId];
      var ideas = swapIdeasFor(recipe.id, entry.dietId);
      var pending = ideas.filter(function (idea) { return idea.status === 'pending'; });
      var list = ideas.length
        ? '<ul class="swap-list">' + ideas.map(function (idea) {
            return '<li><strong>' + esc(idea.ingredient) + '</strong> → ' + esc(idea.suggestion) +
              '<span class="swap-status is-' + (idea.status === 'pending' ? 'pending' : 'draft') + '">' + (idea.status === 'pending' ? 'Em revisão' : 'Guardada') + '</span></li>';
          }).join('') + '</ul>'
        : '';
      var form = ui.swapOpen === entry.dietId
        ? '<form class="swap-form" id="swapForm" data-swap-diet="' + entry.dietId + '" novalidate>' +
            '<label class="swap-field"><span>Ingrediente</span><select id="swapIngredient">' +
              entry.plan.unresolved.map(function (name) { return '<option value="' + esc(name) + '">' + esc(name) + '</option>'; }).join('') +
            '</select></label>' +
            '<label class="swap-field"><span>Substituir por</span><input id="swapSuggestion" type="text" maxlength="80" placeholder="Ex.: arroz integral cozido" autocomplete="off"></label>' +
            '<label class="swap-field"><span>Nota (opcional)</span><input id="swapNote" type="text" maxlength="140" placeholder="Quantidade, marca ou truque" autocomplete="off"></label>' +
            '<div class="swap-actions"><button type="submit" class="btn btn-primary">Enviar para revisão</button><button type="button" class="text-btn" data-cancel-swap>Cancelar</button></div>' +
            '<p class="swap-fineprint">A tua sugestão fica em revisão. Não é publicada automaticamente.</p>' +
          '</form>'
        : '<button type="button" class="btn btn-ghost swap-open" data-suggest-swap="' + entry.dietId + '">Sugerir substituição</button>';

      return '<div class="swap-ask">' +
        '<div class="swap-ask-head"><span class="swap-emoji" aria-hidden="true">🤝</span>' +
          '<div><strong>Falta uma troca para ' + esc(diet.label) + '</strong>' +
          '<p>Ainda não sabemos o que usar em vez de <em>' + entry.plan.unresolved.map(esc).join(', ') + '</em>. Se souberes, sugere — a equipa revê antes de entrar na app.</p></div>' +
        '</div>' +
        (pending.length ? '<p class="swap-note">Obrigado! Já tens ' + pending.length + ' ' + plural(pending.length, 'sugestão em revisão', 'sugestões em revisão') + '.</p>' : '') +
        list + form +
      '</div>';
    }).join('');
  }

  function submitSwapSuggestion(dietId, suffix) {
    if (!detailId || !recipeById[detailId] || !restrictionById[dietId]) return;
    if (!state.auth || !state.auth.signedIn) {
      toast('Inicia sessão para enviares a sugestão.');
      openAuthGate();
      return;
    }
    suffix = suffix || '';
    var ingredientInput = $('#swapIngredient' + suffix);
    var suggestionInput = $('#swapSuggestion' + suffix);
    var noteInput = $('#swapNote' + suffix);
    var ingredient = ingredientInput ? ingredientInput.value : '';
    var suggestion = suggestionInput ? suggestionInput.value.trim() : '';
    var note = noteInput ? noteInput.value.trim() : '';
    if (!ingredient) { toast('Escolhe o ingrediente a substituir.'); return; }
    if (suggestion.length < 2) {
      if (suggestionInput) suggestionInput.focus();
      toast('Escreve por o que substituir.');
      return;
    }
    var item = {
      id: 'swap-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      recipeId: detailId,
      dietId: dietId,
      ingredient: ingredient.slice(0, 80),
      suggestion: suggestion.slice(0, 80),
      note: note.slice(0, 140),
      status: 'draft',
      createdAt: Date.now()
    };
    state.substitutionIdeas = (state.substitutionIdeas || []).concat(item).slice(-60);
    ui.swapOpen = null;
    saveState();
    refreshDetail();
    renderProfile();
    toast('Sugestão guardada. A enviar…');
    submitSwapToCloud(item);
  }

  function submitSwapToCloud(item) {
    var client = window.WB_CLOUD && window.WB_CLOUD.client;
    if (!client) {
      toast('Sugestão guardada neste dispositivo.');
      return;
    }
    client.auth.getSession().then(function (result) {
      var session = result && result.data && result.data.session;
      if (!session || !session.user) {
        toast('Sugestão guardada neste dispositivo. Inicia sessão para a enviares para revisão.');
        return;
      }
      return client.from('recipe_suggestions').insert({
        profile_id: session.user.id,
        recipe_id: item.recipeId,
        diet_id: item.dietId,
        ingredient: item.ingredient,
        suggestion: item.suggestion,
        note: item.note || null,
        status: 'pending'
      }).select('id').single().then(function (inserted) {
        if (inserted.error) throw inserted.error;
        item.cloudId = inserted.data && inserted.data.id;
        item.status = 'pending';
        saveState();
        refreshDetail();
        renderProfile();
        toast('Sugestão enviada para revisão ✓');
      });
    }).catch(function (error) {
      if (window.console && console.warn) console.warn('World Bites: sugestão de substituição falhou.', error && error.message);
      toast('Sugestão guardada neste dispositivo. O envio falhou.');
    });
  }

  function adaptationDate(timestamp) {
    try {
      return new Date(timestamp).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' });
    } catch (error) { return ''; }
  }

  function savedAdaptationsHtml(recipe) {
    var saved = adaptationsFor(recipe.id);
    if (!saved.length) return '';
    return '<div class="saved-adaptations">' +
      '<div class="versions-head"><strong>As tuas versões</strong><span>' + saved.length + ' ' + plural(saved.length, 'guardada', 'guardadas') + '</span></div>' +
      saved.map(function (item) {
        return '<div class="version-row"><div><strong>' + esc(item.title) + '</strong><small>' + adaptationDate(item.createdAt) + '</small></div>' +
          '<div class="version-actions"><button type="button" class="text-btn" data-apply-adaptation="' + item.id + '">Aplicar</button>' +
          '<button type="button" class="version-remove" data-delete-adaptation="' + item.id + '" aria-label="Eliminar adaptação">×</button></div></div>';
      }).join('') +
    '</div>';
  }

  function openDetail(id) {
    var recipe = recipeById[id];
    if (!recipe) return;
    var wasOpen = detailId === id;

    if (detailId !== id) ui.detailServings = recipe.servings;
    detailId = id;
    if (!wasOpen) ui.swapOpen = null;
    if (state.seenRecipes.indexOf(id) === -1) {
      state.seenRecipes = state.seenRecipes.concat(id).slice(-120);
      state.recipeOpenCount = (state.recipeOpenCount || 0) + 1;
      if (state.recipeOpenCount % INTERSTITIAL_EVERY === 0) state.pendingInterstitial = true;
      saveState();
    }
    if (!wasOpen) lastFocus = document.activeElement;
    var country = countryById[recipe.country];
    var tags = orderedTags(recipe);
    var fav = state.favorites.indexOf(id) !== -1;
    var inList = state.shopping.some(function (group) { return group.recipeId === id; });
    var servings = currentServings(recipe);
    var servingOptions = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (n) {
      return '<option value="' + n + '" ' + (servings === n ? 'selected' : '') + '>' + n + ' ' + plural(n, 'pessoa', 'pessoas') + '</option>';
    }).join('');

    $('#detailSheet').innerHTML =
      '<div class="detail-hero">' +
        '<img src="' + esc(recipe.image) + '" alt="' + esc(recipe.title) + '">' +
        '<div class="detail-bar">' +
          '<button type="button" class="round-btn" data-detail-close aria-label="Voltar às receitas">' + ICON.arrowLeft + '</button>' +
          '<button type="button" class="round-btn fav-btn ' + (fav ? 'is-active' : '') + '" data-fav="' + recipe.id + '" aria-pressed="' + fav + '" aria-label="' + (fav ? 'Remover dos favoritos' : 'Guardar nos favoritos') + ': ' + esc(recipe.title) + '">' + ICON.heart + '</button>' +
        '</div>' +
        '<div class="detail-flag"><span class="flag-chip">' + flagImg(country) + esc(country.name) + '</span></div>' +
      '</div>' +
      '<div class="detail-content">' +
        '<h1>' + esc(recipe.title) + '</h1>' +
        '<p class="detail-desc">' + esc(recipe.description) + '</p>' +
        (recipe.viral ? '<p class="viral-note">' + ICON.tiktok + 'Viral no TikTok</p>' : '') +
        '<div class="detail-stats four">' +
          '<div class="detail-stat"><span>Tempo</span><strong>' + timeLabel(recipe.minutes) + '</strong></div>' +
          '<div class="detail-stat"><span>Pessoas</span><strong>' + servings + '</strong></div>' +
          '<div class="detail-stat"><span>Dificuldade</span><strong>' + esc(recipe.difficulty) + '</strong></div>' +
          '<div class="detail-stat"><span>Calorias</span><strong>~' + nutritionFor(recipe).calories + ' kcal</strong></div>' +
        '</div>' +
        nutritionPanelHtml(recipe) +
        '<div class="detail-tags">' + tags.map(tagPill).join('') + '</div>' +
        recipeOriginNoteHtml(recipe) +
        allergenPanelHtml(recipe) +
        '<div class="detail-actions">' +
          '<button type="button" class="btn ' + (inList ? 'btn-ghost' : 'btn-primary') + '" data-add-shopping="' + recipe.id + '">' +
            ICON.bag + (inList ? 'Atualizar lista · ' + servings + ' pessoas' : 'Adicionar à lista · ' + servings + ' pessoas') +
          '</button>' +
          '<button type="button" class="btn btn-ghost fav-text ' + (fav ? 'is-saved' : '') + '" data-fav="' + recipe.id + '" aria-pressed="' + fav + '">' +
            ICON.heart + '<span>' + (fav ? 'Remover dos favoritos' : 'Guardar nos favoritos') + '</span>' +
          '</button>' +
        '</div>' +
        '<div class="allergen-warning">' +
          '<span class="aw-icon" aria-hidden="true">⚠️</span>' +
          '<div><strong>Confirma sempre os rótulos</strong><p>Confirma sempre os rótulos e o risco de contaminação cruzada. As adaptações são sugestões, não uma garantia de segurança alimentar.</p></div>' +
        '</div>' +
        '<section class="detail-section">' +
          '<h2>Ingredientes</h2>' +
          '<p class="sub">Quantidades para ' + servings + ' ' + plural(servings, 'pessoa', 'pessoas') + ' · adaptações disponíveis</p>' +
          '<div class="serving-picker">' +
            '<label for="detailServings"><span>Quantas pessoas vão comer?</span><small>A receita base serve ' + recipe.servings + '.</small></label>' +
            '<select id="detailServings" aria-label="Número de pessoas">' + servingOptions + '</select>' +
          '</div>' +
          '<ul class="ingredients">' + ingredientListHtml(recipe, servings) + '</ul>' +
          adaptationPanelHtml(recipe) +
        '</section>' +
        '<section class="detail-section">' +
          '<h2>Modo de preparação</h2>' +
          '<p class="sub">' + recipe.steps.length + ' passos simples</p>' +
          '<ol class="steps">' + recipe.steps.map(function (step) { return '<li><span>' + esc(step) + '</span></li>'; }).join('') + '</ol>' +
        '</section>' +
        '<div class="chef-tip"><span>💡 Dica do chef</span><p>' + esc(recipe.tip) + '</p></div>' +
        nextRecipesHtml(recipe) +
        '<p class="detail-credits">' + flagImg(country) + ' ' + esc(country.name) + ' · Fotografia: Wikimedia Commons</p>' +
      '</div>';

    $('#detailOverlay').hidden = false;
    $('#detailOverlay').scrollTop = 0;
    syncLock();
    var closeBtn = $('#detailOverlay [data-detail-close]');
    if (closeBtn && !wasOpen) closeBtn.focus();
  }

  function closeDetail() {
    detailId = null;
    $('#detailOverlay').hidden = true;
    $('#detailSheet').innerHTML = '';
    syncLock();
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    lastFocus = null;
    renderAll();
    maybeShowInterstitial();
  }

  function refreshDetail() {
    if (!detailId) return;
    var overlay = $('#detailOverlay');
    var scroll = overlay ? overlay.scrollTop : 0;
    openDetail(detailId);
    if (overlay) overlay.scrollTop = scroll;
  }

  function syncDetail(id) {
    if (detailId !== id) return;
    var fav = state.favorites.indexOf(id) !== -1;
    $$('#detailOverlay [data-fav]').forEach(function (button) {
      button.classList.toggle('is-active', fav && button.classList.contains('fav-btn'));
      button.classList.toggle('is-saved', fav && button.classList.contains('fav-text'));
      button.setAttribute('aria-pressed', String(fav));
      button.setAttribute('aria-label', (fav ? 'Remover dos favoritos' : 'Guardar nos favoritos') + ': ' + recipeById[id].title);
      if (button.classList.contains('fav-text')) {
        var text = button.querySelector('span');
        if (text) text.textContent = fav ? 'Remover dos favoritos' : 'Guardar nos favoritos';
      }
    });
    var shopBtn = $('#detailOverlay [data-add-shopping]');
    if (shopBtn) {
      var inList = state.shopping.some(function (group) { return group.recipeId === id; });
      var portions = currentServings(recipeById[id]);
      shopBtn.classList.toggle('btn-primary', !inList);
      shopBtn.classList.toggle('btn-ghost', inList);
      shopBtn.innerHTML = ICON.bag + (inList ? 'Atualizar lista · ' + portions + ' pessoas' : 'Adicionar à lista · ' + portions + ' pessoas');
    }
  }

  /* ---------- ações ---------- */
  function toggleRestriction(id) {
    if (!restrictionById[id]) return;
    var on = state.restrictions.indexOf(id) !== -1;
    if (on) {
      state.restrictions = state.restrictions.filter(function (tag) { return tag !== id; });
      saveState();
      renderAll();
      toast('Restrição removida');
      return;
    }
    state.restrictions = state.restrictions.concat(id);
    saveState();
    renderAll();
    toast('Adicionada: ' + restrictionById[id].label);
  }

  function recordAdaptation(recipeId, title) {
    var recipe = recipeById[recipeId];
    if (!recipe) return false;
    var changes = state.substitutions[recipeId];
    if (!changes || !Object.keys(changes).length) {
      toast('Aplica uma adaptação antes de guardares.');
      return false;
    }
    state.adaptations.push({
      id: 'adapt-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      recipeId: recipeId,
      title: title || ('Adaptação ' + (adaptationsFor(recipeId).length + 1)),
      changes: JSON.parse(JSON.stringify(changes)),
      createdAt: Date.now()
    });
    saveState();
    return true;
  }

  function saveCurrentAdaptation(recipeId) {
    if (!recordAdaptation(recipeId)) return;
    refreshDetail();
    toast('Adaptação guardada no histórico ✓');
  }

  function applyAdaptation(adaptationId) {
    var item = state.adaptations.filter(function (entry) { return entry.id === adaptationId; })[0];
    if (!item) return;
    state.substitutions[item.recipeId] = JSON.parse(JSON.stringify(item.changes));
    if (state.recipeDiets[item.recipeId]) delete state.recipeDiets[item.recipeId];
    saveState();
    refreshDetail();
    toast('Adaptação aplicada');
  }

  function deleteAdaptation(adaptationId) {
    state.adaptations = state.adaptations.filter(function (entry) { return entry.id !== adaptationId; });
    saveState();
    refreshDetail();
    toast('Adaptação removida do histórico');
  }

  function toggleFavorite(id) {
    if (!recipeById[id]) return;
    var on = state.favorites.indexOf(id) !== -1;
    if (on) state.favorites = state.favorites.filter(function (fav) { return fav !== id; });
    else state.favorites = state.favorites.concat(id);
    saveState();
    renderAll();
    syncDetail(id);
    if (!$('#searchOverlay').hidden) renderSearch();
    toast(on ? 'Removida dos favoritos' : 'Guardada nos favoritos ❤️');
  }

  function addToShopping(id, servings) {
    var recipe = recipeById[id];
    if (!recipe) return;
    var target = clampServings(servings, detailId === id && ui.detailServings ? ui.detailServings : recipe.servings);
    var factor = target / recipe.servings;
    var existing = state.shopping.filter(function (group) { return group.recipeId === id; })[0];
    var items = recipe.ingredients.map(function (item, index) {
      var eff = effectiveIngredient(recipe, index);
      var previous = existing && existing.items[index];
      return { q: scaleQuantity(eff.q, factor), baseQ: eff.q, n: eff.n, checked: previous ? !!previous.checked : false };
    });
    if (existing) {
      existing.servings = target;
      existing.items = items;
    } else {
      state.shopping.push({ recipeId: id, servings: target, items: items });
    }
    saveState();
    renderShopping();
    syncDetail(id);
    toast(existing ? 'Lista atualizada para ' + target + ' ' + plural(target, 'pessoa', 'pessoas') + ' 🛒' : 'Ingredientes para ' + target + ' ' + plural(target, 'pessoa', 'pessoas') + ' adicionados 🛒');
  }

  function updateShoppingServings(recipeId, servings) {
    var recipe = recipeById[recipeId];
    var group = state.shopping.filter(function (entry) { return entry.recipeId === recipeId; })[0];
    if (!recipe || !group) return;
    var target = clampServings(servings, recipe.servings);
    var factor = target / recipe.servings;
    group.servings = target;
    group.items = recipe.ingredients.map(function (item, index) {
      var eff = effectiveIngredient(recipe, index);
      var previous = group.items[index];
      return { q: scaleQuantity(eff.q, factor), baseQ: eff.q, n: eff.n, checked: previous ? !!previous.checked : false };
    });
    saveState();
    renderShopping();
    if (detailId === recipeId) refreshDetail();
    toast('Quantidades ajustadas para ' + target + ' ' + plural(target, 'pessoa', 'pessoas'));
  }

  function removeShopping(id) {
    state.shopping = state.shopping.filter(function (group) { return group.recipeId !== id; });
    saveState();
    renderShopping();
    syncDetail(id);
    toast('Receita removida da lista');
  }

  function clearShopping() {
    if (!state.shopping.length) return;
    if (!window.confirm('Remover todos os itens da lista de compras?')) return;
    state.shopping = [];
    saveState();
    renderShopping();
    toast('Lista de compras limpa');
  }

  function toast(message) {
    var element = $('#toast');
    if (!element) return;
    element.textContent = message;
    element.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { element.classList.remove('is-visible'); }, 2600);
  }

  /* ---------- favoritos ---------- */
  function renderFavorites() {
    var body = $('#favoritesBody');
    var favs = state.favorites.map(function (id) { return recipeById[id]; }).filter(function (recipe) {
      return recipe && isCompatible(recipe);
    });
    var hidden = state.favorites.length - favs.length;

    if (!favs.length) {
      body.innerHTML = emptyState({
        emoji: hidden ? '🙈' : '💛',
        title: hidden ? 'As tuas favoritas estão escondidas' : 'Ainda não guardaste nada',
        text: hidden
          ? 'As receitas que guardaste não cumprem as tuas restrições atuais. Ajusta as preferências para as voltares a ver.'
          : 'Toca no coração de qualquer receita e ela aparece aqui, pronta para a próxima vez.',
        action: hidden
          ? '<button type="button" class="btn btn-ghost" data-goto-profile>Ajustar restrições</button>'
          : '<button type="button" class="btn btn-primary" data-goto-explore>Explorar receitas</button>'
      });
      return;
    }

    var note = '';
    if (hidden) {
      note = '<p class="note-line">' + hidden + ' ' +
        plural(hidden, 'receita guardada fica', 'receitas guardadas ficam') + ' escondida' + (hidden === 1 ? '' : 's') +
        ' por ' + plural(hidden, 'não ser compatível', 'não serem compatíveis') + ' com as tuas restrições.</p>';
    }
    body.innerHTML = '<div class="recipe-grid">' + favs.map(cardHtml).join('') + '</div>' + note;
  }

  /* ---------- lista de compras ---------- */
  function renderShopping() {
    var body = $('#shoppingBody');
    var groups = state.shopping.filter(function (group) { return recipeById[group.recipeId]; });

    if (!groups.length) {
      body.innerHTML = emptyState({
        emoji: '🛒',
        title: 'A lista está vazia',
        text: 'Abre uma receita e toca em “Adicionar à lista de compras” para juntares todos os ingredientes de uma vez.',
        action: '<button type="button" class="btn btn-primary" data-goto-explore>Descobrir receitas</button>'
      });
      return;
    }

    var allItems = [];
    groups.forEach(function (group) { allItems = allItems.concat(group.items); });
    var total = allItems.length;
    var done = allItems.filter(function (item) { return item.checked; }).length;
    var pct = total ? Math.round((done / total) * 100) : 0;

    body.innerHTML =
      '<div class="shopping-top">' +
        '<span class="shop-summary"><strong>' + total + ' ' + plural(total, 'ingrediente', 'ingredientes') + '</strong> em ' +
          groups.length + ' ' + plural(groups.length, 'receita', 'receitas') + ' · ' + done + ' ' + plural(done, 'marcado', 'marcados') + '</span>' +
        '<button type="button" class="text-btn" data-clear-shopping>Limpar tudo</button>' +
      '</div>' +
      '<div class="progress" aria-hidden="true"><span style="width:' + pct + '%"></span></div>' +
      groups.map(shoppingGroupHtml).join('') +
      '<p class="note-line">' + (done === total ? 'Tudo pronto para ir para a cozinha. 🍳' : 'Toca num ingrediente para o marcares como comprado.') + '</p>';
  }

  function shoppingGroupHtml(group) {
    var recipe = recipeById[group.recipeId];
    var country = countryById[recipe.country];
    var servings = clampServings(group.servings, recipe.servings);
    var servingsOptions = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (n) {
      return '<option value="' + n + '" ' + (servings === n ? 'selected' : '') + '>' + n + ' ' + plural(n, 'pessoa', 'pessoas') + '</option>';
    }).join('');
    var done = group.items.filter(function (item) { return item.checked; }).length;
    var items = group.items.map(function (item, index) {
      return '<li><label class="check-row">' +
        '<input type="checkbox" data-shop-check="' + recipe.id + '" data-index="' + index + '" ' + (item.checked ? 'checked' : '') + '>' +
        '<span class="check-box" aria-hidden="true">' + ICON.check + '</span>' +
        '<span class="check-text"><span class="qty">' + esc(item.q) + '</span>' + esc(item.n) + '</span>' +
        '</label></li>';
    }).join('');

    return '<article class="shop-group">' +
      '<div class="shop-head">' +
        '<div class="shop-title">' + flagImg(country) +
          '<div><h3>' + esc(recipe.title) + '</h3>' +
          '<p>' + group.items.length + ' ' + plural(group.items.length, 'ingrediente', 'ingredientes') + ' · ' + done + '/' + group.items.length + '</p></div>' +
        '</div>' +
        '<div class="shop-head-actions">' +
          '<label class="shop-servings">Para <select data-shop-servings="' + recipe.id + '" aria-label="Pessoas para ' + esc(recipe.title) + '">' + servingsOptions + '</select></label>' +
          '<button type="button" class="shop-remove" data-shop-remove="' + recipe.id + '" aria-label="Remover ' + esc(recipe.title) + ' da lista">×</button>' +
        '</div>' +
      '</div>' +
      '<p class="shop-basis">Quantidades para ' + servings + ' ' + plural(servings, 'pessoa', 'pessoas') + ' · base da receita: ' + recipe.servings + '.</p>' +
      '<ul class="shop-items">' + items + '</ul>' +
      '</article>';
  }

  /* ---------- perfil ---------- */
  function adaptationHistoryHtml() {
    var items = state.adaptations.slice().sort(function (a, b) { return b.createdAt - a.createdAt; });
    var rows = items.slice(0, 5).map(function (item) {
      var recipe = recipeById[item.recipeId];
      return '<div class="history-row">' +
        '<div><strong>' + esc(item.title) + '</strong><small>' + esc(recipe ? recipe.title : 'Receita') + ' · ' + adaptationDate(item.createdAt) + '</small></div>' +
        (recipe ? '<button type="button" class="text-btn" data-open="' + recipe.id + '">Abrir</button>' : '') +
      '</div>';
    }).join('');

    return '<section class="panel" id="adaptationsBlock">' +
      '<div class="panel-head"><h2>Histórico de adaptações</h2><span class="count-pill">' + state.adaptations.length + ' ' + plural(state.adaptations.length, 'guardada', 'guardadas') + '</span></div>' +
      '<p>Todas as versões que criaste ficam aqui, prontas a reutilizar em qualquer receita.</p>' +
      (rows ? '<div class="history-list">' + rows + '</div>' : '<p class="panel-note">Ainda não guardaste adaptações. Abre uma receita, escolhe uma restrição e toca em “Guardar esta adaptação”.</p>') +
    '</section>';
  }

  function substitutionIdeasPanelHtml() {
    var items = (state.substitutionIdeas || []).slice().sort(function (a, b) { return b.createdAt - a.createdAt; }).slice(0, 5);
    var rows = items.map(function (item) {
      var recipe = recipeById[item.recipeId];
      var diet = restrictionById[item.dietId];
      return '<div class="history-row">' +
        '<div><strong>' + esc(item.ingredient) + ' → ' + esc(item.suggestion) + '</strong>' +
        '<small>' + esc(recipe ? recipe.title : 'Receita') + (diet ? ' · ' + esc(diet.label) : '') + ' · ' + adaptationDate(item.createdAt) + '</small></div>' +
        '<span class="submission-status is-' + (item.status === 'pending' ? 'pending' : 'draft') + '">' + (item.status === 'pending' ? 'Em revisão' : 'Guardada') + '</span>' +
      '</div>';
    }).join('');
    return '<section class="panel" id="suggestionsBlock">' +
      '<div class="panel-head"><h2>Trocas que sugeriste</h2><span class="count-pill">' + items.length + ' ' + plural(items.length, 'sugestão', 'sugestões') + '</span></div>' +
      '<p>Quando uma restrição não tem troca automática, podes propor uma. A equipa revê antes de publicar.</p>' +
      (rows ? '<div class="history-list">' + rows + '</div>' : '<p class="panel-note">Ainda não sugeriste nenhuma troca. Abre uma receita sem adaptação para a tua restrição e propõe um substituto.</p>') +
    '</section>';
  }

  function authProviderLabel(provider) {
    return provider === 'google' ? 'Google' : provider === 'apple' ? 'Apple' : 'Email';
  }

  function accountPanelHtml() {
    var auth = state.auth || {};
    var signedIn = !!auth.signedIn;
    var ready = authIsReady();
    return '<section class="panel account-panel" id="accountBlock">' +
      '<div class="panel-head"><h2>Conta World Bites</h2><span class="count-pill">' +
        (signedIn ? esc(authProviderLabel(auth.provider)) : 'Sem sessão') +
      '</span></div>' +
      (signedIn
        ? '<p>Sessão iniciada como <strong>' + esc(auth.email || state.email || 'conta World Bites') + '</strong>. As tuas preferências ficam ligadas a esta conta.</p>' +
          '<div class="panel-actions"><button type="button" class="btn btn-ghost" data-auth-signout>Terminar sessão</button>' +
            '<button type="button" class="text-btn danger" data-delete-account>Apagar conta</button></div>' +
          '<p class="panel-note">Ao apagar a conta eliminas as tuas preferências, favoritos, lista de compras e receitas em análise. As receitas já publicadas ficam no catálogo, sem ligação à conta. Detalhes na <a href="/privacidade">Política de Privacidade</a>.</p>'
        : '<p>Podes usar a World Bites sem conta: as tuas restrições, favoritos e lista de compras ficam neste dispositivo.</p>' +
          '<p class="panel-note">' + (ready
            ? 'Cria conta só se quiseres levar as tuas preferências para outros dispositivos.'
            : 'O registo está temporariamente indisponível. A app continua a funcionar sem conta.') + '</p>' +
          '<div class="panel-actions"><button type="button" class="btn btn-primary" data-open-auth>Criar conta ou entrar</button></div>') +
    '</section>';
  }

  function submissionStatusLabel(status) {
    if (status === 'approved') return 'Publicada';
    if (status === 'rejected') return 'Recusada';
    if (status === 'draft') return 'Guardada';
    return 'Em revisão';
  }

  function loadAdminStatus() {
    var client = window.WB_CLOUD && window.WB_CLOUD.client;
    if (!client || !state.auth || !state.auth.signedIn) {
      if (state.auth) state.auth.isAdmin = false;
      adminQueue = { loaded: false, loading: false, publishing: false, submissions: [], suggestions: [], approved: [], reports: [], error: '' };
      return;
    }
    client.from('admins').select('email').limit(1).then(function (res) {
      var isAdmin = !res.error && Array.isArray(res.data) && res.data.length > 0;
      if (!!state.auth.isAdmin !== isAdmin) {
        state.auth.isAdmin = isAdmin;
        saveState();
      }
      if (isAdmin) loadAdminQueue();
      else if (ui.tab === 'profile') renderProfile();
    }).catch(function () {
      state.auth.isAdmin = false;
    });
  }

  function loadAdminQueue() {
    var client = window.WB_CLOUD && window.WB_CLOUD.client;
    if (!client || !state.auth || !state.auth.isAdmin) return;
    adminQueue.loading = true;
    if (ui.tab === 'profile') renderProfile();
    var submissionFields = 'id,title,country_id,zone_id,minutes,servings,difficulty,description,image_url,ingredients,steps,tested_swaps,status,created_at';
    Promise.all([
      client.from('user_recipes').select(submissionFields).eq('status', 'pending').order('created_at', { ascending: true }).limit(50),
      client.from('recipe_suggestions').select('id,recipe_id,diet_id,ingredient,suggestion,note,status,created_at').eq('status', 'pending').order('created_at', { ascending: true }).limit(50),
      client.from('user_recipes').select(submissionFields).eq('status', 'approved').is('published_recipe_id', null).order('created_at', { ascending: true }).limit(50),
      client.from('content_reports').select('id,recipe_id,reason,details,email,source,status,created_at').eq('status', 'pending').order('created_at', { ascending: false }).limit(50)
    ]).then(function (results) {
      var submissions = results[0] || {};
      var suggestions = results[1] || {};
      var approved = results[2] || {};
      var reports = results[3] || {};
      adminQueue.submissions = Array.isArray(submissions.data) ? submissions.data : [];
      adminQueue.suggestions = Array.isArray(suggestions.data) ? suggestions.data : [];
      adminQueue.approved = Array.isArray(approved.data) ? approved.data : [];
      adminQueue.reports = Array.isArray(reports.data) ? reports.data : [];
      adminQueue.error = (submissions.error || suggestions.error || approved.error || reports.error) ? 'Não foi possível carregar a fila de revisão.' : '';
      adminQueue.loaded = true;
      adminQueue.loading = false;
      if (ui.tab === 'profile') renderProfile();
    }).catch(function (error) {
      if (window.console && console.warn) console.warn('World Bites: fila de revisão indisponível.', error && error.message);
      adminQueue.loading = false;
      adminQueue.error = 'Não foi possível carregar a fila de revisão.';
      if (ui.tab === 'profile') renderProfile();
    });
  }

  function reviewAdminItem(action, id) {
    var client = window.WB_CLOUD && window.WB_CLOUD.client;
    if (!client || !state.auth || !state.auth.isAdmin || !id) return;
    if (action.indexOf('report-') === 0) {
      var reportStatus = action === 'report-resolve' ? 'resolved' : 'dismissed';
      client.from('content_reports').update({ status: reportStatus }).eq('id', id).then(function (res) {
        if (res.error) {
          toast('Não foi possível guardar a denúncia.');
          return;
        }
        toast(reportStatus === 'resolved' ? 'Denúncia tratada.' : 'Denúncia ignorada.');
        loadAdminQueue();
      }).catch(function () {
        toast('Não foi possível guardar a denúncia.');
      });
      return;
    }
    var table = action.indexOf('suggestion-') === 0 ? 'recipe_suggestions' : 'user_recipes';
    var status = /approve$/.test(action) ? 'approved' : 'rejected';
    client.from(table).update({ status: status }).eq('id', id).then(function (res) {
      if (res.error) {
        toast('Não foi possível guardar a decisão.');
        return;
      }
      toast(status === 'approved' ? 'Aprovada. Fica à espera de publicação no domingo — ou usa “Publicar já”.' : 'Recusado.');
      loadAdminQueue();
    }).catch(function () {
      toast('Não foi possível guardar a decisão.');
    });
  }

  /* Publicação semanal: domingos às 20:00 de Lisboa. */
  function lisbonOffsetMs(date) {
    try {
      var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Lisbon', timeZoneName: 'longOffset' }).formatToParts(date);
      var name = (parts.filter(function (part) { return part.type === 'timeZoneName'; })[0] || {}).value || 'GMT+00:00';
      var match = name.match(/GMT([+-])(\d{2}):(\d{2})/);
      if (!match) return 0;
      var minutes = Number(match[2]) * 60 + Number(match[3]);
      return (match[1] === '-' ? -1 : 1) * minutes * 60000;
    } catch (error) {
      return 0;
    }
  }

  function nextPublishDate(now) {
    var current = now || new Date();
    for (var day = 0; day < 8; day += 1) {
      var probe = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), current.getUTCDate() + day, 12, 0, 0));
      var weekday = '';
      try {
        weekday = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Lisbon', weekday: 'short' }).format(probe);
      } catch (error) {
        weekday = '';
      }
      if (weekday !== 'Sun') continue;
      var offset = lisbonOffsetMs(probe);
      var candidate = new Date(Date.UTC(probe.getUTCFullYear(), probe.getUTCMonth(), probe.getUTCDate(), 20, 0, 0) - offset);
      if (candidate.getTime() > current.getTime()) return candidate;
    }
    return null;
  }

  function publishDateLabel(date) {
    if (!date) return 'domingo às 20:00';
    try {
      return new Intl.DateTimeFormat('pt-PT', {
        timeZone: 'Europe/Lisbon', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'
      }).format(date);
    } catch (error) {
      return 'domingo às 20:00';
    }
  }

  function slugifyRecipeId(title) {
    var text = String(title || '');
    if (text.normalize) text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  }

  function uniqueRecipeId(base) {
    var slug = base || 'receita-da-comunidade';
    if (!recipeById[slug]) return slug;
    var suffix = 2;
    while (recipeById[slug + '-' + suffix]) suffix += 1;
    return slug + '-' + suffix;
  }

  function publishedRecipeRow(item, id) {
    return {
      id: id,
      country_id: item.country_id,
      title: String(item.title || 'Receita da comunidade').slice(0, 80),
      description: item.description || '',
      image_url: item.image_url || null,
      minutes: Number(item.minutes) > 0 ? Math.round(Number(item.minutes)) : 30,
      servings: Number(item.servings) > 0 ? Math.round(Number(item.servings)) : 4,
      difficulty: ['Fácil', 'Médio', 'Difícil'].indexOf(item.difficulty) !== -1 ? item.difficulty : 'Médio',
      ingredients: (item.ingredients || []).map(function (line) {
        var text = typeof line === 'string' ? line : (line && line.name) || '';
        return { quantity: '', name: String(text).slice(0, 160) };
      }).filter(function (line) { return line.name; }),
      steps: (item.steps || []).map(function (line) {
        return String(typeof line === 'string' ? line : (line && line.name) || '').slice(0, 400);
      }).filter(Boolean),
      tip: null,
      diet_ids: [],
      meal_type_ids: ['lunch', 'dinner'],
      is_exclusive: true,
      is_published: true
    };
  }

  function publishSubmission(item, quiet) {
    var client = window.WB_CLOUD && window.WB_CLOUD.client;
    if (!client || !state.auth || !state.auth.isAdmin || !item) return Promise.resolve(false);
    if (!item.country_id || !countryById[item.country_id]) {
      if (!quiet) toast('Esta receita é de um país que ainda não está no catálogo.');
      return Promise.resolve(false);
    }
    var attempt = function (id) {
      var row = publishedRecipeRow(item, id);
      return client.from('recipes').insert(row).select('id').single().then(function (inserted) {
        if (inserted.error) {
          if (inserted.error.code === '23505') return attempt(id + '-' + Math.floor(Math.random() * 900 + 100));
          throw inserted.error;
        }
        return client.from('user_recipes').update({
          status: 'published',
          published_recipe_id: row.id,
          published_at: new Date().toISOString()
        }).eq('id', item.id);
      });
    };
    return attempt(uniqueRecipeId(slugifyRecipeId(item.title))).then(function (updated) {
      if (updated && updated.error) throw updated.error;
      if (!quiet) toast('Publicada no catálogo. Aparece a todos quando abrirem a app ✓');
      return true;
    }).catch(function (error) {
      if (window.console && console.warn) console.warn('World Bites: publicação falhou.', error && error.message);
      if (!quiet) toast('Não foi possível publicar agora. Tenta outra vez.');
      return false;
    });
  }

  function publishAllApproved() {
    var client = window.WB_CLOUD && window.WB_CLOUD.client;
    if (!client || !state.auth || !state.auth.isAdmin || adminQueue.publishing) return;
    var list = adminQueue.approved.slice();
    if (!list.length) {
      toast('Não há receitas aprovadas à espera de publicação.');
      return;
    }
    adminQueue.publishing = true;
    if (ui.tab === 'profile') renderProfile();
    var published = 0;
    var failed = 0;
    var chain = Promise.resolve();
    list.forEach(function (item) {
      chain = chain.then(function () {
        return publishSubmission(item, true).then(function (ok) {
          if (ok) published += 1;
          else failed += 1;
        });
      });
    });
    chain.then(function () {
      adminQueue.publishing = false;
      if (!published && !failed) {
        toast('Não há receitas aprovadas à espera de publicação.');
      } else {
        toast(published + ' ' + plural(published, 'receita publicada', 'receitas publicadas') + (failed ? ' · ' + failed + ' com problema' : ''));
      }
      loadAdminQueue();
    });
  }

  function adminScheduleHtml() {
    var waiting = adminQueue.approved.length;
    return '<div class="admin-schedule">' +
      '<strong>Publicação semanal · domingos às 20:00 (Lisboa)</strong>' +
      '<p>Durante a semana aprovas ou recusas. Ao domingo às 20:00 as receitas aprovadas entram no catálogo automaticamente — não precisas de carregar em nada.</p>' +
      '<span class="admin-schedule-next">Próxima publicação: ' + esc(publishDateLabel(nextPublishDate(new Date()))) + '</span>' +
      '<span class="admin-schedule-wait">' + (waiting ? waiting + ' ' + plural(waiting, 'receita aprovada à espera', 'receitas aprovadas à espera') : 'Sem receitas aprovadas à espera.') + '</span>' +
    '</div>';
  }

  function adminReviewPanelHtml() {
    if (!state.auth || !state.auth.isAdmin) return '';
    var subRows = adminQueue.submissions.map(function (item) {
      var country = countryById[item.country_id] || {};
      var ingredients = (item.ingredients || []).map(function (line) { return esc(typeof line === 'string' ? line : (line && line.name) || ''); }).filter(Boolean).join(' · ');
      var steps = (item.steps || []).map(function (line, index) { return (index + 1) + '. ' + esc(typeof line === 'string' ? line : ''); }).join(' ');
      var testedSwaps = (item.tested_swaps || []).map(function (line) { return esc(typeof line === 'string' ? line : ''); }).filter(Boolean);
      return '<li class="admin-row">' +
        (item.image_url ? '<img class="admin-thumb" src="' + esc(item.image_url) + '" alt="" loading="lazy">' : '<span class="admin-thumb is-empty" aria-hidden="true">🍽️</span>') +
        '<div class="admin-copy"><strong>' + esc(item.title) + '</strong>' +
          '<small>' + esc(country.name || item.country_id || 'Sem país') + ((submissionZoneById[item.zone_id] || {}).name ? ' · ' + esc(submissionZoneById[item.zone_id].name) : '') + ' · ' + adaptationDate(item.created_at) + '</small>' +
          '<p>' + esc(item.description || '') + '</p>' +
          (testedSwaps.length
            ? '<p><strong>Trocas que já testou:</strong> ' + testedSwaps.join(' · ') + '</p>'
            : '') +
          '<details><summary>Ver ingredientes e passos</summary>' +
            '<p><strong>Ingredientes:</strong> ' + ingredients + '</p>' +
            '<p><strong>Passos:</strong> ' + steps + '</p>' +
          '</details>' +
        '</div>' +
        '<div class="admin-actions">' +
          '<button type="button" class="btn btn-primary" data-admin="recipe-approve" data-id="' + esc(item.id) + '">Aprovar</button>' +
          '<button type="button" class="text-btn" data-admin="recipe-reject" data-id="' + esc(item.id) + '">Recusar</button>' +
        '</div>' +
      '</li>';
    }).join('');
    var ideaRows = adminQueue.suggestions.map(function (item) {
      var recipe = recipeById[item.recipe_id];
      var diet = restrictionById[item.diet_id];
      return '<li class="admin-row">' +
        '<span class="admin-thumb is-empty" aria-hidden="true">🤝</span>' +
        '<div class="admin-copy"><strong>' + esc(item.ingredient) + ' → ' + esc(item.suggestion) + '</strong>' +
          '<small>' + esc(recipe ? recipe.title : item.recipe_id) + (diet ? ' · ' + esc(diet.label) : '') + ' · ' + adaptationDate(item.created_at) + '</small>' +
          (item.note ? '<p>' + esc(item.note) + '</p>' : '') +
        '</div>' +
        '<div class="admin-actions">' +
          '<button type="button" class="btn btn-primary" data-admin="suggestion-approve" data-id="' + esc(item.id) + '">Aprovar</button>' +
          '<button type="button" class="text-btn" data-admin="suggestion-reject" data-id="' + esc(item.id) + '">Recusar</button>' +
        '</div>' +
      '</li>';
    }).join('');
    var reportRows = adminQueue.reports.map(function (item) {
      var isComment = item.recipe_id && item.recipe_id.indexOf('comment:') === 0;
      var target = isComment
        ? 'Comentário'
        : (item.recipe_id ? ((recipeById[item.recipe_id] || {}).title || item.recipe_id) : 'Denúncia geral');
      return '<li class="admin-row">' +
        '<span class="admin-thumb is-empty" aria-hidden="true">🚩</span>' +
        '<div class="admin-copy"><strong>' + esc(item.reason) + '</strong>' +
          '<small>' + esc(target) + ' · ' + esc(item.source || 'app') + ' · ' + adaptationDate(item.created_at) + '</small>' +
          (item.details ? '<p>' + esc(item.details) + '</p>' : '') +
          (item.email ? '<small>Contacto: ' + esc(item.email) + '</small>' : '') +
        '</div>' +
        '<div class="admin-actions">' +
          '<button type="button" class="btn btn-primary" data-admin="report-resolve" data-id="' + esc(item.id) + '">Tratada</button>' +
          '<button type="button" class="text-btn" data-admin="report-dismiss" data-id="' + esc(item.id) + '">Ignorar</button>' +
        '</div>' +
      '</li>';
    }).join('');
    var readyRows = adminQueue.approved.map(function (item) {
      var country = countryById[item.country_id] || {};
      var zone = submissionZoneById[item.zone_id] || {};
      return '<li class="admin-row is-approved">' +
        (item.image_url ? '<img class="admin-thumb" src="' + esc(item.image_url) + '" alt="" loading="lazy">' : '<span class="admin-thumb is-empty" aria-hidden="true">🍽️</span>') +
        '<div class="admin-copy"><strong>' + esc(item.title) + '</strong>' +
          '<small>' + esc(country.name || item.country_id || 'Sem país') + (zone.name ? ' · ' + esc(zone.name) : '') + ' · aprovada ' + adaptationDate(item.created_at) + '</small>' +
          (item.description ? '<p>' + esc(item.description) + '</p>' : '') +
        '</div>' +
        '<div class="admin-actions">' +
          '<button type="button" class="btn btn-primary" data-admin="recipe-publish" data-id="' + esc(item.id) + '">Publicar já</button>' +
        '</div>' +
      '</li>';
    }).join('');
    var pendingAll = adminQueue.submissions.length + adminQueue.suggestions.length + adminQueue.reports.length;
    var summary = adminQueue.loading
      ? 'A carregar…'
      : pendingAll + ' ' + plural(pendingAll, 'envio por rever', 'envios por rever');
    return '<section class="panel admin-panel" id="adminBlock">' +
      '<div class="panel-head"><h2>Revisão da equipa</h2><span class="count-pill">' + esc(summary) + '</span></div>' +
      '<p class="panel-note">Só tu vês esta área. Aprovar guarda a decisão; publicar no catálogo é o passo seguinte.</p>' +
      adminScheduleHtml() +
      '<div class="admin-group"><div class="versions-head"><strong>Aprovadas à espera de publicação</strong><span>' + adminQueue.approved.length + '</span></div>' +
        (readyRows ? '<ul class="admin-list">' + readyRows + '</ul>' : '<p class="panel-note">' + (adminQueue.loaded ? 'Nada por publicar.' : 'Ainda não carregado.') + '</p>') +
      '</div>' +
      '<div class="admin-group"><div class="versions-head"><strong>Receitas submetidas</strong><span>' + adminQueue.submissions.length + '</span></div>' +
        (subRows ? '<ul class="admin-list">' + subRows + '</ul>' : '<p class="panel-note">' + (adminQueue.loaded ? 'Sem receitas à espera.' : 'Ainda não carregado.') + '</p>') +
      '</div>' +
      '<div class="admin-group"><div class="versions-head"><strong>Denúncias de conteúdo</strong><span>' + adminQueue.reports.length + '</span></div>' +
        (reportRows ? '<ul class="admin-list">' + reportRows + '</ul>' : '<p class="panel-note">' + (adminQueue.loaded ? 'Sem denúncias à espera.' : 'Ainda não carregado.') + '</p>') +
      '</div>' +
      '<div class="admin-group"><div class="versions-head"><strong>Trocas sugeridas</strong><span>' + adminQueue.suggestions.length + '</span></div>' +
        (ideaRows ? '<ul class="admin-list">' + ideaRows + '</ul>' : '<p class="panel-note">' + (adminQueue.loaded ? 'Sem sugestões à espera.' : 'Ainda não carregado.') + '</p>') +
      '</div>' +
      (adminQueue.error ? '<p class="panel-note">' + esc(adminQueue.error) + '</p>' : '') +
      '<div class="panel-actions">' +
        '<button type="button" class="btn btn-primary" data-admin="publish-all"' + (adminQueue.approved.length && !adminQueue.publishing ? '' : ' disabled') + '>' +
          (adminQueue.publishing ? 'A publicar…' : 'Publicar todas as aprovadas (' + adminQueue.approved.length + ')') + '</button>' +
        '<button type="button" class="btn btn-ghost" data-admin="refresh">Atualizar fila</button>' +
      '</div>' +
    '</section>';
  }

  function submissionsPanelHtml() {
    var list = state.submissions.slice().sort(function (a, b) { return b.createdAt - a.createdAt; }).slice(0, 6);
    var rows = list.map(function (item) {
      var countryName = item.countryName || (countryById[item.country] || {}).name || (submissionCountryById[item.country] || {}).name || 'Sem país';
      var tiktok = item.tiktok
        ? '<a class="submission-link" href="' + esc(item.tiktok) + '" target="_blank" rel="noopener noreferrer">Ver no TikTok ↗</a>'
        : '';
      var chef = item.showName && item.chefName
        ? '<span class="submission-chef">Chef ' + esc(item.chefName) + '</span>'
        : '<span class="submission-chef is-anon">Anónimo</span>';
      var status = item.status || 'pending';
      return '<li class="submission-row">' +
        (item.image ? '<img class="submission-thumb" src="' + esc(item.image) + '" alt="" loading="lazy">' : '<span class="submission-thumb is-empty" aria-hidden="true">🍽️</span>') +
        '<div class="submission-copy"><strong>' + esc(item.title) + '</strong><div class="submission-meta">' + chef + '<small>' + esc(countryName) + ' · ' + adaptationDate(item.createdAt) + '</small>' + tiktok + '</div></div>' +
        '<div class="submission-row-actions"><span class="submission-status is-' + esc(status) + '">' + esc(submissionStatusLabel(status)) + '</span><button type="button" class="submission-remove" data-delete-submission="' + esc(item.id) + '" aria-label="Remover ' + esc(item.title) + '">×</button></div>' +
      '</li>';
    }).join('');
    var defaultChef = state.name && state.name !== 'Viajante' ? state.name : '';
    var signedIn = !!(state.auth && state.auth.signedIn);
    var form = !signedIn
      ? '<div class="submit-lock"><strong>Entra na tua conta para submeter</strong>' +
          '<p>As receitas enviadas ficam ligadas à tua conta e vão para revisão. Sem sessão iniciada não é possível enviar.</p>' +
          '<button type="button" class="btn btn-primary" data-open-auth>Iniciar sessão ou criar conta</button>' +
        '</div>'
      : '<form class="submission-form" id="submissionForm" novalidate>' +
      '<input id="submissionTitle" type="text" maxlength="80" placeholder="Nome da receita *" aria-label="Nome da receita" required>' +
      '<div class="submission-zone-row">' +
        '<select id="submissionZone" aria-label="Zona do mundo">' + submissionZones.map(function (zone) { return '<option value="' + zone.id + '"' + (zone.id === DEFAULT_SUBMISSION_ZONE ? ' selected' : '') + '>' + zone.emoji + ' ' + esc(zone.name) + '</option>'; }).join('') + '</select>' +
        '<select id="submissionCountry" aria-label="País da receita">' + submissionCountriesForZone(DEFAULT_SUBMISSION_ZONE).map(function (country) { return '<option value="' + country.id + '"' + (country.id === 'pt' ? ' selected' : '') + '>' + esc(country.name) + '</option>'; }).join('') + '</select>' +
      '</div>' +
      '<div class="submission-extra-row">' +
        '<input id="submissionMinutes" type="number" min="5" max="360" placeholder="Tempo (min)" aria-label="Tempo em minutos">' +
        '<input id="submissionServings" type="number" min="1" max="20" placeholder="Porções" aria-label="Número de porções">' +
        '<select id="submissionDifficulty" aria-label="Dificuldade"><option value="Fácil">Fácil</option><option value="Médio" selected>Médio</option><option value="Difícil">Difícil</option></select>' +
      '</div>' +
      '<textarea id="submissionDescription" maxlength="600" placeholder="Descrição * — conta-nos o que torna esta receita especial, de onde vem e quando a cozinhas." aria-label="Descrição da receita" required></textarea>' +
      '<textarea id="submissionIngredients" maxlength="1600" placeholder="Ingredientes * — um por linha. Ex.: 500 g de farinha&#10;2 ovos&#10;1 pitada de sal" aria-label="Ingredientes da receita" required></textarea>' +
      '<textarea id="submissionSteps" maxlength="2400" placeholder="Modo de preparação * — um passo por linha. Ex.: Mistura a farinha com os ovos.&#10;Amassa até ficar homogéneo." aria-label="Modo de preparação" required></textarea>' +
      '<div class="submission-tiktok-field"><input id="submissionTikTok" type="url" maxlength="240" placeholder="Link do TikTok (opcional)" aria-label="Link do TikTok"><span>Se viste a receita no TikTok, guarda aqui o link.</span></div>' +
      '<div class="submission-chef-field"><input id="submissionChef" type="text" maxlength="40" value="' + esc(defaultChef) + '" placeholder="O teu nome de chef" aria-label="Nome do chef"><label class="submission-show-name"><input id="submissionShowName" type="checkbox"' + (defaultChef ? ' checked' : '') + '> Mostrar o meu nome na receita <span>Aparece como “Chef Nome”.</span></label></div>' +
      '<div class="submission-upload">' +
        '<label class="submission-photo-btn" for="submissionImageInput">📷 ' + (submissionImage ? 'Trocar foto' : 'Adicionar foto') + '</label>' +
        '<input id="submissionImageInput" type="file" accept="image/*" hidden>' +
        '<span class="submission-photo-note">Opcional · mostra como ficou o teu prato</span>' +
        '<div class="submission-preview" id="submissionImagePreview">' +
          (submissionImage ? '<img src="' + esc(submissionImage) + '" alt="Pré-visualização da foto"><button type="button" class="submission-image-clear" data-submission-image-clear aria-label="Remover foto">×</button>' : '') +
        '</div>' +
      '</div>' +
      '<button type="submit" class="btn btn-primary">Enviar receita para revisão</button>' +
      '<p class="submission-fineprint">Depois do envio, a receita fica na tua conta como <strong>Em revisão</strong>. As receitas aprovadas entram no catálogo <strong>automaticamente todos os domingos às 20:00</strong> (hora de Lisboa) — volta no domingo para ver as novidades.</p>' +
      '</form>';
    return '<section class="panel" id="submissionsBlock">' +
      '<div class="panel-head"><h2>Submeter receita</h2><span class="count-pill">' + state.submissions.length + ' ' + plural(state.submissions.length, 'enviada', 'enviadas') + '</span></div>' +
      '<p class="submission-intro">Tens uma receita tua ou da tua terra? Escolhe a zona e o país, envia os ingredientes e o modo de preparação. A equipa revê durante a semana e as receitas aprovadas entram no catálogo automaticamente ao domingo às 20:00 (Lisboa).</p>' +
      form +
      (rows ? '<ul class="submission-list">' + rows + '</ul>' : '<p class="panel-note">Ainda não enviaste nenhuma receita.</p>') +
    '</section>';
  }

  function renderProfile() {
    var body = $('#profileBody');
    var compat = matchingRecipes();
    var shopCount = state.shopping.reduce(function (sum, group) { return sum + group.items.length; }, 0);
    var favCount = state.favoriteRegions.length;
    var avatarInner = state.avatar
      ? '<img src="' + esc(state.avatar) + '" alt="">'
      : esc(initials(state.name));

    body.innerHTML =
      '<section class="submit-cta">' +
        '<div><span class="submit-cta-eyebrow">A tua cozinha</span>' +
        '<h2>Tens uma receita para partilhar?</h2>' +
        '<p>Envia os ingredientes e o modo de preparação. Fica em revisão na tua conta.</p></div>' +
        '<button type="button" class="btn btn-primary" data-goto-submit>Submeter receita</button>' +
      '</section>' +
      '<div class="profile-card">' +
        '<div class="avatar-col">' +
          '<div class="avatar-lg" aria-hidden="true">' + avatarInner + '</div>' +
          '<label class="avatar-edit" for="avatarInput">Alterar foto</label>' +
          '<input id="avatarInput" type="file" accept="image/*" hidden>' +
        '</div>' +
        '<div class="profile-details">' +
          '<label class="field-block"><span class="field-label">Nome</span><input id="profileName" value="' + esc(state.name) + '" maxlength="24" autocomplete="name"></label>' +
          '<label class="field-block"><span class="field-label">Email</span><input id="profileEmail" type="email" value="' + esc(state.email) + '" placeholder="Ainda sem conta local" autocomplete="email"></label>' +
        '</div>' +
        '<span class="plan-badge">Grátis com anúncios</span>' +
      '</div>' +
      '<div class="stat-row">' +
        '<div class="stat-card"><strong>' + state.favorites.length + '</strong><span>Favoritas</span></div>' +
        '<div class="stat-card"><strong>' + state.restrictions.length + '</strong><span>Restrições ativas</span></div>' +
        '<div class="stat-card"><strong>' + shopCount + '</strong><span>Na lista de compras</span></div>' +
      '</div>' +
      '<section class="panel" id="restrictionsBlock">' +
        '<div class="panel-head"><h2>Restrições alimentares</h2>' +
          '<span class="count-pill">' + state.restrictions.length + ' ' + plural(state.restrictions.length, 'ativa', 'ativas') + '</span></div>' +
        '<p>Combina todas as restrições que precisares. Todas as receitas passam a respeitar as tuas escolhas.</p>' +
        '<div class="restriction-grid">' +
          restrictions.map(function (item) { return restrictionCard(item, state.restrictions.indexOf(item.id) !== -1, 'data-restrict'); }).join('') +
        '</div>' +
        '<p class="panel-note">As tuas escolhas ficam guardadas neste dispositivo.</p>' +
      '</section>' +
      adaptationHistoryHtml() +
      substitutionIdeasPanelHtml() +
      accountPanelHtml() +
      adminReviewPanelHtml() +
      '<section class="panel">' +
        '<div class="panel-head"><h2>Zonas favoritas</h2>' +
          '<span class="count-pill">' + favCount + ' ' + plural(favCount, 'escolhida', 'escolhidas') + '</span></div>' +
        '<p>As receitas destas zonas aparecem primeiro em “Receitas para ti”.</p>' +
        '<div class="favorite-countries">' +
          regions.map(function (region) {
            var active = state.favoriteRegions.indexOf(region.id) !== -1;
            return '<button type="button" class="chip ' + (active ? 'is-active' : '') + '" data-fav-region="' + region.id + '" aria-pressed="' + active + '">' +
              '<span aria-hidden="true">' + region.emoji + '</span>' + esc(region.name) + '</button>';
          }).join('') +
        '</div>' +
      '</section>' +
      submissionsPanelHtml() +
      '<section class="panel about-panel">' +
        '<h2 style="font-size:20px;margin-bottom:8px">Sobre a World Bites</h2>' +
        '<p>Receitas do mundo inteiro pensadas para quem tem alergias, intolerâncias ou escolhas alimentares — sem andar a saltar entre sites.</p>' +
        '<ul>' +
          '<li>Cada receita mostra tempo, porções, dificuldade, calorias e etiquetas de restrição.</li>' +
          '<li>Os filtros aplicam-se ao início, ao explorar e aos favoritos.</li>' +
          '<li>A lista de compras junta os ingredientes das receitas que escolheres.</li>' +
        '</ul>' +
        '<p class="credits">Fotografias dos pratos: Wikimedia Commons e Pexels · Bandeiras: flagcdn.com</p>' +
        '<div class="legal-links">' +
          '<a href="/termos">Termos e condições</a><span>·</span>' +
          '<a href="/privacidade">Privacidade</a><span>·</span>' +
          '<a href="/cookies">Cookies</a><span>·</span>' +
          '<a href="/suporte">Suporte</a><span>·</span>' +
          '<a href="mailto:worldbitesco@gmail.com">Contacto</a>' +
        '</div>' +
      '</section>';
  }

  /* ---------- onboarding ---------- */
  function openOnboarding() {
    obStep = 1;
    obSelected = state.restrictions.slice();
    obRegions = state.favoriteRegions.slice();
    obAuthMode = 'signup';
    $('#onboarding').hidden = false;
    $('#onboarding').scrollTop = 0;
    renderOnboarding();
    syncLock();
  }

  function goStep(step) {
    obStep = step;
    var overlay = $('#onboarding');
    if (overlay) overlay.scrollTop = 0;
    renderOnboarding();
  }

  function renderOnboarding() {
    var dots = [1, 2].map(function (n) {
      return '<span class="ob-dot ' + (n <= obStep ? 'is-on' : '') + '"></span>';
    }).join('');

    var content = obStep === 1 ? obStepOne() : obStepTwo();
    $('#obInner').innerHTML =
      '<div class="ob-top">' +
        '<div class="brand"><span class="brand-mark" aria-hidden="true">' + ICON.monogram + '</span><span class="brand-name">World Bites</span></div>' +
        '<div class="ob-progress" aria-hidden="true">' + dots + '</div>' +
      '</div>' + content;
  }

  function obStepOne() {
    var picks = ['pt', 'mx', 'jp', 'it', 'in', 'br', 'tr', 'th'].map(function (id) { return countryById[id]; });
    var positions = [[50, 3], [83, 14], [94, 46], [78, 81], [50, 96], [17, 82], [5, 48], [16, 14]];
    var flags = picks.map(function (country, index) {
      return '<div class="orbit-flag" style="left:' + positions[index][0] + '%;top:' + positions[index][1] + '%;animation-delay:-' + (index * 0.7).toFixed(1) + 's">' +
        '<span class="orbit-bubble">' + flagImg(country) + '</span></div>';
    }).join('');

    return '<div class="ob-step ob-step-1">' +
      '<div class="ob-copy">' +
        '<span class="eyebrow-pill">Receitas para todos</span>' +
        '<h1>Descobre receitas do mundo, sem medo</h1>' +
        '<p>Uma pergunta e começamos: diz-nos o que precisas de evitar. Nós mostramos só os pratos compatíveis contigo.</p>' +
        '<button type="button" class="btn btn-primary btn-lg" data-ob="start">Começar</button>' +
      '</div>' +
      '<div class="ob-orbit" aria-hidden="true">' +
        '<div class="orbit-plate"><span>🍽️</span></div>' + flags +
      '</div>' +
      '</div>';
  }

  function obStepTwo() {
    var label = 'Ver receitas';

    return '<div class="ob-step ob-step-2">' +
      '<div class="ob-head">' +
        '<span class="eyebrow-pill">A única pergunta</span>' +
        '<h1>O que precisas de evitar?</h1>' +
        '<p>Escolhe tudo o que se aplica. Só te mostramos receitas compatíveis com todas as tuas escolhas.</p>' +
        '<p class="ob-plan-note">As restrições são gratuitas e sem limite. Podes mudar quando quiseres.</p>' +
      '</div>' +
      '<div class="restriction-grid ob-grid">' +
        restrictions.map(function (item) { return restrictionCard(item, obSelected.indexOf(item.id) !== -1, 'data-ob-restrict'); }).join('') +
      '</div>' +
      '<div class="ob-actions">' +
        '<button type="button" class="btn btn-ghost" data-ob="back">Voltar</button>' +
        '<div class="ob-actions-right">' +
          '<button type="button" class="text-btn" data-ob="none">Não tenho restrições</button>' +
          '<button type="button" class="btn btn-primary" data-ob="continue">' + label + '</button>' +
        '</div>' +
      '</div>' +
      '</div>';
  }

  function finishOnboarding(message) {
    state.restrictions = obSelected.slice();
    state.favoriteRegions = obRegions.slice();
    state.onboarded = true;
    saveState();
    $('#onboarding').hidden = true;
    syncLock();
    renderAll();
    showView('home');
    toast(message || (state.restrictions.length ? 'Preferências guardadas. Bom apetite! 🍽️' : 'Bem-vindo à World Bites! 🌍'));
  }

  function handleSubmission() {
    if (!state.auth || !state.auth.signedIn) {
      toast('Inicia sessão para enviares a receita para revisão.');
      openAuthGate();
      return;
    }
    var titleInput = $('#submissionTitle');
    var countryInput = $('#submissionCountry');
    var zoneInput = $('#submissionZone');
    var minutesInput = $('#submissionMinutes');
    var servingsInput = $('#submissionServings');
    var difficultyInput = $('#submissionDifficulty');
    var descriptionInput = $('#submissionDescription');
    var ingredientsInput = $('#submissionIngredients');
    var stepsInput = $('#submissionSteps');
    var tiktokInput = $('#submissionTikTok');
    var chefInput = $('#submissionChef');
    var showNameInput = $('#submissionShowName');
    var title = titleInput ? titleInput.value.trim() : '';
    var description = descriptionInput ? descriptionInput.value.trim() : '';
    var ingredients = (ingredientsInput ? ingredientsInput.value : '').split(/\r?\n/).map(function (line) { return line.trim(); }).filter(Boolean);
    var steps = (stepsInput ? stepsInput.value : '').split(/\r?\n/).map(function (line) { return line.trim(); }).filter(Boolean);
    var chefName = chefInput ? chefInput.value.trim() : '';
    var showName = showNameInput ? !!showNameInput.checked : false;
    var focus = function (input, message) {
      if (input) input.focus();
      toast(message);
    };
    if (!title) { focus(titleInput, 'Dá um nome à tua receita.'); return; }
    if (!description) { focus(descriptionInput, 'Escreve uma descrição para a receita.'); return; }
    if (!ingredients.length) { focus(ingredientsInput, 'Adiciona pelo menos um ingrediente, um por linha.'); return; }
    if (!steps.length) { focus(stepsInput, 'Adiciona pelo menos um passo de preparação.'); return; }
    var countryId = countryInput && submissionCountryById[countryInput.value] ? countryInput.value : 'pt';
    var countryName = (submissionCountryById[countryId] || {}).name || 'Sem país';
    var zoneId = zoneInput && submissionZoneById[zoneInput.value] ? zoneInput.value : '';
    var minutes = minutesInput ? Math.round(Number(minutesInput.value)) : 0;
    var servings = servingsInput ? Math.round(Number(servingsInput.value)) : 0;
    var difficulty = difficultyInput && ['Fácil', 'Médio', 'Difícil'].indexOf(difficultyInput.value) !== -1 ? difficultyInput.value : 'Médio';
    var tiktokRaw = tiktokInput ? tiktokInput.value.trim() : '';
    var tiktok = normalizeTikTok(tiktokRaw);
    if (tiktokRaw && !tiktok) { focus(tiktokInput, 'Cola um link válido do TikTok.'); return; }
    if (showName && !chefName) { focus(chefInput, 'Escreve o teu nome de chef ou desmarca a opção de mostrar o nome.'); return; }

    var item = {
      id: 'sub-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      title: title.slice(0, 80),
      country: countryId,
      countryName: countryName,
      zone: zoneId,
      minutes: minutes > 0 ? minutes : 0,
      servings: servings > 0 ? servings : 0,
      difficulty: difficulty,
      description: description.slice(0, 600),
      ingredients: ingredients.slice(0, 40),
      steps: steps.slice(0, 40),
      tiktok: tiktok,
      chefName: showName ? chefName.slice(0, 40) : '',
      showName: showName,
      image: submissionImage || '',
      status: 'draft',
      createdAt: Date.now()
    };
    state.submissions.push(item);
    state.submissions = state.submissions.slice(-50);
    submissionImage = '';
    saveState();
    renderProfile();
    toast('Receita guardada. A enviar para revisão…');
    submitRecipeToCloud(item);
  }

  function submitRecipeToCloud(item) {
    var client = window.WB_CLOUD && window.WB_CLOUD.client;
    if (!client) {
      toast('Receita guardada neste dispositivo.');
      return;
    }
    client.auth.getSession().then(function (result) {
      var session = result && result.data && result.data.session;
      if (!session || !session.user) {
        toast('Receita guardada neste dispositivo. Inicia sessão para a enviares para revisão.');
        return;
      }
      return client.from('user_recipes').insert({
        profile_id: session.user.id,
        title: item.title,
        country_id: countryById[item.country] ? item.country : null,
        zone_id: item.zone || null,
        minutes: item.minutes || 30,
        servings: item.servings || 4,
        difficulty: item.difficulty || 'Médio',
        description: item.description,
        image_url: item.image || null,
        ingredients: item.ingredients,
        steps: item.steps,
        status: 'pending'
      }).select('id').single().then(function (inserted) {
        if (inserted.error) throw inserted.error;
        item.cloudId = inserted.data && inserted.data.id;
        item.status = 'pending';
        saveState();
        renderProfile();
        toast('Receita enviada para revisão ✓');
      });
    }).catch(function (error) {
      if (window.console && console.warn) console.warn('World Bites: envio da receita falhou.', error && error.message);
      toast('Receita guardada neste dispositivo. O envio para revisão falhou.');
    });
  }

  /* ---------- autenticação ---------- */
  function getAuthAdapter() { return window.WB_AUTH_ADAPTER || null; }
  function authHasService() { return !!(AUTH_CONFIG && AUTH_CONFIG.supabaseUrl && AUTH_CONFIG.supabaseAnonKey); }
  function authIsReady() { return !!(authHasService() && getAuthAdapter()); }
  function authIsRequired() { return !!(AUTH_CONFIG && AUTH_CONFIG.required && authIsReady()); }
  function authProviderEnabled(provider) {
    if (provider === 'google') return !!AUTH_CONFIG.googleEnabled;
    if (provider === 'apple') return !!AUTH_CONFIG.appleEnabled;
    return true;
  }

  function clearAuthFeedback() {
    ['#gateAuthNotice', '#gateAuthError'].forEach(function (selector) {
      var node = $(selector);
      if (node) { node.hidden = true; node.textContent = ''; }
    });
  }

  function showAuthFeedback(message, isError) {
    clearAuthFeedback();
    var node = $(isError ? '#gateAuthError' : '#gateAuthNotice');
    if (!node) return;
    node.textContent = message;
    node.hidden = false;
  }

  function termsAcceptedInForm() {
    var box = $('#gateTerms');
    return !!(box && box.checked);
  }

  function flashTermsBox() {
    var box = $('#gateTermsBox');
    if (!box) return;
    box.classList.add('is-missing');
    setTimeout(function () { box.classList.remove('is-missing'); }, 1800);
  }

  function rememberTermsAcceptance() {
    try {
      localStorage.setItem(TERMS_FLAG, JSON.stringify({ version: TERMS_VERSION, at: Date.now() }));
    } catch (error) { }
  }

  function recordTermsAcceptance() {
    var pending = null;
    try { pending = JSON.parse(localStorage.getItem(TERMS_FLAG) || 'null'); } catch (error) { pending = null; }
    if (!pending || !pending.version) return;
    /* Só conta uma aceitação recente: se o registo foi cancelado ou falhou,
       não vai marcar os termos aceites num início de sessão semanas depois. */
    if (!pending.at || Date.now() - Number(pending.at) > 30 * 60 * 1000) {
      try { localStorage.removeItem(TERMS_FLAG); } catch (error) { }
      return;
    }
    var client = window.WB_CLOUD && window.WB_CLOUD.client;
    if (!client || !state.auth || !state.auth.signedIn || !state.auth.userId) return;
    client.from('profiles').update({
      terms_accepted_at: new Date().toISOString(),
      terms_version: pending.version
    }).eq('id', state.auth.userId).then(function (res) {
      if (res && !res.error) {
        try { localStorage.removeItem(TERMS_FLAG); } catch (error) { }
      }
    }).catch(function () { });
  }

  function renderAuthGate() {
    var isLogin = authGateMode === 'login';
    var title = $('#gateAuthTitle');
    var subtitle = $('#gateAuthSubtitle');
    var nameField = $('#gateNameField');
    var nameInput = $('#gateName');
    var submit = $('#gateAuthSubmit');
    var switcher = $('#gateAuthSwitch');
    var password = $('#gatePassword');
    var screen = $('#authScreen');
    var hasSocial = authProviderEnabled('google') || authProviderEnabled('apple');
    var socialBox = $('.auth-social');
    var divider = $('.auth-divider');
    if (socialBox) socialBox.hidden = !hasSocial;
    if (divider) divider.hidden = !hasSocial;
    $$('.auth-provider').forEach(function (button) {
      button.hidden = !authProviderEnabled(button.getAttribute('data-auth-provider'));
    });
    if (title) title.textContent = isLogin ? 'Entra na tua conta' : 'Cria a tua conta';
    if (subtitle) subtitle.textContent = isLogin
      ? 'Continua de onde ficaste, em qualquer dispositivo.'
      : 'Guarda as tuas preferências e leva a World Bites contigo.';
    if (nameField) nameField.hidden = isLogin;
    if (nameInput) nameInput.required = !isLogin;
    if (submit) submit.textContent = isLogin ? 'Entrar com email' : 'Criar conta com email';
    if (switcher) switcher.innerHTML = isLogin
      ? 'Ainda não tens conta? <button type="button" data-auth-mode="signup">Criar conta</button>'
      : 'Já tens conta? <button type="button" data-auth-mode="login">Entrar</button>';
    if (password) password.setAttribute('autocomplete', isLogin ? 'current-password' : 'new-password');
    var forgot = $('#gateForgot');
    if (forgot) forgot.hidden = !isLogin;
    var consentBox = $('#gateTermsBox');
    if (consentBox) {
      consentBox.hidden = isLogin;
      consentBox.classList.remove('is-missing');
    }
    if (isLogin) {
      var consentInput = $('#gateTerms');
      if (consentInput) consentInput.checked = false;
    }
    if (screen) screen.classList.toggle('is-blocking', authIsRequired());
  }

  function openAuthGate() {
    var screen = $('#authScreen');
    if (!screen) return;
    authGateMode = 'signup';
    authGateBusy = false;
    var form = $('#gateAuthForm');
    if (form) form.reset();
    var termsBox = $('#gateTerms');
    if (termsBox) termsBox.checked = false;
    clearAuthFeedback();
    screen.hidden = false;
    screen.scrollTop = 0;
    renderAuthGate();
    lastFocus = document.activeElement;
    syncLock();
    setTimeout(function () {
      var target = authGateMode === 'login' ? $('#gateEmail') : $('#gateName');
      if (target) target.focus({ preventScroll: true });
    }, 60);
  }

  function closeAuthGate() {
    if (authIsRequired() && !(state.auth && state.auth.signedIn)) return;
    var screen = $('#authScreen');
    if (screen) screen.hidden = true;
    if (!state.onboarded && $('#onboarding') && $('#onboarding').hidden) openOnboarding();
    syncLock();
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  function authSuccess(user, provider, silent) {
    user = user || {};
    var resolvedProvider = provider || user.provider || 'email';
    state.auth = {
      signedIn: true,
      provider: resolvedProvider,
      email: String(user.email || state.email || '').trim().slice(0, 120),
      name: String(user.name || state.name || '').trim().slice(0, 40),
      userId: String(user.id || user.userId || '').slice(0, 80)
    };
    if (state.auth.name && state.auth.name !== 'Viajante') state.name = state.auth.name.slice(0, 24);
    if (state.auth.email) state.email = state.auth.email;
    state.auth.isAdmin = false;
    state.accountCreated = true;
    saveState();
    loadAdminStatus();
    var screen = $('#authScreen');
    if (screen) screen.hidden = true;
    syncLock();
    renderAll();
    if (!silent) toast('Sessão iniciada. Bom apetite! 🍽️');
    recordTermsAcceptance();
    pullCloudUserData();
    if (!state.onboarded) openOnboarding();
  }

  function submitEmailAuth() {
    if (authGateBusy) return;
    clearAuthFeedback();
    var isLogin = authGateMode === 'login';
    var name = ($('#gateName') && $('#gateName').value || '').trim();
    var email = ($('#gateEmail') && $('#gateEmail').value || '').trim().toLowerCase();
    var password = ($('#gatePassword') && $('#gatePassword').value || '');
    if (!isLogin && name.length < 2) return showAuthFeedback('Indica o teu nome.', true);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return showAuthFeedback('Indica um email válido.', true);
    if (password.length < 8) return showAuthFeedback('A palavra-passe precisa de pelo menos 8 caracteres.', true);
    if (!isLogin && !termsAcceptedInForm()) {
      flashTermsBox();
      return showAuthFeedback('Marca a caixa para aceitares os Termos e a Política de Privacidade.', true);
    }
    if (!isLogin) rememberTermsAcceptance();

    var adapter = getAuthAdapter();
    if (!adapter || typeof adapter.signInWithEmail !== 'function') {
      showAuthFeedback('O ecrã está pronto. A autenticação por email liga-se ao serviço de contas na próxima fase; ainda não foi criada nenhuma conta.', false);
      return;
    }

    authGateBusy = true;
    var submit = $('#gateAuthSubmit');
    if (submit) { submit.disabled = true; submit.textContent = isLogin ? 'A entrar…' : 'A criar conta…'; }
    Promise.resolve(adapter.signInWithEmail({ mode: authGateMode, name: name, email: email, password: password }))
      .then(function (user) {
        authGateBusy = false;
        if (submit) { submit.disabled = false; submit.textContent = isLogin ? 'Entrar com email' : 'Criar conta com email'; }
        if (user) authSuccess(user, 'email');
        else showAuthFeedback('Confirma o teu email para terminares o registo.', false);
      })
      .catch(function (error) {
        authGateBusy = false;
        if (submit) { submit.disabled = false; submit.textContent = isLogin ? 'Entrar com email' : 'Criar conta com email'; }
        showAuthFeedback((error && error.message) || 'Não foi possível continuar. Tenta outra vez.', true);
      });
  }

  /* «Esqueci-me da palavra-passe»: pede o email de recuperação para o endereço
     que estiver escrito no formulário. */
  function requestPasswordReset() {
    clearAuthFeedback();
    var emailField = $('#gateEmail');
    var email = ($('#gateEmail') && $('#gateEmail').value || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      showAuthFeedback('Escreve o teu email no campo de cima e carrega outra vez em «Esqueci-me da palavra-passe».', true);
      if (emailField) emailField.focus({ preventScroll: true });
      return;
    }
    var adapter = getAuthAdapter();
    if (!adapter || typeof adapter.resetPassword !== 'function') {
      showAuthFeedback('A recuperação de palavra-passe ainda não está disponível. Tenta mais tarde.', true);
      return;
    }
    var button = $('#gateForgot');
    function restoreButton() {
      if (button) { button.disabled = false; button.textContent = 'Esqueci-me da palavra-passe'; }
    }
    if (button) { button.disabled = true; button.textContent = 'A enviar…'; }
    Promise.resolve(adapter.resetPassword(email)).then(function () {
      restoreButton();
      showAuthFeedback('Enviámos um email para ' + email + '. Abre o link que lá está para escolheres uma palavra-passe nova. Se não aparecer em dois minutos, vê também o lixo e o spam.', false);
    }).catch(function (error) {
      restoreButton();
      if (error && /demasiadas tentativas/i.test(error.message || '')) {
        showAuthFeedback('Pediste vários emails seguidos. Espera alguns minutos antes de tentar outra vez.', true);
        return;
      }
      showAuthFeedback((error && error.message) || 'Não foi possível enviar o email. Tenta outra vez.', true);
    });
  }

  /* Ecrã que aparece depois de a pessoa abrir o link do email. */
  function showRecoveryScreen(user) {
    var screen = $('#recoveryScreen');
    if (!screen) return;
    var emailNode = $('#recoveryEmail');
    if (emailNode) emailNode.textContent = (user && user.email) || 'a tua conta World Bites';
    ['#recoveryPassword', '#recoveryPassword2'].forEach(function (selector) {
      var input = $(selector);
      if (input) input.value = '';
    });
    var errorNode = $('#recoveryError');
    if (errorNode) { errorNode.hidden = true; errorNode.textContent = ''; }
    var noticeNode = $('#recoveryNotice');
    if (noticeNode) { noticeNode.hidden = true; noticeNode.textContent = ''; }
    recoveryBusy = false;
    var submit = $('#recoverySubmit');
    if (submit) { submit.disabled = false; submit.textContent = 'Guardar palavra-passe'; }
    screen.hidden = false;
    screen.scrollTop = 0;
    syncLock();
    var first = $('#recoveryPassword');
    if (first) first.focus({ preventScroll: true });
  }

  function submitRecovery() {
    if (recoveryBusy) return;
    var password = ($('#recoveryPassword') && $('#recoveryPassword').value || '');
    var repeat = ($('#recoveryPassword2') && $('#recoveryPassword2').value || '');
    var errorNode = $('#recoveryError');
    var noticeNode = $('#recoveryNotice');
    if (errorNode) { errorNode.hidden = true; errorNode.textContent = ''; }
    if (noticeNode) { noticeNode.hidden = true; noticeNode.textContent = ''; }
    function fail(message) {
      if (errorNode) { errorNode.textContent = message; errorNode.hidden = false; }
    }
    if (password.length < 8) return fail('A palavra-passe precisa de pelo menos 8 caracteres.');
    if (password !== repeat) return fail('As duas palavras-passe que escreveste não são iguais.');
    var adapter = getAuthAdapter();
    if (!adapter || typeof adapter.updatePassword !== 'function') {
      return fail('A recuperação ainda não está disponível. Tenta mais tarde.');
    }
    recoveryBusy = true;
    var submit = $('#recoverySubmit');
    if (submit) { submit.disabled = true; submit.textContent = 'A guardar…'; }
    Promise.resolve(adapter.updatePassword(password)).then(function (user) {
      recoveryBusy = false;
      var screen = $('#recoveryScreen');
      if (screen) screen.hidden = true;
      if (window.history && window.history.replaceState) {
        try { window.history.replaceState({}, '', window.location.pathname); } catch (error) { }
      }
      authSuccess(user || {}, 'email');
      toast('Palavra-passe nova guardada. Bom apetite! 🍽️');
    }).catch(function (error) {
      recoveryBusy = false;
      if (submit) { submit.disabled = false; submit.textContent = 'Guardar palavra-passe'; }
      var message = (error && error.message) || 'Não foi possível guardar a palavra-passe. Tenta outra vez.';
      if (/expir|invalid|jwt/i.test(message)) {
        fail('Este link de recuperação já não serve (expirou ou já foi usado). Pede um novo email em «Esqueci-me da palavra-passe».');
        return;
      }
      fail(message);
    });
  }

  function startOAuth(provider) {
    var label = authProviderLabel(provider);
    var adapter = getAuthAdapter();
    if (!adapter || typeof adapter.signInWithOAuth !== 'function') {
      showAuthFeedback('O botão ' + label + ' está pronto. Falta ligar o serviço de contas e as credenciais ' + label + ' para o registo funcionar.', false);
      return;
    }
    if (!authProviderEnabled(provider)) {
      showAuthFeedback('O ' + label + ' ainda não está ativado nas definições de autenticação.', true);
      return;
    }
    if (authGateMode !== 'login' && !termsAcceptedInForm()) {
      flashTermsBox();
      showAuthFeedback('Marca a caixa para aceitares os Termos e a Política de Privacidade.', true);
      return;
    }
    if (authGateMode !== 'login') rememberTermsAcceptance();
    try {
      Promise.resolve(adapter.signInWithOAuth(provider)).catch(function (error) {
        showAuthFeedback((error && error.message) || 'Não foi possível abrir o ' + label + '.', true);
      });
    } catch (error) {
      showAuthFeedback((error && error.message) || 'Não foi possível abrir o ' + label + '.', true);
    }
  }

  function deleteMyAccount() {
    var client = window.WB_CLOUD && window.WB_CLOUD.client;
    if (!client || !state.auth || !state.auth.signedIn) return;
    var sure = window.confirm('Apagar a conta?\n\nElimina a conta, as preferências, favoritos, lista de compras e receitas em análise. As receitas já publicadas ficam no catálogo, sem ligação à conta. Não é possível desfazer.');
    if (!sure) return;
    var button = $('[data-delete-account]');
    if (button) { button.disabled = true; button.textContent = 'A apagar…'; }
    client.rpc('delete_my_account').then(function (res) {
      if (res && res.error) throw res.error;
      if (window.WB_SYNC) window.WB_SYNC.disable();
      var adapter = getAuthAdapter();
      if (adapter && typeof adapter.signOut === 'function') {
        Promise.resolve(adapter.signOut()).catch(function () { });
      }
      try {
        localStorage.removeItem(STORE);
        localStorage.removeItem(TERMS_FLAG);
      } catch (error) { }
      state = loadState();
      renderAll();
      toast('Conta apagada. Podes voltar quando quiseres.');
    }).catch(function (error) {
      if (button) { button.disabled = false; button.textContent = 'Apagar conta'; }
      if (window.console && console.warn) console.warn('World Bites: apagar conta falhou.', error && error.message);
      toast('Não foi possível apagar a conta. Escreve para worldbitesco@gmail.com.');
    });
  }

  function signOutAuth() {
    var adapter = getAuthAdapter();
    var finish = function () {
      if (window.WB_SYNC) window.WB_SYNC.disable();
      state.auth = { signedIn: false, provider: '', email: '', name: '', userId: '' };
      state.accountCreated = false;
      saveState();
      renderAll();
      if (authIsRequired()) openAuthGate();
      else toast('Sessão terminada.');
    };
    if (adapter && typeof adapter.signOut === 'function') {
      Promise.resolve(adapter.signOut()).then(finish).catch(function (error) {
        showAuthFeedback((error && error.message) || 'Não foi possível terminar a sessão.', true);
      });
    } else {
      finish();
    }
  }

  window.WB_AUTH_ON_SUCCESS = function (user) { authSuccess(user, user && user.provider); };
  window.WB_AUTH_ON_RESTORE = function (user) { authSuccess(user, user && user.provider, true); };
  window.WB_AUTH_ON_RECOVERY = function (user) { showRecoveryScreen(user); };

  /* Se o link de recuperação não resultar (por exemplo, aberto num navegador
     diferente daquele que pediu o email), avisa em vez de falhar em silêncio. */
  function checkRecoveryLanding() {
    var url = window.location.href || '';
    if (!/[?#].*(code=|access_token=|type=recovery|error=)/.test(url)) return;
    window.setTimeout(function () {
      var screen = $('#recoveryScreen');
      if (screen && !screen.hidden) return;
      if (state.auth && state.auth.signedIn) return;
      toast('Este link de recuperação não funcionou aqui. Abre-o no mesmo telemóvel ou computador onde pediste o email, ou pede um novo email neste dispositivo.');
    }, 4000);
  }

  checkRecoveryLanding();
  window.WB_AUTH_ON_SIGNOUT = function () {
    if (window.WB_SYNC) window.WB_SYNC.disable();
    state.auth = { signedIn: false, provider: '', email: '', name: '', userId: '' };
    state.accountCreated = false;
    saveState();
    renderAll();
    if (authIsRequired()) openAuthGate();
  };

  /* ---------- estrutura ---------- */
  function syncLock() {
    var recovery = $('#recoveryScreen');
    var locked = !$('#onboarding').hidden || !$('#authScreen').hidden || !!(recovery && !recovery.hidden) || !$('#searchOverlay').hidden || !$('#adOverlay').hidden || !!detailId;
    document.body.classList.toggle('is-locked', locked);
    refreshAdBanner();
  }

  function showView(tab) {
    ui.tab = tab;
    $$('.view').forEach(function (view) { view.hidden = view.id !== 'view-' + tab; });
    $$('.tab').forEach(function (button) {
      var active = button.getAttribute('data-view') === tab;
      button.classList.toggle('is-active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    var titles = { home: 'Início', explore: 'Explorar', favorites: 'Favoritos', shopping: 'Lista de compras', profile: 'Perfil' };
    document.title = (titles[tab] || 'Início') + ' · World Bites';
    window.scrollTo(0, 0);

    if (tab === 'home') renderHome();
    if (tab === 'explore') renderExplore();
    if (tab === 'favorites') renderFavorites();
    if (tab === 'shopping') renderShopping();
    if (tab === 'profile') renderProfile();
    refreshAdBanner();
  }

  function renderAll() {
    renderTopbarAvatar();
    renderHome();
    renderExplore();
    renderFavorites();
    renderShopping();
    renderProfile();
    refreshAdBanner();
  }

  /* ---------- foto de perfil ---------- */
  function handleAvatarFile(file) {
    if (!file || !/^image\//.test(file.type)) {
      toast('Escolhe um ficheiro de imagem.');
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var image = new Image();
      image.onload = function () {
        var size = 160;
        var side = Math.min(image.width, image.height);
        var canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        var context = canvas.getContext('2d');
        if (!context) return;
        context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
        try {
          state.avatar = canvas.toDataURL('image/jpeg', 0.82);
        } catch (error) {
          return;
        }
        saveState();
        renderTopbarAvatar();
        renderProfile();
        toast('Fotografia atualizada');
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function handleSubmissionImage(file) {
    if (!file || !/^image\//.test(file.type)) {
      toast('Escolhe um ficheiro de imagem.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast('A imagem é demasiado grande. Usa uma abaixo de 10 MB.');
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var image = new Image();
      image.onload = function () {
        var max = 720;
        var scale = Math.min(1, max / Math.max(image.width, image.height));
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        var context = canvas.getContext('2d');
        if (!context) { toast('Não foi possível preparar a imagem.'); return; }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        try {
          submissionImage = canvas.toDataURL('image/jpeg', 0.72);
        } catch (error) {
          toast('Não foi possível preparar a imagem.');
          return;
        }
        var preview = $('#submissionImagePreview');
        if (preview) preview.innerHTML = '<img src="' + esc(submissionImage) + '" alt="Pré-visualização da foto"><button type="button" class="submission-image-clear" data-submission-image-clear aria-label="Remover foto">×</button>';
        var label = $('.submission-photo-btn');
        if (label) label.textContent = '📷 Trocar foto';
        toast('Foto pronta a enviar ✓');
      };
      image.onerror = function () { toast('Não foi possível ler a imagem.'); };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function clearSubmissionImage() {
    submissionImage = '';
    var preview = $('#submissionImagePreview');
    if (preview) preview.innerHTML = '';
    var label = $('.submission-photo-btn');
    if (label) label.textContent = '📷 Adicionar foto';
  }

  /* ---------- eventos ---------- */
  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    var openAuth = target.closest('[data-open-auth]');
    if (openAuth) { openAuthGate(); return; }

    var closeAuth = target.closest('[data-auth-close]');
    if (closeAuth) { closeAuthGate(); return; }

    var authProvider = target.closest('[data-auth-provider]');
    if (authProvider) { startOAuth(authProvider.getAttribute('data-auth-provider')); return; }

    var forgotPassword = target.closest('#gateForgot');
    if (forgotPassword) { requestPasswordReset(); return; }

    var authMode = target.closest('[data-auth-mode]');
    if (authMode) {
      authGateMode = authMode.getAttribute('data-auth-mode') === 'login' ? 'login' : 'signup';
      clearAuthFeedback();
      renderAuthGate();
      var focusTarget = authGateMode === 'login' ? $('#gateEmail') : $('#gateName');
      if (focusTarget) focusTarget.focus({ preventScroll: true });
      return;
    }

    var signOut = target.closest('[data-auth-signout]');
    if (signOut) { signOutAuth(); return; }


    var authTab = target.closest('[data-auth-tab]');
    if (authTab) {
      obAuthMode = authTab.getAttribute('data-auth-tab');
      $$('#obInner [data-auth-tab]').forEach(function (button) {
        button.classList.toggle('is-active', button === authTab);
      });
      var nameField = $('#authNameField');
      if (nameField) nameField.hidden = obAuthMode === 'login';
      var submit = $('#authSubmit');
      if (submit) submit.textContent = obAuthMode === 'login' ? 'Entrar' : 'Criar conta e entrar';
      var authError = $('#authError');
      if (authError) authError.hidden = true;
      return;
    }

    var obRestrict = target.closest('[data-ob-restrict]');
    if (obRestrict) {
      var restrictionId = obRestrict.getAttribute('data-ob-restrict');
      if (obSelected.indexOf(restrictionId) !== -1) {
        obSelected = obSelected.filter(function (tag) { return tag !== restrictionId; });
      } else {
        obSelected = obSelected.concat(restrictionId);
      }
      renderOnboarding();
      return;
    }

    var obRegion = target.closest('[data-ob-region]');
    if (obRegion) {
      var regionId = obRegion.getAttribute('data-ob-region');
      obRegions = obRegions.indexOf(regionId) !== -1
        ? obRegions.filter(function (id) { return id !== regionId; })
        : obRegions.concat(regionId);
      renderOnboarding();
      return;
    }

    var obButton = target.closest('[data-ob]');
    if (obButton) {
      var action = obButton.getAttribute('data-ob');
      if (action === 'start') { goStep(2); }
      else if (action === 'back') { goStep(Math.max(1, obStep - 1)); }
      else if (action === 'none') { obSelected = []; finishOnboarding('Sem restrições. Bom apetite! 🍽️'); }
      else if (action === 'continue') { finishOnboarding(); }
      return;
    }

    var viewButton = target.closest('[data-view]');
    if (viewButton) {
      event.preventDefault();
      var destination = viewButton.getAttribute('data-view');
      if (destination === 'explore' && viewButton.classList.contains('tab')) {
        ui.countryOpen = null;
        ui.regionOpen = null;
      }
      showView(destination);
      return;
    }

    var favButton = target.closest('[data-fav]');
    if (favButton) {
      event.preventDefault();
      toggleFavorite(favButton.getAttribute('data-fav'));
      return;
    }

    var openButton = target.closest('[data-open]');
    if (openButton) { openDetail(openButton.getAttribute('data-open')); return; }

    var detailClose = target.closest('[data-detail-close]');
    if (detailClose) { closeDetail(); return; }

    var addButton = target.closest('[data-add-shopping]');
    if (addButton) { addToShopping(addButton.getAttribute('data-add-shopping'), ui.detailServings); return; }

    var removeButton = target.closest('[data-shop-remove]');
    if (removeButton) { removeShopping(removeButton.getAttribute('data-shop-remove')); return; }

    var clearButton = target.closest('[data-clear-shopping]');
    if (clearButton) { clearShopping(); return; }

    var submitLink = target.closest('[data-goto-submit]');
    if (submitLink) {
      showView('profile');
      window.setTimeout(function () {
        var block = document.getElementById('submissionsBlock');
        if (block) block.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
      return;
    }

    var profileLink = target.closest('[data-goto-profile]');
    if (profileLink) {
      showView('profile');
      window.setTimeout(function () {
        var block = document.getElementById('restrictionsBlock');
        if (block) block.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
      return;
    }

    var exploreLink = target.closest('[data-goto-explore]');
    if (exploreLink) { ui.countryOpen = null; ui.regionOpen = null; showView('explore'); return; }

    var openRegion = target.closest('[data-open-region]');
    if (openRegion) {
      ui.regionOpen = openRegion.getAttribute('data-open-region');
      ui.countryOpen = null;
      showView('explore');
      window.scrollTo(0, 0);
      return;
    }

    var openCountry = target.closest('[data-open-country]');
    if (openCountry) {
      ui.regionOpen = null;
      ui.countryOpen = openCountry.getAttribute('data-open-country');
      showView('explore');
      window.scrollTo(0, 0);
      return;
    }

    var closeCountry = target.closest('[data-close-country]');
    if (closeCountry) { ui.countryOpen = null; renderExplore(); window.scrollTo(0, 0); return; }

    var closeRegion = target.closest('[data-close-region]');
    if (closeRegion) { ui.regionOpen = null; renderExplore(); window.scrollTo(0, 0); return; }

    var exploreTag = target.closest('[data-explore-tag]');
    if (exploreTag) {
      var tagId = exploreTag.getAttribute('data-explore-tag');
      var tagActive = ui.exploreTags.indexOf(tagId) !== -1;
      if (tagActive) {
        ui.exploreTags = ui.exploreTags.filter(function (tag) { return tag !== tagId; });
      } else {
        ui.exploreTags = ui.exploreTags.concat(tagId);
      }
      renderExplore();
      return;
    }

    var clearExplore = target.closest('[data-explore-clear]');
    if (clearExplore) {
      ui.exploreTags = [];
      renderExplore();
      return;
    }

    var restrictButton = target.closest('[data-restrict]');
    if (restrictButton) { toggleRestriction(restrictButton.getAttribute('data-restrict')); return; }

    var favRegion = target.closest('[data-fav-region]');
    if (favRegion) {
      var favId = favRegion.getAttribute('data-fav-region');
      var wasActive = state.favoriteRegions.indexOf(favId) !== -1;
      state.favoriteRegions = wasActive
        ? state.favoriteRegions.filter(function (id) { return id !== favId; })
        : state.favoriteRegions.concat(favId);
      saveState();
      renderAll();
      toast(wasActive ? 'Zona removida dos favoritos' : regionById[favId].name + ' adicionada aos favoritos');
      return;
    }

    if (target.closest('[data-open-search]')) { openSearch(); return; }
    if (target.closest('[data-close-search]')) { closeSearch(); return; }

    var searchTerm = target.closest('[data-search-term]');
    if (searchTerm) {
      var term = searchTerm.getAttribute('data-search-term');
      var searchInput = $('#searchInput');
      if (searchInput) searchInput.value = term;
      ui.searchQuery = term;
      renderSearch();
      if (searchInput) searchInput.focus();
      return;
    }

    if (target.closest('[data-clear-search]')) {
      ui.searchQuery = '';
      var input = $('#searchInput');
      if (input) { input.value = ''; input.focus(); }
      renderSearch();
      return;
    }

    if (target.closest('[data-plan-auto]')) { autoMealPlan(); return; }
    if (target.closest('[data-plan-shopping]')) { addPlanToShopping(); return; }
    if (target.closest('[data-plan-clear]')) {
      state.mealPlan = {};
      saveState();
      renderMealPlan();
      toast('Plano semanal limpo');
      return;
    }

    var planOpen = target.closest('[data-plan-open]');
    if (planOpen) { openDetail(planOpen.getAttribute('data-plan-open')); return; }

    var saveAdaptationButton = target.closest('[data-save-adaptation]');
    if (saveAdaptationButton) {
      saveCurrentAdaptation(saveAdaptationButton.getAttribute('data-save-adaptation'));
      return;
    }

    var adaptDietButton = target.closest('[data-adapt-diet]');
    if (adaptDietButton) {
      if (!detailId || !recipeById[detailId]) return;
      applyDietAdaptation(recipeById[detailId], adaptDietButton.getAttribute('data-adapt-diet'));
      return;
    }

    var adaptResetButton = target.closest('[data-adapt-reset]');
    if (adaptResetButton) {
      resetRecipeAdaptation(adaptResetButton.getAttribute('data-adapt-reset') || detailId);
      return;
    }

    var applyAdaptationButton = target.closest('[data-apply-adaptation]');
    if (applyAdaptationButton) {
      applyAdaptation(applyAdaptationButton.getAttribute('data-apply-adaptation'));
      return;
    }

    var deleteAdaptationButton = target.closest('[data-delete-adaptation]');
    if (deleteAdaptationButton) {
      deleteAdaptation(deleteAdaptationButton.getAttribute('data-delete-adaptation'));
      return;
    }

    var deleteSubmission = target.closest('[data-delete-submission]');
    if (deleteSubmission) {
      state.submissions = state.submissions.filter(function (item) { return item.id !== deleteSubmission.getAttribute('data-delete-submission'); });
      saveState();
      renderProfile();
      toast('Receita removida da lista.');
      return;
    }

    if (target.closest('[data-submission-image-clear]')) {
      clearSubmissionImage();
      return;
    }

    var surpriseButton = target.closest('[data-surprise]');
    if (surpriseButton) { surpriseRecipe(); return; }

    if (target.closest('[data-delete-account]')) { deleteMyAccount(); return; }

    var adminButton = target.closest('[data-admin]');
    if (adminButton) {
      var adminAction = adminButton.getAttribute('data-admin');
      var adminId = adminButton.getAttribute('data-id');
      if (adminAction === 'refresh') loadAdminQueue();
      else if (adminAction === 'publish-all') publishAllApproved();
      else if (adminAction === 'recipe-publish') {
        var readyItem = adminQueue.approved.filter(function (item) { return item.id === adminId; })[0];
        if (readyItem) publishSubmission(readyItem);
      } else reviewAdminItem(adminAction, adminId);
      return;
    }

    var suggestSwap = target.closest('[data-suggest-swap]');
    if (suggestSwap) {
      ui.swapOpen = suggestSwap.getAttribute('data-suggest-swap');
      refreshDetail();
      return;
    }

    if (target.closest('[data-cancel-swap]')) {
      ui.swapOpen = null;
      refreshDetail();
      return;
    }

    if (target.closest('[data-ad-click]')) {
      toast('Anúncio de demonstração. Na app nativa abre o anúncio do AdMob.');
      return;
    }
    if (target.closest('[data-ad-finish]')) { finishAd(); return; }
    if (target.closest('[data-ad-cancel]')) { closeAdOverlay(); return; }
  });

  document.addEventListener('change', function (event) {
    var target = event.target;
    if (!target) return;

    if (target.matches && target.matches('[data-plan-day]')) {
      var planDay = target.getAttribute('data-plan-day');
      if (target.value && recipeById[target.value]) state.mealPlan[planDay] = target.value;
      else delete state.mealPlan[planDay];
      saveState();
      renderMealPlan();
      return;
    }

    if (target.id === 'avatarInput') {
      if (target.files && target.files[0]) handleAvatarFile(target.files[0]);
      return;
    }

    if (target.id === 'submissionImageInput') {
      if (target.files && target.files[0]) handleSubmissionImage(target.files[0]);
      return;
    }

    if (target.id === 'submissionZone') {
      var countrySelect = $('#submissionCountry');
      if (countrySelect) {
        var previousCountry = countrySelect.value;
        var zoneCountries = submissionCountriesForZone(target.value);
        countrySelect.innerHTML = zoneCountries.map(function (country) {
          return '<option value="' + country.id + '">' + esc(country.name) + '</option>';
        }).join('');
        var keep = zoneCountries.filter(function (country) { return country.id === previousCountry; })[0];
        countrySelect.value = keep ? previousCountry : (zoneCountries[0] || {}).id || '';
      }
      return;
    }

    if (target.id === 'detailServings') {
      ui.detailServings = clampServings(target.value, 1);
      refreshDetail();
      return;
    }

    if (target.matches && target.matches('[data-shop-servings]')) {
      updateShoppingServings(target.getAttribute('data-shop-servings'), target.value);
      return;
    }

    var checkbox = target.closest ? target.closest('[data-shop-check]') : null;
    if (!checkbox) return;
    var group = state.shopping.filter(function (g) { return g.recipeId === checkbox.getAttribute('data-shop-check'); })[0];
    if (!group) return;
    var item = group.items[Number(checkbox.getAttribute('data-index'))];
    if (!item) return;
    item.checked = checkbox.checked;
    saveState();
    renderShopping();
  });

  document.addEventListener('submit', function (event) {
    if (event.target && event.target.id === 'gateAuthForm') {
      event.preventDefault();
      submitEmailAuth();
    }
    if (event.target && event.target.id === 'recoveryForm') {
      event.preventDefault();
      submitRecovery();
    }
    if (event.target && event.target.id === 'submissionForm') {
      event.preventDefault();
      handleSubmission();
    }
    if (event.target && event.target.id === 'swapForm') {
      event.preventDefault();
      submitSwapSuggestion(event.target.getAttribute('data-swap-diet'));
    }
    if (event.target && event.target.id === 'swapFormAll') {
      event.preventDefault();
      var swapDietAll = $('#swapDietAll');
      submitSwapSuggestion(swapDietAll ? swapDietAll.value : '', 'All');
    }
  });

  document.addEventListener('input', function (event) {
    var target = event.target;
    if (!target) return;

    if (target.id === 'profileName') {
      state.name = target.value.slice(0, 24);
      saveState();
      renderTopbarAvatar();
      var heroName = $('#heroName');
      if (heroName) heroName.textContent = state.name.trim() || 'Viajante';
      var profileAvatar = $('#profileBody .avatar-lg');
      if (profileAvatar && !state.avatar) profileAvatar.textContent = initials(state.name);
      return;
    }

    if (target.id === 'profileEmail') {
      state.email = target.value.slice(0, 120);
      saveState();
      return;
    }

    if (target.id === 'searchInput') {
      ui.searchQuery = target.value;
      renderSearch();
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    if (!$('#authScreen').hidden) {
      if (!authIsRequired()) closeAuthGate();
      return;
    }
    if (!$('#adOverlay').hidden) {
      if (ui.adOverlay === 'rewarded') closeAdOverlay();
      return;
    }
    if (detailId) { closeDetail(); return; }
    if (!$('#searchOverlay').hidden) { closeSearch(); }
  });

  /* ---------- arranque ---------- */
  function clearLegacyOffline() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(function (registrations) {
        registrations.forEach(function (registration) { registration.unregister(); });
      }).catch(function () {});
    }
    if ('caches' in window) {
      caches.keys().then(function (keys) {
        keys.filter(function (key) { return key.indexOf('worldbites-offline') === 0; }).forEach(function (key) { caches.delete(key); });
      }).catch(function () {});
    }
  }

  function init() {
    renderAll();
    showView('home');
    if (!state.onboarded) openOnboarding();
    if (new URLSearchParams(window.location.search).get('auth') === '1') openAuthGate();
    clearLegacyOffline();
    syncLock();
    window.WB_APP_READY = true;
    document.dispatchEvent(new Event('wb:app-ready'));
  }

  init();
})();
