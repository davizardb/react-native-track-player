## Headless Android Auto → App State Sync

### Overview

This document explains how the player state started from the Android Auto DHU (demo head unit) while the app runs headless is reflected in the mobile app UI when the app is later opened in the foreground.

### Flow

- **Headless start**: The app registers a headless playback service (`PlaybackService`) via `TrackPlayer.registerPlaybackService()` (see [index.js](index.js) / [src/index.ts](src/index.ts)). The headless service initializes Android Auto and player listeners.
- **AA DHU selection**: When a track is selected on the Android Auto DHU, the headless `PlaybackService` receives the event, updates the queue/playback state via `TrackPlayer` APIs, and starts playback in the background.
- **Device closed**: The mobile app UI may be closed (app process not visible) while the headless service keeps the player state active and notifications are managed by the service.
- **Open mobile app**: When the user opens the mobile app in the foreground, the UI calls `SetupService()` and reads the current queue and active track via `TrackPlayer.getQueue()` and hooks such as `useActiveTrack()` so the UI reflects the state that the headless service established.

### Why this works

- The headless `PlaybackService` runs the same `TrackPlayer` instance and persists playback state independent of the UI process, so updates made by the AA DHU are applied to the player backend.
- On foreground mount, the app queries the backend (queue/active track) and registers listeners; therefore the UI syncs to the existing playback state instead of assuming an empty player.

### Relevant files

- **Headless service registration**: [index.js](index.js) / [src/index.ts](src/index.ts) where `TrackPlayer.registerPlaybackService(() => PlaybackService)` is called.
- **Headless listeners & Android Auto**: [src/services/PlaybackService.ts](src/services/PlaybackService.ts)
- **Foreground setup and queue sync**: [src/App.tsx](src/App.tsx) – the app now calls `SetupService()` on UI mount and checks `TrackPlayer.getQueue()` to populate the UI.

### How to verify

1. Start the app so that the headless service is registered (app may run headless via the usual developer flow).
2. Open Android Auto DHU and select a track (confirm the headless logs show the selection or playback events).
3. Close the mobile app UI (background or removed from recent apps), leaving the headless service running.
4. Re-open the mobile app – the UI should display the active track and controls that reflect the AA DHU-initiated playback.

Check logs for these indicators:
- Headless startup / Android Auto init: console logs from `PlaybackService`.
- Event handling: logs for `Event.RemotePlay` / `Event.RemotePlayId` / `Event.RemoteSkip` etc.
- Foreground setup: logs from `SetupService()` and `useSetupPlayer()` in [src/App.tsx](src/App.tsx).

### Troubleshooting

- If the UI does not reflect the AA selection, ensure the app foreground calls `SetupService()` before querying the queue (see [src/App.tsx](src/App.tsx)).
- Confirm the `PlaybackService` is registered in the same bundle the device is running (headless must be available to AA DHU).
- Check for errors in logcat (Android) related to `TrackPlayer.setupPlayer` or background initialization.

### Notes

- This repository was updated to call `SetupService()` on foreground mount to ensure the UI syncs with the headless player state. See [src/App.tsx](src/App.tsx) for the change.
