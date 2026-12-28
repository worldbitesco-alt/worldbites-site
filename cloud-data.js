/* World Bites — carrega o catálogo do Supabase antes de arrancar a app */
(function () {
  'use strict';

  var appLoaded = false;

  function loadApp() {
    if (appLoaded) return;
    appLoaded = true;
    var script = document.createElement('script');
    script.src = 'app.js';
    script.async = false;
    script.onerror = function () {
      console.error('World Bites: não foi possível carregar app.js');
    };
    document.body.appendChild(script);
  }

  function rows(promise) {
    return promise.then(function (result) {
      if (result.error) throw result.error;
      return result.data || [];
    });
  }

  function number(value) {
    var parsed = Number(value);
    return isFinite(parsed) ? parsed : 0;
  }

  if (!window.WB_CLOUD || !window.WB_CLOUD.client || !window.WB_DATA) return loadApp();

  var client = window.WB_CLOUD.client;
  var timer = setTimeout(loadApp, 5000);

  Promise.all([
    rows(client.from('regions').select('id,name,emoji,description,sort_order').order('sort_order')),
    rows(client.from('countries').select('id,name,flag,region_id,is_premium,sort_order').order('sort_order')),
    rows(client.from('meal_types').select('id,name,emoji,sort_order').order('sort_order')),
    rows(client.from('diets').select('id,label,emoji,note,tier,sort_order').order('sort_order')),
    rows(client.from('recipes').select('id,title,description,image_url,minutes,servings,difficulty,ingredients,steps,tip,country_id,diet_ids,meal_type_ids,is_exclusive,is_published').eq('is_published', true)),
    rows(client.from('recipe_versions').select('id,original_recipe_id').eq('is_public', true)),
    rows(client.from('nutrition').select('recipe_id,calories,serving_grams,carbs_g,protein_g,fat_g,fiber_g,sugar_g,sodium_mg,is_estimated,source'))
  ]).then(function (data) {
    clearTimeout(timer);

    var regionRows = data[0];
    var countryRows = data[1];
    var mealTypeRows = data[2];
    var dietRows = data[3];
    var recipeRows = data[4];
    var versionRows = data[5];
    var nutritionRows = data[6];

    if (!recipeRows.length) return loadApp();

    var nutritionById = {};
    nutritionRows.forEach(function (row) {
      nutritionById[row.recipe_id] = {
        recipeId: row.recipe_id,
        calories: number(row.calories),
        servingGrams: number(row.serving_grams),
        carbs: number(row.carbs_g),
        protein: number(row.protein_g),
        fat: number(row.fat_g),
        fiber: number(row.fiber_g),
        sugar: number(row.sugar_g),
        sodium: number(row.sodium_mg),
        estimated: !!row.is_estimated,
        source: row.source || 'Estimativa World Bites'
      };
    });

    var versionIdsByRecipe = {};
    versionRows.forEach(function (row) {
      if (!versionIdsByRecipe[row.original_recipe_id]) versionIdsByRecipe[row.original_recipe_id] = [];
      versionIdsByRecipe[row.original_recipe_id].push(row.id);
    });

    var regions = regionRows.map(function (row) {
      return {
        id: row.id,
        name: row.name,
        emoji: row.emoji,
        description: row.description,
        countryIds: []
      };
    });
    var regionById = {};
    regions.forEach(function (region) { regionById[region.id] = region; });

    var countries = countryRows.map(function (row) {
      var country = {
        id: row.id,
        name: row.name,
        flag: row.flag,
        regionId: row.region_id,
        isPremium: !!row.is_premium
      };
      if (regionById[country.regionId]) regionById[country.regionId].countryIds.push(country.id);
      return country;
    });

    var mealTypes = mealTypeRows.map(function (row) {
      return { id: row.id, name: row.name, emoji: row.emoji };
    });

    var restrictions = dietRows.map(function (row) {
      return {
        id: row.id,
        label: row.label,
        emoji: row.emoji,
        note: row.note,
        tier: row.tier || 'advanced'
      };
    });

    var recipes = recipeRows.map(function (row) {
      var nutrition = nutritionById[row.id] || {};
      return {
        id: row.id,
        title: row.title,
        country: row.country_id,
        minutes: number(row.minutes),
        servings: number(row.servings),
        calories: nutrition.calories || 0,
        difficulty: row.difficulty,
        image: row.image_url,
        description: row.description,
        tags: row.diet_ids || [],
        mealTypeIds: row.meal_type_ids || ['lunch', 'dinner'],
        isExclusive: row.is_exclusive !== false,
        versionIds: versionIdsByRecipe[row.id] || [],
        ingredients: (row.ingredients || []).map(function (item) {
          return { q: item.quantity || '', n: item.name || '' };
        }),
        steps: row.steps || [],
        tip: row.tip || ''
      };
    });

    window.WB_DATA = Object.assign({}, window.WB_DATA, {
      regions: regions,
      countries: countries,
      mealTypes: mealTypes,
      restrictions: restrictions,
      recipes: recipes,
      nutrition: nutritionRows.map(function (row) { return nutritionById[row.recipe_id]; })
    });
    window.WB_CONTENT_SOURCE = 'supabase';
    loadApp();
  }).catch(function (error) {
    clearTimeout(timer);
    if (window.console && console.warn) console.warn('World Bites: catálogo local em uso.', error && error.message);
    window.WB_CONTENT_SOURCE = 'local';
    loadApp();
  });
})();
