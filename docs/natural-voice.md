# Natural voice

The model Kokoro-82M v1.1-zh runs with ONNX Runtime in a [worker](../src/lib/speech/natural/worker.ts), on the processor. On an iPhone
with four cores, it needs about 0.6 s for one second of speech, 2.7 s for five, one second to start, and 770 MB of memory.

- **Say where and what.** `readAloud` and `speak` need the place, and for sentences the words with their pinyin; without them, the device
  reads. A screen sets the place for all its parts with `setVoicePlace` in [place.ts](../src/lib/speech/place.ts).
- **Avoid waiting.** Call `prepareReading` with what probably comes next, as [Review](../src/views/Review.svelte) does; it replaces what was
  prepared before. [sounds.ts](../src/lib/speech/natural/sounds.ts) creates one sound at a time, first what the user waits for, and
  [kept-sounds.ts](../src/lib/speech/natural/kept-sounds.ts) keeps the last 600 in Cache Storage. Long sentences are cut at their pauses, so that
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
- **Speed:** other ways to split the work are not faster. Measured on the iPhone on 2027-01-01, in seconds for one second of speech: 0.52 to 0.54 with one model and four threads, 0.62 with two,
  0.60 with three, 0.54 with six; 0.60 with two models of two threads each and 0.53 of three, which need twice the memory. Once, the first 24 seconds took twice as long; the reason is unknown.
- **Another model or the graphics chip:** the version with 8 bits is smaller but noisy and often silent. WebGPU on the iPhone (iOS 27) crashed the page or failed
  with this model in every setting that was tried. Try both again only with a new version of ONNX Runtime or Safari.
- **Voices** are listed in [voices.ts](../src/lib/speech/natural/voices.ts). To add one, add its row and run
  `bun scripts/record-voices.ts`, which prints its checksum and records the examples of the settings, listed in
  [samples.ts](../src/lib/speech/natural/samples.ts).
- **English** is read by `af_maple` of the same model, only in the [round for walking](business-logic/walking.md). `af_sol` and `bf_vale` are the other English voices. The server turns meanings and translations
  into signs with [signs.ts](../src/lib/speech/english/signs.ts), from `us_gold.json` and `us_silver.json` of [misaki](https://github.com/hexgrad/misaki/tree/main/misaki/data) and rules for endings. After the meanings of the
  dictionary changed a lot, run `bun run scripts/english-signs.ts`. These cover the first meaning of 98.8% of the HSK words.

## Safari on the iPhone

- **Voices.** Safari offers web pages only the built-in simple voices, never the enhanced ones or those of Siri that were downloaded in the
  Settings app, by whatever name. Other browsers on the iPhone have the same ones.
- **Silent mode** mutes Web Audio unless `navigator.audioSession.type` is `playback`, with which the microphone may not work (not tried).
  [player.ts](../src/lib/speech/natural/player.ts) sets it only while it plays.
- **Locked screen,** tried in the installed app on 2026-12-31 with iOS 27.2 and a test page, 83 seconds with silences of 8 seconds: one long file in an audio element
  and Web Audio with timers went on to the end, while `navigator.audioSession.type` stayed `playback` (not tried without). Web Audio alone gets no player on the locked
  screen. In shorter tries, an audio element that got the next file while locked stayed silent until the screen was on again, and the voice of the device stopped.
- **Pause on the locked screen.** The buttons of the headphones and the locked screen reach the page through `navigator.mediaSession` while a sound file plays. About 30 seconds
  after a pause, iOS stops all scripts, and "play" does nothing until the app is opened ([a report](https://developer.apple.com/forums/thread/762582)). It works if Web Audio
  plays something inaudible the whole time, tried with a pause of 96 seconds; see [round-player.ts](../src/lib/walking/round-player.ts). Playing silence in the file instead keeps the page
  awake too, for more than four minutes, but iOS then takes the pause for playing and sends the wrong button.
  A round for walking with 10 words in one long file was tried on 2027-01-01: it played to its end while locked, and "back" and "play" after a pause worked.
- **Adding sounds while locked** needs Web Audio, as a file cannot grow. So [round-player.ts](../src/lib/walking/round-player.ts) speaks with Web Audio, and a sound element with something
  inaudible gives the buttons. The model goes on working while locked, at the same speed: tried on 2027-01-01 with 20 words, locked after eight seconds. Pause, play,
  next and back arrived while locked, as with the file; the pauses in that test lasted only seconds. The player reports each step to the log of the development server.
- **Workers** need the header `Cross-Origin-Embedder-Policy` on every script that they import, and Safari does not say which one lacks it.
