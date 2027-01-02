package com.orbisaideveloper.astro;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintJob;
import android.print.PrintManager;
import android.accessibilityservice.AccessibilityService;
import androidx.activity.result.ActivityResult;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.FileProvider;
import androidx.test.core.app.ActivityScenario;
import androidx.test.platform.app.InstrumentationRegistry;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Test;
import static org.junit.Assert.*;

public class ReportExportTest {
    private static final String NAME = "Astro-Kundli-transits";
    private static final String MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    private static class Reply extends PluginCall {
        JSObject data;
        String error;
        final CountDownLatch completed = new CountDownLatch(1);
        Reply(String name, String mime, String data, String html) {
            super(null, "OrbisReportExport", "fixture", "report",
                new JSObject().put("name", name).put("mime", mime).put("data", data).put("html", html));
        }
        @Override public void resolve(JSObject value) { data = value; completed.countDown(); }
        @Override public void resolve() { resolve(new JSObject()); }
        @Override public void reject(String message) { error = message; completed.countDown(); }
    }

    private static Reply save() { return new Reply(NAME + ".txt", "text/plain", "4Kas4Ka+4KaC4Kay4Ka+", null); }
    private static Reply print() { return new Reply(NAME, null, null, "<html><p>বাংলা हिंदी</p></html>"); }
    private static ActivityResult result(int status, Uri uri) {
        return new ActivityResult(status, new Intent().setData(uri));
    }

    @Test public void validatesNamesAndFileTypes() {
        assertTrue(OrbisReportExport.validName(NAME));
        assertFalse(OrbisReportExport.validName(null));
        assertFalse(OrbisReportExport.validName("../secret"));
        assertFalse(OrbisReportExport.validFile(null, "text/plain", "QQ=="));
        assertFalse(OrbisReportExport.validFile(NAME + ".txt", "text/plain", null));
        assertFalse(OrbisReportExport.validFile(NAME + ".txt", "text/plain", "a".repeat(4_000_001)));
        assertFalse(OrbisReportExport.validFile(NAME, "text/plain", "QQ=="));
        assertFalse(OrbisReportExport.validFile("bad.txt", "text/plain", "QQ=="));
        assertTrue(OrbisReportExport.validFile(NAME + ".txt", "text/plain", "QQ=="));
        assertTrue(OrbisReportExport.validFile(NAME + ".xlsx", MIME, "QQ=="));
        assertFalse(OrbisReportExport.validFile(NAME + ".xlsx", "text/plain", "QQ=="));
        assertFalse(OrbisReportExport.validFile(NAME + ".txt", MIME, "QQ=="));
    }

    @Test public void documentPickerAndExactBytes() throws Exception {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        File directory = new File(context.getCacheDir(), "exports");
        assertTrue(directory.isDirectory() || directory.mkdirs());
        File file = new File(directory, "report-export-test.txt");
        Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", file);
        AtomicReference<Intent> launched = new AtomicReference<>();
        OrbisReportExport plugin = new OrbisReportExport() {
            @Override public Context getContext() { return context; }
            @Override public void startActivityForResult(PluginCall call, Intent intent, String callback) {
                assertEquals("saveResult", callback);
                launched.set(intent);
            }
        };
        Reply invalid = new Reply("bad.txt", "text/plain", "QQ==", null);
        plugin.save(invalid);
        assertNotNull(invalid.error);
        Reply call = save();
        plugin.save(call);
        assertEquals(Intent.ACTION_CREATE_DOCUMENT, launched.get().getAction());
        assertEquals(NAME + ".txt", launched.get().getStringExtra(Intent.EXTRA_TITLE));
        assertEquals("text/plain", launched.get().getType());
        try {
            plugin.saveResult(call, result(Activity.RESULT_OK, uri));
            assertTrue(call.data.getBool("saved"));
            assertArrayEquals(android.util.Base64.decode(call.getString("data"), android.util.Base64.DEFAULT), Files.readAllBytes(file.toPath()));
        } finally { Files.deleteIfExists(file.toPath()); }
        plugin.saveResult(null, new ActivityResult(Activity.RESULT_OK, null));
        Reply cancelled = save();
        plugin.saveResult(cancelled, new ActivityResult(Activity.RESULT_CANCELED, null));
        assertFalse(cancelled.data.getBool("saved"));
        Reply empty = save();
        plugin.saveResult(empty, result(Activity.RESULT_OK, null));
        assertFalse(empty.data.getBool("saved"));
        Reply invalidUri = save();
        plugin.saveResult(invalidUri, result(Activity.RESULT_OK, Uri.parse("file:///private")));
        assertNotNull(invalidUri.error);
        for (boolean missing : new boolean[]{true, false}) {
            OrbisReportExport failing = new OrbisReportExport() {
                @Override OutputStream openFile(Uri target) throws IOException {
                    if (missing) return null;
                    throw new IOException("fixture failure");
                }
            };
            Reply failed = save();
            failing.saveResult(failed, result(Activity.RESULT_OK, uri));
            assertNotNull(failed.error);
        }
    }

    @Test public void openedStreamFailuresRejectAndClose() {
        Uri uri = Uri.parse("content://fixture/report");
        for (int failureMode : new int[]{0, 1, 2}) {
            java.util.concurrent.atomic.AtomicBoolean closed = new java.util.concurrent.atomic.AtomicBoolean();
            OrbisReportExport plugin = new OrbisReportExport() {
                @Override OutputStream openFile(Uri target) {
                    return new OutputStream() {
                        @Override public void write(int value) throws IOException {
                            if (failureMode != 1) throw new IOException("fixture write failure");
                        }
                        @Override public void close() throws IOException {
                            closed.set(true);
                            if (failureMode != 0) throw new IOException("fixture close failure");
                        }
                    };
                }
            };
            Reply call = save();
            plugin.saveResult(call, result(Activity.RESULT_OK, uri));
            assertEquals("Report save failed", call.error);
            assertNull(call.data);
            assertTrue(closed.get());
        }
    }

    @Test public void systemPrintCreatesAndCancelsRealJob() {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            scenario.onActivity(activity -> {
                OrbisReportExport plugin = new OrbisReportExport() {
                    @Override public AppCompatActivity getActivity() { return activity; }
                };
                PrintManager manager = (PrintManager) activity.getSystemService(Context.PRINT_SERVICE);
                assertNotNull(manager);
                String label = NAME + "-fixture-" + System.nanoTime();
                PrintDocumentAdapter adapter = new PrintDocumentAdapter() {
                    @Override public void onLayout(PrintAttributes previous, PrintAttributes next,
                            CancellationSignal signal, LayoutResultCallback callback, Bundle extras) {
                        callback.onLayoutCancelled();
                    }
                    @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor file,
                            CancellationSignal signal, WriteResultCallback callback) {
                        callback.onWriteCancelled();
                    }
                };
                // Call the actual Android print service. Cancel only this fresh fixture
                // job; it never writes or sends any document to a printer.
                PrintJob fixture = plugin.systemPrint(label, adapter);
                assertNotNull("Android created the fixture print job", fixture);
                assertEquals(label, fixture.getInfo().getLabel());
                fixture.cancel();
            });
            // Dismiss only the system print chooser opened in this isolated emulator test.
            InstrumentationRegistry.getInstrumentation().getUiAutomation()
                .performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK);
        }
    }

    @Test public void isolatedPrintViewAndFailureRecovery() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            AtomicReference<OrbisReportExport> instance = new AtomicReference<>();
            AtomicReference<PrintDocumentAdapter> adapter = new AtomicReference<>();
            Reply success = print(), busy = print();
            scenario.onActivity(activity -> {
                OrbisReportExport plugin = new OrbisReportExport() {
                    @Override public AppCompatActivity getActivity() { return activity; }
                    @Override PrintJob systemPrint(String name, PrintDocumentAdapter value) {
                        assertEquals(NAME, name);
                        adapter.set(value);
                        return null;
                    }
                };
                instance.set(plugin);
                for (Reply invalid : new Reply[]{new Reply("bad", null, null, ""), new Reply(NAME,null,null,null),
                    new Reply(NAME,null,null,"x".repeat(4_000_001))}) {
                    plugin.print(invalid);
                    assertNotNull(invalid.error);
                }
                plugin.print(success);
                plugin.print(busy);
                assertNotNull(busy.error);
            });
            assertTrue(success.completed.await(10, TimeUnit.SECONDS));
            assertNull(success.error);
            assertNotNull(adapter.get());
            Reply failure = print();
            scenario.onActivity(activity -> {
                instance.get().clearPrint();
                instance.get().clearPrint();
                OrbisReportExport broken = new OrbisReportExport() {
                    @Override public AppCompatActivity getActivity() { return activity; }
                    @Override PrintJob systemPrint(String name, PrintDocumentAdapter value) { throw new IllegalStateException("fixture"); }
                };
                broken.print(failure);
            });
            assertTrue(failure.completed.await(10, TimeUnit.SECONDS));
            assertNotNull(failure.error);
            scenario.onActivity(activity -> {
                OrbisReportExport real = new OrbisReportExport() {
                    @Override public AppCompatActivity getActivity() { return activity; }
                };
                // Actual Android service rejects an invalid job, without printing a file.
                assertThrows(RuntimeException.class, () -> real.systemPrint(NAME, null));
            });
        }
    }

    @Test public void printAdapterForwardsLifecycleAndAlwaysCleansUp() {
        int[] calls = {0};
        PrintDocumentAdapter delegate = new PrintDocumentAdapter() {
            @Override public void onStart() { calls[0]++; }
            @Override public void onLayout(PrintAttributes oldAttrs, PrintAttributes newAttrs,
                CancellationSignal signal, LayoutResultCallback callback, Bundle extras) { calls[0]++; }
            @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor dest,
                CancellationSignal signal, WriteResultCallback callback) { calls[0]++; }
            @Override public void onFinish() { calls[0]++; }
        };
        ReportPrintAdapter adapter = new ReportPrintAdapter(delegate, () -> calls[0]++);
        adapter.onStart();
        adapter.onLayout(null,null,null,null,null);
        adapter.onWrite(null,null,null,null);
        adapter.onFinish();
        assertEquals(5,calls[0]);
        PrintDocumentAdapter broken = new PrintDocumentAdapter() {
            @Override public void onLayout(PrintAttributes oldAttrs, PrintAttributes newAttrs,
                CancellationSignal signal, LayoutResultCallback callback, Bundle extras) {
                    throw new AssertionError("This finish-only fixture must not be laid out");
                }
            @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor dest,
                CancellationSignal signal, WriteResultCallback callback) {
                    throw new AssertionError("This finish-only fixture must not write");
                }
            @Override public void onFinish() { throw new IllegalStateException("fixture finish failure"); }
        };
        ReportPrintAdapter failing = new ReportPrintAdapter(broken, () -> calls[0]++);
        assertThrows(IllegalStateException.class, failing::onFinish);
        assertEquals(6,calls[0]);
    }
}
