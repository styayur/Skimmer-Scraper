# Phase 1 exchange contract

The producer owns the package and its declarations. Jielliuq owns solver semantics and the positive list of implemented features. Skimmer owns installation, leases, clock, pilot input, last-mile collision checks and the reviewed replay registry. Each repository retains its own release train.

| Boundary | Common interpretation |
| --- | --- |
| World frame | Right-handed metres, Y up. Vector arrays are x, y, z. World AABBs have closed min/max corners. Each asset uses the same glTF column-major identity transform in this slice. Importers preserve authored positions. Spawn declares two distinct world-space points, position and toward. |
| World identity | Manifest format v2w-hybrid-world, version 1. The tuple of worldId, worldVersion and uint32 seed identifies a recipe instance. Persist the immutable package reference for exact layout recovery. Renderer mode is a presentation setting. |
| Content | An asset ID is a local logical reference. Its lower-case SHA-256 covers file bytes. Check bounded byte length, type, actual format, unique IDs, resolvable dependencies and safe relative content addresses before activation. |
| Asset roles | Mesh supplies visual geometry. Only the dedicated verified collision GLB supplies hybrid physics. The semantic, structural and motion documents are bound separately. A skyline .splat is optional visual content. Previously supported combined GLBs remain available through the existing importer. |
| Solver identity | The host obtains worldId, worldVersion, seed, collisionSha256, motionSha256, transformSha256 and spawnSha256 from the admitted world. Hash the 16 transform values or six spawn values as consecutive finite IEEE 754 doubles, little-endian. Encode both signs of zero as positive zero. |
| Motion | The only new requested capability is static-surface, profile stock. The host and engine bind the replay to the exact fixed-step envelope, solver build and source. A qualification record comes from the host's reviewed registry. Claims inside an imported package cannot add entries. |
| Surface | A stable collider-node surfaceId describes one physical surface within its chunk. A runtime reference also carries world epoch and resource generation. Advancing either makes previous handles stale. |
| Ownership | A query or accepted trajectory pins its collision generation. Deferred eviction closes admission, then releases data after owners finish. Reset first revokes accepted trajectories and pending capture, advances the epoch and cancels imports. Late completions dispose their own resources. Visual mode changes affect visual leases alone. |
| Failure | A missing optional splat falls back to mesh. Required physical content failing validation keeps the world out of flight. Missing qualification or unsupported motion uses the existing Legacy path only where validated physical coverage exists. |

The reviewed architecture branches carry the repository-specific implementation and verification obligations. [V2Wpro #12](https://github.com/styayur/V2Wpro/pull/12) · [Jielliuq #5](https://github.com/styayur/Jielliuq/pull/5) · [Skimmer #112](https://github.com/styayur/Skimmer-Scraper/pull/112)
