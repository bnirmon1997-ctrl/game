package com.habibovssanad.game;

import android.content.Intent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;
import java.util.Set;

@CapacitorPlugin(name = "NativeTTS")
public class NativeTtsPlugin extends Plugin {
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private String ttsStatus = "loading";

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), status -> {
            if (status == TextToSpeech.SUCCESS) {
                Locale[] candidates = new Locale[] {
                    new Locale("ar", "MA"),
                    new Locale("ar", "SA"),
                    new Locale("ar", "EG"),
                    new Locale("ar")
                };
                for (Locale loc : candidates) {
                    int res = tts.setLanguage(loc);
                    if (res != TextToSpeech.LANG_MISSING_DATA && res != TextToSpeech.LANG_NOT_SUPPORTED) {
                        ttsReady = true;
                        ttsStatus = "ok";
                        break;
                    }
                }
                if (!ttsReady) {
                    try {
                        Set<Voice> voices = tts.getVoices();
                        if (voices != null) {
                            for (Voice v : voices) {
                                if (v.getLocale() != null && "ar".equalsIgnoreCase(v.getLocale().getLanguage())) {
                                    tts.setVoice(v);
                                    ttsReady = true;
                                    ttsStatus = "ok";
                                    break;
                                }
                            }
                        }
                    } catch (Exception ignored) {
                    }
                }
                if (!ttsReady) {
                    ttsStatus = "no_arabic_voice";
                }
            } else {
                ttsStatus = "init_failed";
            }
        });
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        float pitch = call.getFloat("pitch", 1.0f);
        float rate = call.getFloat("rate", 1.0f);
        if (ttsReady && tts != null && text != null && !text.isEmpty()) {
            getActivity().runOnUiThread(() -> {
                tts.setPitch(pitch);
                tts.setSpeechRate(rate);
                tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "habibo_tts_" + System.currentTimeMillis());
            });
        }
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (tts != null) {
            getActivity().runOnUiThread(() -> tts.stop());
        }
        call.resolve();
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("status", ttsStatus);
        ret.put("ready", ttsReady);
        call.resolve(ret);
    }

    @PluginMethod
    public void openTtsSettings(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                Intent intent = new Intent("com.android.settings.TTS_SETTINGS");
                intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
            } catch (Exception ignored) {
            }
        });
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
        super.handleOnDestroy();
    }
}
