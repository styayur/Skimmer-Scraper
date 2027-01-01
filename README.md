# Skimmer-Scraper

Skim rooftops, dive under bridges and follow flocks through nine connected skies. Fly solo or bring up to three wingmates. No account required.

**[Play in your browser](https://styayur.github.io/Skimmer-Scraper/)** · [Windows x64](https://github.com/styayur/Skimmer-Scraper/releases/latest) · [Title screen · 0.9.1 preview](docs/game-off/en-US-title.png) · [Watch a crossing](https://github.com/styayur/Skimmer-Scraper/releases/download/v0.17.0/migration.webm) · [简体中文](README.zh-CN.md)

![Flying with wingmates over the city](docs/game-off/en-US-flight.png)

*Flight view from the [0.9.1 preview](docs/GAME-OFF.md#listing-screenshots).*

[![CI](https://github.com/styayur/Skimmer-Scraper/actions/workflows/ci.yml/badge.svg)](https://github.com/styayur/Skimmer-Scraper/actions/workflows/ci.yml) [![AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-38776b)](LICENSE)

## First flight

[Start in Luminous Subterra](https://styayur.github.io/Skimmer-Scraper/?theme=luminous-subterra&seed=334458&gen=4) in **Free Flight**. Press **Enter** and fly straight along the causeway. When the swifts gather, pull up through the skylight. Press **J** when Silk Expanse appears, or let the flock pass and keep exploring.

The shield absorbs impacts by default. For a timed run, choose **Challenge**. Stay within 32 m of a surface to refill the grace timer (five seconds by default). Hit a wall or run out of time and the run ends. Personal bests stay on your device.

| Action | Default controls |
| --- | --- |
| Pitch down / up | W / S or ↑ / ↓ |
| Roll left / right · yaw left / right | A / D · Q / E |
| Boost · [Surface Glide](docs/SURFACE-GLIDE.md) | Shift / RT · Space / LB |
| Camera · retry · pause | C · R · Esc |
| Flight settings · [atlas](docs/EMERGENCE.md) · worlds · hangar | F · G · U · M |
| Flight guide · radio | H · T |

## Continuum · 0.23.0

Living coasts, the optional director and multi-flight arch repairs require 0.23.0. A V2Wpro 0.15 Atlas carries your visited places and recorded policies.

![Amber Heights with a pilot suggestion from a V2Wpro course](acceptance/continuum/wharf-aim.png)

Press **G** to start at **Copper Delta**, **Windward Isles** or **Hanging Quays**. Follow the amber marker to an overlook or fly your own route. Use **U → Continuum** to turn the director off, adjust its strength, export a map or try a new shoreline based on places you have visited. A copy keeps its own history. Up to eight recent maps stay on this device.

[Explore the living coasts](docs/HORIZONS.md#continuum--0230) · [Retry a Tidal flight](docs/TIDAL.md) · [Edit a map in V2Wpro](https://styayur.github.io/V2Wpro/)

## Horizons · 0.22.0

These routes require 0.22.0. To try them from source, follow [Run locally](#run-locally). The [0.21.1 downloads](https://github.com/styayur/Skimmer-Scraper/releases/tag/v0.21.1) predate Horizons.

Press **G** to choose **Ember Shipyard**, **Turbine Strait** or **Cloudrail Harbor**. The sixteen pairs of lights mark a route above a winding deck. In Free Flight, press **J** to follow it, hold **Shift** to try the bend speed guide, then steer to take over. Challenge leaves the controls with you. The three coasts have their own seeds and records alongside the nine-sky atlas. [Flight guide, direct links and tests](docs/HORIZONS.md)

## Your aircraft and worlds

Open the hangar to import a [GLB aircraft](docs/MODELS.md). For a [custom world](docs/WORLD-IMPORT.md), keep the original GLB alongside the seed to fly the same layout again. Models stay on your device. The [Windows client](docs/windows-desktop.md) also supports [world packs](docs/world-pack-v1.md).

Local wingmates need no key. Optional cloud [radio](docs/RADIO.md) and [voice](docs/VOICE.md) services can send messages, flight context, audio or speech text to your provider and incur charges. Keys stay in page memory. Microphone input starts off. Once enabled, hold **V** to record and release to send.

## Tidal routes and earlier flights

[Immersion II · 0.21.0](docs/TIDAL.md) adds two Tidal routes, twelve arches and three moving decks. Press **P** to photograph your last four seconds, **I** to inspect a flight locally and **K** to save the first minute of positions. See [published builds](https://github.com/styayur/Skimmer-Scraper/releases).

Version 0.18 adds an [Estuary crossing](https://styayur.github.io/Skimmer-Scraper/?theme=v2w091-estuary&seed=8131&gen=4). Only worlds with the `v2w091-` prefix use that version of the stream. See [flight links and compatibility](release-notes/v0.18.0.md).

In an integrated build, open [Migration Deck](acceptance/kinematogenesis/README.md) with `?motion=kinematogenesis&region=migration`. K saves, L replays. Clear the query for the normal flight path.

## Run locally

Use a WebGL2 browser. From a checkout with Node.js and npm installed, run

```sh
npm ci
npm run dev
```

For a production preview, run `npm run build` then `npm run preview`. See [architecture](docs/ARCHITECTURE.md), [verification](docs/ACCEPTANCE.md) and [releases](https://github.com/styayur/Skimmer-Scraper/releases).

## License

[AGPL-3.0-only](LICENSE). Versions 0.1.0 and 0.2.0 retain their [MIT license](licenses/PROJECT-MIT-v0.2.0.txt). See [credits and third-party notices](CREDITS.md) and [license history](docs/LICENSE-AUDIT.md).
