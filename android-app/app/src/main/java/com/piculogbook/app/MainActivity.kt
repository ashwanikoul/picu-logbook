package com.piculogbook.app

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.DocumentsContract
import android.provider.OpenableColumns
import android.util.Base64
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
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.File
import java.nio.charset.StandardCharsets
import java.security.SecureRandom

class MainActivity : AppCompatActivity() {

    companion object {
        private const val PREFS_SYNC = "picu_sync_prefs"
        private const val KEY_LINKED_URI = "linked_uri"
        private const val KEY_LINKED_NAME = "linked_name"
        private const val KEY_LINKED_PROVIDER = "linked_provider"

        private const val PREFS_OAUTH = "picu_oauth_prefs"
        private const val KEY_ACCESS_TOKEN = "access_token"
        private const val KEY_TOKEN_EXPIRY = "token_expiry"
        private const val KEY_PENDING_STATE = "pending_state"

        private const val PKG_GOOGLE_DRIVE = "com.google.android.apps.docs"
        private const val DRIVE_ROOT_URI = "content://com.google.android.apps.docs.storage/root"
        private const val OAUTH_SCHEME = "com.piculogbook.app"
        private const val OAUTH_HOST = "oauth-callback"
    }

    private lateinit var rootView: FrameLayout
    private lateinit var webView: WebView
    private var printWebView: WebView? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
    private var pendingSaveContent: String? = null

    private var pendingLinkRequestId: String? = null
    private var pendingLinkContent: String? = null

    private var pendingShareRequestId: String? = null
    private var pendingShareFileName: String? = null
    private var pendingShareDirectDrive: Boolean = false

    private var pendingOAuthRequestId: String? = null
    private var oauthLaunched: Boolean = false

    private val syncPrefs by lazy {
        getSharedPreferences(PREFS_SYNC, Context.MODE_PRIVATE)
    }

    private val oauthPrefs by lazy {
        getSharedPreferences(PREFS_OAUTH, Context.MODE_PRIVATE)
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
                        Toast.makeText(this, "Saved successfully", Toast.LENGTH_SHORT).show()
                    }
                } catch (e: Exception) {
                    runOnUiThread {
                        Toast.makeText(this, "Save failed: ${e.localizedMessage}", Toast.LENGTH_LONG).show()
                    }
                }
            }.start()
        }
    }

    private val linkSyncFileLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val reqId = pendingLinkRequestId
        val content = pendingLinkContent
        pendingLinkRequestId = null
        pendingLinkContent = null
        if (reqId == null) return@registerForActivityResult

        val uri = result.data?.data
        if (result.resultCode != RESULT_OK || uri == null || content == null) {
            emitSyncCallback(reqId, JSONObject().apply {
                put("ok", false)
                put("cancelled", true)
            })
            return@registerForActivityResult
        }

        Thread {
            try {
                val prevUriStr = syncPrefs.getString(KEY_LINKED_URI, null)
                if (!prevUriStr.isNullOrBlank() && prevUriStr != uri.toString()) {
                    try {
                        contentResolver.releasePersistableUriPermission(
                            Uri.parse(prevUriStr),
                            Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                        )
                    } catch (_: Exception) {
                    }
                }

                var persisted = false
                try {
                    contentResolver.takePersistableUriPermission(
                        uri,
                        Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                    )
                    persisted = true
                } catch (_: Exception) {
                    try {
                        contentResolver.takePersistableUriPermission(
                            uri,
                            Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                        )
                        persisted = true
                    } catch (_: Exception) {
                        persisted = false
                    }
                }

                writeTextToUri(uri, content)

                val displayName = queryDisplayName(uri)
                val provider = detectProvider(uri)

                if (persisted) {
                    syncPrefs.edit()
                        .putString(KEY_LINKED_URI, uri.toString())
                        .putString(KEY_LINKED_NAME, displayName)
                        .putString(KEY_LINKED_PROVIDER, provider)
                        .apply()
                }

                emitSyncCallback(reqId, JSONObject().apply {
                    put("ok", true)
                    put("persisted", persisted)
                    put("displayName", displayName)
                    put("provider", provider)
                })
            } catch (e: Exception) {
                emitSyncCallback(reqId, JSONObject().apply {
                    put("ok", false)
                    put("error", e.localizedMessage ?: "Failed to save sync file")
                })
            }
        }.start()
    }

    private val shareDriveLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val reqId = pendingShareRequestId
        val fileName = pendingShareFileName ?: "PICU-Logbook-Backup.json"
        val directDrive = pendingShareDirectDrive
        pendingShareRequestId = null
        pendingShareFileName = null
        pendingShareDirectDrive = false
        if (reqId == null) return@registerForActivityResult

        emitSyncCallback(reqId, JSONObject().apply {
            put("ok", true)
            put("directDrive", directDrive)
            put("confirmed", result.resultCode == RESULT_OK)
            put("fileName", fileName)
        })
    }

    private fun writeTextToUri(uri: Uri, content: String) {
        val bytes = content.toByteArray(StandardCharsets.UTF_8)
        val out = try {
            contentResolver.openOutputStream(uri, "wt")
        } catch (_: Exception) {
            contentResolver.openOutputStream(uri)
        } ?: throw IllegalStateException("Could not open output stream for selected file")
        out.use { stream ->
            stream.write(bytes)
            stream.flush()
        }
    }

    private fun detectProvider(uri: Uri): String {
        val auth = (uri.authority ?: "").lowercase()
        return when {
            auth.contains("docs.storage") || auth.contains("google") -> "google_drive"
            auth.contains("downloads") || auth.contains("externalstorage") || auth.contains("media") -> "device"
            else -> "cloud"
        }
    }

    private fun queryDisplayName(uri: Uri): String {
        try {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (idx >= 0) {
                        val name = cursor.getString(idx)
                        if (!name.isNullOrBlank()) return name
                    }
                }
            }
        } catch (_: Exception) {
        }
        return uri.lastPathSegment?.substringAfterLast('/')?.ifBlank { null } ?: "PICU-Logbook-Sync.json"
    }

    private fun isGoogleDriveAppInstalled(): Boolean {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                packageManager.getPackageInfo(
                    PKG_GOOGLE_DRIVE,
                    android.content.pm.PackageManager.PackageInfoFlags.of(0)
                )
            } else {
                @Suppress("DEPRECATION")
                packageManager.getPackageInfo(PKG_GOOGLE_DRIVE, 0)
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun getActiveLinkedUri(): Uri? {
        val uriStr = syncPrefs.getString(KEY_LINKED_URI, null) ?: return null
        val uri = try {
            Uri.parse(uriStr)
        } catch (_: Exception) {
            return null
        }
        val hasPerm = contentResolver.persistedUriPermissions.any {
            it.uri == uri && it.isWritePermission
        }
        if (!hasPerm) {
            syncPrefs.edit().clear().apply()
            return null
        }
        return uri
    }

    private fun clearLinkedSyncInternal() {
        val uriStr = syncPrefs.getString(KEY_LINKED_URI, null)
        if (!uriStr.isNullOrBlank()) {
            try {
                contentResolver.releasePersistableUriPermission(
                    Uri.parse(uriStr),
                    Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                )
            } catch (_: Exception) {
            }
        }
        syncPrefs.edit().clear().apply()
    }

    private fun parseFragmentParams(fragment: String?): Map<String, String> {
        if (fragment.isNullOrBlank()) return emptyMap()
        val map = mutableMapOf<String, String>()
        for (pair in fragment.split("&")) {
            val eq = pair.indexOf('=')
            if (eq > 0) {
                val k = Uri.decode(pair.substring(0, eq))
                val v = Uri.decode(pair.substring(eq + 1))
                map[k] = v
            }
        }
        return map
    }

    private fun isOAuthCallbackIntent(intent: Intent?): Boolean {
        val data = intent?.data ?: return false
        return data.scheme == OAUTH_SCHEME && data.host == OAUTH_HOST
    }

    private fun handleOAuthCallbackUri(uri: Uri) {
        val reqId = pendingOAuthRequestId
        pendingOAuthRequestId = null
        oauthLaunched = false

        val frag = parseFragmentParams(uri.fragment)
        fun param(key: String): String? = uri.getQueryParameter(key) ?: frag[key]

        val expectedState = oauthPrefs.getString(KEY_PENDING_STATE, null)
        oauthPrefs.edit().remove(KEY_PENDING_STATE).apply()

        val error = param("error")
        val errorDesc = param("error_description")
        val accessToken = param("access_token")
        val expiresIn = param("expires_in")?.toLongOrNull() ?: 3600L
        val returnedState = param("state")

        if (!error.isNullOrBlank()) {
            val payload = JSONObject().apply {
                put("ok", false)
                put("cancelled", error == "access_denied")
                put("error", errorDesc ?: error)
            }
            if (reqId != null) emitSyncCallback(reqId, payload)
            return
        }

        if (!expectedState.isNullOrBlank() && returnedState != expectedState) {
            val payload = JSONObject().apply {
                put("ok", false)
                put("error", "OAuth security state mismatch. Please try signing in again.")
            }
            if (reqId != null) emitSyncCallback(reqId, payload)
            return
        }

        if (accessToken.isNullOrBlank()) {
            val payload = JSONObject().apply {
                put("ok", false)
                put("cancelled", true)
                put("error", "No access token returned by Google.")
            }
            if (reqId != null) emitSyncCallback(reqId, payload)
            return
        }

        val expiresAt = System.currentTimeMillis() + expiresIn * 1000L
        oauthPrefs.edit()
            .putString(KEY_ACCESS_TOKEN, accessToken)
            .putLong(KEY_TOKEN_EXPIRY, expiresAt)
            .apply()

        if (reqId != null) {
            emitSyncCallback(reqId, JSONObject().apply {
                put("ok", true)
                put("accessToken", accessToken)
                put("expiresIn", expiresIn)
                put("expiresAt", expiresAt)
            })
        } else {
            // Activity was recreated during browser login; notify JS directly
            runOnUiThread {
                val payload = JSONObject().apply {
                    put("accessToken", accessToken)
                    put("expiresIn", expiresIn)
                    put("expiresAt", expiresAt)
                }
                webView.evaluateJavascript(
                    "window.__picuAndroidOAuthRestored && window.__picuAndroidOAuthRestored($payload);",
                    null
                )
            }
        }
    }

    private fun emitSyncCallback(requestId: String, payload: JSONObject) {
        runOnUiThread {
            val js = "window.__picuAndroidSyncCallback && window.__picuAndroidSyncCallback(${JSONObject.quote(requestId)}, $payload);"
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
            setBackgroundColor(Color.TRANSPARENT)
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
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && isGoogleDriveAppInstalled()) {
                        putExtra(DocumentsContract.EXTRA_INITIAL_URI, Uri.parse(DRIVE_ROOT_URI))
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

        // If launched directly from OAuth redirect after process death, store token before loading WebView
        if (isOAuthCallbackIntent(intent)) {
            intent.data?.let { handleOAuthCallbackUri(it) }
        }

        loadAppUrl(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (isOAuthCallbackIntent(intent)) {
            intent.data?.let { handleOAuthCallbackUri(it) }
            return
        }
        loadAppUrl(intent)
    }

    override fun onResume() {
        super.onResume()
        // If user returned from browser without completing Google Sign-In, cancel cleanly
        if (oauthLaunched && pendingOAuthRequestId != null) {
            val pendingId = pendingOAuthRequestId
            mainHandler.postDelayed({
                if (oauthLaunched && pendingOAuthRequestId == pendingId && pendingId != null) {
                    oauthLaunched = false
                    pendingOAuthRequestId = null
                    oauthPrefs.edit().remove(KEY_PENDING_STATE).apply()
                    emitSyncCallback(pendingId, JSONObject().apply {
                        put("ok", false)
                        put("cancelled", true)
                    })
                }
            }, 450L)
        }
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
        fun startGoogleOAuth(requestId: String, clientId: String, redirectUri: String, scopes: String) {
            runOnUiThread {
                val trimmedId = clientId.trim()
                if (trimmedId.isBlank()) {
                    emitSyncCallback(requestId, JSONObject().apply {
                        put("ok", false)
                        put("error", "Please enter your Google OAuth Web Client ID first.")
                    })
                    return@runOnUiThread
                }

                val stateBytes = ByteArray(18)
                SecureRandom().nextBytes(stateBytes)
                val stateToken = Base64.encodeToString(
                    stateBytes,
                    Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP
                )
                oauthPrefs.edit().putString(KEY_PENDING_STATE, stateToken).apply()

                val authUri = Uri.parse("https://accounts.google.com/o/oauth2/v2/auth")
                    .buildUpon()
                    .appendQueryParameter("client_id", trimmedId)
                    .appendQueryParameter("redirect_uri", redirectUri)
                    .appendQueryParameter("response_type", "token")
                    .appendQueryParameter("scope", scopes)
                    .appendQueryParameter("include_granted_scopes", "true")
                    .appendQueryParameter("state", stateToken)
                    .appendQueryParameter("prompt", "select_account")
                    .build()

                pendingOAuthRequestId = requestId
                oauthLaunched = true

                try {
                    val intent = Intent(Intent.ACTION_VIEW, authUri).apply {
                        addCategory(Intent.CATEGORY_BROWSABLE)
                    }
                    startActivity(intent)
                } catch (e: Exception) {
                    pendingOAuthRequestId = null
                    oauthLaunched = false
                    oauthPrefs.edit().remove(KEY_PENDING_STATE).apply()
                    emitSyncCallback(requestId, JSONObject().apply {
                        put("ok", false)
                        put("error", "No web browser found to complete Google sign-in.")
                    })
                }
            }
        }

        @JavascriptInterface
        fun getStoredGoogleToken(): String {
            val token = oauthPrefs.getString(KEY_ACCESS_TOKEN, null)
            val expiry = oauthPrefs.getLong(KEY_TOKEN_EXPIRY, 0L)
            val valid = !token.isNullOrBlank() && System.currentTimeMillis() < expiry - 30_000L
            return JSONObject().apply {
                put("valid", valid)
                put("accessToken", if (valid) token else "")
                put("expiresAt", if (valid) expiry else 0L)
            }.toString()
        }

        @JavascriptInterface
        fun clearStoredGoogleToken(): String {
            oauthPrefs.edit().clear().apply()
            return JSONObject().apply { put("ok", true) }.toString()
        }

        @JavascriptInterface
        fun getBackupStatus(): String {
            val uri = getActiveLinkedUri()
            return JSONObject().apply {
                put("linked", uri != null)
                put("displayName", if (uri != null) (syncPrefs.getString(KEY_LINKED_NAME, null) ?: queryDisplayName(uri)) else "")
                put("provider", if (uri != null) (syncPrefs.getString(KEY_LINKED_PROVIDER, null) ?: detectProvider(uri)) else "")
                put("hasGoogleDriveApp", isGoogleDriveAppInstalled())
                put("supportsDirectOAuth", true)
            }.toString()
        }

        @JavascriptInterface
        fun shareToGoogleDrive(requestId: String, filename: String, content: String) {
            runOnUiThread {
                try {
                    val safeName = filename.replace(Regex("[^a-zA-Z0-9._-]"), "_").ifBlank { "PICU-Logbook-Backup.json" }
                    val dir = File(cacheDir, "backups").apply { mkdirs() }
                    dir.listFiles()?.forEach { old ->
                        if (System.currentTimeMillis() - old.lastModified() > 24 * 60 * 60 * 1000L) {
                            old.delete()
                        }
                    }
                    val outFile = File(dir, safeName)
                    outFile.writeText(content, StandardCharsets.UTF_8)

                    val contentUri = FileProvider.getUriForFile(
                        this@MainActivity,
                        "${BuildConfig.APPLICATION_ID}.fileprovider",
                        outFile
                    )

                    val hasDrive = isGoogleDriveAppInstalled()
                    val sendIntent = Intent(Intent.ACTION_SEND).apply {
                        type = "application/json"
                        putExtra(Intent.EXTRA_STREAM, contentUri)
                        putExtra(Intent.EXTRA_SUBJECT, safeName)
                        putExtra(Intent.EXTRA_TITLE, safeName)
                        clipData = ClipData.newRawUri("PICU Logbook Backup", contentUri)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        if (hasDrive) {
                            setPackage(PKG_GOOGLE_DRIVE)
                        }
                    }

                    pendingShareRequestId = requestId
                    pendingShareFileName = safeName
                    pendingShareDirectDrive = hasDrive

                    val launchIntent = if (hasDrive && sendIntent.resolveActivity(packageManager) != null) {
                        sendIntent
                    } else {
                        pendingShareDirectDrive = false
                        sendIntent.setPackage(null)
                        Intent.createChooser(sendIntent, "Save PICU Logbook Backup")
                    }
                    shareDriveLauncher.launch(launchIntent)
                } catch (e: Exception) {
                    pendingShareRequestId = null
                    emitSyncCallback(requestId, JSONObject().apply {
                        put("ok", false)
                        put("error", e.localizedMessage ?: "Unable to share backup")
                    })
                }
            }
        }

        @JavascriptInterface
        fun linkSyncFile(requestId: String, suggestedName: String, initialContent: String) {
            runOnUiThread {
                pendingLinkRequestId = requestId
                pendingLinkContent = initialContent
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "application/json"
                    putExtra(Intent.EXTRA_TITLE, suggestedName.ifBlank { "PICU-Logbook-Sync.json" })
                    addFlags(
                        Intent.FLAG_GRANT_READ_URI_PERMISSION or
                            Intent.FLAG_GRANT_WRITE_URI_PERMISSION or
                            Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
                    )
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && isGoogleDriveAppInstalled()) {
                        putExtra(DocumentsContract.EXTRA_INITIAL_URI, Uri.parse(DRIVE_ROOT_URI))
                    }
                }
                try {
                    linkSyncFileLauncher.launch(intent)
                } catch (e: Exception) {
                    pendingLinkRequestId = null
                    pendingLinkContent = null
                    emitSyncCallback(requestId, JSONObject().apply {
                        put("ok", false)
                        put("error", e.localizedMessage ?: "Unable to open file picker")
                    })
                }
            }
        }

        @JavascriptInterface
        fun readLinkedFile(requestId: String) {
            Thread {
                val uri = getActiveLinkedUri()
                if (uri == null) {
                    emitSyncCallback(requestId, JSONObject().apply {
                        put("ok", false)
                        put("permissionLost", true)
                        put("error", "No linked sync file.")
                    })
                    return@Thread
                }
                try {
                    val text = contentResolver.openInputStream(uri)?.use { stream ->
                        stream.bufferedReader(StandardCharsets.UTF_8).readText()
                    } ?: ""
                    emitSyncCallback(requestId, JSONObject().apply {
                        put("ok", true)
                        put("content", text)
                        put("displayName", syncPrefs.getString(KEY_LINKED_NAME, null) ?: queryDisplayName(uri))
                        put("provider", syncPrefs.getString(KEY_LINKED_PROVIDER, null) ?: detectProvider(uri))
                    })
                } catch (e: SecurityException) {
                    clearLinkedSyncInternal()
                    emitSyncCallback(requestId, JSONObject().apply {
                        put("ok", false)
                        put("permissionLost", true)
                        put("error", "Sync file permission expired. Please link the file again.")
                    })
                } catch (e: Exception) {
                    emitSyncCallback(requestId, JSONObject().apply {
                        put("ok", false)
                        put("error", e.localizedMessage ?: "Unable to read linked sync file")
                    })
                }
            }.start()
        }

        @JavascriptInterface
        fun writeLinkedFile(requestId: String, content: String) {
            Thread {
                val uri = getActiveLinkedUri()
                if (uri == null) {
                    emitSyncCallback(requestId, JSONObject().apply {
                        put("ok", false)
                        put("permissionLost", true)
                        put("error", "No linked sync file.")
                    })
                    return@Thread
                }
                try {
                    writeTextToUri(uri, content)
                    emitSyncCallback(requestId, JSONObject().apply {
                        put("ok", true)
                        put("displayName", syncPrefs.getString(KEY_LINKED_NAME, null) ?: queryDisplayName(uri))
                        put("provider", syncPrefs.getString(KEY_LINKED_PROVIDER, null) ?: detectProvider(uri))
                    })
                } catch (e: SecurityException) {
                    clearLinkedSyncInternal()
                    emitSyncCallback(requestId, JSONObject().apply {
                        put("ok", false)
                        put("permissionLost", true)
                        put("error", "Sync file permission expired. Please link the file again.")
                    })
                } catch (e: Exception) {
                    emitSyncCallback(requestId, JSONObject().apply {
                        put("ok", false)
                        put("error", e.localizedMessage ?: "Unable to write to linked sync file")
                    })
                }
            }.start()
        }

        @JavascriptInterface
        fun unlinkSyncFile(): String {
            clearLinkedSyncInternal()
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

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
