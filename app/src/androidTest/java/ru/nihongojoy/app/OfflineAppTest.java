package ru.nihongojoy.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.media.MediaMetadataRetriever;
import android.os.Looper;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.UiObject;
import androidx.test.uiautomator.UiSelector;

import org.json.JSONObject;
import org.json.JSONTokener;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.File;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

@RunWith(AndroidJUnit4.class)
public final class OfflineAppTest {
    private static final long POLL_TIMEOUT_MS = 20_000L;
    private static final long JS_TIMEOUT_MS = 5_000L;
    private static final String STORAGE_KEY = "nihongo-joy-v1";

    private static final String CONTENT_TEXT =
            "var root = document.querySelector('main')"
                    + " || document.getElementById('app') || document.body;"
                    + " return root.innerText.replace(/\\s+/g, ' ').trim();";

    @Test(timeout = 240_000L)
    public void releaseAppSupportsOfflineAudioRecordingAndPersistentProgress()
            throws Exception {
        Context target = InstrumentationRegistry.getInstrumentation().getTargetContext();

        assertEquals(
                "The target app must not have INTERNET permission",
                PackageManager.PERMISSION_DENIED,
                target.getPackageManager().checkPermission(
                        Manifest.permission.INTERNET, target.getPackageName()));

        InstrumentationRegistry.getInstrumentation()
                .getUiAutomation()
                .grantRuntimePermission(
                        target.getPackageName(), Manifest.permission.RECORD_AUDIO);

        assertEquals(
                "Microphone permission must be granted before launching the app",
                PackageManager.PERMISSION_GRANTED,
                target.checkSelfPermission(Manifest.permission.RECORD_AUDIO));

        File recording = new File(target.getCacheDir(), "practice.m4a");

        try (ActivityScenario<MainActivity> scenario =
                     ActivityScenario.launch(MainActivity.class)) {
            awaitJs(
                    scenario,
                    "return typeof data !== 'undefined' && data"
                            + " && Array.isArray(data.lessons)"
                            + " && Array.isArray(data.kanji)"
                            + " && typeof C !== 'undefined'"
                            + " && typeof state !== 'undefined';",
                    "Bundled course data did not load");

            assertEquals(
                    "The app must use the local WebView asset origin",
                    "https://appassets.androidplatform.net",
                    js(scenario, "return location.origin;"));
            assertEquals(
                    "Expected the bundled index.html",
                    "/index.html",
                    js(scenario, "return location.pathname;"));
            assertEquals(
                    "Expected 60 lessons",
                    60,
                    ((Number) js(scenario, "return data.lessons.length;")).intValue());
            playAndAwaitEnd(scenario, "play(data.lessons[59].dialogue[0].audio);", "New chapter 60 audio");
            assertEquals(
                    "Expected 100 kanji",
                    100,
                    ((Number) js(scenario, "return data.kanji.length;")).intValue());

            verifyInputWithoutJapaneseIme(scenario);

            js(scenario, "setPage('home'); return true;");

            int navigationCount = ((Number) js(
                    scenario,
                    "return document.querySelectorAll('nav button').length;"
            )).intValue();

            assertTrue("Expected navigation buttons", navigationCount > 1);

            for (int index = 0; index < navigationCount; index++) {
                String before = (String) js(scenario, CONTENT_TEXT);

                js(
                        scenario,
                        "var buttons = document.querySelectorAll('nav button');"
                                + " var button = buttons[" + index + "];"
                                + " if (!button || button.disabled) {"
                                + " throw new Error('Navigation button unavailable: "
                                + index + "');"
                                + " }"
                                + " button.click(); return true;");

                if (index > 0) {
                    awaitJs(
                            scenario,
                            "var text = (function() {" + CONTENT_TEXT + "})();"
                                    + " return text.length > 0"
                                    + " && text !== " + JSONObject.quote(before) + ";",
                            "Navigation button " + index + " did not change the page");
                }
            }

            js(scenario, "setPage('home'); return true;");

            assertTrue(
                    "The first dialogue must reference an audio asset",
                    Boolean.TRUE.equals(js(
                            scenario,
                            "return !!(data.lessons[0].dialogue"
                                    + " && data.lessons[0].dialogue[0]"
                                    + " && data.lessons[0].dialogue[0].audio);")));

            playAndAwaitEnd(
                    scenario,
                    "play(data.lessons[0].dialogue[0].audio);",
                    "First dialogue playback");

            playAndAwaitEnd(
                    scenario,
                    "play(data.lessons[0].dialogue[0].audio);",
                    "First dialogue replay");

            js(scenario, "AndroidApp.deleteRecording(); return true;");
            awaitRecordingFile(recording, false);

            js(scenario, "record(); return true;");

            awaitJs(
                    scenario,
                    recordingStateIs("recording"),
                    "Native recording did not enter the recording state");

            Thread.sleep(1_200L);

            js(scenario, "recordStop(); return true;");

            awaitJs(
                    scenario,
                    recordingStateIs("ready"),
                    "Native recording did not enter the ready state");

            awaitRecordingFile(recording, true);

            assertTrue(
                    "Recorded cache file must contain more than a header",
                    recording.length() > 100L);
            try (MediaMetadataRetriever metadata = new MediaMetadataRetriever()) {
                metadata.setDataSource(recording.getAbsolutePath());
                assertEquals("Recording must have an audio track", "yes",
                        metadata.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO));
                assertTrue("Recording must have positive duration",
                        Long.parseLong(metadata.extractMetadata(
                                MediaMetadataRetriever.METADATA_KEY_DURATION)) > 0);
            }

            playAndAwaitEnd(
                    scenario,
                    "recordPlay();",
                    "Recorded audio playback");

            js(scenario, "AndroidApp.deleteRecording(); return true;");
            awaitRecordingFile(recording, false);

            js(
                    scenario,
                    "state = C.defaults();"
                            + " save();"
                            + " setPage('home');"
                            + " return true;");

            assertTrue(
                    "Progress reset must restore the real default state",
                    Boolean.TRUE.equals(js(
                            scenario,
                            "return JSON.stringify(state)"
                                    + " === JSON.stringify(C.defaults());")));

            assertTrue(
                    "Reset state must also be stored",
                    Boolean.TRUE.equals(js(
                            scenario,
                            "return localStorage.getItem("
                                    + JSONObject.quote(STORAGE_KEY)
                                    + ") === JSON.stringify(state);")));

            openFirstLesson(scenario);

            awaitJs(
                    scenario,
                    "return !!document.querySelector("
                            + "'[data-action=\"stepDone\"][data-value=\"0\"]');",
                    "The first lesson step was not displayed");

            js(
                    scenario,
                    "document.querySelector("
                            + "'[data-action=\"stepDone\"][data-value=\"0\"]')"
                            + ".click(); return true;");

            awaitJs(
                    scenario,
                    completedFirstStepIsStored(),
                    "Completing the first step did not persist progress");

            awaitJs(
                    scenario,
                    "return !!document.querySelector("
                            + "'[data-action=\"stepDone\"][data-value=\"1\"]');",
                    "Completing step zero did not advance to step one");

            scenario.recreate();

            awaitJs(
                    scenario,
                    "return typeof data !== 'undefined' && data"
                            + " && typeof state !== 'undefined'"
                            + " && state.steps"
                            + " && Array.isArray(state.steps['1'])"
                            + " && state.steps['1'].length === 1"
                            + " && state.steps['1'][0] === 0;",
                    "Activity recreation did not restore completed progress");

            assertTrue(
                    "Stored progress must survive Activity recreation",
                    Boolean.TRUE.equals(js(scenario, completedFirstStepIsStored())));

            js(scenario, "setPage('home'); return true;");
            String expectedHome = (String) js(scenario, CONTENT_TEXT);
            assertTrue("The home page must contain visible content", !expectedHome.isEmpty());

            openFirstLesson(scenario);

            awaitJs(
                    scenario,
                    "return !!document.querySelector("
                            + "'[data-action=\"stepDone\"][data-value=\"1\"]');",
                    "The restored lesson did not resume at step one");

            assertTrue(
                    "The JavaScript back handler must exist",
                    Boolean.TRUE.equals(js(
                            scenario,
                            "return typeof goBack === 'function';")));

            InstrumentationRegistry.getInstrumentation()
                    .sendKeyDownUpSync(KeyEvent.KEYCODE_BACK);

            awaitJs(scenario, "return page === 'course';",
                    "Native Back did not return from the lesson to the course");
            InstrumentationRegistry.getInstrumentation()
                    .sendKeyDownUpSync(KeyEvent.KEYCODE_BACK);

            awaitJs(
                    scenario,
                    "var text = (function() {" + CONTENT_TEXT + "})();"
                            + " return text === " + JSONObject.quote(expectedHome)
                            + " && !document.querySelector("
                            + "'[data-action=\"stepDone\"]');",
                    "Native Back did not return from the lesson to the home page");

            assertTrue(
                    "Navigating back must preserve completed progress",
                    Boolean.TRUE.equals(js(scenario, completedFirstStepIsStored())));

            // Schedule the confirm outside evaluateJavascript's callback: confirm blocks JS.
            String importScript = "setTimeout(function(){window.importNativeProgress("
                    + "JSON.stringify(C.defaults()));},100); return true;";
            js(scenario, importScript);
            clickDialogButton("android:id/button2");
            assertTrue("Cancelling restore must preserve progress",
                    Boolean.TRUE.equals(js(scenario, completedFirstStepIsStored())));
            js(scenario, importScript);
            assertTrue("Confirmation should be open before Activity recreation",
                    UiDevice.getInstance(InstrumentationRegistry.getInstrumentation())
                            .findObject(new UiSelector().resourceId("android:id/button1"))
                            .waitForExists(5000));
            scenario.recreate();
            awaitJs(scenario, "return typeof data !== 'undefined' && data"
                    + " && typeof state !== 'undefined' && state.steps['1']"
                    + " && state.steps['1'][0] === 0;",
                    "Recreating with an open confirmation lost existing progress");
            js(scenario, importScript);
            clickDialogButton("android:id/button1");
            awaitJs(scenario, "return Object.keys(state.steps).length === 0"
                    + " && JSON.parse(localStorage.getItem('" + STORAGE_KEY
                    + "')).steps['1'] === undefined;", "Confirming restore did not replace progress");

        }
    }

    private static void verifyInputWithoutJapaneseIme(ActivityScenario<MainActivity> scenario)
            throws Exception {
        js(scenario, "window.__nativeInputPool = C.practicePool;"
                + " state = C.defaults(); save();"
                + " var word = vocab.find(w => w.ja === '切符');"
                + " if (!word) throw new Error('Missing course word 切符');"
                + " window.__nativeInputWord = word;"
                + " C.practicePool = function() { return [word]; };"
                + " JoyTraining.start('recall'); return true;");
        try {
            tapWebButton(scenario, "[data-action='trainingInputMode'][data-value='kana']");
            awaitJs(scenario, "var input = document.getElementById('trainingAnswer');"
                    + " return input && input.readOnly && input.inputMode === 'none';",
                    "Built-in keyboard should not need a Japanese system IME");
            tapWebButton(scenario, "[data-action='kanaRow'][data-value='k']");
            tapWebButton(scenario, "[data-action='kanaInsert'][data-value='き']");
            tapWebButton(scenario, "[data-action='kanaRow'][data-value='small']");
            tapWebButton(scenario, "[data-action='kanaInsert'][data-value='っ']");
            tapWebButton(scenario, "[data-action='kanaRow'][data-value='p']");
            tapWebButton(scenario, "[data-action='kanaInsert'][data-value='ぷ']");
            awaitJs(scenario, "return document.getElementById('trainingAnswer').value === 'きっぷ';",
                    "Screen keys did not compose the actual course word");
            tapWebButton(scenario, "#trainingForm button[type='submit']");
            awaitJs(scenario, "var feedback = document.querySelector('.feedback');"
                    + " var id = window.__nativeInputWord.id;"
                    + " return feedback && feedback.innerText.includes('Верно, самостоятельно')"
                    + " && state.review[id] && state.review[id].reps === 1"
                    + " && !state.mistakes[id]"
                    + " && document.getElementById('trainingAnswer').disabled;",
                    "The built-in keyboard answer did not grade correctly");

            js(scenario, "var word = vocab.find(w => w.ja === 'コーヒー');"
                    + " if (!word) throw new Error('Missing course word コーヒー');"
                    + " window.__nativeInputWord = word;"
                    + " C.practicePool = function() { return [word]; };"
                    + " JoyTraining.start('recall'); return true;");
            tapWebButton(scenario, "[data-action='trainingInputMode'][data-value='typing']");
            awaitJs(scenario, "return !document.getElementById('trainingAnswer').readOnly;",
                    "Typing mode did not enable ordinary keyboard input");
            for (String invalid : new String[]{"gak", "кофе"}) {
                assertTrue("Incomplete or Russian input must not count as a learning error",
                        Boolean.TRUE.equals(js(scenario,
                                "var before = JSON.stringify(state);"
                                        + " var input = document.getElementById('trainingAnswer');"
                                        + " input.value = " + JSONObject.quote(invalid) + ";"
                                        + " input.dispatchEvent(new Event('input',{bubbles:true}));"
                                        + " document.getElementById('trainingForm').requestSubmit();"
                                        + " var status = document.getElementById('trainingInputStatus');"
                                        + " return before === JSON.stringify(state)"
                                        + " && !document.querySelector('.feedback')"
                                        + " && status && status.innerText.trim().length > 0;")));
            }
            js(scenario, "var input = document.getElementById('trainingAnswer');"
                    + " input.value = 'ko-hi-';"
                    + " input.dispatchEvent(new Event('input',{bubbles:true})); return true;");
            awaitJs(scenario, "return document.getElementById('trainingPreview').innerText.includes('こーひー');",
                    "Latin typing did not display its Japanese reading in the release WebView");
            tapWebButton(scenario, "#trainingForm button[type='submit']");
            awaitJs(scenario, "var feedback = document.querySelector('.feedback');"
                    + " var id = window.__nativeInputWord.id;"
                    + " return feedback && feedback.innerText.includes('Верно, самостоятельно')"
                    + " && state.review[id] && state.review[id].reps === 1"
                    + " && !state.mistakes[id];", "Latin input did not grade correctly");
        } finally {
            js(scenario, "C.practicePool = window.__nativeInputPool;"
                    + " delete window.__nativeInputPool; delete window.__nativeInputWord;"
                    + " state = C.defaults(); save(); setPage('home'); return true;");
        }
    }

    /** Tap rendered controls through the device, including WebView CSS-to-pixel conversion. */
    private static void tapWebButton(ActivityScenario<MainActivity> scenario, String selector)
            throws Exception {
        String query = JSONObject.quote(selector);
        awaitJs(scenario, "var button = document.querySelector(" + query + ");"
                + " return !!button && !button.disabled;", "Missing enabled control: " + selector);
        js(scenario, "document.querySelector(" + query + ")"
                + ".scrollIntoView({block:'center',inline:'center',behavior:'instant'}); return true;");
        JSONObject point = (JSONObject) js(scenario,
                "var button = document.querySelector(" + query + ");"
                        + " var rect = button.getBoundingClientRect();"
                        + " return {x:rect.left+rect.width/2,y:rect.top+rect.height/2,"
                        + " width:window.innerWidth};");
        AtomicReference<int[]> bounds = new AtomicReference<>();
        scenario.onActivity(activity -> {
            WebView webView = findWebView(activity.findViewById(android.R.id.content));
            if (webView == null) throw new AssertionError("WebView missing while tapping input");
            int[] location = new int[2];
            webView.getLocationOnScreen(location);
            bounds.set(new int[]{location[0], location[1], webView.getWidth()});
        });
        int[] screen = bounds.get();
        double scale = screen[2] / point.getDouble("width");
        int x = screen[0] + (int) Math.round(point.getDouble("x") * scale);
        int y = screen[1] + (int) Math.round(point.getDouble("y") * scale);
        assertTrue("Device tap failed for " + selector,
                UiDevice.getInstance(InstrumentationRegistry.getInstrumentation()).click(x, y));
        InstrumentationRegistry.getInstrumentation().waitForIdleSync();
    }

    private static void clickDialogButton(String resourceId) throws Exception {
        UiObject button = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation())
                .findObject(new UiSelector().resourceId(resourceId));
        assertTrue("Native confirmation dialog is missing", button.waitForExists(5000));
        button.click();
        assertTrue("Confirmation dialog did not close", button.waitUntilGone(5000));
    }

    private static void openFirstLesson(ActivityScenario<MainActivity> scenario)
            throws Exception {
        awaitJs(
                scenario,
                "return !!document.querySelector('[data-action=\"lesson\"]');",
                "The home page did not expose a lesson button");

        js(
                scenario,
                "var button = document.querySelector('[data-action=\"lesson\"]');"
                        + " if (Number(button.dataset.value) !== 1) {"
                        + " throw new Error('Expected the first home lesson to be 1');"
                        + " }"
                        + " button.click(); return true;");
    }

    private static String completedFirstStepIsStored() {
        return "var stored = JSON.parse(localStorage.getItem("
                + JSONObject.quote(STORAGE_KEY) + ") || 'null');"
                + " return !!(stored && stored.steps"
                + " && Array.isArray(stored.steps['1'])"
                + " && stored.steps['1'].length === 1"
                + " && stored.steps['1'][0] === 0"
                + " && state.steps"
                + " && Array.isArray(state.steps['1'])"
                + " && state.steps['1'].length === 1"
                + " && state.steps['1'][0] === 0);";
    }

    private static String recordingStateIs(String expected) {
        return "if (typeof recordingState === 'undefined') return false;"
                + " var current = recordingState;"
                + " var status = typeof current === 'string'"
                + " ? current : current && (current.status || current.state);"
                + " return status === " + JSONObject.quote(expected) + ";";
    }

    private static void playAndAwaitEnd(
            ActivityScenario<MainActivity> scenario,
            String action,
            String description) throws Exception {
        js(
                scenario,
                "window.__offlineTestObservedAudio = null;"
                        + action
                        + " return true;");

        awaitJs(
                scenario,
                "if (typeof audio === 'undefined'"
                        + " || !(audio instanceof HTMLMediaElement)) return false;"
                        + " if (audio.error) {"
                        + " throw new Error('Media error ' + audio.error.code);"
                        + " }"
                        + " if (!audio.paused && !audio.ended"
                        + " && audio.currentTime > 0"
                        + " && Number.isFinite(audio.duration)"
                        + " && audio.duration > 0) {"
                        + " window.__offlineTestObservedAudio = audio;"
                        + " return true;"
                        + " }"
                        + " return false;",
                description + " did not start");

        awaitJs(
                scenario,
                "var observed = window.__offlineTestObservedAudio;"
                        + " if (observed && observed.error) {"
                        + " throw new Error('Media error ' + observed.error.code);"
                        + " }"
                        + " return !!(observed && audio === observed"
                        + " && observed.ended && observed.currentTime > 0"
                        + " && Number.isFinite(observed.duration)"
                        + " && observed.duration > 0);",
                description + " did not reach audio.ended");
    }

    private static void awaitRecordingFile(File file, boolean shouldExist)
            throws InterruptedException {
        long deadline = SystemClock.elapsedRealtime() + POLL_TIMEOUT_MS;

        do {
            if (shouldExist
                    ? file.isFile() && file.length() > 100L
                    : !file.exists()) {
                return;
            }

            long remaining = deadline - SystemClock.elapsedRealtime();
            if (remaining <= 0L) {
                break;
            }
            Thread.sleep(Math.min(50L, remaining));
        } while (SystemClock.elapsedRealtime() < deadline);

        fail(
                shouldExist
                        ? "Native recording file was not created with usable content"
                        : "Native recording file was not deleted");
    }

    private static void awaitJs(
            ActivityScenario<MainActivity> scenario,
            String body,
            String failureMessage) throws Exception {
        long deadline = SystemClock.elapsedRealtime() + POLL_TIMEOUT_MS;

        while (true) {
            long remaining = deadline - SystemClock.elapsedRealtime();
            if (remaining <= 0L) {
                fail(failureMessage);
            }

            Object result = js(
                    scenario,
                    body,
                    Math.min(JS_TIMEOUT_MS, remaining));

            if (Boolean.TRUE.equals(result)) {
                return;
            }

            remaining = deadline - SystemClock.elapsedRealtime();
            if (remaining <= 0L) {
                fail(failureMessage);
            }

            Thread.sleep(Math.min(50L, remaining));
        }
    }

    private static Object js(
            ActivityScenario<MainActivity> scenario,
            String body) throws Exception {
        return js(scenario, body, JS_TIMEOUT_MS);
    }

    private static Object js(
            ActivityScenario<MainActivity> scenario,
            String body,
            long timeoutMs) throws Exception {
        assertTrue(
                "JavaScript callbacks must be awaited outside the UI thread",
                Looper.myLooper() != Looper.getMainLooper());

        String script =
                "(function() {"
                        + " try {"
                        + " var value = (function() {" + body + "})();"
                        + " return JSON.stringify({ok:true,"
                        + " value:value === undefined ? null : value});"
                        + " } catch (error) {"
                        + " return JSON.stringify({ok:false,error:String(error)});"
                        + " }"
                        + "})();";

        AtomicReference<String> rawResult = new AtomicReference<>();
        AtomicReference<Throwable> uiFailure = new AtomicReference<>();
        CountDownLatch callback = new CountDownLatch(1);

        scenario.onActivity(activity -> {
            try {
                WebView webView = findWebView(
                        activity.findViewById(android.R.id.content));

                if (webView == null) {
                    throw new AssertionError("MainActivity does not contain a WebView");
                }

                webView.evaluateJavascript(script, value -> {
                    rawResult.set(value);
                    callback.countDown();
                });
            } catch (Throwable failure) {
                uiFailure.set(failure);
                callback.countDown();
            }
        });

        assertTrue(
                "Timed out waiting for the WebView JavaScript callback",
                callback.await(timeoutMs, TimeUnit.MILLISECONDS));

        if (uiFailure.get() != null) {
            throw new AssertionError("Could not evaluate JavaScript", uiFailure.get());
        }

        assertNotNull("WebView returned no JavaScript result", rawResult.get());

        Object decoded = new JSONTokener(rawResult.get()).nextValue();
        assertTrue(
                "JavaScript did not return the expected JSON envelope: " + rawResult.get(),
                decoded instanceof String);

        JSONObject envelope = new JSONObject((String) decoded);

        assertTrue(
                "JavaScript failed: " + envelope.optString("error"),
                envelope.optBoolean("ok", false));

        Object value = envelope.opt("value");
        return value == JSONObject.NULL ? null : value;
    }

    private static WebView findWebView(View view) {
        if (view instanceof WebView) {
            return (WebView) view;
        }

        if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup) view;
            for (int index = 0; index < group.getChildCount(); index++) {
                WebView result = findWebView(group.getChildAt(index));
                if (result != null) {
                    return result;
                }
            }
        }

        return null;
    }
}
