# UI redesign notes

The visual layer was rebuilt; business logic, native modules and storage are unchanged.

## Structure
- `src/theme/tokens.ts` – the only place colours, spacing, radii, typography and shadows are defined. `src/theme/insets.ts` holds system-bar handling.
- `src/components/` – the design system (`Base`, `Controls`, `Graphics`, `Layout`, `motion`, plus `ReminderCard`, `AppUsageCard`, `MusicPlayerCard`, `DeviceStatusCard`, `IslandPreview`).
- `src/nav.tsx` – tiny route stack (5 bottom tabs, `a/b` routes are pushed pages) with Android hardware-back support.
- `src/ui.tsx` – compatibility layer so older imports (`Card`, `Btn`, `C`, ...) map onto the new tokens.
- `src/screens/**` – one file per screen; large screens are split into sections (`settings/`, `wellbeing/`, `health/`, `device/`).

## Navigation
Bottom bar: Home, Reminders, Screen Time, Health, Device. Wellbeing and Settings are reached from the header shortcuts on every top-level screen.

## Dependencies added
`react-native-svg@15.8.0` (the version Expo SDK 52 expects) and `lucide-react-native@0.462.0`. react-native-svg is a native library: re-run `npx expo prebuild --platform android --clean` once.

## Deliberately not shown (no data/native support)
Pause button, 7/30-day screen time, kcal/km, Focus/Break/Bedtime modes, firmware Update, multi-select display screens. See the hand-off summary.
