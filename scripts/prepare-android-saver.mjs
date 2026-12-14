import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const javaRoot = path.join(root, "android/app/src/main/java");
const packageDir = path.join(javaRoot, "com/afrorooster/studio");
fs.mkdirSync(packageDir, { recursive: true });

const plugin = `package com.afrorooster.studio;

import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "StudioFileSaver")
public class StudioFileSaverPlugin extends Plugin {
    @PluginMethod
    public void saveToDownloads(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("Direct Downloads saving requires Android 10 or newer.");
            return;
        }
        String fileName = call.getString("fileName", "afro-rooster-studio-backup.json");
        String content = call.getString("content");
        String mimeType = call.getString("mimeType", "application/octet-stream");
        if (content == null) {
            call.reject("No file content was supplied.");
            return;
        }
        try {
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
            values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
            values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);
            Uri uri = getContext().getContentResolver().insert(
                MediaStore.Downloads.EXTERNAL_CONTENT_URI, values
            );
            if (uri == null) throw new IllegalStateException("Android did not create the Downloads file.");
            try (OutputStream stream = getContext().getContentResolver().openOutputStream(uri)) {
                if (stream == null) throw new IllegalStateException("Could not open the Downloads file.");
                stream.write(content.getBytes(StandardCharsets.UTF_8));
                stream.flush();
            }
            ContentValues ready = new ContentValues();
            ready.put(MediaStore.MediaColumns.IS_PENDING, 0);
            getContext().getContentResolver().update(uri, ready, null, null);
            JSObject result = new JSObject();
            result.put("uri", uri.toString());
            result.put("fileName", fileName);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Could not save the export to Downloads: " + error.getMessage(), error);
        }
    }
}`;

fs.writeFileSync(path.join(packageDir, "StudioFileSaverPlugin.java"), plugin);

const mainPath = path.join(packageDir, "MainActivity.java");
if (!fs.existsSync(mainPath)) throw new Error("Capacitor MainActivity.java was not found.");
let main = fs.readFileSync(mainPath, "utf8");
if (!main.includes("StudioFileSaverPlugin.class")) {
  main = main.replace(/public class MainActivity extends BridgeActivity\\s*\\{\\s*\\}/,
    `public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(StudioFileSaverPlugin.class);
        super.onCreate(savedInstanceState);
    }
}`);
  if (!main.includes("StudioFileSaverPlugin.class")) throw new Error("Could not register StudioFileSaverPlugin in MainActivity.");
  fs.writeFileSync(mainPath, main);
}
console.log("Registered native MediaStore saver for direct Android Downloads exports.");
