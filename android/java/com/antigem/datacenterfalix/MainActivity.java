package com.antigem.datacenterfalix;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.Settings;
import android.util.Log;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private static final String TAG = "DCGUpdate";
    private static final String UPDATE_URL = "https://datacenter-game.falix.org/update.json";

    private WebView web;
    private DownloadManager downloads;
    private BroadcastReceiver downloadReceiver;
    private long pendingDownload = -1L;
    private String manifestJson = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportMultipleWindows(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setDatabaseEnabled(true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url != null && url.startsWith("file:///android_asset/")) {
                    return false;
                }
                if (isAllowedExternal(url)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                    } catch (Exception ignored) {
                    }
                }
                return true;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return shouldOverrideUrlLoading(view, request.getUrl().toString());
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.setBackgroundColor(0x101827);
        web.addJavascriptInterface(new UpdateBridge(this), "dcgUpdater");
        web.loadUrl("file:///android_asset/index.html");

        downloads = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
        downloadReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                onDownloadComplete(intent);
            }
        };
        IntentFilter filter = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(downloadReceiver, filter, Context.RECEIVER_EXPORTED);
        } else {
            registerReceiver(downloadReceiver, filter);
        }

        new Thread(new Runnable() {
            @Override
            public void run() {
                fetchUpdate();
            }
        }).start();
    }

    @Override
    protected void onDestroy() {
        if (downloadReceiver != null) {
            try { unregisterReceiver(downloadReceiver); } catch (Exception ignored) { }
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }

    public String appVersion() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "0.0.0";
        }
    }

    public String getManifestJson() {
        return manifestJson;
    }

    // Demande reçue depuis le bouton « Mettre à jour » de l'interface web.
    public void onInstallRequested(String json) {
        try {
            JSONObject data = new JSONObject(json);
            String latest = data.optString("latestVersion");
            JSONObject assets = data.optJSONObject("assets");
            String url = assets == null ? null : assets.optString("android");
            if (!isValidAssetUrl(url)) {
                toast("Lien de mise à jour invalide");
                return;
            }
            if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
                new AlertDialog.Builder(this)
                    .setTitle("Autorisation nécessaire")
                    .setMessage("Autorise l'installation d'applications inconnues pour DataCenter Game.")
                    .setPositiveButton("Paramètres", new android.content.DialogInterface.OnClickListener() {
                        @Override
                        public void onClick(android.content.DialogInterface d, int w) {
                            startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:" + getPackageName())));
                        }
                    })
                    .setNegativeButton("Annuler", null)
                    .show();
                return;
            }
            new AlertDialog.Builder(this)
                .setTitle("Mise à jour disponible")
                .setMessage("Installer DataCenter Game v" + latest + " ? Le paquet sera téléchargé puis l'installateur système s'ouvrira.")
                .setPositiveButton("Mettre à jour", new android.content.DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(android.content.DialogInterface d, int w) {
                        startDownload(url, latest);
                    }
                })
                .setNegativeButton("Plus tard", null)
                .show();
        } catch (Exception e) {
            Log.w(TAG, "install request failed", e);
            toast("Mise à jour impossible");
        }
    }

    private boolean isAllowedExternal(String raw) {
        try {
            Uri uri = Uri.parse(raw);
            if (!"https".equals(uri.getScheme())) return false;
            String host = uri.getHost();
            String path = uri.getPath();
            if ("datacenter-game.falix.org".equals(host)) return true;
            return "github.com".equals(host)
                && path != null
                && (path.equals("/meyz-off/datacenter-game") || path.startsWith("/meyz-off/datacenter-game/"));
        } catch (Exception e) {
            return false;
        }
    }

    private boolean isValidAssetUrl(String raw) {
        try {
            Uri u = Uri.parse(raw);
            String path = u.getPath();
            return "https".equals(u.getScheme())
                && "github.com".equals(u.getHost())
                && path != null
                && path.startsWith("/meyz-off/datacenter-game/releases/download/");
        } catch (Exception e) {
            return false;
        }
    }

    private void startDownload(String url, String latest) {
        DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
        req.setTitle("Mise à jour DataCenter Game");
        req.setDescription("Version " + latest);
        req.setMimeType("application/vnd.android.package-archive");
        req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,
            "DataCenterGame-" + latest + ".apk");
        req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
        req.allowScanningByMediaScanner();
        pendingDownload = downloads.enqueue(req);
        toast("Téléchargement de la v" + latest + " lancé");
    }

    private void onDownloadComplete(Intent intent) {
        long id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L);
        if (id != pendingDownload) return;
        pendingDownload = -1L;
        Cursor c = downloads.query(new DownloadManager.Query().setFilterById(id));
        try {
            if (c == null || !c.moveToFirst()) return;
            int status = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
            if (status == DownloadManager.STATUS_SUCCESSFUL) {
                String local = c.getString(c.getColumnIndexOrThrow(DownloadManager.COLUMN_LOCAL_URI));
                installApk(Uri.parse(local));
            } else {
                toast("Échec du téléchargement de la mise à jour");
            }
        } finally {
            if (c != null) c.close();
        }
    }

    private void installApk(Uri uri) {
        try {
            if ("file".equals(uri.getScheme())) {
                toast("APK téléchargé. Ouvrez-le depuis Téléchargements pour l’installer.");
                return;
            }
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception e) {
            Log.w(TAG, "install intent failed", e);
            toast("Impossible d'ouvrir l'installateur");
        }
    }

    private void fetchUpdate() {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(UPDATE_URL).openConnection();
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(8000);
            conn.setRequestMethod("GET");
            if (conn.getResponseCode() != 200) return;
            StringBuilder sb = new StringBuilder();
            BufferedReader br = new BufferedReader(
                new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8));
            String line;
            while ((line = br.readLine()) != null) sb.append(line);
            br.close();
            JSONObject data = new JSONObject(sb.toString());
            if (!data.has("latestVersion")) return;
            manifestJson = sb.toString();
            if (isNewer(data.optString("latestVersion"), appVersion())) {
                final String quoted = JSONObject.quote(manifestJson);
                web.post(new Runnable() {
                    @Override
                    public void run() {
                        web.evaluateJavascript(
                            "if (window.dcgOnUpdateInfo) window.dcgOnUpdateInfo(" + quoted + ");", null);
                    }
                });
            }
        } catch (Exception e) {
            Log.w(TAG, "update check failed", e);
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private boolean isNewer(String latest, String current) {
        String[] a = latest.replaceAll("^v", "").split("[.+-]");
        String[] b = current.replaceAll("^v", "").split("[.+-]");
        for (int i = 0; i < 3; i++) {
            int x = i < a.length ? parseInt(a[i]) : 0;
            int y = i < b.length ? parseInt(b[i]) : 0;
            if (x > y) return true;
            if (x < y) return false;
        }
        return false;
    }

    private int parseInt(String raw) {
        try { return Integer.parseInt(raw.trim()); } catch (Exception e) { return 0; }
    }

    private void toast(String message) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Toast.makeText(MainActivity.this, message, Toast.LENGTH_LONG).show();
            }
        });
    }
}
