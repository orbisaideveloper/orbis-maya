package com.orbisaideveloper.astro;

import android.app.KeyguardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.security.keystore.UserNotAuthenticatedException;
import android.util.Base64;
import androidx.annotation.ChecksSdkIntAtLeast;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.util.HashMap;
import java.util.Map;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "SessionVault")
public class SessionVault extends Plugin {
    private static final String ALIAS = "astro.session.v2";
    private static final String LEGACY_ALIAS = "astro.session.v1";
    private static final String PROVIDER = "AndroidKeyStore";
    private static final int IV_BYTES = 12;
    private static final int AUTH_WINDOW_SECONDS = 300;
    private static final String VALUE = "value";
    private final Map<String, String> memory = new HashMap<>();
    private boolean legacyRetired;

    @ChecksSdkIntAtLeast(api = Build.VERSION_CODES.R)
    private static boolean modernAuthentication(int sdk) {
        return sdk >= Build.VERSION_CODES.R;
    }

    static KeyGenParameterSpec keySpec(int sdk) {
        KeyGenParameterSpec.Builder builder = new KeyGenParameterSpec.Builder(ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setUserAuthenticationRequired(true);
        if (modernAuthentication(sdk)) {
            builder.setUserAuthenticationParameters(AUTH_WINDOW_SECONDS,
                    KeyProperties.AUTH_DEVICE_CREDENTIAL | KeyProperties.AUTH_BIOMETRIC_STRONG);
        } else {
            // API 24-29 compatibility: the key still requires recent device authentication.
            builder.setUserAuthenticationValidityDurationSeconds(AUTH_WINDOW_SECONDS);
        }
        return builder.build();
    }

    private static KeyStore keyStore() throws GeneralSecurityException, java.io.IOException {
        KeyStore store = KeyStore.getInstance(PROVIDER);
        store.load(null);
        return store;
    }

    private static SecretKey key(boolean create) throws GeneralSecurityException, java.io.IOException {
        KeyStore store = keyStore();
        if (store.containsAlias(ALIAS)) return (SecretKey) store.getKey(ALIAS, null);
        if (!create) throw new KeyPermanentlyInvalidatedException();
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER);
        generator.init(keySpec(Build.VERSION.SDK_INT));
        return generator.generateKey();
    }

    static boolean allowed(String name) {
        return name != null && name.matches("orbis-maya-auth-v1(-code-verifier|-user)?");
    }

    static String seal(String name, String value) throws GeneralSecurityException, java.io.IOException {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key(true));
        cipher.updateAAD(name.getBytes(StandardCharsets.UTF_8));
        byte[] encrypted = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
        byte[] sealedBytes = ByteBuffer.allocate(IV_BYTES + encrypted.length).put(cipher.getIV()).put(encrypted).array();
        return Base64.encodeToString(sealedBytes, Base64.NO_WRAP);
    }

    static String open(String name, String sealedText) throws GeneralSecurityException, java.io.IOException {
        byte[] bytes = Base64.decode(sealedText, Base64.NO_WRAP);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key(false), new GCMParameterSpec(128, bytes, 0, IV_BYTES));
        cipher.updateAAD(name.getBytes(StandardCharsets.UTF_8));
        return new String(cipher.doFinal(bytes, IV_BYTES, bytes.length - IV_BYTES), StandardCharsets.UTF_8);
    }

    boolean secureDevice() {
        return getContext().getSystemService(KeyguardManager.class).isDeviceSecure();
    }

    String sealRecord(String name, String value) throws GeneralSecurityException, java.io.IOException {
        return seal(name, value);
    }

    String openRecord(String name, String value) throws GeneralSecurityException, java.io.IOException {
        return open(name, value);
    }

    private static void commit(SharedPreferences.Editor editor) throws java.io.IOException {
        if (!editor.commit()) throw new java.io.IOException();
    }

    private void retireLegacy() throws GeneralSecurityException, java.io.IOException {
        if (legacyRetired) return;
        // Only the retired authentication vault is cleared; charts, history and account data are separate.
        keyStore().deleteEntry(LEGACY_ALIAS);
        commit(getContext().getSharedPreferences(LEGACY_ALIAS, Context.MODE_PRIVATE).edit().clear());
        legacyRetired = true;
    }

    private void invalidateVault(SharedPreferences prefs) throws GeneralSecurityException, java.io.IOException {
        keyStore().deleteEntry(ALIAS);
        commit(prefs.edit().clear());
        memory.clear();
    }

    private String read(SharedPreferences prefs, String name) throws GeneralSecurityException, java.io.IOException {
        String active = memory.get(name);
        if (active != null) return active;
        if (!secureDevice()) return null;
        String encrypted = prefs.getString(name, null);
        if (encrypted == null) return null;
        try {
            String value = openRecord(name, encrypted);
            memory.put(name, value);
            return value;
        } catch (KeyPermanentlyInvalidatedException invalidated) {
            invalidateVault(prefs);
            return null;
        }
    }

    private void write(SharedPreferences prefs, String name, String value)
            throws GeneralSecurityException, java.io.IOException {
        String encrypted = null;
        if (secureDevice()) {
            try {
                encrypted = sealRecord(name, value);
            } catch (UserNotAuthenticatedException unavailable) {
                // A process-only session works even when recent device authentication is unavailable.
            } catch (KeyPermanentlyInvalidatedException invalidated) {
                invalidateVault(prefs);
            }
        }
        SharedPreferences.Editor editor = prefs.edit();
        // Never revive an older persisted session after process death when the newer one was memory-only.
        if (encrypted == null) editor.remove(name);
        else editor.putString(name, encrypted);
        commit(editor);
        memory.put(name, value);
    }

    @PluginMethod public synchronized void access(PluginCall call) {
        String name = call.getString("key");
        String op = call.getString("op", "");
        if (!allowed(name)) {
            call.reject("Unsupported session key");
            return;
        }
        SharedPreferences prefs = getContext().getSharedPreferences(ALIAS, Context.MODE_PRIVATE);
        JSObject result = new JSObject();
        try {
            retireLegacy();
            if ("get".equals(op)) {
                String value = read(prefs, name);
                if (value != null) result.put(VALUE, value);
            } else if ("remove".equals(op)) {
                commit(prefs.edit().remove(name));
                memory.remove(name);
            } else if ("set".equals(op) && call.getString(VALUE) != null) {
                write(prefs, name, call.getString(VALUE));
            } else {
                throw new IllegalArgumentException();
            }
            call.resolve(result);
        } catch (UserNotAuthenticatedException locked) {
            // The encrypted record exists but recent OS authentication is required.
            // Do not return a missing session: the SDK could remove the ciphertext.
            result.put("locked", true);
            call.resolve(result);
        } catch (GeneralSecurityException | java.io.IOException | RuntimeException failure) {
            call.reject("Secure session storage unavailable");
        }
    }
}
