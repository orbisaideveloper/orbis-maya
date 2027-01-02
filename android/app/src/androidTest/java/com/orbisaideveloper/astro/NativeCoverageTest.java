package com.orbisaideveloper.astro;

import android.content.Context;
import android.content.ContextWrapper;
import android.content.SharedPreferences;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.UserNotAuthenticatedException;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import android.view.WindowManager;
import android.webkit.WebSettings;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowCompat;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import androidx.test.core.app.ActivityScenario;
import androidx.test.platform.app.InstrumentationRegistry;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import java.lang.reflect.Proxy;
import org.junit.Test;
import static org.junit.Assert.*;

/** Executed only on a clean isolated debug emulator, never a live user's device. */
public class NativeCoverageTest {
    private static final String FIXTURE_KEY = "orbis-maya-auth-v1-code-verifier";
    private static final String STORE = "astro.session.v2";
    private static final String VALUE = "value";

    private static final class ResultCall extends PluginCall {
        JSObject result;
        String failure;
        ResultCall(String key, String operation, String value) {
            super(null, "SessionVault", "fixture", "access", payload(key, operation, value));
        }
        @Override public void resolve(JSObject data) { result = data; }
        @Override public void reject(String message) { failure = message; }
    }

    private static JSObject payload(String key, String operation, String value) {
        JSObject data = new JSObject();
        if (key != null) data.put("key", key);
        if (operation != null) data.put("op", operation);
        if (value != null) data.put(VALUE, value);
        return data;
    }

    private static ResultCall access(SessionVault vault, String key, String operation, String value) {
        ResultCall call = new ResultCall(key, operation, value);
        vault.access(call);
        return call;
    }

    private static void success(ResultCall call) {
        assertNull(call.failure);
        assertNotNull(call.result);
    }

    private static SessionVault vault(Context context) {
        return new SessionVault() {
            @Override public Context getContext() { return context; }
        };
    }

    @Test public void universeHeaderUsesWhiteNativeStatusBarContent() throws InterruptedException {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            AtomicBoolean contrast = new AtomicBoolean(false);
            for (int attempt = 0; attempt < 20 && !contrast.get(); attempt++) {
                CountDownLatch read = new CountDownLatch(1);
                scenario.onActivity(activity -> activity.getWindow().getDecorView().postDelayed(() ->
                    activity.getBridge().getWebView().evaluateJavascript(
                    "Boolean(document.querySelector('.astro-universe-header,.universe-home,.welcome-universe,.universe-account'))",
                    ready -> {
                        if ("true".equals(ready)) {
                            contrast.set(!WindowCompat.getInsetsController(activity.getWindow(),
                                    activity.getWindow().getDecorView()).isAppearanceLightStatusBars());
                        }
                        read.countDown();
                    }), 250));
                assertTrue("WebView status bar probe did not return", read.await(2, TimeUnit.SECONDS));
            }
            assertTrue("Universe top status bar must show white text and icons", contrast.get());
        }
    }

    @Test public void actualActivityAllowsCaptureAndSecuresWebViewAndInsets() {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            scenario.onActivity(activity -> {
                assertNotNull(activity.getBridge());
                assertEquals(0, activity.getWindow().getAttributes().flags & WindowManager.LayoutParams.FLAG_SECURE);
                WebSettings settings = activity.getBridge().getWebView().getSettings();
                assertFalse(settings.getAllowFileAccess());
                assertEquals(WebSettings.MIXED_CONTENT_NEVER_ALLOW, settings.getMixedContentMode());
                android.view.View content = activity.findViewById(android.R.id.content);
                // Capacitor's decor listener is the sole inset owner. Content must not
                // independently subtract either system bars or the keyboard.
                int bars = WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout();
                int ime = WindowInsetsCompat.Type.ime();
                for (boolean shown : new boolean[]{false, true, false}) {
                    WindowInsetsCompat fixture = new WindowInsetsCompat.Builder()
                        .setInsets(bars, Insets.of(7, 11, 13, 17))
                        .setInsets(ime, shown ? Insets.of(0, 0, 0, 300) : Insets.NONE)
                        .setVisible(ime, shown).build();
                    ViewCompat.dispatchApplyWindowInsets(content, fixture);
                    assertEquals(Insets.NONE, Insets.of(content.getPaddingLeft(), content.getPaddingTop(),
                        content.getPaddingRight(), content.getPaddingBottom()));
                }
                // The bridge may be missing after a WebView startup failure. No crash or mutation.
                activity.configureBridge(null);
                assertFalse(settings.getAllowFileAccess());
            });
            scenario.recreate();
            scenario.onActivity(activity -> assertEquals(0,
                    activity.getWindow().getAttributes().flags & WindowManager.LayoutParams.FLAG_SECURE));
        }
    }

    @Test public void secureSessionAccessUsesRealKeystoreAndPropagatesFailures() {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals("com.orbisaideveloper.astro", context.getPackageName());
        SharedPreferences prefs = context.getSharedPreferences(STORE, Context.MODE_PRIVATE);
        // Clean emulator is required: never replace an existing session fixture.
        assertFalse(prefs.contains(FIXTURE_KEY));
        SessionVault vault = vault(context);
        try {
            assertEquals("Unsupported session key", access(vault, null, "get", null).failure);
            assertEquals("Unsupported session key", access(vault, "../history", "get", null).failure);
            ResultCall missing = access(vault, FIXTURE_KEY, "get", null);
            success(missing);
            assertFalse(missing.result.has(VALUE));
            success(access(vault, FIXTURE_KEY, "set", "fixture-value"));
            assertNotEquals("fixture-value", prefs.getString(FIXTURE_KEY, null));
            ResultCall found = access(vault(context), FIXTURE_KEY, "get", null);
            success(found);
            assertEquals("fixture-value", found.result.getString(VALUE));
            assertEquals("fixture-value", access(vault, FIXTURE_KEY, "get", null).result.getString(VALUE));
            assertEquals("Secure session storage unavailable", access(vault, FIXTURE_KEY, "set", null).failure);
            assertEquals("Secure session storage unavailable", access(vault, FIXTURE_KEY, "unexpected", null).failure);
            success(access(vault, FIXTURE_KEY, "remove", null));
            assertFalse(prefs.contains(FIXTURE_KEY));
            assertTrue(prefs.edit().putString(FIXTURE_KEY, "corrupt").commit());
            assertEquals("Secure session storage unavailable", access(vault, FIXTURE_KEY, "get", null).failure);
            success(access(vault, FIXTURE_KEY, "remove", null));
            assertFalse(prefs.contains(FIXTURE_KEY));
        } finally {
            assertTrue(prefs.edit().remove(FIXTURE_KEY).commit());
        }
    }

    @Test public void failedPreferenceCommitIsNotAcknowledged() {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        SharedPreferences.Editor editor = (SharedPreferences.Editor) Proxy.newProxyInstance(
                SharedPreferences.Editor.class.getClassLoader(), new Class<?>[]{SharedPreferences.Editor.class},
                (proxy, method, args) -> method.getName().equals("commit") ? false : proxy);
        SharedPreferences failing = (SharedPreferences) Proxy.newProxyInstance(
                SharedPreferences.class.getClassLoader(), new Class<?>[]{SharedPreferences.class},
                (proxy, method, args) -> { assertEquals("edit", method.getName()); return editor; });
        Context failingContext = new ContextWrapper(context) {
            @Override public SharedPreferences getSharedPreferences(String name, int mode) {
                return STORE.equals(name) ? failing : super.getSharedPreferences(name, mode);
            }
        };
        ResultCall call = access(vault(failingContext), FIXTURE_KEY, "remove", null);
        assertNull(call.result);
        assertEquals("Secure session storage unavailable", call.failure);
    }


    @Test public void locklessSessionIsProcessOnlyAndLegacySessionIsRetired() {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        SharedPreferences prefs = context.getSharedPreferences(STORE, Context.MODE_PRIVATE);
        SharedPreferences legacy = context.getSharedPreferences("astro.session.v1", Context.MODE_PRIVATE);
        assertFalse(prefs.contains(FIXTURE_KEY));
        assertTrue(legacy.edit().putString(FIXTURE_KEY, "legacy-session-fixture").commit());
        SessionVault lockless = new SessionVault() {
            @Override public Context getContext() { return context; }
            @Override boolean secureDevice() { return false; }
        };
        try {
            ResultCall empty = access(lockless, FIXTURE_KEY, "get", null);
            success(empty);
            assertFalse(empty.result.has(VALUE));
            assertFalse(legacy.contains(FIXTURE_KEY));
            success(access(lockless, FIXTURE_KEY, "set", "memory-fixture"));
            assertFalse(prefs.contains(FIXTURE_KEY));
            assertEquals("memory-fixture", access(lockless, FIXTURE_KEY, "get", null).result.getString(VALUE));
            ResultCall cold = access(vault(context), FIXTURE_KEY, "get", null);
            success(cold);
            assertFalse(cold.result.has(VALUE));
            success(access(lockless, FIXTURE_KEY, "remove", null));
            ResultCall removed = access(lockless, FIXTURE_KEY, "get", null);
            success(removed);
            assertFalse(removed.result.has(VALUE));
        } finally {
            assertTrue(prefs.edit().remove(FIXTURE_KEY).commit());
            assertTrue(legacy.edit().remove(FIXTURE_KEY).commit());
        }
    }

    private static SessionVault unavailableVault(Context context, boolean invalidated) {
        return new SessionVault() {
            @Override public Context getContext() { return context; }
            @Override String sealRecord(String name, String value) throws GeneralSecurityException {
                if (invalidated) throw new KeyPermanentlyInvalidatedException();
                throw new UserNotAuthenticatedException();
            }
            @Override String openRecord(String name, String value) throws GeneralSecurityException {
                // This unavailable-key fixture deliberately fails both cipher directions identically.
                return sealRecord(name, value);
            }
        };
    }

    @Test public void unavailableCredentialNeverPersistsAnUnprotectedOrStaleSession() {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        SharedPreferences prefs = context.getSharedPreferences(STORE, Context.MODE_PRIVATE);
        assertFalse(prefs.contains(FIXTURE_KEY));
        try {
            for (boolean invalidated : new boolean[]{false, true}) {
                SessionVault unavailable = unavailableVault(context, invalidated);
                assertTrue(prefs.edit().putString(FIXTURE_KEY, "ciphertext-fixture").commit());
                ResultCall read = access(unavailable, FIXTURE_KEY, "get", null);
                success(read);
                assertFalse(read.result.has(VALUE));
                assertEquals(!invalidated, read.result.optBoolean("locked", false));
                assertEquals(!invalidated, prefs.contains(FIXTURE_KEY));
                assertTrue(prefs.edit().putString(FIXTURE_KEY, "stale-ciphertext").commit());
                success(access(unavailable, FIXTURE_KEY, "set", "active-session"));
                assertFalse(prefs.contains(FIXTURE_KEY));
                assertEquals("active-session", access(unavailable, FIXTURE_KEY, "get", null).result.getString(VALUE));
                success(access(unavailable, FIXTURE_KEY, "remove", null));
                assertFalse(prefs.contains(FIXTURE_KEY));
            }
        } finally {
            assertTrue(prefs.edit().remove(FIXTURE_KEY).commit());
        }
    }


    @Test public void missingKeystoreKeyRequiresFreshLoginWithoutErasingOtherData() throws Exception {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        SharedPreferences prefs = context.getSharedPreferences(STORE, Context.MODE_PRIVATE);
        SharedPreferences unrelated = context.getSharedPreferences("astro-native-test-unrelated", Context.MODE_PRIVATE);
        assertFalse(prefs.contains(FIXTURE_KEY));
        assertTrue(unrelated.edit().putString("history-fixture", "retained").commit());
        try {
            success(access(vault(context), FIXTURE_KEY, "set", "secure-old-session"));
            assertTrue(prefs.contains(FIXTURE_KEY));
            KeyStore keys = KeyStore.getInstance("AndroidKeyStore");
            keys.load(null);
            keys.deleteEntry(STORE);
            ResultCall lost = access(vault(context), FIXTURE_KEY, "get", null);
            success(lost);
            assertFalse(lost.result.has(VALUE));
            assertFalse(prefs.contains(FIXTURE_KEY));
            assertEquals("retained", unrelated.getString("history-fixture", null));
            success(access(vault(context), FIXTURE_KEY, "set", "secure-new-session"));
            assertEquals("secure-new-session", access(vault(context), FIXTURE_KEY, "get", null).result.getString(VALUE));
        } finally {
            assertTrue(prefs.edit().remove(FIXTURE_KEY).commit());
            assertTrue(unrelated.edit().remove("history-fixture").commit());
        }
    }
}
