# v0.3 licensing provenance

The original audit covered commit `e9a2c2cd6d722e1bb92bc67b263f731a4c8da2a2`.
For dependencies and assets added since then, see [Credits](../CREDITS.md)
and the [dependency inventory](../licenses/DEPENDENCIES.json).

Git history at that revision identifies
styayur as the original application contributor; the other author is Dependabot,
whose changes update dependency metadata and Actions pins. No separately authored
third-party application source was found. The repository owner expressly authorized
the v0.3 migration. No code or assets were imported from reference games.

New project releases are AGPL-3.0-only. The complete GNU license is in LICENSE,
downloaded from https://www.gnu.org/licenses/agpl-3.0.txt. The previous MIT notice
and permission grant are retained in licenses/PROJECT-MIT-v0.2.0.txt and apply to
the previously distributed code. Historical MIT permissions are not revoked.
v0.1.0 and v0.2.0 tags/releases are preserved.

Third-party components retain their own terms, copyright notices and attribution.
Installed package license metadata is inventoried in licenses/DEPENDENCIES.json;
the v0.3 runtime dependencies used MIT and its bundled fonts used OFL-1.1. Development tools
include Apache-2.0 and other permissive licenses. Their notices remain in their
packages. Player-imported GLBs are local user data, not relicensed project assets.

The live UI links the complete corresponding source repository. Modified network
deployments must satisfy AGPL section 13. Contributors must have authority to
submit their work under AGPL-3.0-only and preserve third-party notices.

The v0.3 candidate static build now emits the full LICENSE, CREDITS and all
licenses/ notices/inventory, and pins its source link to the exact build commit.
Both project license texts and runtime/font notices are verified through HTTP
by the distribution browser test. No reference-game code or assets were copied.

## Aperture dependency inventory

The first Aperture integration used the unmodified Jielliuq 0.3.0 package
under AGPL-3.0-only. Its source archive, license and package digest are recorded
in `CREDITS.md` and `vendor/jielliuq-0.3.0.tgz`. The [current package pins](../vendor/pins.json)
select Jielliuq 0.4.0 for `jielliuq-aperture`.

After changing dependencies, run `npm run licenses:update` and review
`licenses/DEPENDENCIES.json`. The inventory includes every lockfile package,
including optional and development packages. Its lockfile SHA-256 uses UTF-8
with LF line endings so Windows checkouts and CI agree. `npm run build`
runs `npm run licenses:check` and rejects missing or stale license metadata.
This metadata check supplements review of the bundled notices and source;
it does not certify a release.

## v0.9 character radio, music and geometry

The English radio clips are offline renders of the original script in
`art/radio/lines.json`. They use the CMU US SLT voice and ship its original
notice in `licenses/CMU-ARCTIC-SLT.txt`. The authoring scripts use Flite and
opus-tools. The game distributes the rendered clips. Music for the four
world pools is composed by `art/music`. The Unicode selector is a TypeScript
port from mzk with the upstream MIT notice in `licenses/MZK-MIT.txt`.
The WorldForge prototype and both aircraft are project assets. Their
generation and modelling sources are included under `art/`. The release
verifier compares each distributed audio file with the corresponding source.

Mandarin radio calls use the AISHELL-3 Mandarin corpus from Beijing Shell Shell Technology and the Icefall multi-speaker VITS weights published by the k2-fsa project. Both sources specify Apache License 2.0. The authoring script derives three composite character embeddings, renders original game lines on CPU and encodes them as Opus. The radio pack includes the Apache license, credits and authoring instructions. [AISHELL-3](https://www.openslr.org/93/), [model card](https://huggingface.co/csukuangfj/icefall-tts-aishell3-vits-low-2024-04-06/blob/57345c004e13ed640e408c4c29ab56187b18f065/README.md), [rendering instructions](VOICE.md#rendering-the-mandarin-calls).

## Historical v0.6 browser voice

Kokoro JS, Transformers.js and the downloadable ONNX weights and Mandarin
embeddings carry Apache-2.0. ONNX Runtime Web, its common JavaScript bindings,
`pinyin-pro` and Hugging Face's Jinja implementation carry MIT. The
published model and converted voice files are pinned by revision. The
application includes the browser inference runtime with its upstream notices.
The program's English fallback uses OS speech. The build aliases Kokoro's
optional English phonemizer to the project's Mandarin-only boundary, so the
npm-installed GPL eSpeak component and its WebAssembly are absent from the
distributed game. The Node inference backend and image tooling remain
lockfile dependencies of Transformers.js and are excluded from the static build.

The audio queue, interruption and idle release design drew on Siny
(`a31619ba641e64b9d9ff572257e4ca52f66e91f6`). The runtime implementation is
original browser TypeScript and ships no Siny code, native executables or
model files. The project retains the previous MIT notice and AGPL-3.0-only.
