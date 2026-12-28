<h1 align="center">Meow Island</h1>

<p align="center"><strong>Now playing, reminders, and notifications in a cat-inspired floating island for Android.</strong></p>

<p align="center">
  <img src="https://img.shields.io/badge/Android-3DDC84?style=flat-square&amp;logo=android&amp;logoColor=102019" alt="Android">
  <img src="https://img.shields.io/badge/Expo_52-252030?style=flat-square&amp;logo=expo&amp;logoColor=white" alt="Expo SDK 52">
  <img src="https://img.shields.io/badge/ESP32-optional-B69AFF?style=flat-square" alt="Optional ESP32 display">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-PolyForm_Noncommercial_1.0.0-FFA0C8?style=flat-square" alt="PolyForm Noncommercial License 1.0.0"></a>
</p>

<p align="center">
  <a href="#see-it-in-action">Demo</a> ·
  <a href="#what-it-does">Features</a> ·
  <a href="#run-on-android">Setup</a> ·
  <a href="#optional-esp32-display">ESP32 display</a> ·
  <a href="https://meow-island.tech">Project website</a>
</p>

![Meow Island product illustration showing the Android app and the optional ESP32 clock display](docs/readme/product.png)

## See it in action

Play a track in a compatible Android media app. Meow Island shows the track in a compact pill over your current app. Tap the pill to expand the playback controls, then pause without switching apps.

![Animated mockup showing the island expand from a compact track title into playback controls, then pause](docs/readme/island-demo.gif)

*The phone visuals are illustrated previews using sample data. The ESP32 previews below use the firmware’s own screen renders.*

## What it does

| Feature | What you can do |
| --- | --- |
| **Floating island** | Adjust its position and size, show or hide the cat ears, and tap to expand or collapse it. |
| **Music and widgets** | View the active track and artwork, control compatible Android media sessions, and add a home-screen music widget. [Music](docs/MUSIC.md) · [Widget](docs/MUSIC_WIDGET.md) |
| **Notifications, reminders, and timers** | Glance at notification previews, schedule reminders, and start or cancel a countdown. |
| **Screen Time Guardian** | Set daily limits for chosen apps and get cat reactions and repeat reminders when you go over. |
| **Health and wellbeing** | Track steps and water intake, set goals, and enable optional Reels or Shorts limits and website filtering. [Health](docs/HEALTH.md) · [Wellbeing](docs/WELLBEING.md) |
| **Meow Coach** | Chat about habits and routines with an on-device model after importing the model file. [Coach setup](docs/COACH.md) |

> [!NOTE]
> Meow Island is in early development. Overlay behavior, media controls, and background reliability still need broader physical-device testing. Full-screen hiding is best-effort, and screen-time updates can arrive late.

## Run on Android

You’ll need **Node.js 20+**, **JDK 17**, **Android Studio with the Android SDK and platform-tools**, and an Android phone with USB debugging enabled or an emulator. A physical phone is recommended for testing overlay, media, usage access, and Bluetooth features.

```sh
git clone https://github.com/arib-khan/MEOW-Island.git
cd MEOW-Island
npm install
npm run prebuild
npm run android
```

The build uses Expo SDK 52, React Native, TypeScript, and native Kotlin services. The Expo config plugin wires those services into the Android build, so use the native app instead of Expo Go.

Open **Home** in Meow Island, grant the Android access you need, then tap **Start island**.

| Android access | Enables |
| --- | --- |
| **Display over other apps** | The standard floating island |
| **Notification access** | Music detection and controls, notification previews, and reminder previews on the island |
| **Usage access** | Screen Time Guardian and full-screen hiding |
| **Notifications** | Android reminder notifications |
| **Nearby devices** | Pairing with the optional ESP32 display on Android 12+ |

<details>
<summary><strong>Build a local release APK</strong></summary>

After prebuild, run this from the repository root in PowerShell.

```powershell
cd android
.\gradlew.bat assembleRelease
```

On macOS or Linux, run the following commands.

```sh
cd android
./gradlew assembleRelease
```

The APK is normally written to `android/app/build/outputs/apk/release/app-release.apk`. Configure your own signing key for distribution. See the [setup guide](docs/SETUP.md) for SDK configuration and build troubleshooting.

</details>

## Optional ESP32 display

Pair an **ESP32 DevKit V1** and a **240 × 320 ST7789 TFT** over Bluetooth Low Energy. The display cycles through a clock, step goals, now playing, screen time, notifications, and a photo slideshow. The clock can use time sent from the phone over Bluetooth with Wi-Fi turned off.

![Firmware renders with sample data showing the ESP32 clock, step goals, and notifications screens](docs/readme/display-screens.png)

1. Wire the display and flash the sketch using the [firmware guide](firmware/README.md).
2. In the app, open **Settings → Device settings → Find my display**.
3. Select the display and enter the six-digit code from its screen in Android’s pairing dialog.

[Pairing help](docs/PAIRING.md) · [Display integration](docs/DEVICE.md) · [Photo gallery](docs/PHOTO_GALLERY.md) · [Lyrics](docs/LYRICS.md) · [3D-printable enclosure files](meow-island-website/public/models)

## Development and contributing

| Path | What lives there |
| --- | --- |
| [`src/`](src) | React Native screens, components, and app logic |
| [`plugins/`](plugins) | Expo config plugin and native Kotlin code |
| [`firmware/`](firmware) | ESP32 sketch, display rendering, and host tests |
| [`meow-island-website/`](meow-island-website) | Next.js project website |
| [`tests/`](tests) | Automated tests for app logic and native components |

Run the app logic tests with `npm test`. For firmware host tests, see the [firmware guide](firmware/README.md#tests-that-run-on-a-computer).

Bug reports and focused contributions are welcome. For Android bugs, include your phone model, Android version, steps to reproduce, and what you expected to happen. For display issues, include the firmware version and connection log if available. [Open an issue](https://github.com/arib-khan/MEOW-Island/issues)

## License

Meow Island is licensed under the **PolyForm Noncommercial License 1.0.0**. Commercial use requires a separate license from the author. See the [license](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md) for details. Versions previously published under the MIT License remain available under that license to their original recipients.
