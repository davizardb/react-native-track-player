import { Platform } from 'react-native';
import { setupPlayer, updateOptions, setBrowseTree, setBrowseTreeStyle } from './trackPlayer';
import { AndroidAutoBrowseTree } from './interfaces';
import { Capability } from './constants/Capability';
import { AndroidAutoContentStyle } from './constants/AndroidAutoContentStyle';
import { AppKilledPlaybackBehavior } from './constants';

// Single-flight guard to prevent double initialization
let isAndroidAutoInitialized = false;

/**
 * Setup Android Auto with headless support. This function should be called
 * from the playback service (outside React hooks) to ensure Android Auto
 * works in headless mode (cold start without UI).
 *
 * This function is idempotent - it will only initialize once even if called
 * multiple times.
 *
 * @param browseTree The browse tree structure for Android Auto content hierarchy
 * @param browsableStyle Optional browsable content style (default: CategoryList)
 * @param playableStyle Optional playable content style (default: Grid)
 *
 * @example
 * ```typescript
 * import { setupAndroidAuto } from 'react-native-track-player';
 * import { DemoAndroidAutoHierarchy } from './services/AndroidAutoHierarchy';
 *
 * // In your playback service:
 * if (Platform.OS === 'android') {
 *   await setupAndroidAuto(DemoAndroidAutoHierarchy);
 * }
 * ```
 */
export async function setupAndroidAuto(
  browseTree: AndroidAutoBrowseTree,
  browsableStyle: AndroidAutoContentStyle = AndroidAutoContentStyle.CategoryList,
  playableStyle: AndroidAutoContentStyle = AndroidAutoContentStyle.Grid
): Promise<void> {
  // Only run on Android
  if (Platform.OS !== 'android') {
    return;
  }

  // Prevent double initialization
  if (isAndroidAutoInitialized) {
    console.log('[RNTP] Android Auto already initialized, skipping');
    return;
  }

  try {
    console.log('[RNTP] Starting Android Auto headless setup');

    // Setup player with background flag for headless support
    const setupWithRetry = async () => {
      try {
        await setupPlayer(
          {
            autoHandleInterruptions: true,
          },
          true // background = true for headless
        );
        return undefined;
      } catch (error) {
        return (error as Error & { code?: string }).code;
      }
    };

    // Retry loop for android_cannot_setup_player_in_background errors
    while ((await setupWithRetry()) === 'android_cannot_setup_player_in_background') {
      // Retry on background setup errors
      await new Promise((resolve) => setTimeout(resolve, 1));
    }

    console.log('[RNTP] Player setup complete, configuring Android Auto options');

    // Update options with Android Auto capabilities
    await updateOptions({
      android: {
        appKilledPlaybackBehavior: AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification,
      },
      capabilities: [
        Capability.Play,
        Capability.Pause,
        Capability.SkipToNext,
        Capability.SkipToPrevious,
        Capability.SeekTo,
        Capability.Stop,
        // Android Auto specific capabilities
        Capability.PlayFromId,
        Capability.PlayFromSearch,
      ],
      compactCapabilities: [
        Capability.Play,
        Capability.Pause,
        Capability.SkipToNext,
      ],
      notificationCapabilities: [
        Capability.Play,
        Capability.Pause,
        Capability.SkipToNext,
        Capability.SkipToPrevious,
        Capability.SeekTo,
        Capability.Stop,
      ],
    });

    console.log('[RNTP] Setting Android Auto browse tree');

    // Set browse tree and style
    await setBrowseTree(browseTree);
    await setBrowseTreeStyle(browsableStyle, playableStyle);

    // Mark as initialized
    isAndroidAutoInitialized = true;

    console.log('[RNTP] Android Auto headless setup complete');
  } catch (error) {
    console.error('[RNTP] Android Auto setup failed:', error);
    throw error;
  }
}

/**
 * Reset the initialization flag. This is mainly for testing purposes.
 * @internal
 */
export function resetAndroidAutoInitialization(): void {
  isAndroidAutoInitialized = false;
}
