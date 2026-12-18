package com.piculogbook.app

import android.accounts.Account
import android.accounts.AccountManager
import android.annotation.SuppressLint
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.print.PrintAttributes
import android.print.PrintManager
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import com.google.android.gms.auth.GoogleAuthUtil
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.AccountPicker
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Scope
import org.json.JSONObject
import java.nio.charset.StandardCharsets
import java.security.MessageDigest

class MainActivity : AppCompatActivity() {

    companion object {
        private const val TAG = "PICUSync"
        private const val PREFS_OAUTH = "picu_google_auth_prefs"
        private const val KEY_GOOGLE_EMAIL = "google_email"
        private const val KEY_ACCESS_TOKEN = "access_token"
        private const val KEY_TOKEN_EXPIRY = "token_expiry"

        private const val PREFS_UI = "picu_ui_prefs"
        private const val KEY_PENDING_ICON = "pending_icon_theme"
        private const val KEY_ACTIVE_ICON = "active_icon_theme"

        private val ICON_ALIASES = linkedMapOf(
            "teal" to "com.piculogbook.app.LauncherTeal",
            "ocean" to "com.piculogbook.app.LauncherOcean",
            "indigo" to "com.piculogbook.app.LauncherIndigo",
            "emerald" to "com.piculogbook.app.LauncherEmerald",
            "rose" to "com.piculogbook.app.LauncherRose",
            "amber" to "com.piculogbook.app.LauncherAmber",
            "slate" to "com.piculogbook.app.LauncherSlate",
            "material" to "com.piculogbook.app.LauncherMaterial"
        )

        private val DRIVE_SCOPES = listOf(
            Scope("https://www.googleapis.com/auth/drive.file"),
            Scope("https://www.googleapis.com/auth/userinfo.email"),
            Scope("https://www.googleapis.com/auth/userinfo.profile")
        )
    }

    private lateinit var rootView: FrameLayout
    private lateinit var webView: WebView
    private var printWebView: WebView? = null

    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
    private var pendingSaveContent: String? = null

    private var pendingAuthRequestId: String? = null
    private var pendingAuthEmail: String? = null
    private var consentLaunchedAtMs: Long = 0L

    private val authPrefs by lazy {
        getSharedPreferences(PREFS_OAUTH, Context.MODE_PRIVATE)
    }

    private val uiPrefs by lazy {
        getSharedPreferences(PREFS_UI, Context.MODE_PRIVATE)
    }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = fileChooserCallback
        fileChooserCallback = null
        if (callback == null) return@registerForActivityResult

        val data = result.data
        if (result.resultCode != RESULT_OK || data == null) {
            callback.onReceiveValue(null)
            return@registerForActivityResult
        }

        val clipData = data.clipData
        if (clipData != null && clipData.itemCount > 0) {
            val uris = Array(clipData.itemCount) { i -> clipData.getItemAt(i).uri }
            callback.onReceiveValue(uris)
        } else if (data.data != null) {
            callback.onReceiveValue(arrayOf(data.data!!))
        } else {
            callback.onReceiveValue(null)
        }
    }

    private val createDocumentLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val content = pendingSaveContent
        pendingSaveContent = null
        val uri = result.data?.data
        if (result.resultCode == RESULT_OK && uri != null && content != null) {
            Thread {
                try {
                    writeTextToUri(uri, content)
                    runOnUiThread {
                        Toast.makeText(this, "Saved backup successfully", Toast.LENGTH_SHORT).show()
                    }
                } catch (e: Exception) {
                    runOnUiThread {
                        Toast.makeText(this, "Save failed: ${e.localizedMessage}", Toast.LENGTH_LONG).show()
                    }
                }
            }.start()
        }
    }

    // Step 1 of WhatsApp-style Google Backup: pick active Google account on this device
    private val accountPickerLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val reqId = pendingAuthRequestId ?: return@registerForActivityResult
        val pickedEmail = result.data?.getStringExtra(AccountManager.KEY_ACCOUNT_NAME)
        Log.i(TAG, "accountPickerLauncher resultCode=${result.resultCode}, pickedEmail=${!pickedEmail.isNullOrBlank()}")
        if (result.resultCode != RESULT_OK || pickedEmail.isNullOrBlank()) {
            pendingAuthRequestId = null
            pendingAuthEmail = null
            emitSyncCallback(reqId, JSONObject().apply {
                put("ok", false)
                put("cancelled", true)
            })
            return@registerForActivityResult
        }
        pendingAuthEmail = pickedEmail
        requestDriveAuthorization(reqId, pickedEmail, interactive = true)
    }

    // Step 2 of WhatsApp-style Google Backup: 1-click Google Drive permission consent dialog
    private val authConsentLauncher = registerForActivityResult(
        ActivityResultContracts.StartIntentSenderForResult()
    ) { result ->
        val reqId = pendingAuthRequestId
        val email = pendingAuthEmail
        val elapsedMs = System.currentTimeMillis() - consentLaunchedAtMs
        pendingAuthRequestId = null
        pendingAuthEmail = null
        if (reqId == null) return@registerForActivityResult

        Log.i(TAG, "authConsentLauncher resultCode=${result.resultCode}, hasData=${result.data != null}, elapsedMs=$elapsedMs")

        // Always inspect result.data first—even on RESULT_CANCELED, Play Services may include an ApiException Status
        if (result.data != null) {
            try {
                val authResult = Identity.getAuthorizationClient(this)
                    .getAuthorizationResultFromIntent(result.data)
                val token = authResult.accessToken
                if (result.resultCode == RESULT_OK && !token.isNullOrBlank()) {
                    val resolvedEmail = email?.ifBlank { null }
                        ?: authPrefs.getString(KEY_GOOGLE_EMAIL, "") ?: ""
                    val expiresAt = System.currentTimeMillis() + 55 * 60 * 1000L
                    authPrefs.edit()
                        .putString(KEY_GOOGLE_EMAIL, resolvedEmail)
                        .putString(KEY_ACCESS_TOKEN, token)
                        .putLong(KEY_TOKEN_EXPIRY, expiresAt)
                        .apply()
                    Log.i(TAG, "Google Drive authorization succeeded")
                    emitSyncCallback(reqId, JSONObject().apply {
                        put("ok", true)
                        put("email", resolvedEmail)
                        put("accessToken", token)
                        put("expiresAt", expiresAt)
                    })
                    return@registerForActivityResult
                }
            } catch (e: Exception) {
                Log.w(TAG, "getAuthorizationResultFromIntent threw: ${e.javaClass.simpleName}: ${e.message}")
                emitAuthError(reqId, e)
                return@registerForActivityResult
            }
        }

        // If Google Play Services aborted almost instantaneously (<1200ms), it's a Play Services / OAuth registration block
        if (result.resultCode != RESULT_OK && elapsedMs < 1200L) {
            val sha1 = getAppSigningSha1()
            Log.w(TAG, "Google consent screen aborted immediately (${elapsedMs}ms) — likely missing Android OAuth Client ID for ${BuildConfig.APPLICATION_ID} / $sha1")
            emitSyncCallback(reqId, JSONObject().apply {
                put("ok", false)
                put("developerSetupRequired", true)
                put("statusCode", 10)
                put("packageName", BuildConfig.APPLICATION_ID)
                put("sha1", sha1)
                put(
                    "error",
                    "Google Play Services closed the permission dialog immediately (code 10). Register package ${BuildConfig.APPLICATION_ID} with SHA-1 $sha1 in Google Cloud Console."
                )
            })
            return@registerForActivityResult
        }

        emitSyncCallback(reqId, JSONObject().apply {
            put("ok", false)
            put("cancelled", true)
            put("error", "Google Drive permission was cancelled.")
        })
    }

    private fun requestDriveAuthorization(requestId: String, accountEmail: String?, interactive: Boolean) {
        val playStatus = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(this)
        Log.i(TAG, "requestDriveAuthorization interactive=$interactive hasAccount=${!accountEmail.isNullOrBlank()} playStatus=$playStatus")
        if (playStatus != ConnectionResult.SUCCESS) {
            pendingAuthRequestId = null
            pendingAuthEmail = null
            emitSyncCallback(requestId, JSONObject().apply {
                put("ok", false)
                put("error", "Google Play Services is unavailable on this device (status $playStatus).")
            })
            return
        }

        val builder = AuthorizationRequest.builder()
            .setRequestedScopes(DRIVE_SCOPES)
        if (!accountEmail.isNullOrBlank()) {
            builder.setAccount(Account(accountEmail, "com.google"))
        }

        Identity.getAuthorizationClient(this)
            .authorize(builder.build())
            .addOnSuccessListener { authResult ->
                Log.i(TAG, "authorize() succeeded: hasResolution=${authResult.hasResolution()}, hasToken=${!authResult.accessToken.isNullOrBlank()}")
                if (authResult.hasResolution()) {
                    if (!interactive) {
                        pendingAuthRequestId = null
                        pendingAuthEmail = null
                        emitSyncCallback(requestId, JSONObject().apply {
                            put("ok", false)
                            put("needsInteractive", true)
                            put("error", "Tap Google Drive to confirm account permission.")
                        })
                        return@addOnSuccessListener
                    }
                    val pendingIntent = authResult.pendingIntent
                    if (pendingIntent == null) {
                        pendingAuthRequestId = null
                        pendingAuthEmail = null
                        emitSyncCallback(requestId, JSONObject().apply {
                            put("ok", false)
                            put("error", "Google Play Services did not return a permission prompt.")
                        })
                        return@addOnSuccessListener
                    }
                    try {
                        pendingAuthRequestId = requestId
                        pendingAuthEmail = accountEmail
                        consentLaunchedAtMs = System.currentTimeMillis()
                        authConsentLauncher.launch(
                            IntentSenderRequest.Builder(pendingIntent.intentSender).build()
                        )
                    } catch (e: Exception) {
                        Log.e(TAG, "Failed launching authConsentLauncher", e)
                        pendingAuthRequestId = null
                        pendingAuthEmail = null
                        emitAuthError(requestId, e)
                    }
                } else {
                    val token = authResult.accessToken
                    pendingAuthRequestId = null
                    pendingAuthEmail = null
                    if (!token.isNullOrBlank()) {
                        val resolvedEmail = accountEmail?.ifBlank { null }
                            ?: authPrefs.getString(KEY_GOOGLE_EMAIL, "") ?: ""
                        val expiresAt = System.currentTimeMillis() + 55 * 60 * 1000L
                        authPrefs.edit()
                            .putString(KEY_GOOGLE_EMAIL, resolvedEmail)
                            .putString(KEY_ACCESS_TOKEN, token)
                            .putLong(KEY_TOKEN_EXPIRY, expiresAt)
                            .apply()
                        emitSyncCallback(requestId, JSONObject().apply {
                            put("ok", true)
                            put("email", resolvedEmail)
                            put("accessToken", token)
                            put("expiresAt", expiresAt)
                        })
                    } else {
                        emitSyncCallback(requestId, JSONObject().apply {
                            put("ok", false)
                            put("error", "Google Play Services returned an empty access token.")
                        })
                    }
                }
            }
            .addOnFailureListener { e ->
                Log.e(TAG, "authorize() failed: ${e.javaClass.simpleName}: ${e.message}", e)
                pendingAuthRequestId = null
                pendingAuthEmail = null
                emitAuthError(requestId, e)
            }
    }

    private fun emitAuthError(requestId: String, e: Exception) {
        val statusCode = if (e is ApiException) e.statusCode else -1
        val rawMsg = e.localizedMessage ?: e.message ?: "Google Account authorization failed"
        Log.e(TAG, "emitAuthError statusCode=$statusCode msg=$rawMsg")

        // Explicit user cancellation (12501 or Play Services "[16] Cancelled by user")
        val isExplicitUserCancel = statusCode == 12501 ||
            (statusCode == CommonStatusCodes.CANCELED &&
                (rawMsg.contains("Cancelled by user", ignoreCase = true) ||
                    rawMsg.contains("Canceled by user", ignoreCase = true)))
        if (isExplicitUserCancel) {
            emitSyncCallback(requestId, JSONObject().apply {
                put("ok", false)
                put("cancelled", true)
            })
            return
        }

        val sha1 = getAppSigningSha1()
        // Play Services returns 10 (DEVELOPER_ERROR), 8 (INTERNAL_ERROR), 28444, or non-user-cancel 16
        // when the Android OAuth Client ID (package + SHA-1) or OAuth Consent Screen is not registered in Google Cloud Console.
        val isConfigError = statusCode == CommonStatusCodes.DEVELOPER_ERROR ||
            statusCode == CommonStatusCodes.INTERNAL_ERROR ||
            statusCode == CommonStatusCodes.CANCELED ||
            statusCode == 28444 ||
            rawMsg.contains("not whitelisted", ignoreCase = true) ||
            rawMsg.contains("DEVELOPER_ERROR", ignoreCase = true) ||
            rawMsg.contains("unregistered", ignoreCase = true) ||
            rawMsg.contains("Developer console", ignoreCase = true) ||
            rawMsg.contains("28444")

        val payload = JSONObject().apply {
            put("ok", false)
            put("statusCode", statusCode)
            put("rawError", rawMsg)
            if (isConfigError) {
                put("developerSetupRequired", true)
                put("packageName", BuildConfig.APPLICATION_ID)
                put("sha1", sha1)
                put(
                    "error",
                    "Google Play Services rejected Drive auth (code $statusCode: $rawMsg). Register Android OAuth Client ID for ${BuildConfig.APPLICATION_ID} in Google Cloud Console."
                )
            } else if (statusCode == CommonStatusCodes.NETWORK_ERROR) {
                put("error", "Offline — your logs are saved safely on-device and will auto-sync when online.")
            } else {
                put("error", "Google Drive sync error (code $statusCode): $rawMsg")
            }
        }
        emitSyncCallback(requestId, payload)
    }

    private fun getAppSigningSha1(): String {
        return try {
            val signatures = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                val info = packageManager.getPackageInfo(
                    packageName,
                    PackageManager.GET_SIGNING_CERTIFICATES
                )
                val signingInfo = info.signingInfo
                if (signingInfo?.hasMultipleSigners() == true) {
                    signingInfo.apkContentsSigners
                } else {
                    signingInfo?.signingCertificateHistory
                }
            } else {
                @Suppress("DEPRECATION")
                packageManager.getPackageInfo(packageName, PackageManager.GET_SIGNATURES).signatures
            }
            val certBytes = signatures?.firstOrNull()?.toByteArray() ?: return ""
            val digest = MessageDigest.getInstance("SHA-1").digest(certBytes)
            digest.joinToString(":") { b -> String.format("%02X", b) }
        } catch (_: Exception) {
            ""
        }
    }

    private fun writeTextToUri(uri: Uri, content: String) {
        val bytes = content.toByteArray(StandardCharsets.UTF_8)
        val out = try {
            contentResolver.openOutputStream(uri, "wt")
        } catch (_: Exception) {
            contentResolver.openOutputStream(uri)
        } ?: throw IllegalStateException("Could not open output stream")
        out.use { stream ->
            stream.write(bytes)
            stream.flush()
        }
    }

    private fun emitSyncCallback(requestId: String, payload: JSONObject) {
        runOnUiThread {
            val js = "window.__picuAndroidSyncCallback && window.__picuAndroidSyncCallback(${JSONObject.quote(requestId)}, JSON.parse(${JSONObject.quote(payload.toString())}));"
            webView.evaluateJavascript(js, null)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.parseColor("#0F766E")),
            navigationBarStyle = SystemBarStyle.auto(
                Color.TRANSPARENT,
                Color.parseColor("#090E1A")
            )
        )
        super.onCreate(savedInstanceState)

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#0F766E"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        rootView = root

        webView = WebView(this).apply {
            overScrollMode = View.OVER_SCROLL_NEVER
            setBackgroundColor(Color.parseColor("#F1F5F9"))
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        root.addView(webView)
        setContentView(root)

        // Seamless edge-to-edge: consume system bar + display cutout insets here so WebView never double-pads
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            allowFileAccess = false
            allowContentAccess = true
            @Suppress("DEPRECATION")
            allowFileAccessFromFileURLs = false
            @Suppress("DEPRECATION")
            allowUniversalAccessFromFileURLs = false
            mediaPlaybackRequiresUserGesture = false
            builtInZoomControls = false
            displayZoomControls = false
            useWideViewPort = true
            loadWithOverviewMode = true
        }

        webView.addJavascriptInterface(AndroidBridge(), "AndroidBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val host = request.url.host ?: return false
                if (host == "appassets.androidplatform.net") {
                    return false
                }
                if (request.url.scheme == "https" || request.url.scheme == "http") {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, request.url))
                    } catch (_: Exception) {
                        Toast.makeText(this@MainActivity, "No browser available", Toast.LENGTH_SHORT).show()
                    }
                    return true
                }
                return true
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileChooserCallback?.onReceiveValue(null)
                fileChooserCallback = filePathCallback

                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                    val accept = fileChooserParams?.acceptTypes?.filter { it.isNotBlank() }
                    if (!accept.isNullOrEmpty() && accept.none { it == "*/*" }) {
                        val mimes = mutableListOf<String>()
                        for (a in accept) {
                            when {
                                a.contains("json") -> {
                                    mimes.add("application/json")
                                    mimes.add("application/octet-stream")
                                    mimes.add("text/plain")
                                }
                                a.contains("image") -> mimes.add("image/*")
                                a.contains("pdf") -> mimes.add("application/pdf")
                                a.contains("/") -> mimes.add(a)
                            }
                        }
                        if (mimes.isNotEmpty()) {
                            putExtra(Intent.EXTRA_MIME_TYPES, mimes.distinct().toTypedArray())
                        }
                    }
                    if (fileChooserParams?.mode == FileChooserParams.MODE_OPEN_MULTIPLE) {
                        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                    }
                }
                return try {
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: Exception) {
                    fileChooserCallback = null
                    false
                }
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){var m=document.querySelector('.modal-backdrop');if(m){document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));return 'closed';}return 'none';})()"
                ) { res ->
                    if (res != "\"closed\"") {
                        if (webView.canGoBack()) {
                            webView.goBack()
                        } else {
                            isEnabled = false
                            onBackPressedDispatcher.onBackPressed()
                        }
                    }
                }
            }
        })

        loadAppUrl(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        loadAppUrl(intent)
    }

    private fun loadAppUrl(intent: Intent?) {
        val quick = intent?.getStringExtra("quick_category")
        val baseUrl = "https://appassets.androidplatform.net/assets/www/index.html"
        val url = if (!quick.isNullOrBlank()) "$baseUrl?quick=${Uri.encode(quick)}" else baseUrl
        webView.loadUrl(url)
    }

    inner class AndroidBridge {

        @JavascriptInterface
        fun getMaterialColors(): String {
            val json = JSONObject()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                fun colorHex(resId: Int): String {
                    val c = ContextCompat.getColor(this@MainActivity, resId)
                    return String.format("#%06X", 0xFFFFFF and c)
                }
                json.put("supported", true)
                json.put("accent100", colorHex(android.R.color.system_accent1_100))
                json.put("accent200", colorHex(android.R.color.system_accent1_200))
                json.put("accent300", colorHex(android.R.color.system_accent1_300))
                json.put("accent400", colorHex(android.R.color.system_accent1_400))
                json.put("accent600", colorHex(android.R.color.system_accent1_600))
                json.put("accent700", colorHex(android.R.color.system_accent1_700))
                json.put("accent800", colorHex(android.R.color.system_accent1_800))
                json.put("accent900", colorHex(android.R.color.system_accent1_900))
                json.put("neutral900", colorHex(android.R.color.system_neutral1_900))
            } else {
                json.put("supported", false)
            }
            return json.toString()
        }

        @JavascriptInterface
        fun setStatusBarColor(hexColor: String, isDarkSurface: Boolean) {
            runOnUiThread {
                try {
                    val parsed = Color.parseColor(hexColor)
                    rootView.setBackgroundColor(parsed)
                    webView.setBackgroundColor(
                        if (isDarkSurface) Color.parseColor("#0B1120") else Color.parseColor("#F1F5F9")
                    )
                    enableEdgeToEdge(
                        statusBarStyle = SystemBarStyle.dark(parsed),
                        navigationBarStyle = if (isDarkSurface) {
                            SystemBarStyle.dark(Color.parseColor("#090E1A"))
                        } else {
                            SystemBarStyle.light(Color.parseColor("#FFFFFF"), Color.parseColor("#090E1A"))
                        }
                    )
                } catch (_: Exception) {
                }
            }
        }

        @JavascriptInterface
        fun setAppIconTheme(themeKey: String) {
            val normalized = themeKey.trim().lowercase().let {
                if (ICON_ALIASES.containsKey(it)) it else "teal"
            }
            uiPrefs.edit().putString(KEY_PENDING_ICON, normalized).apply()
        }

        @JavascriptInterface
        fun authorizeGoogleAccount(
            requestId: String,
            savedEmail: String,
            pickAccount: Boolean,
            interactive: Boolean
        ) {
            runOnUiThread {
                val targetEmail = savedEmail.trim().ifBlank {
                    authPrefs.getString(KEY_GOOGLE_EMAIL, "") ?: ""
                }
                Log.i(TAG, "authorizeGoogleAccount req=$requestId pick=$pickAccount interactive=$interactive hasTarget=${targetEmail.isNotBlank()}")

                if (pickAccount) {
                    pendingAuthRequestId = requestId
                    pendingAuthEmail = null
                    try {
                        val options = AccountPicker.AccountChooserOptions.Builder()
                            .setAllowableAccountsTypes(listOf("com.google"))
                            .setAlwaysShowAccountPicker(true)
                            .setTitleOverrideText("Choose Google Account for PICU Logbook Backup")
                            .build()
                        val intent = AccountPicker.newChooseAccountIntent(options)
                        accountPickerLauncher.launch(intent)
                    } catch (_: Exception) {
                        try {
                            val fallback = AccountManager.newChooseAccountIntent(
                                null,
                                null,
                                arrayOf("com.google"),
                                null,
                                null,
                                null,
                                null
                            )
                            accountPickerLauncher.launch(fallback)
                        } catch (e: Exception) {
                            pendingAuthRequestId = null
                            emitAuthError(requestId, e)
                        }
                    }
                    return@runOnUiThread
                }

                requestDriveAuthorization(requestId, targetEmail.ifBlank { null }, interactive)
            }
        }

        @JavascriptInterface
        fun getNativeGoogleAuthInfo(): String {
            val email = authPrefs.getString(KEY_GOOGLE_EMAIL, "") ?: ""
            val token = authPrefs.getString(KEY_ACCESS_TOKEN, "") ?: ""
            val expiry = authPrefs.getLong(KEY_TOKEN_EXPIRY, 0L)
            val tokenValid = token.isNotBlank() && System.currentTimeMillis() < expiry - 30_000L
            return JSONObject().apply {
                put("supported", true)
                put("email", email)
                put("tokenValid", tokenValid)
                put("accessToken", if (tokenValid) token else "")
                put("expiresAt", if (tokenValid) expiry else 0L)
                put("packageName", BuildConfig.APPLICATION_ID)
                put("sha1", getAppSigningSha1())
            }.toString()
        }

        @JavascriptInterface
        fun clearAndRefreshGoogleToken(
            requestId: String,
            staleToken: String,
            savedEmail: String,
            interactive: Boolean
        ) {
            runOnUiThread {
                val targetEmail = savedEmail.trim().ifBlank {
                    authPrefs.getString(KEY_GOOGLE_EMAIL, "") ?: ""
                }
                val tokenToClear = staleToken.trim().ifBlank {
                    authPrefs.getString(KEY_ACCESS_TOKEN, "") ?: ""
                }
                authPrefs.edit()
                    .remove(KEY_ACCESS_TOKEN)
                    .remove(KEY_TOKEN_EXPIRY)
                    .apply()

                Log.i(TAG, "clearAndRefreshGoogleToken req=$requestId hasTokenToClear=${tokenToClear.isNotBlank()} interactive=$interactive")

                if (tokenToClear.isNotBlank()) {
                    Thread {
                        try {
                            GoogleAuthUtil.clearToken(this@MainActivity, tokenToClear)
                            Log.i(TAG, "GoogleAuthUtil.clearToken succeeded")
                        } catch (e: Exception) {
                            Log.w(TAG, "GoogleAuthUtil.clearToken threw: ${e.message}")
                        }
                        runOnUiThread {
                            requestDriveAuthorization(requestId, targetEmail.ifBlank { null }, interactive)
                        }
                    }.start()
                    return@runOnUiThread
                }
                requestDriveAuthorization(requestId, targetEmail.ifBlank { null }, interactive)
            }
        }

        @JavascriptInterface
        fun disconnectNativeGoogle(): String {
            val existingToken = authPrefs.getString(KEY_ACCESS_TOKEN, "") ?: ""
            authPrefs.edit().clear().apply()
            if (existingToken.isNotBlank()) {
                Thread {
                    try {
                        GoogleAuthUtil.clearToken(this@MainActivity, existingToken)
                    } catch (_: Exception) {
                    }
                }.start()
            }
            return JSONObject().apply { put("ok", true) }.toString()
        }

        @JavascriptInterface
        fun saveFile(filename: String, mimeType: String, content: String) {
            runOnUiThread {
                pendingSaveContent = content
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = mimeType.ifBlank { "application/octet-stream" }
                    putExtra(Intent.EXTRA_TITLE, filename)
                }
                try {
                    createDocumentLauncher.launch(intent)
                } catch (e: Exception) {
                    pendingSaveContent = null
                    Toast.makeText(
                        this@MainActivity,
                        "Unable to open file picker: ${e.localizedMessage}",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        }

        @JavascriptInterface
        fun printHtml(html: String, jobName: String) {
            runOnUiThread {
                val pWebView = WebView(this@MainActivity)
                pWebView.webViewClient = object : WebViewClient() {
                    override fun onPageFinished(view: WebView, url: String) {
                        val printManager = getSystemService(Context.PRINT_SERVICE) as PrintManager
                        val adapter = view.createPrintDocumentAdapter(jobName.ifBlank { "PICU-Portfolio" })
                        printManager.print(
                            jobName.ifBlank { "PICU-Portfolio" },
                            adapter,
                            PrintAttributes.Builder().build()
                        )
                        printWebView = null
                    }
                }
                printWebView = pWebView
                pWebView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
            }
        }
    }

    private fun applyPendingAppIconIfNeeded() {
        val desired = uiPrefs.getString(KEY_PENDING_ICON, null) ?: return
        val targetClassName = ICON_ALIASES[desired] ?: return
        val current = uiPrefs.getString(KEY_ACTIVE_ICON, "teal") ?: "teal"
        if (desired == current) return

        try {
            val pm = packageManager
            // Enable the newly chosen launcher alias first so the app always has an active launcher entry
            pm.setComponentEnabledSetting(
                ComponentName(this, targetClassName),
                PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                PackageManager.DONT_KILL_APP
            )
            // Disable all other launcher aliases
            for ((key, className) in ICON_ALIASES) {
                if (key != desired) {
                    pm.setComponentEnabledSetting(
                        ComponentName(this, className),
                        PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                        PackageManager.DONT_KILL_APP
                    )
                }
            }
            uiPrefs.edit().putString(KEY_ACTIVE_ICON, desired).apply()
            Log.i(TAG, "Updated Android launcher icon theme to '$desired'")
        } catch (e: Exception) {
            Log.w(TAG, "Failed to update launcher icon theme to '$desired': ${e.message}")
        }
    }

    override fun onStop() {
        super.onStop()
        applyPendingAppIconIfNeeded()
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
