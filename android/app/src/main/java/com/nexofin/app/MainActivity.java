package com.nexofin.app;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().addJavascriptInterface(new NexoFinAndroidBridge(), "NexoFinAndroid");
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = bridge != null ? bridge.getWebView() : null;
                if (webView == null) {
                    moveTaskToBack(true);
                    return;
                }
                webView.evaluateJavascript(
                    "window.__nexofinHandleBack ? window.__nexofinHandleBack() : false",
                    value -> {
                        if (!"true".equals(value)) {
                            moveTaskToBack(true);
                        }
                    }
                );
            }
        });
    }

    private class NexoFinAndroidBridge {
        @JavascriptInterface
        public void shareTextFile(String fileName, String mimeType, String content) {
            String safeName = sanitizeFileName(fileName);
            String safeMime = (mimeType == null || mimeType.trim().isEmpty())
                ? "text/plain"
                : mimeType.trim();
            String payload = content != null ? content : "";

            runOnUiThread(() -> {
                try {
                    File exportDir = new File(getCacheDir(), "exports");
                    if (!exportDir.exists() && !exportDir.mkdirs()) {
                        Toast.makeText(MainActivity.this, "Erro ao preparar arquivo de exportação.", Toast.LENGTH_SHORT).show();
                        return;
                    }
                    File outFile = new File(exportDir, safeName);
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        fos.write(payload.getBytes(StandardCharsets.UTF_8));
                        fos.flush();
                    }

                    Uri contentUri = FileProvider.getUriForFile(
                        MainActivity.this,
                        getPackageName() + ".fileprovider",
                        outFile
                    );

                    Intent shareIntent = new Intent(Intent.ACTION_SEND);
                    shareIntent.setType(safeMime);
                    shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                    shareIntent.putExtra(Intent.EXTRA_SUBJECT, safeName);
                    shareIntent.setClipData(ClipData.newRawUri(safeName, contentUri));
                    shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                    startActivity(Intent.createChooser(shareIntent, "Salvar ou compartilhar " + safeName));
                } catch (Exception ex) {
                    Toast.makeText(MainActivity.this, "Não foi possível compartilhar o arquivo.", Toast.LENGTH_SHORT).show();
                }
            });
        }

        private String sanitizeFileName(String raw) {
            if (raw == null) return "nexofin-export.txt";
            String cleaned = raw.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
            return cleaned.isEmpty() ? "nexofin-export.txt" : cleaned;
        }
    }
}
