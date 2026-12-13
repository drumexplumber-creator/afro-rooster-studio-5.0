import { Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

// Register Capacitor plugins through their supported package entry points.
// Expose only the two APIs used by the existing local-first export helpers.
window.AfroRoosterNative = { Filesystem, Share };
