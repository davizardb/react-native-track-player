# Adding Custom Actions to Android Notification (RNTP)

## Overview
This guide explains how to add custom actions to the media notification in React Native Track Player (RNTP), specifically for Android. Custom actions appear as buttons in the media notification and can trigger custom functionality in your app.

## Current Implementation

The project already has custom actions configured:

**File:** [src/services/SetupService.ts](src/services/SetupService.ts#L65-L76)
```typescript
customActions: {
  customActionsList: ['like', 'dislike', 'stop'],
  like: 4,
  dislike: 6,
  stop: 5,
}
```

**File:** [src/services/PlaybackService.ts](src/services/PlaybackService.ts#L139-L141)
```typescript
TrackPlayer.addEventListener(Event.RemoteCustomAction, (event) => {
  console.log('Event.RemoteCustomAction', event);
});
```

### Current Icon Mapping

The current implementation uses custom icon resources:

- **like (ID 4)** → Thumbs Up Icon 👍 (custom drawable)
- **dislike (ID 6)** → Thumbs Down Icon 👎 (custom drawable)
- **stop (ID 5)** → Filled Square ⏹️ (custom drawable)

**Why wrong icons can show (dice + crossed arrows):**
The native RNTP mapping in `BundleUtils.getCustomIcon(...)` maps numeric IDs to built-in drawables. In the library’s default mapping, `4` and `5` point to **shuffle** and **ifl_24px** (often rendered as crossed arrows and a dice-like icon), not your `ic_like` and `ic_stop_filled` assets.

**Native mapping (library code):**
- `0` → `hearte_24px`
- `1` → `heart_24px`
- `2` → `baseline_repeat_24`
- `3` → `baseline_repeat_one_24`
- `4` → `shuffle_24px`
- `5` → `ifl_24px`

**Updated mapping for this app:**
- `4` → `ic_like`
- `5` → `ic_stop_filled`
- `6` → `ic_dislike`

To force `like` and `stop`, update the mapping to point to your drawables and make sure the drawables exist inside the **library module** (not only the app module).

**Current Implementation:**
The example app uses these custom actions as follows:

| Action | ID | Icon | File |
|--------|----|----|------|
| `like` | 4 | Thumbs Up 👍 | [ic_like.xml](android/app/src/main/res/drawable/ic_like.xml) |
| `dislike` | 6 | Thumbs Down 👎 | [ic_dislike.xml](android/app/src/main/res/drawable/ic_dislike.xml) |
| `stop` | 5 | Filled Square ⏹️ | [ic_stop_filled.xml](android/app/src/main/res/drawable/ic_stop_filled.xml) |

**Note:** Custom drawable resources (IDs 4, 5, 6) are stored in `/android/app/src/main/res/drawable/` and are referenced by numeric IDs in the RNTP custom actions configuration.

---

## Step-by-Step Guide to Customize Custom Actions

### Current State

The example app now has **3 custom drawable icons**:
- `like` (ID 4) → Thumbs Up 👍 ([ic_like.xml](android/app/src/main/res/drawable/ic_like.xml))
- `dislike` (ID 6) → Thumbs Down 👎 ([ic_dislike.xml](android/app/src/main/res/drawable/ic_dislike.xml))
- `stop` (ID 5) → Filled Square ⏹️ ([ic_stop_filled.xml](android/app/src/main/res/drawable/ic_stop_filled.xml))

### To Add a New Custom Icon

#### 1. Create Icon Drawable

Create a new XML vector file in [/android/app/src/main/res/drawable/](android/app/src/main/res/drawable/):

**Example:** `ic_share.xml`
```xml
<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M18,16.08c-0.76,0 -1.44,0.3 -1.96,0.77L8.91,12.7c0.05,-0.23 0.09,-0.46 0.09,-0.7s-0.04,-0.47 -0.09,-0.7l7.05,-4.11c0.54,0.5 1.25,0.81 2.04,0.81 1.66,0 3,-1.34 3,-3s-1.34,-3 -3,-3 -3,1.34 -3,3c0,0.24 0.04,0.47 0.09,0.7L8.04,9.81C7.5,9.31 6.79,9 6,9 4.34,9 3,10.34 3,12s1.34,3 3,3c0.79,0 1.5,-0.31 2.04,-0.81l7.12,4.16c-0.05,0.21 -0.08,0.43 -0.08,0.65 0,1.61 1.31,2.92 2.92,2.92 1.61,0 2.92,-1.31 2.92,-2.92s-1.31,-2.92 -2.92,-2.92z"/>
</vector>
```

#### 2. Update SetupService.ts

Add the new action to [src/services/SetupService.ts](src/services/SetupService.ts#L65-L76):

```typescript
customActions: {
  customActionsList: [
    'like',
    'dislike',
    'stop',
    'share',        // New action
  ],
  like: 4,
  dislike: 6,
  stop: 5,
  share: 7,         // New ID for custom drawable
}
```

#### 3. Handle Custom Action Events

Update [src/services/PlaybackService.ts](src/services/PlaybackService.ts#L139) to handle the new action:

```typescript
TrackPlayer.addEventListener(Event.RemoteCustomAction, async (event) => {
  console.log('Event.RemoteCustomAction', event);
  
  const track = await TrackPlayer.getActiveTrack();
  
  switch (event.customAction) {
    case 'like':
      console.log('Liked track:', track?.title);
      // Save to favorites
      break;
    case 'dislike':
      console.log('Disliked track:', track?.title);
      // Save to blocked list
      break;
    case 'stop':
      console.log('Stop pressed');
      await TrackPlayer.stop();
      break;
    case 'share':
      console.log('Share track:', track?.title);
      // Open share dialog
      break;
    default:
      console.log('Custom action:', event.customAction);
  }
});
```

#### 4. Build and Test

```bash
cd android && ./gradlew clean && cd ..
npm run android
```

The notification should display all custom actions with their respective icons.

---

## Native Code (How Custom Actions Are Applied)

Custom actions are applied natively in the RNTP service during `updateOptions()`:

- The service reads `customActionsList` and builds `customLayout`.
- Each action’s icon is resolved via `BundleUtils.getCustomIcon(...)` using the numeric ID provided in `customActions`.
- If an icon can’t be resolved, it falls back to `TrackPlayerR.drawable.ifl_24px`.
- The layout and commands are set on the MediaSession’s notification controller, and also provided on `onConnect()`.

This mirrors the Media3 demo approach (see the reference you provided) where a custom layout is assigned to the notification controller.

**Docs reference:** The system derives action buttons from the `MediaSession` command buttons, so custom icons must be set on the `CommandButton` layout. See [Android media controls: custom command buttons](https://developer.android.com/media/implement/surfaces/mobile?hl=pt-br#java).

### When Native Changes Are Required

In most cases, **NO native code changes are required** if you're using RNTP's built-in custom action support. However, you might need native changes if:

1. You want to add **custom icons NOT in the Media3 library**
2. You need to modify the notification layout
3. You want to add more complex notification interactions

### Icon Resource Location (For Custom Icons)

If you need to add **custom icons** beyond those provided by Media3, add them to:

**Path:** `/android/app/src/main/res/drawable/`

The existing project structure shows:
```
android/app/src/main/res/
├── drawable/
│   └── rn_edit_text_material.xml
├── drawable-anydpi-v26/
│   └── ic_launcher_background.xml
├── drawable-nodpi/
│   └── example_appwidget_preview.png
├── drawable-v21/
│   ├── app_widget_background.xml
│   └── app_widget_inner_view_background.xml
└── [other drawable folders]
```

### Media3 Icons in RNTP

Media3 icons are resolved inside the RNTP native layer. The action ID is passed to `BundleUtils.getCustomIcon(...)`, which chooses the actual drawable. If you want deterministic icons, use your own drawables and verify the resolved ID mapping in the native code.

---

## Resource ID Mapping - Custom Icons

### How RNTP Maps Resource IDs

The RNTP service passes the numeric IDs through `BundleUtils.getCustomIcon(...)` and receives a drawable resource ID in return. This is the only authoritative mapping used by the notification UI. If an icon looks wrong, verify the action ID you set in [src/services/SetupService.ts](src/services/SetupService.ts#L65-L76) and the drawable resource you expect it to resolve to.

**Important:** Your app’s drawables live in [android/app/src/main/res/drawable/](android/app/src/main/res/drawable/), but the custom action mapping is resolved in the **library module**. If the library doesn’t contain `ic_like` / `ic_dislike` / `ic_stop_filled`, the mapping will fall back to its built-in icons.

**Current Implementation:**

| ID | Source | Icon | File |
|----|----|------|------|
| 4 | Custom Drawable | Thumbs Up | [ic_like.xml](android/app/src/main/res/drawable/ic_like.xml) |
| 5 | Custom Drawable | Filled Square | [ic_stop_filled.xml](android/app/src/main/res/drawable/ic_stop_filled.xml) |
| 6 | Custom Drawable | Thumbs Down | [ic_dislike.xml](android/app/src/main/res/drawable/ic_dislike.xml) |

### Creating Custom Icons

Custom icon drawables are stored in [/android/app/src/main/res/drawable/](android/app/src/main/res/drawable/) as XML vector files. When you create a new drawable and want to use it as a custom action icon:

1. Create the XML file in the drawable folder
2. Assign it a numeric ID (start with ID 4 and increment)
3. Map it in `customActions` configuration in SetupService.ts

**Note:** The numeric IDs are resolved internally by RNTP. If you need a specific icon, confirm the mapping in the native code and/or use your own drawable resources in `/android/app/src/main/res/drawable/`.

---

## Testing Your Custom Action

### 1. Build and Run

```bash
cd android
./gradlew clean
cd ..
npm run android
```

### 2. Play Media

Start playing a track to display the notification.

### 3. Check Notification

Open the notification shade and verify:
- Your custom action icon appears
- Tapping it triggers the event listener
- Check console logs for the event

### 4. Debug

Monitor logs:
```bash
npm run android:logs
# or
adb logcat | grep -E "Event.RemoteCustomAction|RemoteCustomAction"
```

---

## Common Issues and Solutions

### Issue 1: Icon Not Appearing

**Solution:**
- Verify the drawable resource exists in `/android/app/src/main/res/drawable/`
- Check resource ID mapping in `customActions` configuration
- Ensure the icon file name is lowercase and uses underscores (e.g., `ic_favorite.xml`)
- Clean and rebuild: `cd android && ./gradlew clean`

### Issue 2: Action Not Triggering

**Solution:**
- Verify `Event.RemoteCustomAction` listener is registered in `PlaybackService.ts`
- Check that the action name matches between `customActionsList` and the event handler
- Ensure PlaybackService is properly registered in `index.js`

### Issue 3: Wrong Icon Displaying

**Solution:**
- Verify the resource ID number matches your intended icon
- Check for resource ID conflicts
- Review RNTP native module icon mapping

### Issue 4: Action Works But Nothing Happens

**Solution:**
- Add console.log statements in your event handler
- Verify the switch/case logic correctly matches your action name
- Check that the handler function is actually defined

---

## Advanced: Custom Notification Layout (Native)

If you need a completely custom notification layout, you would modify the RNTP library's native code. However, this is **NOT recommended** as it requires forking the library.

**Native files that handle notifications (in RNTP library, not your app):**
- `NotificationManager.kt` or similar
- `MediaSessionCallback.kt`
- Notification builder classes

For the example app's widget (not the main notification), see:
- `/android/app/src/main/java/com/example/RNTPAppWidget.kt`
- `/android/app/src/main/res/layout/rntp_app_widget.xml`

---

## Summary Checklist

To add a custom action to Android notification:

- [ ] Create icon drawable resource in `/android/app/src/main/res/drawable/`
- [ ] Add action name to `customActionsList` in `SetupService.ts`
- [ ] Map action to resource ID in `customActions` object
- [ ] Add event handler case in `PlaybackService.ts`
- [ ] Implement action logic (favorite, share, etc.)
- [ ] Test on Android device/emulator
- [ ] Verify icon appears in notification
- [ ] Verify action triggers correctly

---

## Example: Current Implementation

The project now has 3 custom drawable icons configured:

### Custom Icon Files Created:

**File:** [android/app/src/main/res/drawable/ic_like.xml](android/app/src/main/res/drawable/ic_like.xml)
```xml
<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M1,21h4V9H1v12zm22,-11c0,-1.1 -0.9,-2 -2,-2h-6.31l0.95,-4.57l0.03,-0.32c0,-0.41 -0.17,-0.79 -0.44,-1.06L14.17,1 7.59,7.59C7.22,7.95 7,8.45 7,9v10c0,1.1 0.9,2 2,2h9c0.83,0 1.54,-0.5 1.84,-1.22l5.15,-8.5c0.05,-0.08 0.1,-0.16 0.1,-0.26v-0.02z"/>
</vector>
```

**File:** [android/app/src/main/res/drawable/ic_dislike.xml](android/app/src/main/res/drawable/ic_dislike.xml)
```xml
<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
  android:width="24dp"
  android:height="24dp"
  android:viewportWidth="24"
  android:viewportHeight="24">
  <path
    android:fillColor="#FFFFFFFF"
    android:pathData="M15,3H6c-0.83,0 -1.54,0.5 -1.84,1.22L1,12v8h4v-7h5l0.95,4.57c0.05,0.23 0.26,0.43 0.5,0.43h0.5c0.28,0 0.53,-0.14 0.68,-0.37L18.41,10c0.06,-0.1 0.09,-0.21 0.09,-0.33V5c0,-1.1 -0.9,-2 -2,-2zm5,0v9h3V3h-3z"/>
</vector>
```

**File:** [android/app/src/main/res/drawable/ic_stop_filled.xml](android/app/src/main/res/drawable/ic_stop_filled.xml)
```xml
<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M6,6h12v12H6z"/>
</vector>
```

### Updated SetupService.ts

**File:** [src/services/SetupService.ts](src/services/SetupService.ts#L65-L76)

```typescript
customActions: {
  customActionsList: [
    'like',
    'dislike',
    'stop',
  ],
  like: 4,        // Custom drawable: Thumbs Up
  dislike: 6,     // Custom drawable: Thumbs Down
  stop: 5,        // Custom drawable: Filled Square
}
```

### Updated PlaybackService.ts

**File:** [src/services/PlaybackService.ts](src/services/PlaybackService.ts#L139)

```typescript
TrackPlayer.addEventListener(Event.RemoteCustomAction, (event) => {
  console.log('Event.RemoteCustomAction', event);
  
  switch (event.customAction) {
    case 'like':
      console.log('Like action pressed');
      break;
    case 'dislike':
      console.log('Dislike action pressed');
      break;
    case 'stop':
      console.log('Stop action pressed');
      TrackPlayer.stop();
      break;
  }
});
```

### Build and Test

```bash
cd android && ./gradlew clean && cd ..
npm run android
```

The notification will display:
- **Like button** (Thumbs Up icon) 👍
- **Dislike button** (Thumbs Down icon) 👎
- **Stop button** (Filled Square icon) ⏹️

---

## References

- **React Native Track Player Docs:** https://react-native-track-player.js.org/
- **AndroidX Media3 Docs:** https://developer.android.com/guide/topics/media/media3
- **Android Vector Drawables:** https://developer.android.com/guide/topics/graphics/vector-drawable-resources
- **Material Icons:** https://fonts.google.com/icons

---

## Notes

- Custom actions are **Android-specific** in this implementation
- iOS uses different notification APIs (Media Player framework)
- For cross-platform actions, you'd need separate iOS implementation
- The RNTP library handles most native complexity for you
- Keep action handlers lightweight to avoid blocking the playback service
