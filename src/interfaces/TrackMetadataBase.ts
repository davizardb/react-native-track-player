import type { RatingType } from '../constants';

export interface TrackMetadataBase {
  /** The track title */
  title?: string;
  /** The track album */
  album?: string;
  /** The track artist */
  artist?: string;
  /** The track duration in seconds */
  duration?: number;
  /** The track artwork */
  artwork?: string;
  /** track description */
  description?: string;
  /** track mediaId */
  mediaId?: string;
  /** The track genre */
  genre?: string;
  /** The track release date in [RFC 3339](https://www.ietf.org/rfc/rfc3339.txt) */
  date?: string;
  /** The track rating */
  rating?: RatingType;
  /**
   * Whether the track is a live stream.
   * - iOS: Presents the track in the control center as being live
   * - Android: Hides next/previous buttons in the notification
   **/
  isLiveStream?: boolean;
}
