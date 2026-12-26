package com.orbisaideveloper.astro;

import android.app.KeyguardManager;
import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyInfo;
import android.security.keystore.KeyProperties;
import java.security.KeyStore;
import javax.crypto.SecretKey;
import javax.crypto.SecretKeyFactory;
import android.content.pm.ApplicationInfo;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import static org.junit.Assert.*;

public class InstalledTest {
    @Test public void packagedIdentity() throws Exception {
        Context app = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals("com.orbisaideveloper.astro", app.getPackageName());
        assertEquals(0, app.getApplicationInfo().flags & ApplicationInfo.FLAG_ALLOW_BACKUP);
        assertEquals(36, app.getApplicationInfo().targetSdkVersion);
        try (java.io.InputStream stream = app.getAssets().open("public/index.html")) {
            assertTrue(stream.read() >= 0);
        }
    }

    @Test public void secureRoundTripAndBinding() throws Exception {
        Context app = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertTrue("The disposable emulator must have its fixture credential", app.getSystemService(KeyguardManager.class).isDeviceSecure());
        String name = "orbis-maya-auth-v1";
        String sealedText = SessionVault.seal(name, "fixture");
        assertNotEquals(sealedText, SessionVault.seal(name, "fixture"));
        assertEquals("fixture", SessionVault.open(name, sealedText));
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        SecretKey key = (SecretKey) store.getKey("astro.session.v2", null);
        KeyInfo info = (KeyInfo) SecretKeyFactory.getInstance(key.getAlgorithm(), "AndroidKeyStore").getKeySpec(key, KeyInfo.class);
        assertTrue("Real persistent key must require Android authentication", info.isUserAuthenticationRequired());
        assertThrows(java.security.GeneralSecurityException.class,
                () -> SessionVault.open(name + "-code-verifier", sealedText));
    }

    @Test public void keySpecRequiresAuthenticationAcrossSupportedAndroidVersions() {
        KeyGenParameterSpec legacy = SessionVault.keySpec(24);
        KeyGenParameterSpec modern = SessionVault.keySpec(36);
        assertTrue(legacy.isUserAuthenticationRequired());
        assertTrue(modern.isUserAuthenticationRequired());
        assertEquals(KeyProperties.AUTH_DEVICE_CREDENTIAL | KeyProperties.AUTH_BIOMETRIC_STRONG,
                modern.getUserAuthenticationType());
    }
}
