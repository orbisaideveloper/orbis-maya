package com.orbisaideveloper.astro;

import android.os.Bundle;
import android.webkit.WebSettings;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Bridge;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle state) {
        registerPlugin(SessionVault.class);
        registerPlugin(OrbisReportExport.class);
        registerIdentity(BuildConfig.BUILD_TYPE, this::registerPlugin);
        super.onCreate(state);
        configureBridge(getBridge());
    }

    static void registerIdentity(String buildType, java.util.function.Consumer<Class<? extends com.getcapacitor.Plugin>> register) {
        if (!"internalQa".equals(buildType)) {
            register.accept(OrbisGoogleIdentity.class);
            register.accept(OrbisSpeechInput.class);
        }
    }

    void configureBridge(Bridge candidate) {
        if (candidate == null) return;
        // Screen capture is allowed by default; no app-wide secure-window flag.
        WebSettings settings = candidate.getWebView().getSettings();
        settings.setAllowFileAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        // Capacitor 8 SystemBars owns system/IME insets on the decor view.
        // Applying them again to the content view doubles keyboard padding.

    }
}
