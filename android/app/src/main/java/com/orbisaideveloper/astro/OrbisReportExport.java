package com.orbisaideveloper.astro;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.print.PrintJob;
import android.util.Base64;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;

@CapacitorPlugin(name = "OrbisReportExport")
public class OrbisReportExport extends Plugin {
    private static final String XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    private static final int MAX_PAYLOAD = 4_000_000;
    private WebView printView;

    static boolean validName(String name) {
        return name != null && name.matches("Astro-Kundli-[a-z0-9-]{1,40}");
    }

    static boolean validFile(String name, String mime, String data) {
        if (name == null || data == null || data.length() > MAX_PAYLOAD) return false;
        int dot = name.lastIndexOf('.');
        if (dot < 0 || !validName(name.substring(0, dot))) return false;
        return ("text/plain".equals(mime) && name.endsWith(".txt"))
            || (XLSX.equals(mime) && name.endsWith(".xlsx"));
    }

    @PluginMethod public void save(PluginCall call) {
        String name = call.getString("name");
        String mime = call.getString("mime");
        if (!validFile(name, mime, call.getString("data"))) {
            call.reject("Invalid report");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(mime)
            .putExtra(Intent.EXTRA_TITLE, name);
        launchSave(call, intent);
    }

    void launchSave(PluginCall call, Intent intent) {
        startActivityForResult(call, intent, "saveResult");
    }

    OutputStream openFile(Uri uri) throws IOException {
        return getContext().getContentResolver().openOutputStream(uri, "w");
    }

    @ActivityCallback void saveResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        if (!"content".equals(uri.getScheme())) {
            call.reject("Invalid destination");
            return;
        }
        try (OutputStream out = openFile(uri)) {
            if (out == null) throw new IOException("No output");
            out.write(Base64.decode(call.getString("data"), Base64.DEFAULT));
        } catch (IOException | RuntimeException failure) {
            call.reject("Report save failed");
            return;
        }
        call.resolve(new JSObject().put("saved", true));
    }

    @PluginMethod public void print(PluginCall call) {
        String name = call.getString("name");
        String html = call.getString("html");
        if (!validName(name) || html == null || html.length() > MAX_PAYLOAD) {
            call.reject("Invalid report");
            return;
        }
        getActivity().runOnUiThread(() -> preparePrint(call, name, html));
    }

    void preparePrint(PluginCall call, String name, String html) {
        if (printView != null) {
            call.reject("Print already active");
            return;
        }
        printView = new WebView(getActivity());
        printView.getSettings().setJavaScriptEnabled(false);
        printView.getSettings().setAllowFileAccess(false);
        printView.getSettings().setAllowContentAccess(false);
        printView.getSettings().setBlockNetworkLoads(true);
        printView.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                submitPrint(call, name, view);
            }
        });
        printView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
    }

    void submitPrint(PluginCall call, String name, WebView view) {
        view.setWebViewClient(new WebViewClient());
        try {
            android.print.PrintDocumentAdapter adapter = view.createPrintDocumentAdapter(name);
            systemPrint(name, new ReportPrintAdapter(adapter, this::clearPrint));
            call.resolve();
        } catch (RuntimeException failure) {
            clearPrint();
            call.reject("Report print failed");
        }
    }

    PrintJob systemPrint(String name, android.print.PrintDocumentAdapter adapter) {
        PrintManager manager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
        return java.util.Objects.requireNonNull(manager, "No print service").print(name, adapter, new PrintAttributes.Builder().build());
    }

    void clearPrint() {
        if (printView != null) {
            printView.destroy();
            printView = null;
        }
    }
}
