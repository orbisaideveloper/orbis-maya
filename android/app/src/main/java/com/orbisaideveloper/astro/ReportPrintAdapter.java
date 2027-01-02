package com.orbisaideveloper.astro;

import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;

/** Keeps the isolated WebView alive only for the Android print job. */
final class ReportPrintAdapter extends PrintDocumentAdapter {
    private final PrintDocumentAdapter delegate;
    private final Runnable cleanup;

    ReportPrintAdapter(PrintDocumentAdapter delegate, Runnable cleanup) {
        this.delegate = delegate;
        this.cleanup = cleanup;
    }

    @Override public void onStart() { delegate.onStart(); }

    @Override public void onLayout(PrintAttributes oldAttributes, PrintAttributes newAttributes,
            CancellationSignal signal, LayoutResultCallback callback, Bundle extras) {
        delegate.onLayout(oldAttributes, newAttributes, signal, callback, extras);
    }

    @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor destination,
            CancellationSignal signal, WriteResultCallback callback) {
        delegate.onWrite(pages, destination, signal, callback);
    }

    @Override public void onFinish() {
        try { delegate.onFinish(); }
        finally { cleanup.run(); }
    }
}
