# PeoplesHub mobile: STAR log

Append-only.

## 2026-12-24: Check in from the home screen widget without opening the app

- **Situation:** the Android widget's button opened the app for every punch. The recorded reason was that a background punch needs the background location permission. Testing also showed the app had never updated the widget.
- **Task:** punch from the widget with the app closed, without a new location permission and without creating false remote-work records.
- **Action:** used Android's exemption for foreground services started from a widget tap. Added `modules/widget-punch` (a `location` service running a headless JS task), a config plugin that hooks the provider expo-widgets generates, and `src/lib/widget-punch.ts` on top of the existing punch outbox. Moved task registration to `index.ts`, because expo-router loads no layout in a headless start. Tracing a widget stuck on "Checking in…" led to Metro resolving `attendance-widget.ts` (a no-op) before `attendance-widget.android.tsx`; renamed it to `.tsx`.
- **Result:** on an Android 17 emulator with a debug build and a mock API, a tap on a force-stopped app checked in while the launcher stayed in front. Check-out, an offline punch (queued), a server refusal and a removed location permission (nothing recorded, no crash) also behaved as designed.
