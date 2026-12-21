package com.smartisland.app

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.BluetoothStatusCodes
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.ParcelUuid
import android.os.SystemClock
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/**
 * Phone side of the Meow Island TFT device: scanning, pairing (Android's own passkey dialog), connecting, automatic reconnecting and
 * pushing the step card + music data. Everything runs natively so it keeps working while the React Native app is in the background
 * (the process is kept alive by the existing island service / notification listener); the JS screen only displays state and sends commands.
 * Wi-Fi passwords pass through here once, straight into a frame: they are never stored or logged.
 */
@Suppress("DEPRECATION")
object DeviceLink {
    const val S_UNPAIRED = "unpaired"; const val S_PAIRING = "pairing"; const val S_CONNECTING = "connecting"; const val S_CONNECTED = "connected"
    const val S_RECONNECTING = "reconnecting"; const val S_DISCONNECTED = "disconnected"; const val S_BT_OFF = "bluetooth_off"; const val S_NO_PERMISSION = "no_permission"

    private val SERVICE = UUID.fromString(DeviceProtocol.SERVICE_UUID)
    private val RX = UUID.fromString(DeviceProtocol.RX_UUID)
    private val STATUS = UUID.fromString(DeviceProtocol.STATUS_UUID)
    private val CCCD = UUID.fromString(DeviceProtocol.CCCD_UUID)
    private val RECONNECT_DELAYS = longArrayOf(3000, 6000, 12000, 30000)

    class Found(val address: String, val name: String, val rssi: Int, val pairingOpen: Boolean, val bonded: Boolean)

    private val h = Handler(Looper.getMainLooper())
    @Volatile private var appCtx: Context? = null
    private var receiversOn = false

    private var gatt: BluetoothGatt? = null
    private var rx: BluetoothGattCharacteristic? = null
    private var statusChr: BluetoothGattCharacteristic? = null
    private var state = S_UNPAIRED
    private var ready = false
    private var error = ""
    private var bondProblem = false
    private var status: DeviceProtocol.Status? = null
    private var mtu = 23
    private var pendingPair: String? = null
    private var attempts = 0
    private var encFailures = 0
    private var writeFailures = 0

    // pairing / connection robustness
    private const val CLOSE_GRACE_MS = 1500L              // after disconnect(): wait for Android to confirm before close() (closing at once can leave the link up)
    private const val CLOSE_SETTLE_MS = 700L              // ...and give the controller this long before opening a new connection to the same device
    private const val CONNECT_TIMEOUT_MS = 20_000L
    private const val PAIR_BOND_TIMEOUT_MS = 90_000L      // Android's bonding (user types the code)
    private const val PAIR_CONNECT_TIMEOUT_MS = 40_000L   // first secure connection after bonding
    private var lastCloseAt = 0L
    private var connectGen = 0                            // bumped on every teardown: delayed connects and step timers of an older attempt are ignored
    private var stepGen = 0
    private var connectPending = false
    private var verifying = false                         // waiting for the first ENCRYPTED read: only then is the link really usable
    private var removingBond = false
    private var recoveryTried = false                     // at most one automatic bond repair per user action
    private var lastBondReason = -1                       // why Android ended the last bond attempt (BluetoothDevice.UNBOND_REASON_*), -1 when unknown
    private var cacheRefreshed = false                  // the display's service list was already cleared once in this series of attempts
    private var pairPhase = 0                             // 0 none, 1 Android is bonding, 2 bonded and waiting for the first secure connection
    private var sawBonding = false
    private var bondedBefore: Set<String> = emptySet()
    private val diagLog = ArrayDeque<String>()

    // Writes go out one packet at a time, in order, but as whole frames: a frame's packets are never interleaved with another frame's (the device
    // rebuilds frames from consecutive packets). Between frames, small state/lyric frames ("urgent") overtake image data ("bulk"), so a cover that is
    // being transferred can never delay the lyric line or the progress on the display.
    private class WriteJob(val parts: ArrayDeque<ByteArray>, val noResp: Boolean)
    private val urgentJobs = ArrayDeque<WriteJob>()
    private val bulkJobs = ArrayDeque<WriteJob>()
    private var curJob: WriteJob? = null
    private var writing = false
    private var writeSeq = 0                              // bumps on every completed write; lets the watchdog tell a lost callback from a slow one
    private var linkBoosted = false
    private val unboostRun = Runnable { linkBoosted = false; try { gatt?.requestConnectionPriority(BluetoothGatt.CONNECTION_PRIORITY_BALANCED) } catch (e: Exception) { } }

    private var scanning = false
    private val found = LinkedHashMap<String, Found>()

    // what was last sent, so only changes cross the air
    private var lastStepsKey = ""; private var lastStepsAt = 0L
    private var lastMusicKey = ""; private var lastMusicAt = 0L; private var lastMusicPos = 0; private var lastMusicPlaying = false
    private var lastTimeAt = 0L
    private var tickCount = 0
    // new screens: what the display was last given, so only changes cross the air
    private var lastScreenTime: DeviceExtras.ScreenTime? = null; private var lastScreenTimeKey = ""; private var lastScreenTimeAt = 0L
    private var lastNotifKey = ""
    private var lastMusic2Key = ""; private var lastMusic2At = 0L
    // lyric masks (lines the TFT's ASCII fonts cannot draw): the display keeps the last two, so the phone tracks the last two it sent
    private val sentMasks = ArrayDeque<String>()
    private val maskPending = HashSet<String>()
    private val maskFailed = HashSet<String>()
    private var maskToken = 0; private var lastMaskLine = -1
    private var maskTrack = ""; private var maskWaitKey = ""; private var maskWaitSince = 0L
    private const val MASK_WAIT_MS = 700L                 // a line change waits at most this long for its mask, then the text path takes over
    private val lyricRun = Runnable { if (ready) try { syncExtras(false) } catch (e: Exception) { } }
    // album art: the cover wanted for the current track, identified by a fingerprint of its pixels (see ArtCache)
    private var artWantKey = ""; private var artWantBytes: ByteArray? = null; private var artWantCrc = 0L
    private var artRequested = ""; private var artFailedKey = ""; private var artSentCrc = 0L
    private var trackKey = ""; private var trackChangedAt = 0L
    private var fpFor: Bitmap? = null; private var fpVal = 0
    private var lastFp = 0; private var lastAlbumKey = ""; private var prevFp = 0; private var prevAlbumKey = ""   // cover/album of the track before this one
    private const val ART_STALE_HOLD_MS = 1200L           // a cover identical to the previous track's, from another album, is not trusted for this long
    private const val ART_GRACE_MS = 800L                 // after a track change a cover may still be on its way even before the player published it

    /** Short timeline of what the link did (shown in the app under Connection log, also in logcat as MeowLink). Never contains Wi-Fi details. */
    private fun diag(msg: String) {
        Log.i("MeowLink", msg)
        val t = java.text.SimpleDateFormat("HH:mm:ss", java.util.Locale.US).format(java.util.Date())
        diagLog.addLast("$t $msg"); while (diagLog.size > 40) diagLog.removeFirst()
    }
    private fun diagText(): String = diagLog.toList().takeLast(14).joinToString("\n")

    // ------------------------------------------------------------------ persistence (the device address and a display name only)
    private fun prefs() = appCtx!!.getSharedPreferences("meowdevice", Context.MODE_PRIVATE)
    fun isPaired(): Boolean = appCtx != null && prefs().getBoolean("paired", false) && prefs().getString("address", null) != null
    private fun wantConnected() = prefs().getBoolean("enabled", true)

    // ------------------------------------------------------------------ environment
    fun hasPermission(ctx: Context): Boolean =
        if (Build.VERSION.SDK_INT >= 31) ctx.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED &&
            ctx.checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED
        else ctx.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
    private fun adapter(): BluetoothAdapter? = (appCtx?.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter

    /** Safe to call from any entry point (app start, island service, notification listener, boot): starts what is needed, once. */
    fun ensureStarted(ctx: Context) {
        appCtx = ctx.applicationContext
        h.post {
            registerReceivers()
            if (isPaired() && wantConnected() && gatt == null && !ready && pendingPair == null && !connectPending) connectSaved(false)
            else if (!isPaired() && state != S_PAIRING) setState(S_UNPAIRED)
        }
    }

    private fun deviceOf(i: Intent): BluetoothDevice? =
        if (Build.VERSION.SDK_INT >= 33) i.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE, BluetoothDevice::class.java) else i.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE)

    private fun registerReceivers() {
        val ctx = appCtx ?: return
        if (receiversOn) return
        receiversOn = true
        val r = object : BroadcastReceiver() {
            override fun onReceive(c: Context, i: Intent) {
                when (i.action) {
                    BluetoothDevice.ACTION_BOND_STATE_CHANGED -> {
                        val dev = deviceOf(i)
                        val st = i.getIntExtra(BluetoothDevice.EXTRA_BOND_STATE, BluetoothDevice.ERROR)
                        val prev = i.getIntExtra(BluetoothDevice.EXTRA_PREVIOUS_BOND_STATE, BluetoothDevice.ERROR)
                        // Why a bond ended is a hidden extra (the key is spelled out so the app still builds everywhere); 1 means Android saw a wrong passkey.
                        val reason = i.getIntExtra("android.bluetooth.device.extra.REASON", -1)
                        h.post { if (st == BluetoothDevice.BOND_NONE && reason > 0) lastBondReason = reason; onBondChanged(dev?.address, st, prev, reason) }
                    }
                    BluetoothAdapter.ACTION_STATE_CHANGED -> {
                        val st = i.getIntExtra(BluetoothAdapter.EXTRA_STATE, BluetoothAdapter.ERROR)
                        h.post { onAdapterChanged(st) }
                    }
                    // Android 16 no longer repairs a lost bond by itself: it tells the app (the action string is used directly so the app still builds on older SDKs)
                    "android.bluetooth.device.action.KEY_MISSING" -> {
                        val dev = deviceOf(i)
                        h.post { onKeyMissing(dev?.address) }
                    }
                }
            }
        }
        val f = IntentFilter().apply { addAction(BluetoothDevice.ACTION_BOND_STATE_CHANGED); addAction(BluetoothAdapter.ACTION_STATE_CHANGED); addAction("android.bluetooth.device.action.KEY_MISSING") }
        if (Build.VERSION.SDK_INT >= 33) ctx.registerReceiver(r, f, Context.RECEIVER_NOT_EXPORTED) else ctx.registerReceiver(r, f)
    }

    private fun onAdapterChanged(st: Int) {
        if (st == BluetoothAdapter.STATE_OFF || st == BluetoothAdapter.STATE_TURNING_OFF) {
            diag("bluetooth turned off")
            if (pendingPair != null && pairPhase == 1) { failPairing("Bluetooth was turned off during pairing."); return }
            cancelPairTimers(); closeGatt(); stopScan(); if (isPaired()) setState(S_BT_OFF)
        }
        else if (st == BluetoothAdapter.STATE_ON && isPaired() && wantConnected()) connectSaved(false)
    }

    /** Broadcasts are only a hint: the pairing poll below reads the real bond state, so a missed or oddly addressed broadcast cannot strand the UI. */
    private fun onBondChanged(address: String?, st: Int, prev: Int, reason: Int = -1) {
        diag("bond $address: $prev -> $st" + (if (st == BluetoothDevice.BOND_NONE && reason > 0) " (reason $reason)" else ""))
        if (st == BluetoothDevice.BOND_BONDING) sawBonding = true
        if (pendingPair != null && pairPhase == 1) { pairPoll(); return }
        // a bond that disappears while we think we are paired (removed in Android's settings, or lost)
        val saved = prefs().getString("address", null)
        if (!removingBond && address != null && address == saved && st == BluetoothDevice.BOND_NONE && prev == BluetoothDevice.BOND_BONDED && isPaired()) {
            bondLost("This phone's pairing with the display was removed.")
        }
    }

    /** The phone side of the pairing is gone or no longer accepted by the display. */
    private fun bondLost(why: String) {
        closeGatt()
        if (pendingPair != null && !recoveryTried) { recoveryTried = true; diag("bond lost during pairing: automatic repair"); repair(); return }
        markBondProblem()
        error = why + " Use Repair pairing (hold the display's BOOT button for 3 seconds first)."
        setState(S_DISCONNECTED); emitState()
    }

    private fun onKeyMissing(address: String?) {
        diag("KEY_MISSING $address")
        val saved = prefs().getString("address", null)
        if (address == null || address != saved) return
        encFailures += 2
        bondLost("The display no longer recognises this phone.")
    }

    // ------------------------------------------------------------------ state
    private fun setState(s: String) { state = s; emitState() }
    private fun snapshot(): Map<String, Any> {
        val ctx = appCtx; val st = status
        return mapOf(
            "state" to state, "paired" to isPaired(), "ready" to ready, "scanning" to scanning,
            "name" to (if (ctx != null) prefs().getString("name", "") ?: "" else ""), "address" to (if (ctx != null) prefs().getString("address", "") ?: "" else ""),
            "ssid" to (if (ctx != null) prefs().getString("ssid", "") ?: "" else ""), "error" to error, "bondProblem" to bondProblem,
            "bluetoothOn" to (adapter()?.isEnabled == true), "permission" to (ctx != null && hasPermission(ctx)),
            "fw" to (if (st != null) "${st.fwMajor}.${st.fwMinor}" else ""), "screen" to (st?.screen ?: 0), "wifiState" to (st?.wifiState ?: 0),
            "wifiReason" to DeviceProtocol.wifiReasonText(st?.wifiReason ?: 0), "timeValid" to (st?.timeValid ?: false), "hasWifi" to (st?.hasWifi ?: false),
            "pairingOpen" to (st?.pairingOpen ?: false), "stepsFresh" to (st?.stepsFresh ?: false), "musicFresh" to (st?.musicFresh ?: false),
            "diag" to diagText()
        )
    }
    fun state(): Map<String, Any> = snapshot()
    private fun emitState() { IslandModule.emit("deviceState", snapshot()) }

    // ------------------------------------------------------------------ scanning
    fun scanResultsJson(): String {
        val a = JSONArray()
        for (f in found.values.sortedByDescending { it.rssi }) a.put(JSONObject().put("address", f.address).put("name", f.name).put("rssi", f.rssi).put("pairingOpen", f.pairingOpen).put("bonded", f.bonded))
        return a.toString()
    }

    private val scanCb = object : ScanCallback() {
        @SuppressLint("MissingPermission")
        override fun onScanResult(callbackType: Int, r: ScanResult) {
            val rec = r.scanRecord
            val mfg = rec?.getManufacturerSpecificData(0xFFFF)
            val open = mfg != null && mfg.size >= 3 && mfg[0] == 'M'.code.toByte() && mfg[1] == 'I'.code.toByte() && (mfg[2].toInt() and 1) != 0
            val name = rec?.deviceName ?: try { r.device.name } catch (e: SecurityException) { null } ?: "Meow Island"
            val bonded = try { r.device.bondState == BluetoothDevice.BOND_BONDED } catch (e: SecurityException) { false }
            h.post { found[r.device.address] = Found(r.device.address, name, r.rssi, open, bonded); IslandModule.emit("deviceScan", mapOf("json" to scanResultsJson())) }
        }
        override fun onScanFailed(errorCode: Int) { h.post { scanning = false; error = "Bluetooth scan failed (code $errorCode)."; emitState() } }
    }
    private val stopScanRun = Runnable { stopScan() }

    @SuppressLint("MissingPermission")
    fun startScan(): Boolean {
        val ctx = appCtx ?: return false
        if (!hasPermission(ctx)) { error = "Allow Nearby devices (Bluetooth) for Meow Island first."; setState(S_NO_PERMISSION); return false }
        val a = adapter()
        if (a == null || !a.isEnabled) { error = "Turn Bluetooth on first."; setState(S_BT_OFF); return false }
        stopScan(); found.clear(); error = ""; bondProblem = false
        return try {
            val filter = ScanFilter.Builder().setServiceUuid(ParcelUuid(SERVICE)).build()
            val settings = ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build()
            a.bluetoothLeScanner.startScan(listOf(filter), settings, scanCb)
            scanning = true; h.removeCallbacks(stopScanRun); h.postDelayed(stopScanRun, 25_000); emitState(); true
        } catch (e: Exception) { error = "Could not start scanning: " + (e.message ?: e.javaClass.simpleName); emitState(); false }
    }

    @SuppressLint("MissingPermission")
    fun stopScan() {
        h.removeCallbacks(stopScanRun)
        if (!scanning) return
        scanning = false
        try { adapter()?.bluetoothLeScanner?.stopScan(scanCb) } catch (e: Exception) { }
        emitState()
    }

    // ------------------------------------------------------------------ pairing and connecting
    private val pairPollRun = Runnable { pairPoll() }
    private val pairWatchRun = Runnable { pairWatchdog() }
    private fun cancelPairTimers() { h.removeCallbacks(pairPollRun); h.removeCallbacks(pairWatchRun) }

    @SuppressLint("MissingPermission")
    private fun bondedAddresses(a: BluetoothAdapter): Set<String> = try { a.bondedDevices?.map { it.address }?.toSet() ?: emptySet() } catch (e: Exception) { emptySet() }

    /** Starts Android's bonding with the chosen device. Android shows its own dialog: the user types the 6-digit code shown on the TFT. */
    fun pair(address: String): Boolean { recoveryTried = false; return startPairing(address) }

    @SuppressLint("MissingPermission")
    private fun startPairing(address: String): Boolean {
        val ctx = appCtx ?: return false
        if (!hasPermission(ctx)) { setState(S_NO_PERMISSION); return false }
        val a = adapter()
        if (a == null || !a.isEnabled) { setState(S_BT_OFF); return false }
        val picked = found[address]
        stopScan(); error = ""; bondProblem = false; encFailures = 0; lastBondReason = -1
        cancelPairTimers(); closeGatt()                    // never pair on top of an old connection or a stale pending operation
        return try {
            val dev = a.getRemoteDevice(address)
            pendingPair = address; sawBonding = false; pairPhase = 1; bondedBefore = bondedAddresses(a)
            prefs().edit().putString("address", address).putString("name", picked?.name ?: dev.name ?: "Meow Island").putBoolean("paired", false).putBoolean("enabled", true).remove("ssid").apply()
            setState(S_PAIRING)
            diag("pair $address bondState=${dev.bondState}")
            if (dev.bondState == BluetoothDevice.BOND_BONDED) { onBonded(address, "already bonded on this phone"); true }
            else {
                h.postDelayed(pairWatchRun, PAIR_BOND_TIMEOUT_MS)
                h.postDelayed(pairPollRun, 1000)
                if (dev.bondState != BluetoothDevice.BOND_BONDING && !dev.createBond()) { failPairing("Android could not start pairing. Turn Bluetooth off and on, then try again."); false } else true
            }
        } catch (e: Exception) { failPairing("Pairing failed: " + (e.message ?: e.javaClass.simpleName)); false }
    }

    /** Reads the real bond state every second while Android is bonding (broadcasts can be missed or carry another address). */
    @SuppressLint("MissingPermission")
    private fun pairPoll() {
        h.removeCallbacks(pairPollRun)
        val addr = pendingPair ?: return
        if (pairPhase != 1) return
        try {
            val a = adapter() ?: return
            val st = a.getRemoteDevice(addr).bondState
            if (st == BluetoothDevice.BOND_BONDING) sawBonding = true
            if (st == BluetoothDevice.BOND_BONDED) { onBonded(addr, "bond state"); return }
            val moved = a.bondedDevices?.firstOrNull { it.address !in bondedBefore && (it.name ?: "").startsWith("MeowIsland") }
            if (moved != null) { onBonded(moved.address, "bonded under another address"); return }
            if (st == BluetoothDevice.BOND_NONE && sawBonding) {
                failPairing(pairFailureText(lastBondReason))
                return
            }
        } catch (e: Exception) { diag("pairPoll: " + e.javaClass.simpleName) }
        h.postDelayed(pairPollRun, 1000)
    }

    private fun onBonded(addr: String, why: String) {
        if (pendingPair == null) return
        diag("bonded ($why): $addr")
        cancelPairTimers()
        pairPhase = 2; pendingPair = addr
        prefs().edit().putString("address", addr).putBoolean("paired", true).apply()
        h.postDelayed(pairWatchRun, PAIR_CONNECT_TIMEOUT_MS)
        connectSaved(false)
    }

    private fun pairWatchdog() {
        if (pendingPair == null) return
        if (pairPhase == 1) {
            failPairing("Pairing timed out. Check that the display shows a 6-digit code (hold its BOOT button for 3 seconds if it does not), then try again.")
        } else if (pairPhase == 2) {
            // bonded, but the first secure connection did not complete: the bond is real, so keep it, stop showing "Pairing" and keep retrying
            diag("connection after bonding timed out")
            pendingPair = null; pairPhase = 0
            closeGatt()
            error = "Paired, but the connection is not complete yet. It keeps retrying. If it does not connect, use Repair pairing."
            setState(S_RECONNECTING); scheduleReconnect()
        }
    }

    @SuppressLint("MissingPermission")
    /** Android's own reason for a failed bond, in words a person can act on. */
    private fun pairFailureText(reason: Int): String {
        val tail = " Hold the display's BOOT button for 3 seconds so it shows a fresh code, tap Pair once, and type the code that is on the display right now."
        return when (reason) {
            1 -> "The code you typed did not match the one on the display." + tail                       // UNBOND_REASON_AUTH_FAILED
            2 -> "The pairing request was rejected." + tail                                              // AUTH_REJECTED
            3 -> "Pairing was cancelled before it finished." + tail                                      // AUTH_CANCELED
            4 -> "The display stopped answering during pairing. Move the phone closer and try again."    // REMOTE_DEVICE_DOWN
            6 -> "Pairing took too long, so Android gave up." + tail                                     // AUTH_TIMEOUT
            7 -> "Android paused pairing because of too many attempts. Wait a minute, then try again."   // REPEATED_ATTEMPTS
            8 -> "The display cancelled pairing." + tail                                                 // REMOTE_AUTH_CANCELED
            else -> "Pairing did not finish. The code may have been wrong or it timed out." + tail
        }
    }

    private fun failPairing(msg: String) {
        diag("pairing failed: $msg")
        cancelPairTimers()
        val addr = pendingPair
        pendingPair = null; pairPhase = 0
        if (addr != null) { try { BluetoothDevice::class.java.getMethod("cancelBondProcess").invoke(adapter()?.getRemoteDevice(addr)) } catch (e: Exception) { } }
        closeGatt()
        error = msg
        setState(S_UNPAIRED)
    }

    /** The user cancelled (or left) the pairing screen: never leave the link in "Pairing". */
    fun cancelPair() {
        if (pendingPair == null) return
        diag("pairing cancelled by the user")
        if (pairPhase == 1) { failPairing(""); error = ""; emitState() }
        else { cancelPairTimers(); pendingPair = null; pairPhase = 0; closeGatt(); setState(if (isPaired()) S_DISCONNECTED else S_UNPAIRED) }
    }

    /** Asks Android to forget the bond with the device. @hide API: reflection, best effort. Returns false when Android refuses or the API is not reachable. */
    @SuppressLint("MissingPermission")
    private fun removeBondQuietly(addr: String): Boolean {
        return try {
            val dev = adapter()?.getRemoteDevice(addr) ?: return false
            if (dev.bondState == BluetoothDevice.BOND_NONE) return true
            removingBond = true
            val r = (BluetoothDevice::class.java.getMethod("removeBond").invoke(dev) as? Boolean) ?: false
            diag("removeBond $addr -> $r")
            h.postDelayed({ removingBond = false }, 5000)
            r
        } catch (e: Exception) { diag("removeBond not available: " + e.javaClass.simpleName); removingBond = false; false }
    }

    /**
     * Repairs a pairing the two sides no longer agree on (the phone still has a bond, the display has none, or the other way round): forgets the phone's
     * bond, then pairs afresh. The display must be in pairing mode: it is when it has no paired phone, otherwise hold its BOOT button for 3 seconds.
     */
    fun repair(): Boolean {
        val ctx = appCtx ?: return false
        val addr = prefs().getString("address", null) ?: return false
        if (!hasPermission(ctx)) { setState(S_NO_PERMISSION); return false }
        diag("repair $addr")
        recoveryTried = true
        cancelPairTimers(); closeGatt(); stopScan()
        error = ""; bondProblem = false; encFailures = 0
        if (!removeBondQuietly(addr)) {
            error = "Android would not let the app remove the old pairing. Open Bluetooth settings, forget “MeowIsland”, then use Add Device."
            bondProblem = true; pendingPair = null; pairPhase = 0; setState(S_DISCONNECTED); return false
        }
        pendingPair = addr; pairPhase = 0
        setState(S_PAIRING)
        awaitUnbond(addr, SystemClock.elapsedRealtime() + 6000)
        return true
    }

    @SuppressLint("MissingPermission")
    private fun awaitUnbond(addr: String, until: Long) {
        h.postDelayed({
            if (pendingPair != addr || pairPhase != 0) return@postDelayed          // cancelled meanwhile
            val st = try { adapter()?.getRemoteDevice(addr)?.bondState ?: BluetoothDevice.BOND_NONE } catch (e: Exception) { BluetoothDevice.BOND_NONE }
            if (st == BluetoothDevice.BOND_NONE || SystemClock.elapsedRealtime() > until) { pendingPair = null; startPairing(addr) } else awaitUnbond(addr, until)
        }, 300)
    }

    @SuppressLint("MissingPermission")
    private fun connectSaved(auto: Boolean) {
        val ctx = appCtx ?: return
        val addr = prefs().getString("address", null) ?: return
        if (!hasPermission(ctx)) { setState(S_NO_PERMISSION); return }
        val a = adapter()
        if (a == null || !a.isEnabled) { setState(S_BT_OFF); return }
        closeGatt()
        setState(if (attempts > 0 || state == S_RECONNECTING || (isPaired() && pendingPair == null && state != S_PAIRING)) S_RECONNECTING else S_CONNECTING)
        val gen = connectGen
        val wait = CLOSE_SETTLE_MS - (SystemClock.elapsedRealtime() - lastCloseAt)
        if (lastCloseAt != 0L && wait > 0) { connectPending = true; h.postDelayed({ if (gen == connectGen) openGatt(addr, auto) }, wait) } else openGatt(addr, auto)
    }

    @SuppressLint("MissingPermission")
    private fun openGatt(addr: String, auto: Boolean) {
        connectPending = false
        val ctx = appCtx ?: return
        try {
            val dev = adapter()?.getRemoteDevice(addr) ?: return
            diag("connect $addr auto=$auto bond=${dev.bondState}")
            gatt = if (Build.VERSION.SDK_INT >= 23) dev.connectGatt(ctx, auto, cb, BluetoothDevice.TRANSPORT_LE) else dev.connectGatt(ctx, auto, cb)
            armStep("connect", if (auto) 0L else CONNECT_TIMEOUT_MS)
        } catch (e: Exception) { error = "Could not connect: " + (e.message ?: e.javaClass.simpleName); setState(S_DISCONNECTED); scheduleReconnect() }
    }

    /** Ends the current GATT connection cleanly. disconnect() first and close() only afterwards: closing at once can leave the link (and the display's only connection slot) occupied. */
    @SuppressLint("MissingPermission")
    private fun closeGatt() {
        h.removeCallbacks(tickRun); h.removeCallbacks(reconnectRun)
        connectGen++; stepGen++; connectPending = false; verifying = false
        try { ImageTransfers.onDisconnected() } catch (e: Exception) { }
        ready = false; writing = false; urgentJobs.clear(); bulkJobs.clear(); curJob = null; h.removeCallbacks(unboostRun); h.removeCallbacks(lyricRun); linkBoosted = false; rx = null; statusChr = null
        val g = gatt
        gatt = null
        if (g != null) {
            try { g.disconnect() } catch (e: Exception) { }
            h.postDelayed({ try { g.close() } catch (e: Exception) { } }, CLOSE_GRACE_MS)
            lastCloseAt = SystemClock.elapsedRealtime()
        }
    }

    // ---- watchdogs: every step of connecting has a time limit, so nothing can wait forever
    private fun armStep(what: String, ms: Long) {
        val gen = ++stepGen
        if (ms > 0) h.postDelayed({ if (gen == stepGen) stepTimeout(what) }, ms)
    }
    private fun stepTimeout(what: String) {
        diag("timeout: $what")
        val g = gatt
        if (what == "mtu") { if (g != null) { armStep("discover", 10_000L); discover(g) }; return }      // some Android versions never call back after their own MTU exchange
        connectFailed(when (what) {
            "connect" -> "Could not reach the display (timed out). Is it switched on and nearby?"
            "discover" -> "The display did not list its services in time."
            "cccd" -> "The display did not accept notifications in time."
            "verify" -> "The display did not answer the secure status request in time."
            else -> "The display did not respond in time."
        })
    }
    private fun connectFailed(msg: String) {
        error = msg; diag(msg)
        closeGatt()
        if (wantConnected()) scheduleReconnect() else setState(S_DISCONNECTED)
    }

    private val reconnectRun = Runnable { if (isPaired() && wantConnected() && gatt == null && !connectPending) connectSaved(attempts > RECONNECT_DELAYS.size) }
    private fun scheduleReconnect() {
        h.removeCallbacks(reconnectRun)
        if (!isPaired() || !wantConnected() || state == S_BT_OFF) return
        val i = attempts; attempts++
        if (i < RECONNECT_DELAYS.size) h.postDelayed(reconnectRun, RECONNECT_DELAYS[i])
        else h.post(reconnectRun)                       // from here on Android reconnects by itself when the device comes into range (autoConnect)
        if (state != S_RECONNECTING) setState(S_RECONNECTING)
    }

    /** Pause: keep the pairing but stop connecting (the device keeps showing its clock). */
    fun disconnect() { prefs().edit().putBoolean("enabled", false).apply(); attempts = 0; cancelPairTimers(); pendingPair = null; pairPhase = 0; closeGatt(); setState(if (isPaired()) S_DISCONNECTED else S_UNPAIRED) }
    fun reconnect() { prefs().edit().putBoolean("enabled", true).apply(); attempts = 0; error = ""; bondProblem = false; encFailures = 0; recoveryTried = false; if (isPaired()) connectSaved(false) }

    /** Forgets the device on the phone, and tells the device to forget this phone (and optionally its Wi-Fi) when it is connected. */
    fun unpair(clearWifi: Boolean): Boolean {
        val wasReady = ready
        if (wasReady) { send(DeviceProtocol.unpair(clearWifi)); h.postDelayed({ finishUnpair() }, 1500) } else finishUnpair()
        return wasReady
    }
    private fun finishUnpair() {
        val addr = prefs().getString("address", null)
        cancelPairTimers(); closeGatt(); stopScan(); pendingPair = null; pairPhase = 0; status = null; error = ""; bondProblem = false; attempts = 0
        prefs().edit().clear().apply()
        if (addr != null) removeBondQuietly(addr)       // forget the phone-side bond too, so a fresh pairing cannot hit a stale key
        setState(S_UNPAIRED)
    }

    // ------------------------------------------------------------------ GATT
    private val cb = object : BluetoothGattCallback() {
        override fun onConnectionStateChange(g: BluetoothGatt, st: Int, newState: Int) {
            h.post { onConn(g, st, newState) }
        }
        @SuppressLint("MissingPermission")
        override fun onMtuChanged(g: BluetoothGatt, m: Int, st: Int) { h.post { if (g === gatt) { mtu = m; armStep("discover", 10_000L); discover(g) } } }
        override fun onServicesDiscovered(g: BluetoothGatt, st: Int) { h.post { onServices(g, st) } }
        override fun onDescriptorWrite(g: BluetoothGatt, d: BluetoothGattDescriptor, st: Int) { h.post { onCccd(g, st) } }
        override fun onCharacteristicWrite(g: BluetoothGatt, c: BluetoothGattCharacteristic, st: Int) { h.post { if (g === gatt) onWritten(st) } }
        override fun onCharacteristicChanged(g: BluetoothGatt, c: BluetoothGattCharacteristic) { val v = c.value; h.post { if (g === gatt) onStatusBytes(v) } }
        override fun onCharacteristicChanged(g: BluetoothGatt, c: BluetoothGattCharacteristic, value: ByteArray) { h.post { if (g === gatt) onStatusBytes(value) } }
        override fun onCharacteristicRead(g: BluetoothGatt, c: BluetoothGattCharacteristic, st: Int) { val v = c.value; h.post { onRead(g, st, v) } }
        override fun onCharacteristicRead(g: BluetoothGatt, c: BluetoothGattCharacteristic, value: ByteArray, st: Int) { h.post { onRead(g, st, value) } }
    }

    @SuppressLint("MissingPermission")
    private fun onConn(g: BluetoothGatt, st: Int, newState: Int) {
        diag("gatt " + (if (g === gatt) "" else "(old) ") + "state=$newState status=$st")
        if (g !== gatt) {                                   // a callback from a connection we already dropped: finish closing it, never let it touch the current one
            try { if (newState == BluetoothProfile.STATE_DISCONNECTED) g.close() else g.disconnect() } catch (e: Exception) { }
            return
        }
        if (newState == BluetoothProfile.STATE_CONNECTED && st == BluetoothGatt.GATT_SUCCESS) {
            armStep("mtu", 3500L)
            h.postDelayed({ if (g === gatt) { try { if (!g.requestMtu(247)) discover(g) } catch (e: Exception) { discover(g) } } }, 400)
        } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
            val wasReady = ready
            closeGatt()
            // Dropping right after connecting, repeatedly, with a bond on record usually means one side lost the pairing keys.
            if (!wasReady && st != 0 && (st == 5 || st == 15 || st == 22 || st == 19 || st == 133 || st == 8)) encFailures++ else if (wasReady) encFailures = 0
            if (pendingPair != null && encFailures >= 2 && !recoveryTried) { recoveryTried = true; diag("repeated drops while pairing: automatic repair"); repair(); return }
            if (encFailures >= 4 && st != 8) markBondProblem()
            if (wantConnected()) scheduleReconnect() else setState(S_DISCONNECTED)
        }
    }

    /** @hide API, so by reflection and best effort. Returns true when Android cleared its cached service list for this device. */
    private fun refreshGattCache(g: BluetoothGatt): Boolean = try {
        val ok = (BluetoothGatt::class.java.getMethod("refresh").invoke(g) as? Boolean) ?: false
        diag("service cache refresh -> $ok"); ok
    } catch (e: Exception) { diag("service cache refresh not available: " + e.javaClass.simpleName); false }

    private fun markBondProblem() {
        bondProblem = true
        error = "This phone and the display no longer agree on their pairing. Use Repair pairing below (hold the display's BOOT button for 3 seconds first)."
        emitState()
    }

    @SuppressLint("MissingPermission")
    private fun discover(g: BluetoothGatt) { if (g === gatt) try { g.discoverServices() } catch (e: Exception) { } }

    @SuppressLint("MissingPermission")
    private fun onServices(g: BluetoothGatt, st: Int) {
        if (g !== gatt) return
        val svc = if (st == BluetoothGatt.GATT_SUCCESS) g.getService(SERVICE) else null
        rx = svc?.getCharacteristic(RX); statusChr = svc?.getCharacteristic(STATUS)
        if (st != BluetoothGatt.GATT_SUCCESS) {
            // Discovery failing is a transient radio problem, not proof that this is the wrong device: keep retrying with the normal back-off.
            connectFailed("The display did not list its services (code $st). Trying again."); return
        }
        if (rx == null || statusChr == null) {
            // Android keeps a copy of a device's service list. After the display's firmware changed it can be stale: clear it once and reconnect.
            if (!cacheRefreshed && refreshGattCache(g)) { cacheRefreshed = true; connectFailed("Refreshing the display's service list."); return }
            error = "This device does not look like a Meow Island display."; diag(error); closeGatt(); setState(S_DISCONNECTED); return
        }
        try {
            armStep("cccd", 8000L)
            g.setCharacteristicNotification(statusChr, true)
            val d = statusChr!!.getDescriptor(CCCD)
            if (Build.VERSION.SDK_INT >= 33) g.writeDescriptor(d, BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE)
            else { d.value = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE; g.writeDescriptor(d) }
        } catch (e: Exception) { connectFailed("Could not subscribe to the display: " + (e.message ?: "")) }
    }

    /**
     * Notifications are on. That alone proves nothing about security (the descriptor needs no encryption), so the link is only declared ready after
     * a successful ENCRYPTED read of the status characteristic. A phone and display that disagree about their pairing fail right here.
     */
    @SuppressLint("MissingPermission")
    private fun onCccd(g: BluetoothGatt, st: Int) {
        if (g !== gatt) return
        diag("notifications status=$st")
        if (st == BluetoothGatt.GATT_SUCCESS) {
            verifying = true; armStep("verify", 8000L)
            val started = try { g.readCharacteristic(statusChr) } catch (e: Exception) { false }
            if (!started) { verifying = false; connectFailed("Could not read the display status.") }
        }
        else if (st == 5 || st == 15 || st == 8) authFailed(st)       // insufficient authentication / encryption
        else connectFailed("The display refused notifications (code $st).")
    }

    private fun onRead(g: BluetoothGatt, st: Int, v: ByteArray?) {
        if (g !== gatt) return
        if (verifying) {
            verifying = false
            diag("secure read status=$st")
            if (st == BluetoothGatt.GATT_SUCCESS) { onStatusBytes(v); becomeReady(g) }
            else if (st == 5 || st == 15 || st == 8 || st == 137) authFailed(st)      // 137 = GATT_AUTH_FAIL
            else connectFailed("The display did not answer the status request (code $st).")
        } else if (st == BluetoothGatt.GATT_SUCCESS) onStatusBytes(v)
    }

    /** The display refused an encrypted request: the stored keys do not match. While the user is pairing the old phone-side bond is replaced once, automatically. */
    private fun authFailed(st: Int) {
        encFailures++
        diag("secure request refused (status $st), failures=$encFailures")
        closeGatt()
        if (pendingPair != null && !recoveryTried) { recoveryTried = true; repair(); return }
        if (encFailures >= 2) markBondProblem()
        if (wantConnected()) scheduleReconnect() else setState(S_DISCONNECTED)
    }

    @SuppressLint("MissingPermission")
    private fun becomeReady(g: BluetoothGatt) {
        stepGen++                                        // cancels every pending step timer of this connection
        cancelPairTimers(); pairPhase = 0
        cacheRefreshed = false
        ready = true; attempts = 0; encFailures = 0; writeFailures = 0; bondProblem = false; error = ""; pendingPair = null; recoveryTried = false
        diag("ready (mtu $mtu)")
        prefs().edit().putBoolean("paired", true).apply()
        lastStepsKey = ""; lastMusicKey = ""; lastTimeAt = 0
        lastScreenTime = null; lastScreenTimeKey = ""; lastNotifKey = ""; lastMusic2Key = ""
        sentMasks.clear(); maskPending.clear(); maskFailed.clear(); lastMaskLine = -1; maskTrack = ""; maskWaitKey = ""
        artWantKey = ""; artWantBytes = null; artWantCrc = 0L; artRequested = ""; artFailedKey = ""; artSentCrc = 0L; trackKey = ""
        Gallery.onConnected()
        setState(S_CONNECTED)
        send(DeviceProtocol.hello())
        syncAll(true)
        h.removeCallbacks(tickRun); h.postDelayed(tickRun, 1000)
    }

    private fun onStatusBytes(b: ByteArray?) {
        val s = DeviceProtocol.parseStatus(b) ?: return
        val old = status; status = s
        if (s.hasExt) { try { ImageTransfers.onStatus(s); appCtx?.let { Gallery.autoSyncIfNeeded(it, s) } } catch (e: Exception) { } }
        if (old == null || old.screen != s.screen || old.wifiState != s.wifiState || old.wifiReason != s.wifiReason || old.timeValid != s.timeValid || old.hasWifi != s.hasWifi ||
            old.pairingOpen != s.pairingOpen || old.stepsFresh != s.stepsFresh || old.musicFresh != s.musicFresh) emitState()
    }

    // ------------------------------------------------------------------ writing (one at a time, in order)
    /** Queues a frame for the device. Ignored when not connected. */
    fun send(frame: ByteArray) = enqueue(frame, false)
    /** Queues image data (gallery photos, album art): same order guarantees, but state and lyric frames go first, and the link is switched to its fast mode meanwhile. */
    fun sendBulk(frame: ByteArray) = enqueue(frame, true)
    /** A lyric mask frame: ahead of image data, written without a per-packet response (a mask is 12 frames; with responses it would take half a second). */
    private fun sendLyricFrame(frame: ByteArray) { enqueue(frame, false, true); boostLink(12_000L) }
    private fun enqueue(frame: ByteArray, bulk: Boolean, noResp: Boolean = bulk) {
        if (!ready) return
        val parts = ArrayDeque<ByteArray>()
        for (c in DeviceProtocol.chunks(frame, mtu - 3)) parts.addLast(c)
        if (parts.isEmpty()) return
        (if (bulk) bulkJobs else urgentJobs).addLast(WriteJob(parts, noResp))
        if (bulk) boostLink()
        pump()
    }
    /** For frequently refreshed state: skipped when earlier writes are still waiting (the next tick sends the newest data). */
    private fun sendState(frame: ByteArray): Boolean { if (urgentJobs.size <= 40) { send(frame); return true }; return false }
    fun isReady() = ready
    fun lastStatus(): DeviceProtocol.Status? = status

    /** Android's default connection interval (30-50 ms) caps a transfer at a few KB/s; the fast mode (about 11-15 ms) is used only while image data is moving, then dropped again to save power. */
    @SuppressLint("MissingPermission")
    private fun boostLink(holdMs: Long = 4000L) {
        h.removeCallbacks(unboostRun)
        if (!linkBoosted) linkBoosted = try { gatt?.requestConnectionPriority(BluetoothGatt.CONNECTION_PRIORITY_HIGH) == true } catch (e: Exception) { false }
        h.postDelayed(unboostRun, holdMs)
    }

    @SuppressLint("MissingPermission")
    private fun pump() {
        val g = gatt ?: return; val c = rx ?: return
        if (writing || !ready) return
        var job = curJob
        if (job == null || job.parts.isEmpty()) {         // between frames: urgent first
            job = if (urgentJobs.isNotEmpty()) urgentJobs.removeFirst() else if (bulkJobs.isNotEmpty()) bulkJobs.removeFirst() else null
            curJob = job
        }
        if (job == null) return
        val data = job.parts.removeFirst()
        // image data without a per-packet response when the device allows it (several packets per connection event); the transfer itself is
        // acknowledged by the device's status updates, never by write responses
        val noResp = job.noResp && (c.properties and BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE) != 0
        val type = if (noResp) BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE else BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT
        writing = true
        val ok = try {
            if (Build.VERSION.SDK_INT >= 33) g.writeCharacteristic(c, data, type) == BluetoothStatusCodes.SUCCESS
            else { c.writeType = type; c.value = data; g.writeCharacteristic(c) }
        } catch (e: Exception) { false }
        if (!ok) {
            writing = false; job.parts.addFirst(data); writeFailures++
            if (writeFailures > 8) { closeGatt(); scheduleReconnect() } else h.postDelayed({ pump() }, if (noResp) 20L else 250L)
        } else if (noResp) {
            val seq = writeSeq                             // some stacks never call back for writes without response: do not stall on that
            h.postDelayed({ if (writing && writeSeq == seq) { writing = false; pump() } }, 1500L)
        }
    }
    private fun onWritten(st: Int) {
        writing = false; writeSeq++
        if (st == BluetoothGatt.GATT_SUCCESS) writeFailures = 0
        else if (++writeFailures > 6) { closeGatt(); scheduleReconnect(); return }
        pump()
    }

    // ------------------------------------------------------------------ data
    private val tickRun = object : Runnable {
        override fun run() { if (!ready) return; try { syncAll(false) } catch (e: Exception) { }; try { ImageTransfers.tick() } catch (e: Exception) { }; h.postDelayed(this, 1000) }
    }

    private fun stepsFrom(d: StepCardData): DeviceProtocol.Steps {
        val hint = when { d.hint.contains("Allow Physical") -> 2; d.hint.contains("Waiting") -> 3; d.hint.contains("Turn it on") -> 1; else -> 0 }
        val sub = when (d.subtitle) { "Goal reached!" -> 2; "Keep moving" -> 1; else -> 0 }
        return DeviceProtocol.Steps(d.steps, d.goal.toLong(), d.hasSteps, d.goalOn, d.heatOn, d.happy, if (d.label.contains("off")) 1 else 0, hint, sub, d.levels)
    }

    /** Sends whatever changed since last time. force = send everything now (just connected, or "Sync now"). */
    fun syncAll(force: Boolean) {
        val ctx = appCtx ?: return
        if (!ready) return
        val now = System.currentTimeMillis()
        tickCount++
        if (force || now - lastTimeAt > 30 * 60_000L) {
            lastTimeAt = now
            val tz = java.util.TimeZone.getDefault().getOffset(now) / 60_000
            send(DeviceProtocol.time(now / 1000, tz))
        }
        // steps: the same data the home-screen "Step goals" widget shows; looked at every 5 s, sent only when it changed
        if (force || tickCount % 5 == 0) {
            val d = try { MeowWidgets.stepCardData(ctx) } catch (e: Exception) { null }
            if (d != null) {
                val s = stepsFrom(d)
                val key = "${s.steps}|${s.goal}|${s.hasSteps}|${s.goalOn}|${s.heatOn}|${s.happy}|${s.label}|${s.hint}|${s.subtitle}|${s.levels.joinToString("")}"
                if (force || key != lastStepsKey || now - lastStepsAt > 120_000L) { lastStepsKey = key; lastStepsAt = now; sendState(DeviceProtocol.steps(s)) }
            }
        }
        // music: the same state the music player widget shows
        val ms = try { MeowMusic.state(ctx) } catch (e: Exception) { null }
        if (ms != null) {
            val session = ms.view.mode == MusicMode.PLAYING || ms.view.mode == MusicMode.PAUSED
            val playing = session && ms.playing
            val pos = if (session && ms.pos >= 0) (MusicProgress.now(ms.pos, ms.posAt, ms.playing, now, ms.dur) / 1000).toInt() else 0
            val dur = if (session && ms.dur > 0) (ms.dur / 1000).toInt() else 0
            val key = "$session|$playing|${ms.view.title}|${ms.view.artist}|$dur"
            val expected = lastMusicPos + (if (lastMusicPlaying) ((now - lastMusicAt) / 1000).toInt() else 0)
            val seeked = key == lastMusicKey && Math.abs(pos - expected) > 3
            if (force || key != lastMusicKey || seeked || (playing && now - lastMusicAt >= 10_000L)) {
                lastMusicKey = key; lastMusicAt = now; lastMusicPos = pos; lastMusicPlaying = playing
                sendState(DeviceProtocol.music(session, playing, pos, dur, ms.view.title, ms.view.artist))
            }
        }
        try { syncExtras(force) } catch (e: Exception) { }      // new screens must never be able to break the existing ones
    }

    // ------------------------------------------------------------------ screen time, notifications, music extras (source, lyrics, album art)
    /** Called when the daily goal changed or Usage Access was granted: read and send again right away. */
    fun screenTimeChanged() { h.post { lastScreenTime = null; if (ready) try { syncExtras(false) } catch (e: Exception) { } } }
    /** Called by the notification queue when its content changed. */
    fun notifsChanged() { h.post { if (ready) try { syncNotifs(false) } catch (e: Exception) { } } }
    /** Called when something arrived asynchronously (lyrics fetched, art transfer finished). */
    fun requestSync() { h.post { if (ready) try { syncExtras(false) } catch (e: Exception) { } } }

    private fun syncExtras(force: Boolean) {
        val ctx = appCtx ?: return
        val now = System.currentTimeMillis()
        // phone screen time: read from Android every minute (or when asked), sent when the numbers changed or every 5 minutes
        if (force || lastScreenTime == null || tickCount % 60 == 0) {
            val s = DeviceExtras.readScreenTime(ctx); lastScreenTime = s
            val key = DeviceExtras.screenTimeKey(s)
            if (force || key != lastScreenTimeKey || now - lastScreenTimeAt > 300_000L) { if (sendState(DeviceExtras.screenTimeFrame(s))) { lastScreenTimeKey = key; lastScreenTimeAt = now } }
        }
        syncNotifs(force)
        syncMusicExtras(force, now)
    }

    private fun syncNotifs(force: Boolean) {
        val ctx = appCtx ?: return
        val now = System.currentTimeMillis()
        val key = DeviceExtras.notifKey(ctx, now)
        if (force || key != lastNotifKey) { if (sendState(DeviceExtras.notifFrame(ctx, now))) lastNotifKey = key }
    }

    private fun syncMusicExtras(force: Boolean, now: Long) {
        val ctx = appCtx ?: return
        val snap = MediaListener.snapshot
        val active = snap["active"] == true
        val pkg = (snap["app"] as? String) ?: ""
        val title = (snap["title"] as? String) ?: ""; val artist = (snap["artist"] as? String) ?: ""
        val durMs = (snap["duration"] as? Double)?.toLong() ?: 0L
        val playing = snap["playing"] == true
        val pos = MusicProgress.now((snap["position"] as? Double)?.toLong() ?: 0L, (snap["posAt"] as? Double)?.toLong() ?: 0L, playing, now, durMs)
        val src = if (active) DeviceExtras.sourceLabel(ctx, pkg) else ""

        val album = (snap["album"] as? String) ?: ""
        val trackNow = if (active) "$pkg|${(snap["trackId"] as? String) ?: ""}|$title|$artist|$album" else ""
        val isVideo = active && Provider.isVideo(pkg)

        // lyrics: every music app (Spotify, Amazon Music, JioSaavn, ...), never video apps, and only from the provider the user switched on
        DeviceExtras.Lyrics.update(ctx, active && !isVideo, title, artist, album, (durMs / 1000L).toInt())
        val lyState = if (active && !isVideo) DeviceExtras.Lyrics.state else DeviceProtocol.LY_NA

        // album art. One transfer per cover, and only for the track that is playing now:
        //  * the cover is identified by a fingerprint of its pixels; the same cover (an album) is encoded once and never sent twice
        //  * a new track drops whatever art transfer was still running for the previous one, so a slow cover can never land late
        //  * a cover that is identical to the previous track's but belongs to another album is not trusted for a moment: some players change the title
        //    before they change the picture, and the old picture must not be claimed for the new song
        //  * "pending" tells the display a cover is on its way, so it keeps the previous one instead of flashing a placeholder
        val albumKey = if (album.isNotEmpty()) album else artist
        val artSrc: Bitmap? = if (active) MediaListener.artSmall else null
        if (artSrc !== fpFor) { fpFor = artSrc; fpVal = if (artSrc != null) ArtCache.fingerprint(artSrc) else 0 }     // hashed once per new bitmap
        val fp = if (artSrc != null) fpVal else 0
        if (trackNow != trackKey) {
            prevFp = lastFp; prevAlbumKey = lastAlbumKey            // what the previous track looked like
            trackKey = trackNow; trackChangedAt = now
            artWantKey = ""; artWantBytes = null; artWantCrc = 0L; artRequested = ""; artFailedKey = ""
            ImageTransfers.cancelKind(DeviceProtocol.KIND_ART)
            if (active) boostLink()                                 // the fast link mode is ready by the time the cover is
        }
        lastFp = fp; lastAlbumKey = albumKey
        val held = fp != 0 && fp == prevFp && albumKey != prevAlbumKey && now - trackChangedAt < ART_STALE_HOLD_MS
        val wantKey = if (artSrc != null && fp != 0 && !held) "fp$fp" else ""
        if (wantKey != artWantKey) { artWantKey = wantKey; artWantBytes = null; artWantCrc = 0L; artRequested = ""; ImageTransfers.cancelKind(DeviceProtocol.KIND_ART) }
        if (artWantKey.isNotEmpty() && artWantBytes == null && artRequested != artWantKey && artSrc != null) {
            val k = artWantKey; artRequested = k
            ArtCache.request(ctx, k, artSrc) { bytes ->                // memory, then disk, else scaled once on ArtCache's own thread
                h.post {
                    if (k == artWantKey) {
                        if (bytes != null) { artWantBytes = bytes; artWantCrc = DeviceProtocol.crc32(bytes) } else artFailedKey = k
                        requestSync()
                    }
                }
            }
        }
        val bytes = artWantBytes
        val devCrc = status?.let { if (it.hasArtCrc) it.artCrc else -1L } ?: -1L      // -1: this firmware does not say which cover it shows
        val onDevice = bytes != null && (devCrc == artWantCrc || (devCrc == -1L && artSentCrc == artWantCrc))
        if (bytes != null && !onDevice && artFailedKey != artWantKey && status?.hasExt == true) {
            val busy = ImageTransfers.busy()
            val sendingOutdated = busy && ImageTransfers.activeKind() == DeviceProtocol.KIND_ART && ImageTransfers.activeCrc() != artWantCrc
            if (!busy || sendingOutdated) {
                val k = artWantKey; val c = artWantCrc
                ImageTransfers.start(
                    DeviceProtocol.KIND_ART, bytes, ArtCache.ART, ArtCache.ART,
                    { ok, reason, _ ->
                        // an abort or a lost link (reason 0) is retried later, a real failure is not
                        if (ok) { artSentCrc = c } else if (reason != 0 && k == artWantKey) { artFailedKey = k }
                        requestSync()
                    },
                    { _, _ -> }
                )
            }
        }
        val hasArt = onDevice
        val artPending = active && !hasArt && artFailedKey != artWantKey && (artWantKey.isNotEmpty() || held || now - trackChangedAt < ART_GRACE_MS)

        // ---- the lyric line. The position is moved by the display lead and the user's correction, and the NEXT line is scheduled to the millisecond:
        // before, a line could only change on the 1 s tick, so every line was up to a second late
        var idx = 0; var prev = ""; var cur = ""; var next = ""
        var untilNext = -1L
        if (lyState == DeviceProtocol.LY_AVAILABLE) {
            val posL = DeviceExtras.Lyrics.leadPos(ctx, pos)
            val c = DeviceExtras.Lyrics.current(posL)
            idx = (c.idx + 1).coerceIn(0, 65535); prev = c.prev; cur = c.cur; next = c.next
            if (playing) untilNext = DeviceExtras.Lyrics.msUntilNext(posL)
        }
        if (untilNext > 0L) { h.removeCallbacks(lyricRun); h.postDelayed(lyricRun, untilNext.coerceIn(20L, 60_000L)) } else h.removeCallbacks(lyricRun)

        // ---- lines the TFT's own ASCII fonts cannot draw (Hindi, Urdu, Korean, ...) reach the display as a picture drawn by the phone. The mask of a line
        // is sent BEFORE the update that makes it current, and the following line's mask is prepared while the current one is on screen, so a line change
        // on the display is a plain swap (no blank band, no flicker)
        if (trackNow != maskTrack) { maskTrack = trackNow; sentMasks.clear(); maskPending.clear(); maskFailed.clear(); lastMaskLine = -1; maskWaitKey = "" }
        var maskOk = lyState == DeviceProtocol.LY_AVAILABLE && LyricScript.needsMask(prev, cur, next)
        if (maskOk && !LyricBandRenderer.canRender(prev, cur, next)) { maskOk = false; DeviceExtras.Lyrics.reportUnrenderable(ctx) }   // no glyphs: transliteration / English instead of boxes
        var maskBlocks = false
        if (maskOk) {
            val mk = maskKey(idx, prev, cur, next)
            if (maskWaitKey != mk) { maskWaitKey = mk; maskWaitSince = now }
            if (!sentMasks.contains(mk) && !maskFailed.contains(mk)) {
                ensureMask(mk, idx, prev, cur, next)
                maskBlocks = now - maskWaitSince < MASK_WAIT_MS
            }
            val n = DeviceExtras.Lyrics.window(idx)               // idx is the 1-based number of the current line, so this is the line after it
            if (n.idx >= 0 && LyricScript.needsMask(n.prev, n.cur, n.next)) {
                val nk = maskKey(n.idx + 1, n.prev, n.cur, n.next)
                if (!sentMasks.contains(nk) && !maskFailed.contains(nk)) ensureMask(nk, n.idx + 1, n.prev, n.cur, n.next)
            }
        }
        // text for the ASCII path (firmware without masks, or a mask still in flight): Latin letters only, transliterated where the original is not Latin
        val tPrev = asciiFor(prev); val tCur = asciiFor(cur); val tNext = asciiFor(next)
        val key = "$src|$hasArt|$artPending|$lyState|$idx|$tPrev|$tCur|$tNext|$isVideo"
        if (!maskBlocks && (force || key != lastMusic2Key || now - lastMusic2At > 30_000L)) {
            if (sendState(DeviceProtocol.music2(hasArt, lyState == DeviceProtocol.LY_AVAILABLE, lyState, idx, src, tPrev, tCur, tNext, artPending, isVideo))) { lastMusic2Key = key; lastMusic2At = now }
        }
    }

    private fun maskKey(line: Int, prev: String, cur: String, next: String): String = line.toString() + "\u0002" + LyricMasks.key(prev, cur, next)
    private fun asciiFor(t: String): String = if (LyricScript.needsMask(t)) LyricsLatin.toAscii(t) else t

    /** Renders the mask on the background thread and, when ready, queues it for the display (in order, ahead of image data). */
    private fun ensureMask(mk: String, line: Int, prev: String, cur: String, next: String) {
        if (maskPending.contains(mk) || sentMasks.contains(mk) || maskFailed.contains(mk)) return
        maskPending.add(mk)
        LyricMasks.request(prev, cur, next) { mask ->
            h.post {
                maskPending.remove(mk)
                if (mask.size == DeviceProtocol.LYR_BYTES) { if (ready && mk != "") sendMask(mk, line, mask) } else maskFailed.add(mk)   // nothing drawable: do not wait for it
                requestSync()
            }
        }
    }

    private fun sendMask(mk: String, line: Int, mask: ByteArray) {
        if (lastMaskLine >= 0 && line != lastMaskLine && line != lastMaskLine + 1) sentMasks.clear()    // a seek: forget what the display may still hold
        maskToken = if (maskToken >= 255) 1 else maskToken + 1
        for (f in DeviceProtocol.lyricBurst(maskToken, line, mask)) sendLyricFrame(f)
        while (sentMasks.size >= 2) sentMasks.removeFirst()                                            // the display keeps two masks
        sentMasks.addLast(mk); lastMaskLine = line
    }

    // ------------------------------------------------------------------ commands from the app
    fun setScreen(id: Int): Boolean { if (!ready) return false; send(DeviceProtocol.screen(id)); return true }

    /** Sends the Wi-Fi details to the device over the encrypted link. Returns false if not connected or the values are not valid. The password is not kept. */
    fun setWifi(ssid: String, pass: String): Boolean {
        if (!ready) return false
        val f = DeviceProtocol.wifiSet(ssid, pass) ?: return false
        send(f)
        prefs().edit().putString("ssid", ssid).apply()           // the name only, for display; never the password
        emitState(); return true
    }
    fun clearWifi(): Boolean { if (!ready) return false; send(DeviceProtocol.wifiClear()); prefs().edit().remove("ssid").apply(); emitState(); return true }
}
