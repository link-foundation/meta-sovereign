package com.getcapacitor.myapp;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.util.UUID;

@CapacitorPlugin(name = "MetaSovereignDeviceFiles")
public final class DeviceFilesPlugin extends Plugin {
    private static final int MAX_BYTES = 64 * 1024 * 1024 + 2048;
    private static final int CHUNK_BYTES = 128 * 1024;
    private Export active;

    private static final class Export {
        final String id = UUID.randomUUID().toString();
        final File file;
        final String name;
        final int size;
        int written;
        boolean saving;

        Export(File file, String name, int size) {
            this.file = file;
            this.name = name;
            this.size = size;
        }
    }

    @PluginMethod
    public void begin(PluginCall call) {
        String name = call.getString("name", "");
        int size = call.getInt("size", -1);
        if (active != null || size < 0 || size > MAX_BYTES || name.isEmpty()
            || name.length() > 255 || name.equals(".") || name.equals("..")
            || name.indexOf('/') >= 0 || name.indexOf('\\') >= 0
            || name.codePoints().anyMatch(Character::isISOControl)) {
            call.reject("Cannot start document export");
            return;
        }
        try {
            File file = new File(getContext().getCacheDir(), "pending-device-export");
            Files.write(file.toPath(), new byte[0]);
            active = new Export(file, name, size);
            call.resolve(new JSObject().put("id", active.id));
        } catch (IOException error) {
            call.reject("Cannot stage document export");
        }
    }

    @PluginMethod
    public void append(PluginCall call) {
        Export export = matchingExport(call);
        String data = call.getString("data", "");
        if (export == null || export.saving || data.length() > (CHUNK_BYTES + 2) / 3 * 4) {
            call.reject("Invalid document chunk");
            return;
        }
        try {
            byte[] bytes = Base64.decode(data, Base64.NO_WRAP);
            if (bytes.length == 0 || bytes.length > CHUNK_BYTES || bytes.length > export.size - export.written) {
                call.reject("Invalid document chunk size");
                return;
            }
            try (FileOutputStream stream = new FileOutputStream(export.file, true)) {
                stream.write(bytes);
            }
            export.written += bytes.length;
            call.resolve();
        } catch (IllegalArgumentException | IOException error) {
            clearExport();
            call.reject("Cannot stage document chunk");
        }
    }

    @PluginMethod
    public void save(PluginCall call) {
        Export export = matchingExport(call);
        if (export == null || export.saving || export.written != export.size) {
            call.reject("Document export is incomplete");
            return;
        }
        export.saving = true;
        Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/octet-stream")
            .putExtra(Intent.EXTRA_TITLE, export.name);
        getActivity().runOnUiThread(() -> {
            try {
                startActivityForResult(call, picker, "documentSelected");
            } catch (RuntimeException error) {
                execute(() -> {
                    clearExport();
                    call.reject("Cannot open the document picker");
                });
            }
        });
    }

    @ActivityCallback
    private void documentSelected(PluginCall call, ActivityResult result) {
        if (call != null) {
            execute(() -> finishSave(call, result));
        }
    }

    private void finishSave(PluginCall call, ActivityResult result) {
        Export export = matchingExport(call);
        if (export == null || !export.saving) {
            call.reject("Cannot resume document export");
            return;
        }
        Uri destination = result.getData() == null ? null : result.getData().getData();
        try {
            if (result.getResultCode() == Activity.RESULT_CANCELED) {
                call.resolve(new JSObject().put("saved", false));
                return;
            }
            if (result.getResultCode() != Activity.RESULT_OK || destination == null) {
                call.reject("Document destination is unavailable");
                return;
            }
            ContentResolver resolver = getContext().getContentResolver();
            try (OutputStream output = resolver.openOutputStream(destination, "w")) {
                if (output == null) throw new IOException("Destination returned no stream");
                Files.copy(export.file.toPath(), output);
            } catch (IOException | SecurityException error) {
                // ACTION_CREATE_DOCUMENT creates a new file, which may be incomplete on error.
                try {
                    DocumentsContract.deleteDocument(resolver, destination);
                } catch (RuntimeException | IOException ignored) {
                    // The document provider may forbid deletion.
                }
                call.reject("Cannot write the selected document");
                return;
            }
            call.resolve(new JSObject().put("saved", true));
        } finally {
            clearExport();
        }
    }

    @PluginMethod
    public void discard(PluginCall call) {
        Export export = matchingExport(call);
        if (export != null && !export.saving) {
            clearExport();
        }
        call.resolve();
    }

    private Export matchingExport(PluginCall call) {
        return active != null && active.id.equals(call.getString("id")) ? active : null;
    }

    private void clearExport() {
        active.file.delete();
        active = null;
    }
}
