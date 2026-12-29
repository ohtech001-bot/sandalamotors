# Quran Radio — Nablus

## Verified source

[إذاعة القرآن الكريم – نابلس](https://quran-radio.com/) identifies its Nablus station on 96.9 FM. See the broadcaster’s [about page](https://quran-radio.com/page/about-us). On 2026-12-29 its public home page exposed the following HTTPS source in the `audio#live-audio-player` element.

```text
https://quran-radio.org:8080/;?type=http&nocache=29
```

The exact URL, including the station’s query parameters, returned HTTP 200 over TLS. The response advertised `audio/mpeg`, `icy-name: Quran Radio Station-Nablus(HQ)`, `icy-url: www.quran-radio.com`, `icy-pub: 1`, 24 kbps and `Access-Control-Allow-Origin: *`. If the station changes its endpoint, recheck its own player and rerun the live test.

The game opens one direct listener connection from the user’s browser when they press Play. The broadcaster receives the network request. There is no audio recording, app-managed cache, relay, rebroadcast server or alternate station. The broadcaster controls live content and availability. Public listening and CORS do not establish a separate license for redistribution, commercial use or endorsement. No such grant was found. [Contact the station](https://quran-radio.com/contact) to confirm terms for a public release. The phone offers the [official website player](https://quran-radio.com/) if direct playback is unavailable.

## Runtime

- The phone and vehicle controls share a single media element. A saved preference never starts a new browser session. A rejected autoplay request waits for a fresh tap.
- The live label requires both a browser `playing` event and a subsequent advance of the media clock with playable data. Buffering, interruptions and failed attempts clear the live state.
- The Adhan and tab visibility have independent holds. Suspension removes the audio source and drops the previous buffer. Resuming reconnects to the current broadcast only when all holds have cleared and user preferences permit it. An explicit pause cancels any pending restart.
- After a network error, stream end or 15 seconds without progress, the player retries after 1.5, 4 and 9 seconds. After that it reports unavailable and waits for Play. Going offline releases the stream. Returning online reconnects only if a listening request remains active. Some networks block port 8080.
- Master and radio levels multiply. On devices that reserve [media volume for hardware controls](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/Using_HTML5_Audio_Video/Device-SpecificConsiderations/Device-SpecificConsiderations.html), the player attempts a gain node in the game’s shared audio context using anonymous CORS. If that graph cannot be created, use hardware volume. Zero still requests mute. An OS audio interruption can require another tap.

## Checks

Run `node --test tools/test_radio.mjs` for seven offline tests. These exercise playback transitions, gesture denial, interruption priorities, reconnection, disposal, muted volume and the fixed-volume path.

The following opt-in tests use a local loopback page, the actual player module and a direct connection to the broadcaster. They require network access and a browser. They check timing and playback state without saving audio.

| Command | Observed 2026-12-29 |
| --- | --- |
| `node tools/test_radio_live.mjs` | Chrome 159 desktop passed. Playback advanced from 0.16 to 6.67 s and the decoded audio counter increased from 1,410 to 20,924 bytes. |
| `node tools/test_radio_live.mjs --android` | Chrome 159 with Pixel 7 emulation passed. Playback advanced from 0.14 to 6.64 s. |
| `node tools/test_radio_live.mjs --android --gain` | Chrome 159 with Pixel 7 emulation and the anonymous CORS path passed. Playback advanced from 0.27 to 6.77 s. |
| `node tools/test_radio_live.mjs --webkit` | WebKit 27.2 for Windows with iPhone 13 emulation stalled before metadata. The 25 s wait expired with no live indicator. A separate local silent WAV also failed in that engine. |

Chrome tests also verified no request before the tap, suspension during the Adhan, a fresh connection afterwards and manual pause. The optional `--gain` flag emulates a read-only media volume control. Use `--webkit=<path>` to select a local Playwright WebKit executable. These are short checks. Availability over a longer session and playback on physical Android Chrome and iOS Safari remain unverified.
