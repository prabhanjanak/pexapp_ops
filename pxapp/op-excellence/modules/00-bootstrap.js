// Sankara Operational Excellence - Modular Asset & Lazy-Vendor Loader
(function () {
  var ASSET_VER = '20261223a';
  var vendorPromises = {};

  window.ensureVendorLib = function ensureVendorLib(name) {
    if (name === 'xlsx' && typeof XLSX !== 'undefined') return Promise.resolve();
    if (name === 'pptxgen' && typeof PptxGenJS !== 'undefined') return Promise.resolve();
    if (vendorPromises[name]) return vendorPromises[name];

    var srcMap = {
      xlsx: 'vendor/xlsx.full.min.js',
      pptxgen: 'vendor/pptxgen.bundle.js'
    };
    var src = srcMap[name];
    if (!src) return Promise.reject(new Error('Unknown vendor library: ' + name));

    vendorPromises[name] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () {
        delete vendorPromises[name];
        reject(new Error('Failed to load library: ' + src));
      };
      document.head.appendChild(s);
    });
    return vendorPromises[name];
  };

  function fetchText(url) {
    return fetch(url + '?v=' + ASSET_VER).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' loading ' + url);
      return r.text();
    });
  }

  function loadScriptOrdered(url, preFetchedText) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      if (typeof preFetchedText === 'string') {
        s.textContent = preFetchedText + '\n//# sourceURL=' + url;
        document.body.appendChild(s);
        resolve();
        return;
      }
      s.src = url + '?v=' + ASSET_VER;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('Failed to load module: ' + url)); };
      document.body.appendChild(s);
    });
  }

  var partialUrls = [
    'partials/modals.html',
    'partials/login.html',
    'partials/app-chrome.html',
    'partials/sections-analytics.html',
    'partials/sections-governance.html',
    'partials/sections-admin.html'
  ];

  var moduleUrls = [
    'modules/01-state-sync.js',
    'modules/02-auth-notifications.js',
    'modules/03-planner-navigation.js',
    'modules/04-users-audit.js',
    'modules/05-dashboards-forecast.js',
    'modules/06-review-entry-units.js',
    'modules/07-export-bestpractices-admin.js',
    'modules/08-historical-exec-planner.js'
  ];

  Promise.all([
    Promise.all(partialUrls.map(fetchText)),
    Promise.all(moduleUrls.map(fetchText))
  ]).then(function (results) {
    var htmls = results[0];
    var scripts = results[1];

    var modalsRoot = document.getElementById('opex-modals-root');
    var loginRoot = document.getElementById('opex-login-root');
    var chromeRoot = document.getElementById('opex-chrome-root');
    if (modalsRoot) modalsRoot.outerHTML = htmls[0];
    if (loginRoot) loginRoot.outerHTML = htmls[1];
    if (chromeRoot) chromeRoot.outerHTML = htmls[2];

    var sectionsRoot = document.getElementById('opex-sections-root');
    if (sectionsRoot) {
      sectionsRoot.outerHTML = htmls[3] + '\n' + htmls[4] + '\n' + htmls[5];
    }

    var chain = Promise.resolve();
    moduleUrls.forEach(function (url, idx) {
      chain = chain.then(function () {
        return loadScriptOrdered(url, scripts[idx]);
      });
    });
    return chain.then(function () {
      if (typeof window.initOpExcellenceApp === 'function') {
        window.initOpExcellenceApp();
      }
    });
  }).catch(function (err) {
    console.error('[OpEx Bootstrap Error]', err);
    var loader = document.getElementById('embedded-boot-loader');
    if (loader) {
      loader.classList.remove('hidden');
      loader.innerHTML = '<div class="bg-white border border-rose-200 rounded-2xl p-6 max-w-md text-center shadow-xl"><div class="text-sm font-black text-rose-700 mb-2">Unable to Load Operational Excellence Workspace</div><div class="text-xs text-slate-600 mb-4">' + String(err && err.message || err) + '</div><button onclick="window.location.reload()" class="px-4 py-2 bg-[#0F4C5C] text-white rounded-xl text-xs font-bold">Retry</button></div>';
    }
  });
})();
