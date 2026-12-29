# Sandala Life audio

## Menu

The default menu has no music or voice track. After an interaction it uses the same Web Audio voices as village exploration. Wind, birds and a passing car use a fixed listener in the menu. Entering the world changes to the real player location and nearby simulated traffic. The menu fades out when leaving the scene.

The optional, local vocal slot is `assets/voice/menu-nasheed.mp3`. Use only an approved child-appropriate vocal-only recording with permission to redistribute in the game and source package. Retain any required attribution. Choose a short loop to keep mobile memory use low. Restart Vite or rebuild with `npm run build`, then increase the vocal slider in the phone settings. It defaults to zero. Omit the file to disable the slot. No external fallback is used. See [Arabic instructions](../assets/voice/README.md).

## Routing and playback

The game creates a shared audio context through `sound.unlock()` on an input gesture. The engine and effects controls remain group faders. Effects include ambience, mechanical vehicle sounds, footsteps, collisions, police, ambulance and interface. Master volume also applies to the separate ringtone, notification and vocal channels. Call and delivery use the ringtone setting. Messages use notification volume. Screen interactions follow the interface control. These sounds use generated, cached samples and a maximum of four concurrent sources.

When the radio or Adhan takes priority, the mixer suppresses incoming alerts, stops the optional vocal and lowers gameplay sound. The Adhan uses its own gain in the shared context, independent of the effects group. The station player handles stream access and radio volume separately. The engine WAV with the legacy `music-5s` filename is used only for combustion engine revs.

## Local checks

Run `node tools/test_mixer.mjs`, `node tools/test_engine_audio.mjs`, `node tools/test_district_audio.mjs` and `node tools/test_prayer_audio.mjs` from the repository root. These use Chrome and Playwright. The mixer test reads the rendered audio signal through an analyser and supplies radio priority as an input. It does not connect to a station or verify broadcast availability.
