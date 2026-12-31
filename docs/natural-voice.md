# Natural voice

The model Kokoro-82M v1.1-zh runs with ONNX Runtime in a [worker](../src/lib/speech/natural/worker.ts), on the processor. On an iPhone
with four cores, it needs about 0.6 s for one second of speech, 2.7 s for five, one second to start, and 770 MB of memory.

- **Say where and what.** `readAloud` and `speak` need the place, and for sentences the words with their pinyin; without them, the device
  reads. A screen sets the place for all its parts with `setVoicePlace` in [place.ts](../src/lib/speech/place.ts).
- **Avoid waiting.** Call `prepareReading` with what probably comes next, as [Review](../src/views/Review.svelte) does; it replaces what was
  prepared before. [sounds.ts](../src/lib/speech/natural/sounds.ts) creates one sound at a time, first what the user waits for, and
  [kept-sounds.ts](../src/lib/speech/natural/kept-sounds.ts) keeps the last 400 in Cache Storage. Long sentences are cut at their pauses, so that
  the beginning is heard early.
- **Readings** are the pinyin of Cipai, written in the signs of the model by [signs.ts](../src/lib/speech/natural/signs.ts).
  [sentence-tones.ts](../src/lib/speech/natural/sentence-tones.ts) changes the tones of 一, 不 and third tones between words. Compared with the
  lexicon of the model, nearly all words of our dictionary have the same syllables; it had more neutral tones.
- **Files** come from Hugging Face, with the revision and checksums in [model.ts](../src/lib/speech/natural/model.ts), in parts of 8 MB, so an
  interrupted download goes on. The program comes from our own server, because it runs with the rights of the page. The service
  worker must not load any of it for everyone; see `globIgnores` in [vite.config.ts](../vite.config.ts). It must pass on the requests
  to Hugging Face itself, or Safari asks for the whole model instead of a part ("The server answered 200"). `dev:ui` has no service worker, so it does
  not show such errors.
- **Headers:** threads need an isolated page, so all files have `Cross-Origin-Embedder-Policy: require-corp`. Anything loaded from another site
  must therefore allow it with CORS. Without isolation, the model uses one thread and is slow.
- **Memory:** the model is closed in the background and after five minutes. A start that never ended is counted, so that an app that iOS
  ended twice does not try again.
- **Another model or the graphics chip:** the version with 8 bits is smaller but noisy and often silent. WebGPU on the iPhone (iOS 27) crashed the page or failed
  with this model in every setting that was tried. Try both again only with a new version of ONNX Runtime or Safari.
- **Voices** are listed in [voices.ts](../src/lib/speech/natural/voices.ts). To add one, add its row and run
  `bun scripts/record-voices.ts`, which prints its checksum and records the examples of the settings, listed in
  [samples.ts](../src/lib/speech/natural/samples.ts).

## Safari on the iPhone

- **Voices.** Safari offers web pages only the built-in simple voices, never the enhanced ones or those of Siri that were downloaded in the
  Settings app, by whatever name. Other browsers on the iPhone have the same ones.
- **Silent mode** mutes Web Audio unless `navigator.audioSession.type` is `playback`, with which the microphone may not work (not tried).
  [player.ts](../src/lib/speech/natural/player.ts) sets it only while it plays.
- **Workers** need the header `Cross-Origin-Embedder-Policy` on every script that they import, and Safari does not say which one lacks it.
