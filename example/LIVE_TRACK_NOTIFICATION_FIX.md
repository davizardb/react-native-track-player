# Android: Live Track Notification & Custom Action Button Fix

## Problem Summary

Two issues were addressed:

### Issue 1: Next/Previous buttons showing for live tracks
When playing a live stream track on Android, the notification shows Next/Previous buttons even when `notificationCapabilities` is set to only `[Play, Pause, Stop]`. This happens because Media3 automatically shows native skip buttons when `Player.COMMAND_SEEK_TO_NEXT` and `Player.COMMAND_SEEK_TO_PREVIOUS` are available.

### Issue 2: Custom action buttons not triggering events
Custom notification buttons (like "Stop") were displayed but clicking them did nothing. This was because Media3 sends custom notification button clicks via `onStartCommand` Intent, not through the `onCustomCommand` callback.

## Solutions Implemented

### Fix 1: Hide Next/Previous for Live Tracks

#### `MusicService.kt` - Dynamic command updates

Added `isCurrentTrackLive()` and `updateCommandsForCurrentTrack()` methods that:
- Detect if the current track is a live stream (via `mediaId` pattern or `isLive`/`isLiveStream` metadata)
- Set `hideNextPreviousForCurrentTrack` flag on the player
- Update the media session with filtered commands

```kotlin
private fun isCurrentTrackLive(): Boolean {
    val currentItem = player.exoPlayer.currentMediaItem ?: return false
    val mediaId = currentItem.mediaId
    
    if (mediaId.contains("livestream", ignoreCase = true)) {
        return true
    }
    
    val extras = currentItem.mediaMetadata.extras
    if (extras?.getBoolean("isLive", false) == true || 
        extras?.getBoolean("isLiveStream", false) == true) {
        return true
    }
    
    return false
}
```

#### `AudioPlayer.kt` - Player-level command filtering

Added `hideNextPreviousForCurrentTrack` property and modified `ExampleForwardingPlayer` to filter commands:

```kotlin
var hideNextPreviousForCurrentTrack: Boolean = false

override fun getAvailableCommands(): Player.Commands {
    if (hideNextPreviousForCurrentTrack) {
        return super.getAvailableCommands().buildUpon()
            .remove(COMMAND_SEEK_TO_NEXT_MEDIA_ITEM)
            .remove(COMMAND_SEEK_TO_NEXT)
            .remove(COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM)
            .remove(COMMAND_SEEK_TO_PREVIOUS)
            .build()
    }
    // ... rest of the method
}
```

#### `ForwardingPlayer.java` - Notify command changes

Added method to notify listeners when available commands change:

```java
public void notifyAvailableCommandsChanged() {
    Commands availableCommands = getAvailableCommands();
    for (Listener listener : listeners) {
        listener.onAvailableCommandsChanged(availableCommands);
    }
}
```

### Fix 2: Custom Action Button Click Handling

#### `MusicService.kt` - Handle custom notification actions

Media3 sends custom button clicks via Intent to `onStartCommand`, not through `onCustomCommand`. Added handling in `onStartCommand`:

```kotlin
companion object {
    private const val MEDIA3_CUSTOM_NOTIFICATION_ACTION = "androidx.media3.session.CUSTOM_NOTIFICATION_ACTION"
    private const val MEDIA3_CUSTOM_NOTIFICATION_ACTION_EXTRA = "androidx.media3.session.EXTRAS_KEY_CUSTOM_NOTIFICATION_ACTION"
}

override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    // Handle custom notification actions from Media3
    if (intent?.action == MEDIA3_CUSTOM_NOTIFICATION_ACTION) {
        val customAction = intent.getStringExtra(MEDIA3_CUSTOM_NOTIFICATION_ACTION_EXTRA)
        if (customAction != null) {
            emit(MusicEvents.BUTTON_CUSTOM_ACTION, Bundle().apply { 
                putString("customAction", customAction) 
            })
        }
    }
    // ... rest of the method
}
```

#### `CustomButton.kt` - Lazy initialization

Changed to lazy property initialization to avoid constructor issues:

```kotlin
data class CustomButton (
    val displayName: String = "",
    val iconRes: Int = 0,
    val sessionCommand: String? = null,
    val onLayout: Boolean = false
) {
    val commandButton: CommandButton by lazy {
        CommandButton.Builder()
            .setDisplayName(displayName)
            .setIconResId(iconRes)
            .setSessionCommand(SessionCommand(sessionCommand ?: displayName, Bundle()))
            .build()
    }
}
```

## How to Mark a Track as Live

Three ways to mark a track as a live stream:

### Option 1: Use `mediaId` containing "livestream"
```javascript
{
  url: "https://example.com/stream",
  title: "My Live Stream",
  mediaId: "my-livestream-station"  // Contains "livestream"
}
```

### Option 2: Set `isLiveStream: true` (recommended - cross-platform)
```javascript
{
  url: "https://example.com/stream",
  title: "My Live Stream",
  isLiveStream: true
}
```

### Option 3: Set `isLive: true` (Android only)
```javascript
{
  url: "https://example.com/stream",
  title: "My Live Stream",
  isLive: true
}
```

## How to Use Custom Actions

### Setup custom actions in `updateOptions`:
```javascript
await TrackPlayer.updateOptions({
  capabilities: [Capability.Play, Capability.Pause, Capability.Stop],
  notificationCapabilities: [Capability.Play, Capability.Pause, Capability.Stop],
  customActions: {
    customActionsList: ['stop'],
    stop: 5,  // Icon index: 5 = ic_stop_filled
  },
});
```

### Handle custom action events:
```javascript
TrackPlayer.addEventListener(Event.RemoteCustomAction, (event) => {
  switch (event.customAction) {
    case 'stop':
      TrackPlayer.stop();
      break;
  }
});
```

**Important**: Always include `customActions` in every `updateOptions` call to prevent them from being cleared.

## Files Changed

| File | Changes |
|------|---------|
| `android/.../service/MusicService.kt` | Added custom action handling in `onStartCommand`, `isCurrentTrackLive()`, `updateCommandsForCurrentTrack()`, constants for Media3 action keys |
| `android/.../models/CustomButton.kt` | Changed to lazy property initialization |
| `android/.../player/AudioPlayer.kt` | Added `hideNextPreviousForCurrentTrack` property |
| `android/.../player/ForwardingPlayer.java` | Added `notifyAvailableCommandsChanged()` method |
| `android/.../model/TrackMetadata.kt` | Added `isLive` property |
| `android/.../model/TrackAudioItem.kt` | Added `isLive` property, implements `LiveAwareAudioItem` |
| `android/.../model/Track.kt` | Pass `isLive` to `TrackAudioItem` |
| `android/.../player/QueuedAudioPlayer.kt` | Added `LiveAwareAudioItem` interface |
| `android/.../models/AudioItem.kt` | Added `isLive` parameter to `audioItem2MediaItem()` |

## Testing

1. Build the Android app
2. Play a track and verify the custom stop button appears in the notification
3. Press the stop button and verify playback stops
4. Play a live track (with `isLiveStream: true` or `mediaId` containing "livestream")
5. Verify the notification shows only Play/Pause and Stop buttons (no Next/Previous)
6. Play a regular track and verify Next/Previous buttons appear

## Notes

- Custom action clicks come through `onStartCommand` with action `androidx.media3.session.CUSTOM_NOTIFICATION_ACTION`
- The custom action name is in the extra `androidx.media3.session.EXTRAS_KEY_CUSTOM_NOTIFICATION_ACTION`
- The `onCustomCommand` callback is still used for non-notification controllers (e.g., Android Auto)
- Changes are applied directly to the library source (no patch-package)
