import { registerPlugin } from "@capacitor/core";

// Capacitor 8 custom plugins must be registered through registerPlugin;
// window.Capacitor.Plugins is not a reliable public registration API.
const StudioFileSaver = registerPlugin("StudioFileSaver");
window.AfroRoosterNative = { StudioFileSaver };
