# Android: Hide Next/Previous Buttons for Live Tracks

## Problem Summary

When playing a live stream track on Android, the notification shows Next/Previous buttons even when `notificationCapabilities` is set to only `[Play, Pause, Stop]`. This happens because:

1. **Media3 automatically shows native skip buttons** when `Player.COMMAND_SEEK_TO_NEXT` and `Player.COMMAND_SEEK_TO_PREVIOUS` are available
2. **The library was not considering per-track "live" semantics** when deciding which commands to register

### Related Issues and PRs

- [Issue #2553](https://github.com/doublesymmetry/react-native-track-player/issues/2553): Missing properties in UpdateOptions (icon, color, colorized, pitchAlgorithm)
- [PR #2517](https://github.com/doublesymmetry/react-native-track-player/pull/2517): fix(android): add next prev player commands
- [PR #2565](https://github.com/doublesymmetry/react-native-track-player/pull/2565): fix(android): fix media controls and improve playback event handling

### Key Findings from Issues

1. **Duplicated buttons issue**: When adding `Player.COMMAND_SEEK_TO_NEXT/PREVIOUS`, both native Media3 buttons AND custom RNTP buttons appeared
2. **HyperOS/Xiaomi fix**: Adding the missing player commands fixed Control Center functionality but caused duplicate icons
3. **Solution from comments**: Filter out `CustomCommandButton.NEXT/PREVIOUS` when native commands are present

## Solution Implemented

### Native Android Changes

#### 1. `MusicService.kt` - Dynamic command updates for live tracks

Added a method `updateCommandsForCurrentTrack()` that:
- Detects if the current track is a live stream
- Sets `hideNextPreviousForCurrentTrack` flag on the player
- Notifies listeners that available commands have changed
- Updates the media session with the new commands

```kotlin
private fun isCurrentTrackLive(): Boolean {
    val currentItem = player.exoPlayer.currentMediaItem ?: return false
    val mediaId = currentItem.mediaId
    
    // Check mediaId pattern
    if (mediaId.contains("livestream", ignoreCase = true)) {
        return true
    }
    
    // Check isLive extra
    val extras = currentItem.mediaMetadata.extras
    if (extras?.getBoolean("isLive", false) == true) {
        return true
    }
    
    return false
}

fun updateCommandsForCurrentTrack() {
    val isLive = isCurrentTrackLive()
    
    // Set the flag on the player to control getAvailableCommands()
    player.hideNextPreviousForCurrentTrack = isLive
    
    // Notify listeners that available commands have changed
    player.player.notifyAvailableCommandsChanged()
    
    // Update custom layout - for live tracks, only show stop button
    customLayout = if (isLive) {
        allCustomActions.filter { button ->
            button.sessionCommand?.customAction?.equals("stop", ignoreCase = true) == true
        }
    } else {
        allCustomActions
    }
    
    // Update the custom layout in the notification
    mediaSession.setCustomLayout(
        mediaSession.mediaNotificationControllerInfo!!,
        customLayout
    )
    
    // ... builds player commands excluding SKIP_TO_NEXT/PREVIOUS for live tracks
}
```

#### 1b. `AudioPlayer.kt` - Player-level command filtering

Added `hideNextPreviousForCurrentTrack` property and modified `ExampleForwardingPlayer`:

```kotlin
var hideNextPreviousForCurrentTrack: Boolean = false

override fun isCommandAvailable(command: Int): Boolean {
    if (hideNextPreviousForCurrentTrack) {
        return when (command) {
            COMMAND_SEEK_TO_NEXT_MEDIA_ITEM, COMMAND_SEEK_TO_NEXT,
            COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM, COMMAND_SEEK_TO_PREVIOUS -> false
            else -> super.isCommandAvailable(command)
        }
    }
    // ... rest of the method
}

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

#### 1c. `ForwardingPlayer.java` - Notify listeners of command changes

Added method to notify all listeners when available commands change:

```java
public void notifyAvailableCommandsChanged() {
    Commands availableCommands = getAvailableCommands();
    for (Listener listener : listeners) {
        listener.onAvailableCommandsChanged(availableCommands);
    }
}
```

#### 2. `TrackMetadata.kt` - Added `isLive` property

```kotlin
var isLive: Boolean = false

open fun setMetadata(context: Context, bundle: Bundle?, ratingType: Int) {
    // ... existing code ...
    isLive = bundle.getBoolean("isLive", false)
}
```

#### 3. `TrackAudioItem.kt` - Implements `LiveAwareAudioItem`

```kotlin
data class TrackAudioItem(
    // ... existing properties ...
    override val isLive: Boolean = false
): AudioItem, LiveAwareAudioItem
```

#### 4. `QueuedAudioPlayer.kt` - Added `LiveAwareAudioItem` interface

```kotlin
interface LiveAwareAudioItem {
    val isLive: Boolean
}

private fun parseAudioItem(audioItem: AudioItem): MediaItem {
    val isLive = (audioItem as? LiveAwareAudioItem)?.isLive ?: false
    return audioItem2MediaItem(audioItem, if (parseEmbeddedArtwork) context else null, isLive)
}
```

#### 5. `AudioItem.kt` - Pass `isLive` to media item extras

```kotlin
fun audioItem2MediaItem(audioItem: AudioItem, context: Context? = null, isLive: Boolean = false): MediaItem {
    // ... existing code ...
    .setExtras(Bundle().apply {
        // ... existing extras ...
        putBoolean("isLive", isLive)
    })
}
```

## How to Mark a Track as Live

There are three ways to mark a track as a live stream:

### Option 1: Use `mediaId` containing "livestream"

```javascript
{
  url: "https://example.com/stream",
  title: "My Live Stream",
  mediaId: "my-livestream-station"  // Contains "livestream"
}
```

### Option 2: Set `isLiveStream: true` (recommended - works on both iOS and Android)

```javascript
{
  url: "https://example.com/stream",
  title: "My Live Stream",
  isLiveStream: true  // Cross-platform flag
}
```

### Option 3: Set `isLive: true` (Android only, for backwards compatibility)

```javascript
{
  url: "https://example.com/stream",
  title: "My Live Stream",
  isLive: true  // Android-only flag
}
```

## Files Changed

| File | Changes |
|------|---------|
| `android/.../service/MusicService.kt` | Added `isCurrentTrackLive()`, `updateCommandsForCurrentTrack()`, stored `notificationCapabilities` as class property |
| `android/.../model/TrackMetadata.kt` | Added `isLive` property |
| `android/.../model/TrackAudioItem.kt` | Added `isLive` property, implements `LiveAwareAudioItem` |
| `android/.../model/Track.kt` | Pass `isLive` to `TrackAudioItem` |
| `android/.../player/QueuedAudioPlayer.kt` | Added `LiveAwareAudioItem` interface, pass `isLive` to `audioItem2MediaItem` |
| `android/.../player/AudioPlayer.kt` | Added `hideNextPreviousForCurrentTrack` property, modified `ExampleForwardingPlayer` to check this flag in `getAvailableCommands()` and `isCommandAvailable()` |
| `android/.../player/ForwardingPlayer.java` | Added `notifyAvailableCommandsChanged()` method to notify listeners when commands change |
| `android/.../models/AudioItem.kt` | Added `isLive` parameter to `audioItem2MediaItem()` |
| `example/src/assets/data/playlist.json` | Added `isLive: true` to livestream track |

## Testing

1. Build the Android app
2. Play a track with `mediaId` containing "livestream" or `isLive: true`
3. Verify the notification shows only Play/Pause and Stop buttons (no Next/Previous)
4. Play a regular track
5. Verify the notification shows Next/Previous buttons as expected

## Notes

- The fix is conservative and only affects live tracks
- Both detection methods (mediaId pattern and `isLive` flag) work independently
- Commands are updated dynamically when tracks change via `audioItemTransition` event
- This fix does not use patch-package; changes are applied directly to the library source
