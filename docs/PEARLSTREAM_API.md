# PearlStream Uganda integration

## What was recovered from the supplied APK

The APK package is \`androi.pearl.streamug\`. Its app classes include \`ApiClient\`, \`CategoryMoviesActivity\`, \`HomeFragment\`, \`MoviesFragment\`, \`PlayerActivity\`, and \`SubscriptionActivity\`.

The movie catalogue code calls:

\`\`\`text
http://137.184.0.250/api.php?key=kaju&id=1&cat={category}
\`\`\`

The app's category parser references these movie fields:

- \`id\`
- \`name\`
- \`description\`
- \`thumbnail\`
- \`category\`
- \`live_url\`
- \`isFree\`
- \`premium\`

Its player receives \`movieTitle\` and \`videoUrl\`, then uses AndroidX Media3/ExoPlayer. This suggests that catalogue entries can contain a direct media URL; the actual response URL and format still need a live test.

A separate Retrofit client uses \`http://45.79.210.38:8111/api\`; it is not used by the movie category calls documented above. Other AWS endpoint strings and a Pastebin URL are present in the APK but their roles have not been confirmed.

## YAKAFLIX implementation

- \`api/pearlstream.js\` fetches the app's category endpoint server-side. The HTTP API key is not placed in browser code.
- The first catalogue shelves use categories present in the app but not named as Premium: Trending Movies, Animation, Horror, Mini Series and Sci-Fi.
- \`News\` is left out of this first movie connector because it is the app's TV-channel feed.
- Categories explicitly labelled Premium are not requested.
- Rows marked premium or not free are filtered.
- Rows with an HTTP-only or invalid media URL are omitted from playback; only HTTPS stream URLs are passed to the browser.
- \`app.js\` adds the returned items to the existing YAKAFLIX catalogue and feeds the returned stream URL into the in-app player.
- The existing player supports direct MP4, HLS and DASH paths.

## Verification limitation

The APK itself proves what endpoints and model fields the app contains. It does not prove that the upstream service is currently online, that every item in a non-Premium category is free, or that all media can be redistributed on another site. The serverless runtime needs to fetch a live JSON response and playback needs to be tested from YAKAFLIX.

The development container could not reach the upstream IP directly during this inspection. Therefore the connector has not yet been verified against a live PearlStream JSON response. Check the preview's footer status and the \`/api/pearlstream\` response before enabling this catalogue publicly.

## Rights and scope

Use only titles that the app owner has authorised YAKAFLIX to embed or redistribute. A category that is free to watch inside PearlStream is not automatically a redistribution licence. Premium categories and records marked as paid are intentionally excluded; this connector does not bypass any subscription or access check.
