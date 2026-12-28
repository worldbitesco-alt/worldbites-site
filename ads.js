/*
 * World Bites — adaptador de anúncios.
 *
 * O Google AdMob é um SDK para apps Android/iOS e não carrega anúncios
 * diretamente numa página web. Num wrapper nativo, injeta um objeto
 * `window.WorldBitesNativeAds` com estes métodos:
 *
 *   isAvailable: true
 *   showBanner({ adUnitId, position })
 *   hideBanner()
 *   showInterstitial({ adUnitId })  -> Promise<{ shown: boolean }>
 *   showRewarded({ adUnitId })      -> Promise<{ rewarded: boolean }>
 *
 * Sem esse bridge, a app usa os anúncios de demonstração desenhados
 * no próprio ecrã. Substitui os três blocos abaixo pelos teus blocos
 * de anúncios reais no AdMob.
 */
(function () {
  'use strict';

  var units = {
    banner: 'ca-app-pub-0000000000000000/0000000000',
    interstitial: 'ca-app-pub-0000000000000000/0000000000',
    rewarded: 'ca-app-pub-0000000000000000/0000000000'
  };

  function bridge() {
    return window.WorldBitesNativeAds || null;
  }

  function available() {
    var native = bridge();
    if (!native) return false;
    if (native.isAvailable === true) return true;
    if (typeof native.isAvailable === 'function') {
      try { return !!native.isAvailable(); } catch (error) { return false; }
    }
    return false;
  }

  function settled(value) {
    return Promise.resolve(value).catch(function () { return false; });
  }

  window.WB_ADMOB = {
    units: units,
    isNative: available,

    showBanner: function () {
      if (!available()) return;
      try {
        bridge().showBanner({ adUnitId: units.banner, position: 'bottom' });
      } catch (error) { /* o fallback desenhado na página continua disponível */ }
    },

    hideBanner: function () {
      if (!available()) return;
      try {
        bridge().hideBanner();
      } catch (error) { /* sem consequências para a app */ }
    },

    showInterstitial: function () {
      if (!available()) return Promise.resolve(false);
      try {
        return settled(bridge().showInterstitial({ adUnitId: units.interstitial })).then(function (result) {
          return !!(result && (result.shown || result === true));
        });
      } catch (error) {
        return Promise.resolve(false);
      }
    },

    showRewarded: function () {
      if (!available()) return Promise.resolve(false);
      try {
        return settled(bridge().showRewarded({ adUnitId: units.rewarded })).then(function (result) {
          return !!(result && (result.rewarded || result.reward));
        });
      } catch (error) {
        return Promise.resolve(false);
      }
    }
  };
})();
