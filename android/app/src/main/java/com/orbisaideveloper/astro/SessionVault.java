package com.orbisaideveloper.astro;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "SessionVault")
public class SessionVault extends Plugin {
    private static final String ALIAS = "astro.session.v1";
    private static final String PROVIDER = "AndroidKeyStore";
    private static final int IV_BYTES = 12;
    private static final String VALUE = "value";

    private static SecretKey key() throws GeneralSecurityException, java.io.IOException {
        KeyStore store = KeyStore.getInstance(PROVIDER);
        store.load(null);
        if (store.containsAlias(ALIAS)) return (SecretKey) store.getKey(ALIAS, null);
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER);
        generator.init(new KeyGenParameterSpec.Builder(ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256).build());
        return generator.generateKey();
    }

    static boolean allowed(String name) {
        return name != null && name.matches("orbis-maya-auth-v1(-code-verifier|-user)?");
    }

    static String seal(String name, String value) throws GeneralSecurityException, java.io.IOException {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key());
        cipher.updateAAD(name.getBytes(StandardCharsets.UTF_8));
        byte[] encrypted = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
        byte[] sealedBytes = ByteBuffer.allocate(IV_BYTES + encrypted.length).put(cipher.getIV()).put(encrypted).array();
        return Base64.encodeToString(sealedBytes, Base64.NO_WRAP);
    }

    static String open(String name, String sealedText) throws GeneralSecurityException, java.io.IOException {
        byte[] bytes = Base64.decode(sealedText, Base64.NO_WRAP);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, bytes, 0, IV_BYTES));
        cipher.updateAAD(name.getBytes(StandardCharsets.UTF_8));
        return new String(cipher.doFinal(bytes, IV_BYTES, bytes.length - IV_BYTES), StandardCharsets.UTF_8);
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
            if ("get".equals(op)) {
                String sealedText = prefs.getString(name, null);
                if (sealedText != null) result.put(VALUE, open(name, sealedText));
            } else {
                SharedPreferences.Editor editor = prefs.edit();
                if ("remove".equals(op)) editor.remove(name);
                else if ("set".equals(op) && call.getString(VALUE) != null)
                    editor.putString(name, seal(name, call.getString(VALUE)));
                else throw new IllegalArgumentException();
                if (!editor.commit()) throw new java.io.IOException();
            }
            call.resolve(result);
        } catch (GeneralSecurityException | java.io.IOException | RuntimeException failure) {
            call.reject("Secure session storage unavailable");
        }
    }
}
