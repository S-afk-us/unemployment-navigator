package com.claimpath.guide;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;

/** Asks where to save a PDF, then writes it there. Needs no storage permission. */
@CapacitorPlugin(name = "SavePdf")
public class SavePdfPlugin extends Plugin {

    @PluginMethod
    public void save(PluginCall call) {
        if (call.getString("name") == null || call.getString("data") == null) {
            call.reject("Must provide a name and data");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/pdf")
            .putExtra(Intent.EXTRA_TITLE, call.getString("name"));
        startActivityForResult(call, intent, "placeChosen");
    }

    @ActivityCallback
    private void placeChosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri place = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || place == null) {
            finish(call, false);
            return;
        }
        try (OutputStream file = getContext().getContentResolver().openOutputStream(place, "wt")) {
            if (file == null) throw new IOException("Could not open the chosen file");
            file.write(Base64.decode(call.getString("data"), Base64.DEFAULT));
        } catch (IOException | RuntimeException e) {
            call.reject("Could not save the PDF", e);
            return;
        }
        finish(call, true);
    }

    private void finish(PluginCall call, boolean saved) {
        call.resolve(new JSObject().put("saved", saved));
    }
}
