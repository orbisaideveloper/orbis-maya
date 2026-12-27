package com.orbisaideveloper.astro;

import android.os.Bundle;
import android.webkit.WebSettings;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Bridge;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle state) {
        registerPlugin(SessionVault.class);
        registerIdentity(BuildConfig.BUILD_TYPE, this::registerPlugin);
        super.onCreate(state);
        configureBridge(getBridge());
    }

    static void registerIdentity(String buildType, java.util.function.Consumer<Class<? extends com.getcapacitor.Plugin>> register) {
        if (!"internalQa".equals(buildType)) register.accept(OrbisGoogleIdentity.class);
    }

    void configureBridge(Bridge candidate) {
        if (candidate == null) return;
        // Screen capture is allowed by default; no app-wide secure-window flag.
        WebSettings settings = candidate.getWebView().getSettings();
        settings.setAllowFileAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        ViewCompat.setOnApplyWindowInsetsListener(findViewById(android.R.id.content), (view, insets) -> {
            int mask = WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                    | WindowInsetsCompat.Type.ime();
            androidx.core.graphics.Insets edge = insets.getInsets(mask);
            view.setPadding(edge.left, edge.top, edge.right, edge.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
    }
}
