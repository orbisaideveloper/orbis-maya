package com.orbisaideveloper.astro;

import android.content.Context;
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
        String name = "orbis-maya-auth-v1";
        String sealedText = SessionVault.seal(name, "fixture");
        assertNotEquals(sealedText, SessionVault.seal(name, "fixture"));
        assertEquals("fixture", SessionVault.open(name, sealedText));
        assertThrows(java.security.GeneralSecurityException.class,
                () -> SessionVault.open(name + "-code-verifier", sealedText));
    }
}
