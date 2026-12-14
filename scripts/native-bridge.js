// Capacitor registers the custom native saver in the Android WebView.
const plugins = window.Capacitor?.Plugins || {};
window.AfroRoosterNative = {
  StudioFileSaver: plugins.StudioFileSaver,
};
