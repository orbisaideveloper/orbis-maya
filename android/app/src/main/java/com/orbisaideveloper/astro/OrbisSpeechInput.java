package com.orbisaideveloper.astro;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;

/** Transcripts only: audio is handled by Android's selected speech service. */
@CapacitorPlugin(name = "OrbisSpeechInput", permissions = {
    @Permission(alias = "microphone", strings = {Manifest.permission.RECORD_AUDIO})
})
public class OrbisSpeechInput extends Plugin {
    private static final String MICROPHONE = "microphone";
    private static final String SERVICE = "VOICE_SERVICE";
    private static final String PERMISSION = "VOICE_PERMISSION";
    private PluginCall pending;
    private SpeechRecognizer recognizer;

    void onMain(Runnable action) { getActivity().runOnUiThread(action); }
    boolean available() { return SpeechRecognizer.isRecognitionAvailable(getContext()); }
    SpeechRecognizer createRecognizer() { return SpeechRecognizer.createSpeechRecognizer(getContext()); }
    void startRecognition(SpeechRecognizer service, RecognitionListener callbacks, Intent request) {
        service.setRecognitionListener(callbacks);
        service.startListening(request);
    }
    void stopRecognition(SpeechRecognizer service) { service.stopListening(); }
    void askPermission(PluginCall call) { requestPermissionForAlias(MICROPHONE, call, "microphoneResult"); }

    static boolean validLocale(String locale) {
        return "bn-IN".equals(locale) || "hi-IN".equals(locale) || "en-IN".equals(locale);
    }

    @PluginMethod public void recognize(PluginCall call) {
        onMain(() -> begin(call));
    }

    private void begin(PluginCall call) {
        if (pending != null || !validLocale(call.getString("locale"))) {
            call.reject("Voice input unavailable", SERVICE);
            return;
        }
        if (!available()) {
            call.reject("Android speech service unavailable", SERVICE);
            return;
        }
        pending = call;
        if (getPermissionState(MICROPHONE) == PermissionState.GRANTED) launch(call);
        else askPermission(call);
    }

    @PermissionCallback void microphoneResult(PluginCall call) {
        onMain(() -> {
            if (call == null || pending != call) return;
            if (getPermissionState(MICROPHONE) == PermissionState.GRANTED) launch(call);
            else fail(call, PERMISSION);
        });
    }

    static Intent speechIntent(String locale) {
        return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale)
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
    }

    private void launch(PluginCall call) {
        try {
            recognizer = createRecognizer();
            startRecognition(recognizer, listener(call), speechIntent(call.getString("locale")));
        } catch (RuntimeException unavailable) {
            fail(call, SERVICE);
        }
    }

    RecognitionListener listener(PluginCall call) {
        return new RecognitionListener() {
            @Override public void onReadyForSpeech(Bundle params) { /* The pending call already represents the listening state. */ }
            @Override public void onBeginningOfSpeech() { /* The frontend stays in listening state until a final result. */ }
            @Override public void onRmsChanged(float rmsdB) { /* No volume meter is exposed; avoid collecting audio telemetry. */ }
            @Override public void onBufferReceived(byte[] buffer) { /* Do not retain or transmit raw audio buffers. */ }
            @Override public void onEndOfSpeech() { /* Wait for final results or a recognition error; never auto-send. */ }
            @Override public void onPartialResults(Bundle partialResults) { /* Only the final transcript becomes a draft. */ }
            @Override public void onEvent(int eventType, Bundle params) { /* No application-specific speech service events are consumed. */ }
            @Override public void onResults(Bundle results) { succeed(call, transcript(results)); }
            @Override public void onError(int error) {
                if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) succeed(call, "");
                else fail(call, errorCode(error));
            }
        };
    }

    static String transcript(Bundle results) {
        ArrayList<String> values = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return values == null || values.isEmpty() ? "" : java.util.Objects.toString(values.get(0), "");
    }

    static String errorCode(int error) {
        return switch (error) {
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> PERMISSION;
            case SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "VOICE_NETWORK";
            case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED, SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE -> "VOICE_LANGUAGE";
            default -> SERVICE;
        };
    }

    private boolean finish(PluginCall call) {
        if (pending != call) return false;
        pending = null;
        if (recognizer != null) {
            recognizer.destroy();
            recognizer = null;
        }
        return true;
    }

    private void fail(PluginCall call, String code) {
        if (finish(call)) call.reject("Voice input unavailable", code);
    }

    private void succeed(PluginCall call, String text) {
        if (finish(call)) {
            JSObject result = new JSObject();
            result.put("text", text);
            call.resolve(result);
        }
    }

    @PluginMethod public void stop(PluginCall call) {
        onMain(() -> {
            PluginCall active = pending;
            if (active != null && matches(active, call)) {
                if (recognizer == null) succeed(active, "");
                else {
                    try { stopRecognition(recognizer); }
                    catch (RuntimeException unavailable) { fail(active, SERVICE); }
                }
            }
            call.resolve();
        });
    }

    @PluginMethod public void abort(PluginCall call) {
        onMain(() -> {
            PluginCall active = pending;
            if (active != null && matches(active, call)) cancel();
            call.resolve();
        });
    }

    private boolean matches(PluginCall active, PluginCall call) {
        return active.getString("id", "").equals(call.getString("id"));
    }

    private void cancel() {
        PluginCall active = pending;
        if (active != null) fail(active, "VOICE_CANCELLED");
    }

    @Override protected void handleOnStop() { cancel(); }
    @Override protected void handleOnDestroy() { cancel(); }
}
