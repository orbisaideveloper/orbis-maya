package com.orbisaideveloper.astro;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import androidx.appcompat.app.AppCompatActivity;
import androidx.test.core.app.ActivityScenario;
import androidx.test.platform.app.InstrumentationRegistry;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.PluginCall;
import java.util.ArrayList;
import java.util.List;
import org.junit.Test;
import static org.junit.Assert.*;

/** Exercise real Android permission/intent contracts and synthetic service callbacks without recording speech. */
public class SpeechInputTest {
    private static final String SERVICE = "VOICE_SERVICE";
    private static final String CANCELLED = "VOICE_CANCELLED";
    private static final String ID = "voice-fixture";

    private static final class Call extends PluginCall {
        int replies;
        String error;
        JSObject result;
        Call(String id, String locale) {
            super(null, "OrbisSpeechInput", id, "recognize", payload(id, locale));
        }
        @Override public void resolve(JSObject value) { replies++; result = value; }
        @Override public void resolve() { replies++; }
        @Override public void reject(String message, String code) { replies++; error = code; }
        void success(String expected) {
            assertEquals(1, replies); assertNull(error); assertEquals(expected, result.getString("text"));
        }
        void failed(String expected) {
            assertEquals(1, replies); assertEquals(expected, error);
        }
    }

    private static JSObject payload(String id, String locale) {
        JSObject data = new JSObject();
        data.put("id", id); data.put("locale", locale);
        return data;
    }

    private static final class Fixture extends OrbisSpeechInput {
        final MainActivity activity;
        PermissionState permission = PermissionState.GRANTED;
        boolean service = true;
        boolean failStart;
        boolean failStop;
        boolean completeDuringStop;
        int prompts, stops;
        RecognitionListener callbacks;
        Intent request;
        Fixture(MainActivity activity) { this.activity = activity; }
        @Override public AppCompatActivity getActivity() { return activity; }
        @Override public android.content.Context getContext() { return activity; }
        @Override boolean available() { return service; }
        @Override public PermissionState getPermissionState(String alias) { return permission; }
        @Override void askPermission(PluginCall call) { prompts++; }
        @Override void startRecognition(SpeechRecognizer recognizer, RecognitionListener callback, Intent intent) {
            if (failStart) throw new IllegalStateException("fixture start failure");
            callbacks = callback; request = intent;
        }
        @Override void stopRecognition(SpeechRecognizer recognizer) {
            if (completeDuringStop) callbacks.onResults(results("final"));
            if (failStop) throw new IllegalStateException("fixture stop failure");
            stops++;
        }
        Call start() {
            Call call = new Call(ID, "bn-IN");
            recognize(call);
            return call;
        }
        Call control(String id) { return new Call(id, "bn-IN"); }
    }

    private static Bundle results(String... text) {
        Bundle result = new Bundle();
        result.putStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION, new ArrayList<>(List.of(text)));
        return result;
    }

    @Test public void nativeRegistrationAndLocaleContract() {
        List<Class<?>> registered = new ArrayList<>();
        MainActivity.registerIdentity("internalQa", registered::add);
        assertFalse(registered.contains(OrbisSpeechInput.class));
        MainActivity.registerIdentity("internalAuth", registered::add);
        assertTrue(registered.contains(OrbisSpeechInput.class));
        for (String locale : List.of("bn-IN", "hi-IN", "en-IN")) {
            assertTrue(OrbisSpeechInput.validLocale(locale));
            Intent request = OrbisSpeechInput.speechIntent(locale);
            assertEquals(locale, request.getStringExtra(RecognizerIntent.EXTRA_LANGUAGE));
            assertEquals(RecognizerIntent.ACTION_RECOGNIZE_SPEECH, request.getAction());
            assertEquals(1, request.getIntExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 0));
            assertFalse(request.getBooleanExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true));
        }
        assertFalse(OrbisSpeechInput.validLocale("fr-FR"));
        assertFalse(OrbisSpeechInput.validLocale(null));
    }

    @Test public void permissionDenialRetryLateCallbacksAndTranscript() {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            scenario.onActivity(activity -> {
                Fixture voice = new Fixture(activity);
                voice.service = false;
                voice.start().failed(SERVICE);
                voice.service = true;
                Call malformed = new Call(ID, "fr-FR");
                voice.recognize(malformed); malformed.failed(SERVICE);
                voice.permission = PermissionState.PROMPT;
                Call denied = voice.start();
                assertEquals(1, voice.prompts);
                voice.start().failed(SERVICE);
                voice.microphoneResult(denied);
                denied.failed("VOICE_PERMISSION");
                voice.microphoneResult(denied);
                voice.microphoneResult(null);
                voice.permission = PermissionState.GRANTED;
                Call allowed = voice.start();
                assertEquals("bn-IN", voice.request.getStringExtra(RecognizerIntent.EXTRA_LANGUAGE));
                RecognitionListener callback = voice.callbacks;
                callback.onReadyForSpeech(new Bundle());
                callback.onBeginningOfSpeech();
                callback.onRmsChanged(1);
                callback.onBufferReceived(new byte[0]);
                callback.onEndOfSpeech();
                callback.onPartialResults(results("ignored"));
                callback.onEvent(0, new Bundle());
                assertEquals(0, allowed.replies);
                voice.stop(voice.control("wrong"));
                assertEquals(0, voice.stops);
                voice.stop(voice.control(ID));
                assertEquals(1, voice.stops);
                callback.onResults(results("বাংলা", "ignored second alternative"));
                allowed.success("বাংলা");
                callback.onResults(results("stale"));
                callback.onError(SpeechRecognizer.ERROR_CLIENT);
                allowed.success("বাংলা");
                voice.stop(voice.control(ID));
                voice.abort(voice.control(ID));
            });
        }
    }

    @Test public void stopBeforePermissionCallbackAndPermissionGrant() {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            scenario.onActivity(activity -> {
                Fixture voice = new Fixture(activity);
                voice.permission = PermissionState.PROMPT;
                Call pending = voice.start();
                voice.stop(voice.control(ID)); pending.success("");
                voice.microphoneResult(pending);
                Call granted = voice.start();
                voice.permission = PermissionState.GRANTED;
                voice.microphoneResult(granted);
                voice.callbacks.onResults(new Bundle());
                granted.success("");
                Call empty = voice.start();
                voice.callbacks.onResults(results());
                empty.success("");
            });
        }
    }

    @Test public void failuresCancellationAndLifecycleRelease() {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            scenario.onActivity(activity -> {
                Fixture voice = new Fixture(activity);
                voice.failStart = true; voice.start().failed(SERVICE);
                voice.failStart = false;
                int[] codes = {SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS,
                    SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT,
                    SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED, SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE,
                    SpeechRecognizer.ERROR_CLIENT};
                String[] expected = {"VOICE_PERMISSION", "VOICE_NETWORK", "VOICE_NETWORK",
                    "VOICE_LANGUAGE", "VOICE_LANGUAGE", SERVICE};
                for (int i = 0; i < codes.length; i++) {
                    Call call = voice.start(); voice.callbacks.onError(codes[i]); call.failed(expected[i]);
                }
                for (int code : new int[]{SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT}) {
                    Call call = voice.start(); voice.callbacks.onError(code); call.success("");
                }
                Call stopped = voice.start(); voice.failStop = true;
                voice.stop(voice.control(ID)); stopped.failed(SERVICE);
                voice.completeDuringStop = true;
                Call synchronous = voice.start(); voice.stop(voice.control(ID)); synchronous.success("final");
                voice.completeDuringStop = false;
                Call cancelled = voice.start(); voice.abort(voice.control("unknown"));
                assertEquals(0, cancelled.replies);
                voice.abort(voice.control(ID)); cancelled.failed(CANCELLED);
                Call background = voice.start(); voice.handleOnStop(); background.failed(CANCELLED);
                Call destroyed = voice.start(); voice.handleOnDestroy(); destroyed.failed(CANCELLED);
                voice.handleOnStop(); voice.handleOnDestroy();
            });
        }
    }

    @Test public void actualBridgePermissionAndRecognitionServiceContract() {
        // The CI emulator is isolated; granting this fixture permission does not affect a real user.
        InstrumentationRegistry.getInstrumentation().getUiAutomation().grantRuntimePermission(
            "com.orbisaideveloper.astro", Manifest.permission.RECORD_AUDIO);
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            scenario.onActivity(activity -> {
                OrbisSpeechInput voice = (OrbisSpeechInput) activity.getBridge().getPlugin("OrbisSpeechInput").getInstance();
                assertEquals(PermissionState.GRANTED, voice.getPermissionState("microphone"));
                // Do not require an installed speech language model or send a network request.
                voice.available();
                voice.askPermission(new Call("permission-fixture", "bn-IN"));
                voice.createRecognizer().destroy();
                // Bind to a deliberately absent local component: native service failure
                // cannot record microphone audio or send a recognition request.
                SpeechRecognizer recognizer = SpeechRecognizer.createSpeechRecognizer(activity,
                    new android.content.ComponentName(activity.getPackageName(), "AbsentFixtureRecognitionService"));
                try {
                    voice.startRecognition(recognizer, voice.listener(new Call("released-fixture", "en-IN")), OrbisSpeechInput.speechIntent("en-IN"));
                    voice.stopRecognition(recognizer);
                } finally { recognizer.destroy(); }
            });
        }
    }
}
