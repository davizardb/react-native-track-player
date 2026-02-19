package com.doublesymmetry.trackplayer.model

import android.content.Context
import android.net.Uri
import android.os.Bundle
import androidx.media3.common.Rating
import com.doublesymmetry.trackplayer.extensions.NumberExt.Companion.toMilliseconds
import com.doublesymmetry.trackplayer.utils.BundleUtils

abstract class TrackMetadata {
    var artwork: Uri? = null
    var title: String? = null
    var artist: String? = null
    var album: String? = null
    var date: String? = null
    var genre: String? = null
    var duration: Long? = null
    var rating: Rating? = null
    var mediaId: String? = null
    var isLive: Boolean = false

    open fun setMetadata(context: Context, bundle: Bundle?, ratingType: Int) {
        artwork = BundleUtils.getUri(context, bundle, "artwork")
        title = bundle!!.getString("title")
        artist = bundle.getString("artist")
        album = bundle.getString("album")
        date = bundle.getString("date")
        genre = bundle.getString("genre")
        mediaId = bundle.getString("mediaId")
        isLive = bundle.getBoolean("isLive", false) || bundle.getBoolean("isLiveStream", false)

        duration = if (bundle.containsKey("duration")) {
            bundle.getDouble("duration").toMilliseconds()
        } else {
            null
        }

        rating = BundleUtils.getRating(bundle, "rating", ratingType)
    }
}