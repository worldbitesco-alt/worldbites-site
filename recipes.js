/* World Bites — recipes on the web: search, restrictions, swaps and servings */
(function () {
  'use strict';

  var html = document.documentElement;
  var LANGS = ['en', 'pt', 'es', 'fr', 'it'];
  var lang = (function () {
    var a = (html.getAttribute('lang') || 'en').toLowerCase();
    for (var i = 0; i < LANGS.length; i++) if (a.indexOf(LANGS[i]) === 0) return LANGS[i];
    return 'en';
  })();

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"]/g, function (c) {
      return c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;';
    });
  }
  function langMenu() {
    /* Language switcher on the older self-contained recipe pages: swap the
       single text link for the flag menu used on the other pages. */
    var a = document.querySelector('a.lang');
    if (!a || a.querySelector('svg')) return;
    var NAMES = { en: 'English', pt: 'Português', es: 'Español', fr: 'Français', it: 'Italiano' };
    var HL = { en: 'en', pt: 'pt-PT', es: 'es', fr: 'fr', it: 'it' };
    var BASES = { en: '/recipes/', pt: '/pt/receitas/', es: '/es/recetas/', fr: '/fr/recettes/', it: '/it/ricette/' };
    var m = window.location.pathname.match(/\/(recipes|receitas|recetas|recettes|ricette)\/([^\/]+)\//);
    var id = m ? m[2] : '';
    var items = LANGS.filter(function (l) { return l !== lang; }).map(function (l) {
      return '<a href="' + BASES[l] + (id ? id + '/' : '') + '" hreflang="' + HL[l] + '" lang="' + HL[l] + '" title="' + NAMES[l] + '" aria-label="' + NAMES[l] + '"><span class="flag flag-' + l + '"></span></a>';
    }).join('');
    var menu = document.createElement('details');
    menu.className = 'langmenu';
    menu.innerHTML = '<summary aria-label="' + NAMES[lang] + '" title="' + NAMES[lang] + '"><span class="flag flag-' + lang + '"></span></summary><div class="langmenu-list">' + items + '</div>';
    a.parentNode.replaceChild(menu, a);
  }
  langMenu();

  function norm(text) {
    return String(text == null ? '' : text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }
  function readJson(id) {
    var el = document.getElementById(id);
    if (!el) return null;
    try { return JSON.parse(el.textContent); } catch (e) { return null; }
  }
  function fill(template, vars) {
    return String(template || '').replace(/\{(\w+)\}/g, function (m, key) {
      return vars[key] === undefined ? m : String(vars[key]);
    });
  }

  /* App Store badge: same behaviour as the landing pages. */
  (function () {
    var APP_STORE_URL = '';
    $all('.js-store').forEach(function (a) {
      if (APP_STORE_URL) {
        a.href = APP_STORE_URL;
        a.removeAttribute('aria-disabled');
        var small = a.querySelector('[data-store-small]');
        if (small) small.textContent = a.getAttribute('data-label-live');
        var note = a.parentNode ? a.parentNode.querySelector('.store-note') : null;
        if (note) note.hidden = true;
      } else {
        a.addEventListener('click', function (e) { e.preventDefault(); });
      }
    });
  })();

  /* ---------- recipe page ---------- */
  var recipeData = readJson('wb-recipe');
  if (recipeData) initRecipe(recipeData);

  function initRecipe(data) {
    var strings = data.strings || {};
    var restrictions = data.restrictions || [];
    var byId = {};
    restrictions.forEach(function (r) { byId[r.id] = r; });
    var recipe = data.recipe;
    var chosen = [];
    var resultEl = $('#r-swapresult');
    var chips = $all('.r-chip[data-restriction]');

    function fits(id) { return recipe.tags.indexOf(id) !== -1; }
    function swapsFor(id) { return recipe.swaps[id] || []; }

    function renderResult() {
      if (!resultEl) return;
      if (!chosen.length) { resultEl.innerHTML = ''; return; }
      var allFit = chosen.every(fits);
      if (allFit) {
        resultEl.innerHTML = '<p class="r-fitok">' + esc(fill(strings.fitsAll, {
          list: chosen.map(function (id) { return byId[id].label; }).join(', '),
        })) + '</p>';
        return;
      }
      var out = '';
      chosen.forEach(function (id) {
        var r = byId[id];
        out += '<div class="r-swapgroup"><span class="r-swapgrouplabel">' + esc(r.emoji + ' ' + r.label) + '</span>';
        if (fits(id)) {
          out += '<p class="r-fitinline">' + esc(strings.fitsThis) + '</p>';
        } else {
          var list = swapsFor(id);
          if (list.length) {
            list.forEach(function (s) {
              out += '<p class="r-swaprow"><s class="r-swapfrom">' + esc(s.from) + '</s><span class="r-swaparrow" aria-hidden="true">→</span><span class="r-swapto">' + esc(s.to) + '</span></p>';
            });
          } else {
            out += '<p class="r-swapcheck">' + esc(strings.noSwap) + '</p>';
          }
        }
        out += '</div>';
      });
      resultEl.innerHTML = out;
    }

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var id = chip.getAttribute('data-restriction');
        var at = chosen.indexOf(id);
        if (at === -1) chosen.push(id); else chosen.splice(at, 1);
        chip.setAttribute('aria-pressed', at === -1 ? 'true' : 'false');
        renderResult();
      });
    });

    /* tick ingredients and per-ingredient swap bubbles */
    $all('.r-ing').forEach(function (item) {
      var main = $('.r-ingmain', item);
      var bubbleBtn = $('.r-nohave', item);
      var bubble = $('.r-swapbubble', item);
      if (main) {
        main.addEventListener('click', function () {
          var on = main.getAttribute('aria-checked') !== 'true';
          main.setAttribute('aria-checked', on ? 'true' : 'false');
        });
      }
      if (bubbleBtn && bubble) {
        bubbleBtn.addEventListener('click', function () {
          var open = bubble.hidden;
          bubble.hidden = !open;
          bubbleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
      }
    });

    /* servings stepper with the same quantity scaling as the app */
    var minus = $('#r-minus');
    var plus = $('#r-plus');
    var valueEl = $('#r-servings');
    var forPeople = $('#r-forpeople');
    var qtyEls = $all('.r-qty');
    var baseServings = Number(recipe.servings) || 1;
    var servings = baseServings;
    var fractions = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

    function formatQuantity(value) {
      if (!isFinite(value)) return '';
      var rounded;
      if (value >= 100) rounded = String(Math.round(value));
      else if (value >= 10) rounded = String(Math.round(value * 2) / 2);
      else rounded = String(Math.round(value * 10) / 10);
      return lang === 'en' ? rounded : rounded.replace('.', ',');
    }
    function scaleQuantity(quantity, factor) {
      var text = String(quantity == null ? '' : quantity).trim();
      if (!text || factor === 1 || !/[0-9½¼¾⅓⅔]/.test(text)) return text;
      return text.replace(/([½¼¾⅓⅔]|\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+))?/g, function (match, number, denominator) {
        var value = fractions[number] != null ? fractions[number] : Number(String(number).replace(',', '.'));
        if (denominator) value /= Number(denominator);
        return formatQuantity(value * factor);
      });
    }
    function updateServings() {
      var factor = servings / baseServings;
      if (valueEl) valueEl.textContent = String(servings);
      if (minus) minus.disabled = servings <= 1;
      if (plus) plus.disabled = servings >= 12;
      qtyEls.forEach(function (el) {
        el.textContent = scaleQuantity(el.getAttribute('data-qty') || '', factor);
      });
      if (forPeople) {
        forPeople.textContent = fill(strings.forPeople, {
          count: servings,
          people: servings === 1 ? strings.personOne : strings.personMany,
        });
      }
    }
    if (minus) minus.addEventListener('click', function () { if (servings > 1) { servings -= 1; updateServings(); } });
    if (plus) plus.addEventListener('click', function () { if (servings < 12) { servings += 1; updateServings(); } });
  }

  /* ---------- recipe index (search + restrictions) ---------- */
  var indexData = readJson('wb-index');
  if (indexData) initIndex(indexData);

  function initIndex(data) {
    var input = $('#r-q');
    var clearBtn = $('#r-clear');
    var empty = $('#r-empty');
    var results = $('#r-results');
    var chips = $all('.r-chip[data-restriction]');
    var cards = $all('.r-card[data-id]');
    var restrictions = data.restrictions || [];
    var byId = {};
    restrictions.forEach(function (r) { byId[r.id] = r; });
    var recipes = {};
    (data.recipes || []).forEach(function (r) {
      r._search = norm(r.search);
      recipes[r.id] = r;
    });
    var chosen = [];
    var params = new URLSearchParams(window.location.search);
    if (input && params.get('q')) input.value = params.get('q');
    (params.get('r') || '').split(',').forEach(function (id) {
      if (id && byId[id] && chosen.indexOf(id) === -1) chosen.push(id);
    });
    function syncChips() {
      chips.forEach(function (chip) {
        var id = chip.getAttribute('data-restriction');
        chip.setAttribute('aria-pressed', chosen.indexOf(id) !== -1 ? 'true' : 'false');
      });
    }
    function syncUrl() {
      try {
        var q = input ? input.value.trim() : '';
        var next = new URLSearchParams();
        if (q) next.set('q', q);
        if (chosen.length) next.set('r', chosen.join(','));
        var qs = next.toString();
        history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : '') + window.location.hash);
      } catch (e) { /* file:// or old browser: skip */ }
    }
    function apply() {
      var query = input ? input.value : '';
      var words = norm(query).split(/\s+/).filter(Boolean);
      var visible = 0;
      cards.forEach(function (card) {
        var item = recipes[card.getAttribute('data-id')];
        var match = !!item && words.every(function (w) { return item._search.indexOf(w) !== -1; });
        card.hidden = !match;
        if (match) visible += 1;
        var fitrow = $('.r-fitrow', card);
        if (!fitrow) return;
        if (!chosen.length) { fitrow.hidden = true; fitrow.innerHTML = ''; return; }
        var out = '';
        chosen.forEach(function (id) {
          var info = byId[id];
          var cls, symbol, meaning;
          if (item && item.tags.indexOf(id) !== -1) { cls = 'r-fit-ok'; symbol = '✓'; meaning = data.legend.fits; }
          else if (item && item.adapt.indexOf(id) !== -1) { cls = 'r-fit-adapt'; symbol = '🔁'; meaning = data.legend.adapt; }
          else { cls = 'r-fit-check'; symbol = '🔎'; meaning = data.legend.check; }
          out += '<span class="r-fit ' + cls + '" title="' + esc(meaning + ': ' + info.label) + '" aria-label="' + esc(meaning + ': ' + info.label) + '"><span aria-hidden="true">' + symbol + '</span><span>' + esc(info.label) + '</span></span>';
        });
        fitrow.innerHTML = out;
        fitrow.hidden = false;
      });
      if (empty) empty.hidden = visible > 0;
      if (results) results.hidden = visible === 0;
      if (clearBtn) clearBtn.hidden = !(String(query).trim() || chosen.length);
      syncUrl();
    }
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var id = chip.getAttribute('data-restriction');
        var at = chosen.indexOf(id);
        if (at === -1) chosen.push(id); else chosen.splice(at, 1);
        syncChips();
        apply();
      });
    });
    if (input) {
      input.addEventListener('input', apply);
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { input.value = ''; apply(); }
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        if (input) input.value = '';
        chosen = [];
        syncChips();
        apply();
        if (input) input.focus();
      });
    }
    syncChips();
    apply();
  }

  /* ---------- ads (Google AdSense) ----------
     Publisher ID is set. The two ad unit IDs go in ADS.slots when the AdSense
     account has ad units. While slots are empty no ad box is placed by this
     file (the AdSense script in the page head still runs for Auto ads).
     Ads never sit inside the recipe text or next to a button, to avoid
     accidental clicks. */
  var ADS = {
    client: 'ca-pub-6596731178661541',
    slots: { top: '', afterRecipe: '' }
  };
  (function () {
    if (!ADS.client) return;
    if (!document.querySelector('script[src*="adsbygoogle.js"]')) {
      var script = document.createElement('script');
      script.async = true;
      script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(ADS.client);
      script.crossOrigin = 'anonymous';
      document.head.appendChild(script);
    }

    function place(slot, before) {
      if (!slot || !before || !before.parentNode) return;
      var box = document.createElement('aside');
      box.className = 'r-ad';
      box.setAttribute('aria-label', ({ pt: 'Publicidade', en: 'Advertisement', es: 'Publicidad', fr: 'Publicité', it: 'Pubblicità' })[lang] || 'Advertisement');
      box.style.cssText = 'margin:26px 0;min-height:100px;display:block';
      var ins = document.createElement('ins');
      ins.className = 'adsbygoogle';
      ins.style.display = 'block';
      ins.setAttribute('data-ad-client', ADS.client);
      ins.setAttribute('data-ad-slot', slot);
      ins.setAttribute('data-ad-format', 'auto');
      ins.setAttribute('data-full-width-responsive', 'true');
      box.appendChild(ins);
      before.parentNode.insertBefore(box, before);
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    }

    if (document.getElementById('r-swapresult')) {
      var body = $('.r-body');
      var more = $('.r-more');
      place(ADS.slots.top, body);
      place(ADS.slots.afterRecipe, more);
    } else if (document.getElementById('r-results')) {
      var results = $('#r-results');
      var cta = $('.cta');
      place(ADS.slots.top, results);
      place(ADS.slots.afterRecipe, cta);
    }
  })();
})();
