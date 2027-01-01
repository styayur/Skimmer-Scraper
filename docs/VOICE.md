# Voice radio

Press **F** and choose **Advanced settings → Voice radio**. A fresh profile starts
with captions. Enable the character radio for event calls and short
risk calls. Routine wingmate chatter stays in the radio transcript. Flight
warning cues are part of the separate game audio and HUD. Microphone input starts off on each page
load. With input enabled, hold **V** or the in-flight talk button, speak,
then release to send. **Esc** cancels the clip. **Advanced settings → Controls and gamepad** allows
an unused gamepad button to be assigned to push-to-talk. Supply `-1` to clear
the assignment. Choose Chinese or English for on-device recognition,
wingmate replies and ambient radio reports.

The browser asks for microphone permission the first time you press to talk.
Grant permission and wait for the recording indicator before speaking. If you
released the button while the prompt was open, hold it again. Recording ends
after 12 seconds or when you release. The microphone is also released when
you cancel, pause, switch worlds, hide the game or leave the page. Press **T** to
use text whenever microphone input is unavailable. Voice output can be turned
off while keeping subtitles. Starting a transmission or clearing the radio
stops playback. A risk alert can interrupt routine speech. Pausing, restarting
or changing worlds clears pending calls. Radio history records each report when
it arrives. A spoken subtitle appears when the clip starts or the first PCM
buffer starts on the audio clock. It clears when the source ends or another
transmission interrupts it. Muted game audio, a missing clip or a failed
speech request leaves the message available as text. The radio panel's own
mute control keeps incoming reports in history.

## Provider choices and budgets

- **On-device recognition** uses the browser's on-device speech recognition with an
  installed Chinese or English language pack. Use **Prepare local language pack**
  to check or download one. Device transcripts go to the local wingmate
  controller. Browsers without on-device recognition still support text.
- **Character radio** plays bundled Mandarin and English Opus clips, selected by event, speaker and language. Chinese and English captions remain available. Free-form text remains in the transcript.
- **DeepSeek input** sends the released recording directly to the DeepSeek
  ASR endpoint. The transcript goes through the same dialogue and validated
  flight orders as typed requests. **DeepSeek output** sends wingmate lines to
  the provider and plays the returned audio as it arrives. Two provider voices
  are available. Callsigns, playback rate and stereo position distinguish the
  wingmates. Unstarted cloud speech may use the same local event clip. Other replies remain captioned.

Connect your own DeepSeek key under **Advanced settings → AI model** before using either
DeepSeek option. The provider can charge for speech recognition, model tokens
and synthesis. The page limits speech recognition (ASR) to 10 clips and
60 seconds, rounded up per clip. Speech synthesis (TTS) allows up to 18 requests
and 1,200 estimated billable characters. Each Han character counts as two.
Both services draw on the overall request budget. Together they can use at
most 70% of it, rounded up. With the default 20 requests, that leaves at most
14 voice requests, even if neither service has reached its own limit. Reconnecting on the
same page retains the budgets. If a budget is reached, local flight and text
stay available.

## Data and playback

The browser keeps audio in memory for the active clip or transmission.
The renderers and runtime catalog both read `art/radio/lines.json`. Each
speaker/event pair has a stable catalog ID. At report time the game resolves the
speaker, locale, exact text and clip together. History and playback share that
immutable line. Free-form replies carry their own text and locale. The optional
cloud provider receives that text verbatim. Each queued transmission gets a
fresh playback ID, including consecutive acknowledgements of the same command.
The voice debug snapshot keeps the last 32 playback transitions.

Run `python3 art/radio/render.py` with Flite 2.2 (SLT) and opus-tools to render
the English clips. Run `python3 art/radio/verify_sample.py en-US` to re-render
one sample per character and compare the packaged bytes. For Mandarin use
`python art/radio/verify_sample.py zh-CN --model-dir PATH --ffmpeg FFMPEG` in the
authoring environment below. The verifier writes generated audio to a temporary
directory. The results for this phase are in
[`radio-en-US.json`](../acceptance/v091/radio-en-US.json) and
[`radio-zh-CN.json`](../acceptance/v091/radio-zh-CN.json).

### Rendering the Mandarin calls

Each character combines four adult female speaker embeddings from the multi-speaker AISHELL-3 model. The character groups use distinct source embeddings and delivery speeds. The source model runs on the author's CPU. The game reads the resulting mono Opus files alongside the English calls.

Install `sherpa-onnx`, `onnx`, `numpy` and `soundfile` in a Python authoring environment. Extract the upstream `vits-icefall-zh-aishell3.tar.bz2` archive and run the command below with FFmpeg and its libopus encoder on PATH. The script checks the ONNX file digest. The original model and corpus both use Apache License 2.0. [Model card at the pinned revision](https://huggingface.co/csukuangfj/icefall-tts-aishell3-vits-low-2024-04-06/tree/57345c004e13ed640e408c4c29ab56187b18f065), [model archive](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-icefall-zh-aishell3.tar.bz2), [AISHELL-3 corpus](https://www.openslr.org/93/), [speaker metadata](https://huggingface.co/datasets/AISHELL/AISHELL-3/blob/466cda9/spk-info.txt).

```sh
python art/radio/render_mandarin.py /path/to/vits-icefall-zh-aishell3
```

## Design reference

Siny uses a bounded audio queue, backpressure between synthesis and the
player, cancellation, half-duplex capture and idle resource release. The
browser implementation uses those design ideas with TypeScript, local event clips and Web Audio. Reference code and native binaries stay in Siny.
[Queue and playback design](https://github.com/styayur/siny/blob/a31619ba641e64b9d9ff572257e4ca52f66e91f6/crates/tinytts/docs/architecture.md) · [Siny source and licenses](https://github.com/styayur/siny/tree/a31619ba641e64b9d9ff572257e4ca52f66e91f6)

## Paid browser acceptance on Windows

Use desktop Chrome with Direct3D 11. For a free check with simulated audio
and provider responses, run `npm run test:e2e -- voice-radio.spec.ts` after
building and installing Playwright Chromium.

The following test contacts DeepSeek and sends the recording. Use a test
phrase without personal information. Set `SKIMMER_VOICE_EVIDENCE_DIR` to a
new directory outside the checkout to avoid overwriting historical files.
The screenshots and report can contain subtitles and dialogue.

Serve your own production build with `npm run preview -- --port 4178 --strictPort`.
In a second terminal, set `SKIMMER_REAL_VOICE=1` and provide
`DEEPSEEK_API_KEY` in the environment. For a spoken test fixture, set
`SKIMMER_VOICE_WAV` to a local WAV containing “KITE-2 scout left”. To exercise
an actual input device and Chrome's permission prompt, set `SKIMMER_REAL_MIC=1`
and manually say the command while holding **V**. Run `node scripts/voice-evidence.mjs`.
The paid check does not record
browser traces, request headers or raw audio.
