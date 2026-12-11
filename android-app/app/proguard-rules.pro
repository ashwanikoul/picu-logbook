# Preserve JavaScript Bridge methods for Release R8/ProGuard builds
-keepclassmembers class com.piculogbook.app.MainActivity$AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes *Annotation*
