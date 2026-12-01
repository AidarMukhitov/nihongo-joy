package ru.nihongojoy.app;
import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.MediaRecorder;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.webkit.*;
import android.widget.FrameLayout;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;

/** Local assets only: no INTERNET permission, account or remote JavaScript. */
public class MainActivity extends Activity {
 private WebView web;
 private MediaRecorder recorder;
 private final Handler handler = new Handler(Looper.getMainLooper());
 private File recording;
 private String pendingExport;
 private AlertDialog confirmation;
 private JsResult pendingConfirmation;
 private boolean destroyed;
 private final Runnable recordingLimit = () -> stopRecording();
 private static final String HOST = "appassets.androidplatform.net";
 @Override public void onCreate(Bundle state) {
  super.onCreate(state);
  getWindow().setStatusBarColor(0xfff6f7f9);
  getWindow().setNavigationBarColor(0xfff6f7f9);
  getWindow().getDecorView().setSystemUiVisibility(0x00002000 | 0x00000010);
  recording = new File(getCacheDir(), "practice.m4a");
  recording.delete(); // A previous process may have been killed without onDestroy.
  FrameLayout root = new FrameLayout(this);
  root.setOnApplyWindowInsetsListener((v, i) -> { v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom()); return i.consumeSystemWindowInsets(); });
  web = new WebView(this);
  web.setBackgroundColor(0xfff6f7f9);
  web.getSettings().setJavaScriptEnabled(true);
  web.getSettings().setDomStorageEnabled(true);
  web.getSettings().setAllowFileAccess(false);
  web.getSettings().setAllowContentAccess(false);
  web.getSettings().setMediaPlaybackRequiresUserGesture(false);
  web.addJavascriptInterface(new LocalBridge(),"AndroidApp");
  web.setWebChromeClient(new WebChromeClient() {
   @Override public boolean onJsConfirm(WebView view,String url,String message,JsResult result) {
    finishConfirmation(false);
    if(destroyed || isFinishing()){result.cancel();return true;}
    pendingConfirmation=result;
    confirmation=new AlertDialog.Builder(MainActivity.this).setTitle("Nihongo Joy").setMessage(message)
     .setPositiveButton(android.R.string.ok,(dialog,which)->finishConfirmation(true))
     .setNegativeButton(android.R.string.cancel,(dialog,which)->finishConfirmation(false))
     .setOnCancelListener(dialog->finishConfirmation(false)).create();
    confirmation.show();
    return true;
   }
  });
  web.setWebViewClient(new WebViewClient() {
   @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r) { return true; }
   @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r) {
    Uri u=r.getUrl();
    try {
     if (!"https".equals(u.getScheme()) || !HOST.equals(u.getHost()) || !"GET".equals(r.getMethod())) return missing();
     String p=u.getPath();
     if (p==null || p.contains("..")) return missing();
     if ("/recording.m4a".equals(p)) return new WebResourceResponse("audio/mp4",null,new FileInputStream(recording));
     if ("/".equals(p)) p="/index.html";
     String mime=p.endsWith(".js")?"application/javascript":p.endsWith(".css")?"text/css":p.endsWith(".json")?"application/json":p.endsWith(".mp3")?"audio/mpeg":p.endsWith(".svg")?"image/svg+xml":"text/html";
     return new WebResourceResponse(mime,mime.startsWith("audio")?null:"UTF-8",getAssets().open(p.substring(1)));
    } catch(IOException e) { return missing(); }
   }
  });
  root.addView(web,new FrameLayout.LayoutParams(-1,-1));setContentView(root);
  web.loadUrl("https://"+HOST+"/index.html");
 }
 private WebResourceResponse missing() { return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,new ByteArrayInputStream(new byte[0])); }
 private void finishConfirmation(boolean accepted) {
  JsResult result=pendingConfirmation;pendingConfirmation=null;
  AlertDialog dialog=confirmation;confirmation=null;
  if(dialog!=null)dialog.dismiss();
  if(result!=null){if(accepted)result.confirm();else result.cancel();}
 }
 private void send(String method,String value) { if(!destroyed) web.evaluateJavascript("window."+method+"("+JSONObject.quote(value)+")",null); }
 private void startRecording() {
  if(recorder!=null) return;
  if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED) { requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},10);return; }
  try {
   recorder=new MediaRecorder();recorder.setAudioSource(MediaRecorder.AudioSource.MIC);
   recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
   recorder.setAudioSamplingRate(44100);recorder.setAudioEncodingBitRate(96000);recorder.setOutputFile(recording.getAbsolutePath());
   recorder.prepare();recorder.start();handler.postDelayed(recordingLimit,60000);send("nativeRecording","recording");
  } catch(Exception e) { releaseRecorder();send("nativeRecording","error"); }
 }
 private void releaseRecorder() { handler.removeCallbacks(recordingLimit);if(recorder!=null) { recorder.release();recorder=null; } }
 private void stopRecording() {
  if(recorder==null)return;boolean ok=true;
  try{recorder.stop();}catch(RuntimeException e){ok=false;}
  releaseRecorder();if(!ok)recording.delete();send("nativeRecording",ok?"ready":"short");
 }
 @Override public void onRequestPermissionsResult(int code,String[] p,int[] r) {super.onRequestPermissionsResult(code,p,r);if(code==10&&r.length>0&&r[0]==PackageManager.PERMISSION_GRANTED)startRecording();else if(code==10)send("nativeRecording","denied");}
 @Override protected void onPause(){stopRecording();super.onPause();}
 @Override public void onBackPressed(){web.evaluateJavascript("window.goBack && window.goBack()",null);}
 @Override protected void onDestroy(){destroyed=true;finishConfirmation(false);releaseRecorder();recording.delete();if(web!=null)web.destroy();super.onDestroy();}
 public class LocalBridge {
  @JavascriptInterface public void record(){runOnUiThread(()->startRecording());}
  @JavascriptInterface public void stop(){runOnUiThread(()->stopRecording());}
  @JavascriptInterface public void deleteRecording(){runOnUiThread(()->{stopRecording();recording.delete();send("nativeRecording","deleted");});}
  @JavascriptInterface public void close(){runOnUiThread(()->finish());}
  @JavascriptInterface public void exportProgress(String data){
   if(data.length()>2000000)return;
   runOnUiThread(()->{pendingExport=data;Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json");i.addCategory(Intent.CATEGORY_OPENABLE);i.putExtra(Intent.EXTRA_TITLE,"nihongo-joy-progress.json");startActivityForResult(i,20);});
  }
  @JavascriptInterface public void importProgress(){runOnUiThread(()->{Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("application/json");i.addCategory(Intent.CATEGORY_OPENABLE);startActivityForResult(i,21);});}
 }
 @Override protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);
  if(result!=RESULT_OK||data==null||data.getData()==null){pendingExport=null;return;}
  try{
   if(request==20&&pendingExport!=null){try(OutputStream out=getContentResolver().openOutputStream(data.getData())){out.write(pendingExport.getBytes(StandardCharsets.UTF_8));}pendingExport=null;send("notify","Резервная копия сохранена");}
   else if(request==21){try(InputStream in=getContentResolver().openInputStream(data.getData());ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] b=new byte[4096];int n;while((n=in.read(b))!=-1){out.write(b,0,n);if(out.size()>2000000)throw new IOException();}send("importNativeProgress",out.toString("UTF-8"));}}
  }catch(Exception e){pendingExport=null;send("notify","Не удалось прочитать или сохранить файл");}
 }
}
