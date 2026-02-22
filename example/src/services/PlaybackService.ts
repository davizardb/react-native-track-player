import { Platform, NativeModules } from 'react-native';
import TrackPlayer, { Event, State, Capability, setupAndroidAuto } from 'react-native-track-player';
import { SetupService } from './SetupService';
import { QueueInitialTracksService } from './QueueInitialTracksService';
import DemoAndroidAutoHierarchy from './AndroidAutoHierarchy';

const { RNTPWidgetModule } = NativeModules;

let isResettingLivestream = false;

const updateNotificationForTrack = async (mediaId?: string) => {
  // Always include customActions to prevent them from being cleared
  const customActions = {
    customActionsList: ['stop'],
    stop: 5,
  };

  if (mediaId === 'smooth-jazz-livestream') {
    // For the Smooth Jazz livestream, only show Play/Pause and Stop buttons
    await TrackPlayer.updateOptions({
      compactCapabilities: [Capability.Play, Capability.Pause, Capability.Stop],
      notificationCapabilities: [Capability.Play, Capability.Pause, Capability.Stop],
      customActions,
    });
  } else {
    // Default notification capabilities
    await TrackPlayer.updateOptions({
      compactCapabilities: [Capability.Play, Capability.Pause],
      notificationCapabilities: [
        Capability.Play,
        Capability.Pause,
        Capability.SeekTo,
        Capability.JumpBackward,
      ],
      customActions,
    });
  }
};

export async function PlaybackService() {
  // Initialize Android Auto first for headless support (outside hooks)
  // This ensures Android Auto works in cold start scenarios without the UI running
  if (Platform.OS === 'android') {
    try {
      await setupAndroidAuto(DemoAndroidAutoHierarchy);
      console.log('[PlaybackService] Android Auto initialized');
    } catch (error) {
      console.error('[PlaybackService] Android Auto setup failed:', error);
    }
  }

  (async () => {
    // For iOS and web, or if Android Auto setup is skipped, proceed with normal setup
    if (Platform.OS !== 'android') {
      await SetupService(true);
    }
    await QueueInitialTracksService();
  })();
  
  console.log('registering playback listeners');
  TrackPlayer.addEventListener(Event.RemotePause, async () => {
    console.log('Event.RemotePause');
    const track = await TrackPlayer.getActiveTrack();
    await updateNotificationForTrack(track?.mediaId);
    TrackPlayer.fadeOutPause();
  });

  TrackPlayer.addEventListener(Event.RemotePlay, async () => {
    console.log('Event.RemotePlay');
    const track = await TrackPlayer.getActiveTrack();
    await updateNotificationForTrack(track?.mediaId);
    TrackPlayer.play();
    TrackPlayer.setAnimatedVolume({
      volume: 1,
    });
  });

  TrackPlayer.addEventListener(Event.RemotePlayPause, async () => {
    console.log('Event.RemotePlayPause');
    if ((await TrackPlayer.getPlaybackState()).state === State.Playing) {
      TrackPlayer.fadeOutPause();
    } else {
      TrackPlayer.play();
      TrackPlayer.setAnimatedVolume({
        volume: 1,
      });
    }
  });

  TrackPlayer.addEventListener(Event.RemoteNext, () => {
    console.log('Event.RemoteNext');
    TrackPlayer.fadeOutNext();
  });

  TrackPlayer.addEventListener(Event.RemotePrevious, () => {
    console.log('Event.RemotePrevious');
    TrackPlayer.fadeOutPrevious();
  });

  TrackPlayer.addEventListener(Event.RemoteStop, async () => {
    console.log('Event.RemoteStop');
    await TrackPlayer.stop();
  });

  TrackPlayer.addEventListener(Event.RemoteJumpForward, async (event) => {
    console.log('Event.RemoteJumpForward', event);
    TrackPlayer.seekBy(event.interval);
  });

  TrackPlayer.addEventListener(Event.RemoteJumpBackward, async (event) => {
    console.log('Event.RemoteJumpBackward', event);
    TrackPlayer.seekBy(-event.interval);
  });

  TrackPlayer.addEventListener(Event.RemoteSeek, (event) => {
    console.log('Event.RemoteSeek', event);
    TrackPlayer.seekTo(event.position);
  });

  TrackPlayer.addEventListener(Event.RemoteDuck, async (event) => {
    console.log('Event.RemoteDuck', event);
  });

  if (Platform.OS === 'android') {
    TrackPlayer.addEventListener(Event.RemotePlayId, async (event) => {
      console.log('Event.RemotePlayId', event);
      // For demonstration purposes, the mediaId of playable mediaItems in the content hierarchy
      // is set to its index, and thus we are able to use TrackPlayer.skip. It's recommended
      // users build their own playback methods and mediaIds to handle playback.
      TrackPlayer.setPlaybackState(event.id);
      TrackPlayer.skip(Number(event.id)).then(() => TrackPlayer.play());
    });

    TrackPlayer.addEventListener(Event.RemotePlaySearch, (event) => {
      console.log('Event.RemotePlaySearch', event);
      // For demonstration purposes, code below searches if queue contains "soul"; then
      // TrackPlayer plays the 2nd song (Soul Searching) in the queue. users must build their own search-playback
      // methods to handle this event.
      if (event.query.toLowerCase().includes('soul')) {
        TrackPlayer.skip(1).then(() => TrackPlayer.play());
      }
    });

    TrackPlayer.addEventListener(Event.RemoteSkip, (event) => {
      // As far as I can tell, Event.RemoteSkip is an android only event that handles the "queue" button (top right)
      // clicks in android auto. it simply emits an index in the current queue to be played.
      console.log('Event.RemoteSkip', event);
      TrackPlayer.skip(event.index).then(() => TrackPlayer.play());
    });

    TrackPlayer.addEventListener(Event.RemoteBrowse, (event) => {
      // This event is emitted when onLoadChildren is called. the mediaId is returned to allow RNTP to handle any
      // content updates.
      console.log('Event.RemoteBrowse', event);
    });
    
    TrackPlayer.addEventListener(Event.PlaybackAnimatedVolumeChanged, (event) => {
      console.log('Event.PlaybackAnimatedVolumeChanged', event.data);
    });
  }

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

  TrackPlayer.addEventListener(Event.PlaybackQueueEnded, (event) => {
    console.log('Event.PlaybackQueueEnded', event);
  });

  TrackPlayer.addEventListener(Event.PlaybackActiveTrackChanged, async (event) => {
    console.log('Event.PlaybackActiveTrackChanged', event);
    const track = await TrackPlayer.getActiveTrack();
    
    if (track?.mediaId === 'smooth-jazz-livestream' && !isResettingLivestream) {
      try {
        // Set flag to prevent recursive calls
        isResettingLivestream = true;
        
        console.log('Resetting player for livestream...');
        
        // Pause current playback
        await TrackPlayer.pause().catch(() => {});
        
        // Reset the player
        await TrackPlayer.reset();
        
        // Update notification capabilities for livestream only
        await TrackPlayer.updateOptions({
          compactCapabilities: [Capability.Play, Capability.Pause, Capability.Stop],
          notificationCapabilities: [Capability.Play, Capability.Pause, Capability.Stop],
          customActions: {
            customActionsList: ['stop'],
            stop: 5,
          },
        });
        
        // Re-add the livestream track and play it
        await TrackPlayer.add([track]);
        await TrackPlayer.play();
        
        console.log('Livestream reconfigured and playing');
        
        // Reset flag after a delay to allow events to settle
        setTimeout(() => {
          isResettingLivestream = false;
        }, 1000);
      } catch (error) {
        console.error('Error resetting player for livestream:', error);
        isResettingLivestream = false;
      }
    } else if (track?.mediaId !== 'smooth-jazz-livestream') {
      // For other tracks, just update notification capabilities
      isResettingLivestream = false;
      await updateNotificationForTrack(track?.mediaId);
    }
    
    RNTPWidgetModule?.updateWidget();
  });

  TrackPlayer.addEventListener(Event.PlaybackProgressUpdated, (event) => {
    console.log('Event.PlaybackProgressUpdated', event);
  });

  TrackPlayer.addEventListener(Event.PlaybackPlayWhenReadyChanged, (event) => {
    console.log('Event.PlaybackPlayWhenReadyChanged', event);
  });

  TrackPlayer.addEventListener(Event.PlaybackState, (event) => {
    console.log('Event.PlaybackState', event);
    RNTPWidgetModule?.updateWidget();
  });

  TrackPlayer.addEventListener(Event.PlaybackMetadataReceived, (event) => {
    console.log('[Deprecated] Event.PlaybackMetadataReceived', event);
  });

  TrackPlayer.addEventListener(Event.MetadataChapterReceived, (event) => {
    console.log('Event.MetadataChapterReceived', event);
  });

  TrackPlayer.addEventListener(Event.MetadataTimedReceived, (event) => {
    console.log('Event.MetadataTimedReceived', event);
  });

  TrackPlayer.addEventListener(Event.MetadataCommonReceived, (event) => {
    console.log('Event.MetadataCommonReceived', event);
  });

  TrackPlayer.addEventListener(
    Event.PlaybackMetadataReceived,
    async ({ title, artist }) => {
      const activeTrack = await TrackPlayer.getActiveTrack();
      TrackPlayer.updateNowPlayingMetadata({
        artist: [title, artist].filter(Boolean).join(' - '),
        title: activeTrack?.title,
        artwork: activeTrack?.artwork,
      });
    }
  );
}
