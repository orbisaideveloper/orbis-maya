package com.orbisaideveloper.astro;

import org.junit.Test;
import static org.junit.Assert.*;

public class SessionVaultTest {
    @Test public void acceptsSessionAndVerifier() {
        assertTrue(SessionVault.allowed("orbis-maya-auth-v1"));
        assertTrue(SessionVault.allowed("orbis-maya-auth-v1-code-verifier"));
    }

    @Test public void rejectsUnrelatedKeys() {
        assertFalse(SessionVault.allowed(null));
        assertFalse(SessionVault.allowed("orbis-maya-auth-v1-other"));
        assertFalse(SessionVault.allowed("../history"));
    }
}
