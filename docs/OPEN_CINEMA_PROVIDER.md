# Open Cinema — first connected content source

## Why this source was selected

The existing local options were not equally easy to integrate:

- **Kawogo Movies:** a public catalogue page can be read, but the extracted connector does not return authorized playable media URLs.
- **PearlPlay:** public catalogue metadata is available; its title pages can mark paid unlock requirements, but the current connector intentionally returns no video source.
- **PearlPix:** public catalogue access can return a browser-verification challenge.
- **MunoWatch:** the Android app API contract has been mapped, but it requires a current API base/key, confirmed user session rules and provider playback authorization.

The first working source is therefore a small curated **Open Cinema** shelf of Blender Foundation open movies. This is not a commercial content partnership or a general API provider. It is a simple, stable set of openly licensed films with direct MP4 sample endpoints, suitable for testing the catalogue-to-player path.

## Current titles

| Film | Video source | License | Required attribution |
|---|---|---|---|
| Big Buck Bunny (2008) | Google GTV sample MP4 | CC BY 3.0 | © 2008 Blender Foundation / www.bigbuckbunny.org; retain the film's full credits |
| Sintel (2010) | Google GTV sample MP4 | CC BY 3.0 | © Blender Foundation / www.sintel.org; retain the complete credit scroll |
| Elephants Dream (2006) | Google GTV sample MP4 | CC BY 2.5 | © 2006 Blender Foundation / Netherlands Media Art Institute / www.elephantsdream.org; retain the full movie credits |

Official rights pages:

- Big Buck Bunny: https://peach.blender.org/about/
- Sintel: https://durian.blender.org/sharing/
- Elephants Dream: https://orange.blender.org/

The CC BY terms permit commercial sharing and redistribution when attribution conditions are met. The YAKAFLIX catalogue must not add DRM or other restrictions that conflict with those licenses. Keep these Open Cinema items freely accessible and preserve their complete film credit rolls.

## Implementation

- Three entries are added to the homepage catalogue as **Open Cinema · Blender Foundation**.
- Each item is attached directly to its MP4 URL and uses the existing in-app video player.
- Each details modal displays the attribution and a link to the official license terms.
- The hero Play button opens Big Buck Bunny from the Open Cinema shelf.
- No external provider account, API key, payment credentials, or private API is required.

## Important scope

This is a practical first source for the player and catalogue. It does not provide the current Hollywood/Luganda catalogue from MunoWatch, PearlPlay or PearlPix. Those services remain separate and need their own licensing and playback arrangements before YAKAFLIX can redistribute their films.
