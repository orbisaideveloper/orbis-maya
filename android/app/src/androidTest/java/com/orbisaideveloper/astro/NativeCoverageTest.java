package com.orbisaideveloper.astro;

import android.content.Context;
import android.content.ContextWrapper;
import android.content.SharedPreferences;
import android.view.WindowManager;
import android.webkit.WebSettings;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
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
    private static final String STORE = "astro.session.v1";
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

    @Test public void actualActivitySecuresWebViewAndInsets() {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            scenario.onActivity(activity -> {
                assertNotNull(activity.getBridge());
                assertNotEquals(0, activity.getWindow().getAttributes().flags & WindowManager.LayoutParams.FLAG_SECURE);
                WebSettings settings = activity.getBridge().getWebView().getSettings();
                assertFalse(settings.getAllowFileAccess());
                assertEquals(WebSettings.MIXED_CONTENT_NEVER_ALLOW, settings.getMixedContentMode());
                android.view.View content = activity.findViewById(android.R.id.content);
                int mask = WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime();
                WindowInsetsCompat fixture = new WindowInsetsCompat.Builder().setInsets(mask, Insets.of(7, 11, 13, 17)).build();
                ViewCompat.dispatchApplyWindowInsets(content, fixture);
                assertEquals(Insets.of(7, 11, 13, 17), Insets.of(content.getPaddingLeft(), content.getPaddingTop(), content.getPaddingRight(), content.getPaddingBottom()));
                // The bridge may be missing after a WebView startup failure. No crash or mutation.
                activity.configureBridge(null);
                assertFalse(settings.getAllowFileAccess());
            });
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
            ResultCall found = access(vault, FIXTURE_KEY, "get", null);
            success(found);
            assertEquals("fixture-value", found.result.getString(VALUE));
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
            @Override public SharedPreferences getSharedPreferences(String name, int mode) { return failing; }
        };
        ResultCall call = access(vault(failingContext), FIXTURE_KEY, "remove", null);
        assertNull(call.result);
        assertEquals("Secure session storage unavailable", call.failure);
    }
}
