package com.orbisaideveloper.astro;

import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Looper;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.PasswordCredential;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.GetCredentialProviderConfigurationException;
import androidx.credentials.exceptions.GetCredentialUnknownException;
import androidx.credentials.exceptions.NoCredentialException;
import androidx.test.core.app.ActivityScenario;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import java.lang.reflect.Proxy;
import java.util.ArrayList;
import java.util.List;
import org.junit.Test;
import static org.junit.Assert.*;

/** Emulator only. No provider, user account or network is used. */
public class GoogleIdentityTest {
    private static final String CLIENT = "123-abc.apps.googleusercontent.com";
    private static final String DIGEST = "66d34fba71f8f450f7e45598853e53bfc23bbd129027cbb131a2f4ffd7878cd0";

    private static final class Call extends PluginCall {
        int replies;
        String failure;
        JSObject value;
        Call(String client, String nonce) {
            super(null, "OrbisGoogleIdentity", "fixture", "choose", payload(client, nonce));
        }
        static JSObject payload(String client, String nonce) {
            JSObject data = new JSObject();
            if (client != null) data.put("clientId", client);
            if (nonce != null) data.put("nonce", nonce);
            return data;
        }
        @Override public void resolve(JSObject data) { replies++; value = data; }
        @Override public void resolve() { replies++; }
        @Override public void reject(String message) { replies++; failure = message; }
        void rejected() {
            assertEquals(1, replies);
            assertNotNull(failure);
            assertNull(value);
        }
    }

    private static final class Picker {
        CancellationSignal signal;
        CredentialManagerCallback<GetCredentialResponse, GetCredentialException> callback;
        boolean fail;
        boolean completeBeforeThrow;
        @SuppressWarnings("unchecked")
        CredentialManager manager() {
            return (CredentialManager) Proxy.newProxyInstance(CredentialManager.class.getClassLoader(),
                new Class<?>[]{CredentialManager.class}, (proxy, method, args) -> {
                    assertEquals("getCredentialAsync", method.getName());
                    assertEquals(Looper.getMainLooper(), Looper.myLooper());
                    GetCredentialRequest request = (GetCredentialRequest) args[1];
                    assertEquals(1, request.getCredentialOptions().size());
                    assertTrue(request.getCredentialOptions().get(0) instanceof GetSignInWithGoogleOption);
                    assertEquals(DIGEST, ((GetSignInWithGoogleOption) request.getCredentialOptions().get(0)).getNonce());
                    signal = (CancellationSignal) args[2];
                    callback = (CredentialManagerCallback<GetCredentialResponse, GetCredentialException>) args[4];
                    if (completeBeforeThrow) callback.onError(new GetCredentialCancellationException("cancel"));
                    if (fail) throw new IllegalStateException("provider unavailable");
                    return null;
                });
        }
    }

    private static Call choose(OrbisGoogleIdentity plugin) {
        Call call = new Call(CLIENT, DIGEST);
        plugin.choose(call);
        return call;
    }

    @Test public void policyAndValidation() {
        List<Class<?>> registered = new ArrayList<>();
        MainActivity.registerIdentity("internalQa", registered::add);
        assertTrue(registered.isEmpty());
        MainActivity.registerIdentity("release", registered::add);
        assertEquals(OrbisGoogleIdentity.class, registered.get(0));
        OrbisGoogleIdentity plugin = new OrbisGoogleIdentity();
        for (Call call : new Call[]{new Call(null,DIGEST), new Call(CLIENT+".invalid",DIGEST),
                new Call(CLIENT,null), new Call(CLIENT,"raw")}) {
            plugin.choose(call);
            call.rejected();
            assertEquals("Invalid Google configuration", call.failure);
        }
    }

    @Test public void chooserBoundaries() {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            scenario.onActivity(activity -> {
                Picker picker = new Picker();
                OrbisGoogleIdentity plugin = new OrbisGoogleIdentity(context -> picker.manager(), () -> activity);
                Call wrong = choose(plugin);
                picker.callback.onResult(new GetCredentialResponse(new PasswordCredential("fixture","unused")));
                wrong.rejected();
                Call unrelated = choose(plugin);
                picker.callback.onResult(new GetCredentialResponse(new CustomCredential("other",new Bundle())));
                unrelated.rejected();
                Call malformed = choose(plugin);
                picker.callback.onResult(new GetCredentialResponse(new CustomCredential(
                    GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL,new Bundle())));
                malformed.rejected();
                Call ok = choose(plugin);
                GoogleIdTokenCredential credential = new GoogleIdTokenCredential.Builder()
                    .setId("fixture@example.invalid").setIdToken("opaque-fixture").build();
                GetCredentialResponse response = new GetCredentialResponse(credential);
                picker.callback.onResult(response);
                assertEquals("opaque-fixture", ok.value.getString("idToken"));
                assertEquals(1, ok.value.length());
                picker.callback.onError(new GetCredentialCancellationException("late"));
                assertEquals(1, ok.replies);

                Call cancelled = choose(plugin);
                choose(plugin).rejected();
                plugin.cancel(new Call(CLIENT, "stale"));
                assertFalse(picker.signal.isCanceled());
                Call cancel = new Call(CLIENT,DIGEST);
                plugin.cancel(cancel);
                assertEquals(1, cancel.replies);
                assertTrue(picker.signal.isCanceled());
                cancelled.rejected();
                CredentialManagerCallback<GetCredentialResponse, GetCredentialException> stale = picker.callback;
                Call current = choose(plugin);
                stale.onResult(response);
                assertEquals(0,current.replies);
                assertEquals(1,cancelled.replies);
                picker.callback.onError(new GetCredentialCancellationException("cancel"));
                current.rejected();
                assertEquals("AUTH-GOOGLE-CANCELLED", current.failure);
            });
        }
    }

    @Test public void providerFailuresAndDestroy() {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            scenario.onActivity(activity -> {
                Picker picker = new Picker();
                OrbisGoogleIdentity plugin = new OrbisGoogleIdentity(context -> picker.manager(), () -> activity);
                Call configuration = choose(plugin);
                picker.callback.onError(new GetCredentialProviderConfigurationException("private provider detail"));
                configuration.rejected();
                assertEquals("AUTH-GOOGLE-CONFIG", configuration.failure);
                Call noAccount = choose(plugin);
                picker.callback.onError(new NoCredentialException("private detail"));
                noAccount.rejected();
                assertEquals("AUTH-GOOGLE-NO-ACCOUNT", noAccount.failure);
                Call other = choose(plugin);
                picker.callback.onError(new GetCredentialUnknownException("private detail"));
                other.rejected();
                assertEquals("AUTH-PICKER", other.failure);
                plugin.cancel(new Call(CLIENT,DIGEST));
                picker.fail = true;
                choose(plugin).rejected();
                picker.completeBeforeThrow = true;
                choose(plugin).rejected();
                picker.fail = false;
                picker.completeBeforeThrow = false;
                Call destroyed = choose(plugin);
                plugin.handleOnDestroy();
                assertTrue(picker.signal.isCanceled());
                destroyed.rejected();
                plugin.handleOnDestroy();
            });
        }
    }

    @Test public void backgroundInvocationAndEarlyCancelNeverLaunchStalePicker() {
        Picker picker = new Picker();
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            scenario.onActivity(activity -> {
                OrbisGoogleIdentity plugin = new OrbisGoogleIdentity(context -> picker.manager(), () -> activity);
                Call stale = new Call(CLIENT, DIGEST);
                Thread worker = new Thread(() -> plugin.choose(stale));
                worker.start();
                try { worker.join(2000); } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    throw new AssertionError(interrupted);
                }
                assertFalse(worker.isAlive());
                plugin.cancel(new Call(CLIENT, DIGEST));
                stale.rejected();
                assertNull(picker.callback);
            });
            scenario.onActivity(activity -> {
                assertNull(picker.callback);
                OrbisGoogleIdentity unavailable = new OrbisGoogleIdentity(context -> {
                    throw new AssertionError("missing activity cannot launch a picker");
                }, () -> null);
                choose(unavailable).rejected();
            });
        }
    }
}
