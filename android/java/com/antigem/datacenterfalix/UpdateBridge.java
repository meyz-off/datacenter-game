package com.antigem.datacenterfalix;

import android.webkit.JavascriptInterface;

// Pont limité à trois méthodes, appelé depuis js/update.js.
public class UpdateBridge {
    private final MainActivity activity;

    public UpdateBridge(MainActivity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public String version() {
        return activity.appVersion();
    }

    @JavascriptInterface
    public String check() {
        return activity.getManifestJson();
    }

    @JavascriptInterface
    public void install(String manifestJson) {
        activity.onInstallRequested(manifestJson);
    }
}
