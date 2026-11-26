# Deck 3 asset and render conventions

Run `python tools/blender/rebuild.py` from the checkout with the dedicated Blender 5.3 bridge listening on loopback port 9877. Use `--host` and `--port` to select a different generator instance. The generator clears objects in that instance and exports the complete scene to `public/assets/deck3.glb`. An offline Blender installation can run `blender -b -P tools/blender/deck3.py` directly.

Author in metres, Z up. Positive Blender X enters cabin 301 and positive Y points toward the lounge. glTF converts those axes to X, Y up and negative Z. Keep authored transforms on the hinge, its children and all volumes. Give every visible mesh flat facets and a single linear achromatic `Tone` point colour attribute. Export it as `COLOR_0`. Metal edge bevels, signage and the ferry engraving are geometry. Fixture shadow maps cast the large shadow shapes.

| glTF node extra | Use |

| --- | --- |

| `clue` | One of `amber`, `cyan`, `crimson`. Omit for monochrome. Set it on the emitting mesh itself. |

| `glass: true` | Optically clear glazing, drawn over the opaque pass with Fresnel reflection and depth testing. |
| `backlit: true` | Fabric shade with transmitted light. |
| `collision: true` | Solid axis-aligned box in level space. The moving door slab uses its hinge-local footprint. |

| `volume: true` | Invisible query geometry. Combine with collision for a blocker or with a spot for an evidence volume. |

| `interactable` | Stable interaction ID on the moving root. Children share its focus target. |

| `actor` | Character ID on garment meshes. |

| `spot` | Stable landmark ID. The `body` spot is a volume. The `gap` spot locates the lean position. |

| `lightAnchor` | Fixture location and kind for downstream lighting. |

The renderer batches fixed and hinged geometry separately. It preserves object identity and clue membership per vertex, writes wash, normals, ID and hardware depth, then composites pen marks and spherical hatching. Triplanar grain uses a seeded mipmapped texture sampled in world metres. Clue hue bypasses the lighting quantizer. The physical view uses metre-scaled photo textures, environment lighting from a night HDRI and a filtered interior reflection probe on polished surfaces. Texture assignments live in `src/render/finishes.ts` and licenses in `public/assets/CREDITS.md`.

Click to capture the pointer. Walk with WASD, crouch with C or left Ctrl, toggle roll with R. Hold Space while facing the door to open it. Release Space for the closer. Hold E at the resting door to lean toward the gap. Escape releases the pointer. The canvas emits `focuschange` with the focused ID and prompt key, or null.

Run `pnpm dev` and open `/?shot=ref01` for the reference camera. Press I to toggle ink or load `/?shot=ref01&ink=0` for the physical view. Other fixed cameras are `reverse`, `window`, `gap` and `cabin`. Run `pnpm test:e2e` for the 1584x990 captures, reference comparison and six-frame turn strip. Set `CAPTURE_DIR` to choose their destination and `CHROMIUM_PATH` to select an installed headless Chromium. The sightline test runs with `pnpm test` against the exported GLB.

For exclusive-machine QA, set `FRAME_TIMING=1` when running the capture. It also runs the interactive scene at 1920x1080, excludes the first 30 frames, reports median and 95th-percentile CPU plus GPU completion time across 120 frames, and checks the 8 ms budget.
