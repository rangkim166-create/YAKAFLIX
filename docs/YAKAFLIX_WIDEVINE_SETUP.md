# YAKAFLIX protected playback (Widevine)

## What is implemented

The browser player now has an optional Widevine playback path powered by Shaka Player 5.3.8. Existing clear MP4 and HLS playback remains on its previous path.

When a trusted catalogue/playback response supplies a `drm` object, YAKAFLIX configures the browser's Encrypted Media Extensions (EME) path with the declared Widevine license-server URL. The browser's supported CDM handles the content keys; YAKAFLIX does not extract, store, or expose content keys.

## Playback object contract

The title object passed to `playTitle(item)` must include:

```js
{
  streamUrl: "https://media.example/asset/manifest.mpd",
  drm: {
    keySystem: "com.widevine.alpha",
    licenseServerUrl: "https://license.example/widevine"
  }
}
```

The values above are illustrative only. They are not real provider endpoints. Populate them only from a provider-authorised playback response. The current catalogue loaders do not yet supply this object, so no current provider title becomes playable merely from this code change.

## Requirements

1. The provider must permit playback in an external web player and issue a valid license for the signed-in entitled user/device.
2. The stream manifest, media segments, and license endpoint must use HTTPS. Shaka's DRM guidance explains that EME requires a secure origin and that HTTPS pages also require HTTPS media resources: <https://github.com/shaka-project/shaka-player/blob/main/docs/tutorials/drm-config.md>.
3. The manifest, segments, and license server must allow the YAKAFLIX origin through the appropriate CORS policy.
4. The browser/device must support EME and the Widevine key system. If it does not, the player reports that protected playback is unavailable.
5. If the license service needs credentials or a short-lived playback token, issue them through a server-side, entitlement-checked flow. Do not put provider secrets, permanent bearer tokens, or content keys in `app.js`, public catalogue rows, or browser storage. A server-side license proxy is not included until the provider's real license protocol and entitlement rules are known.

## Security behavior

- Only `com.widevine.alpha` is enabled by this adapter.
- The license URL must be HTTPS and cannot contain URL-embedded username/password credentials.
- DRM titles never expose the download link.
- A protected playback failure does not trigger a clear-stream or alternate-source fallback.
- No DRM bypass, key extraction, subscription bypass, or license forgery is implemented.

## Still unknown

Static inspection of the supplied APK recovered Media3/ExoPlayer and HLS-related code, but it did not establish which DRM key system, if any, is used for the specific movie streams. Widevine support here is a standards-based YAKAFLIX capability, not proof that MunoWatch uses Widevine or that its streams are licensed for third-party embedding.

To make a particular provider title play, YAKAFLIX still needs a valid authorised manifest URL, the actual key-system type, a provider-approved license URL/flow, and a successful entitlement response. Without those, the player can be ready but cannot decrypt protected content.
