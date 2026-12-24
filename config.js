(function () {
  // Default config for Render deployment (same-origin HTTPS/WSS).
  // The CrazyGames build script replaces BACKEND_URL with your Render backend URL.
  var isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  var defaultHttp = isLocal
    ? location.protocol + '//' + location.host
    : location.origin;

  window.GAME_CONFIG = {
    PLATFORM: 'render', // 'render' or 'crazygames'
    BACKEND_URL: defaultHttp,
    WS_PATH: '/ws',
    getWsUrl: function () {
      var base = (this.BACKEND_URL || defaultHttp).replace(/\/+$/, '');
      if (base.indexOf('https://') === 0) return 'wss://' + base.slice(8) + this.WS_PATH;
      if (base.indexOf('http://') === 0) return 'ws://' + base.slice(7) + this.WS_PATH;
      var proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
      return proto + location.host + this.WS_PATH;
    },
  };
})();
