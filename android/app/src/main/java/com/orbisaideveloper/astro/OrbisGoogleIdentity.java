package com.orbisaideveloper.astro;

import android.os.CancellationSignal;
import java.util.function.Function;
import java.util.function.Supplier;
import android.content.Context;
import android.app.Activity;
import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

/** Accept only a Central web client ID and SHA-256 hex challenge. */
@CapacitorPlugin(name = "OrbisGoogleIdentity")
public final class OrbisGoogleIdentity extends Plugin {
    private static final String CREDENTIAL_UNAVAILABLE = "Google credential unavailable";
    private final Function<Context, CredentialManager> managers;
    private final Supplier<Activity> activityProvider;
    private CancellationSignal active;
    private PluginCall pending;
    private String digest;

    public OrbisGoogleIdentity() {
        managers = CredentialManager::create;
        activityProvider = this::getActivity;
    }

    OrbisGoogleIdentity(Function<Context, CredentialManager> managers, Supplier<Activity> activityProvider) {
        this.managers = managers;
        this.activityProvider = activityProvider;
    }

    private synchronized boolean finish(CancellationSignal signal) {
        if (signal != active) return false;
        active = null;
        pending = null;
        digest = null;
        return true;
    }

    private synchronized void stop() {
        if (active == null) return;
        CancellationSignal signal = active;
        PluginCall call = pending;
        finish(signal);
        signal.cancel();
        call.reject("Google sign-in cancelled");
    }

    @PluginMethod
    public synchronized void cancel(PluginCall call) {
        if (digest != null && digest.equals(call.getString("nonce"))) stop();
        call.resolve();
    }

    @Override protected void handleOnDestroy() {
        stop();
        super.handleOnDestroy();
    }

    static boolean validChallenge(String clientId, String nonce) {
        return !(clientId == null || !clientId.matches("\\d+-[a-z0-9]+\\.apps\\.googleusercontent\\.com")
                || nonce == null || !nonce.matches("[a-f0-9]{64}"));
    }

    @PluginMethod
    public synchronized void choose(PluginCall call) {
        String clientId = call.getString("clientId");
        String nonce = call.getString("nonce");
        if (!validChallenge(clientId, nonce)) {
            call.reject("Invalid Google configuration");
            return;
        }
        if (active != null) {
            call.reject("Google sign-in already active");
            return;
        }
        CancellationSignal signal = new CancellationSignal();
        active = signal;
        pending = call;
        digest = nonce;
        try {
            launch(call, clientId, nonce, signal);
        } catch (RuntimeException unavailable) {
            if (finish(signal)) call.reject(CREDENTIAL_UNAVAILABLE);
        }
    }

    private void launch(PluginCall call, String clientId, String nonce, CancellationSignal signal) {
        GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(clientId)
            .setNonce(nonce).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder()
            .addCredentialOption(option).build();
        Activity activity = activityProvider.get();
        managers.apply(activity).getCredentialAsync(activity, request, signal,
            ContextCompat.getMainExecutor(activity),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse response) {
                    if (!finish(signal)) return;
                    Credential credential = response.getCredential();
                    if (!(credential instanceof CustomCredential)
                            || !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                        call.reject(CREDENTIAL_UNAVAILABLE);
                        return;
                    }
                    try {
                        GoogleIdTokenCredential google = GoogleIdTokenCredential.createFrom(credential.getData());
                        JSObject value = new JSObject();
                        value.put("idToken", google.getIdToken());
                        call.resolve(value);
                    } catch (Exception ignored) {
                        call.reject(CREDENTIAL_UNAVAILABLE);
                    }
                }

                @Override
                public void onError(GetCredentialException ignored) {
                    if (finish(signal)) call.reject("Google sign-in did not complete");
                }
            });
    }
}
