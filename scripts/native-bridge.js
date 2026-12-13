// Capacitor 8 injects registered native plugin proxies into the WebView.
// Use those proxies directly; importing plugin packages here attempts a
// second JS registration and fails in the packaged Android WebView.
const plugins = window.Capacitor?.Plugins || {};
window.AfroRoosterNative = {
  Filesystem: plugins.Filesystem,
  Share: plugins.Share,
};
