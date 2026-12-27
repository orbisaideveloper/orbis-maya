package com.orbisaideveloper.astro;

import org.junit.Test;
import static org.junit.Assert.*;

public class OrbisGoogleIdentityTest {
    @Test public void acceptsOnlyGoogleWebAudienceAndHexDigest() {
        String client = "123-abc.apps.googleusercontent.com";
        String digest = "66d34fba71f8f450f7e45598853e53bfc23bbd129027cbb131a2f4ffd7878cd0";
        assertTrue(OrbisGoogleIdentity.validChallenge(client, digest));
        assertFalse(OrbisGoogleIdentity.validChallenge(null, digest));
        assertFalse(OrbisGoogleIdentity.validChallenge(client + ".invalid", digest));
        assertFalse(OrbisGoogleIdentity.validChallenge(client, null));
        assertFalse(OrbisGoogleIdentity.validChallenge(client, digest.substring(0, 43)));
        assertFalse(OrbisGoogleIdentity.validChallenge(client, digest.toUpperCase(java.util.Locale.ROOT)));
    }
}
