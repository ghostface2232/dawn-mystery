# Dawn Ferry · production art bible

Use the five numbered frames in `references/` as the master. At thumbnail size the viewer should see where the light falls, which way a surface turns and where a person is looking. A wrinkle, fastener or individual hair may disappear. A character's weight and the thickness of a door must survive.

## Value and depth

Paint in four neutral sRGB families. Use approximately #181818 for joined shadow masses, #535353 for unlit local color, #a4a4a4 for planes turned into light and #e5e5e5 for paper, lit edges and lamps. These are anchors. Allow a slight value roll inside a large plane and antialias the edge. Reserve pure white for a lamp core or a glint. Put the strongest contrast at the investigative distance, as on the reader in frame 01. Let distant shore lights recede.

| Surface | Plane construction |
| --- | --- |
| Bulkheads and fittings | Carry one main value continuously across each panel. Turn a narrow second plane around its edge and seat the fixture on a contact shadow. Break value at real reveals, corners or cast-shadow boundaries. |
| Floors | Establish perspective from the door sill and furniture feet. Let a single practical light describe a broad trapezoidal pool. In rain, break its reflection into short horizontal islands interrupted by footsteps, spray and standing water. |
| Cloth | Start at shoulders, elbows, belt or knees. A long fold has a light ridge, a broad turning face and a narrow dark return. Keep a coat hem substantial and let its shadow bridge adjacent folds. |
| Faces | Establish the skull, brow shelf, wedge of nose, cheekbone, jaw and underside of the chin. Turn the far cheek into shadow. Describe age through eyelids, cheek volume, lips and posture. Group hair into masses. |
| Hands | Block palm, thenar mound and knuckle arc first. Show the thumb opposing the grip. Group fingers that are in contact and separate the free fingertips with a short occlusion line. Keep skin grey. |

At 1600 px wide, allow roughly 2–4 px for a near silhouette in contact shadow, 1–2 px at a lapel, hinge or crease, and subpixel edges in the distance. Lose the contour where dark shapes meet. Value alone should turn most facets. Avoid black polygon meshes, uniform comic outlines, crosshatching, repeated triangular noise and cosmetic portrait highlights. Fine monochrome tooth should be visible at native size and disappear at quarter scale. Keep paper grain quiet enough for evidence type.

## Lens, light and color

Stand around 1.60 m above the tread supporting the observer. Start at a 28–35 mm full-frame equivalent for an interior. Retain upright verticals and enough foreground overlap to locate the observer. For the locker bank, move up the stairs and look down over the rail. For a hand-held document, bring the object close and favor 40–55 mm to preserve finger proportions. Position a rectangular ceiling practical, reading lamp or lit table cube before choosing shadows. Give furniture feet and fingers contact shadows. Use the window as a dark reflecting plane. Keep the ferry contemporary with sealed rectangular glazing, modular berth shells, powder-coated steel and laminate. Exclude brass, riveted boiler plates, portholes, varnished vintage interiors, sepia and ambient colored grades.

| Spot endpoint | Placement |
| --- | --- |
| Safety amber #ffb400 | Reflective tabs on life-jacket lockers, two diagonal straps crossing on Kang's padded back, one straight horizontal band on Lee's back. Keep the remaining fabric neutral. |
| Cold cyan #00d4ff | Phone emission and its immediate bounce on a nearby face or fingertip. A dark or inactive screen reads neutral. |
| Crimson #ff0037 | Unlatched lock warning, active ON AIR lamp, cabin 301 blood stain. Blood retains the value of the dark carpet. The blank desk has an unlit lamp. |

Keep all other pixels R=G=B. Use tints or shades of the assigned spot on a neutral base. Each plate has an explicit allowance in `finish.py`. Do not let warm highlights, navigational chrome or costume trim introduce other hues.

## Identity and lettering

The top row of `cast.png` fixes Seo's straight brows, angular cheek, dark low ponytail, epaulettes and belted trench. Her phone is in hand in the lounge. The older woman leaning toward her there is Yoon Sera. The lower row fixes Jung's cap, heavier jaw, folded collar and paper cup. Read the busts left to right as composed, guarded and shaken. In the worker sheet read each front/back pair together. The first two pairs depict the same driver. The last depicts the deckhand.

Use upright industrial sans-serif numerals, centered consistently on the physical panel. Give a label enough local contrast to read through the scene light. Read all sixteen IDs row by row after generation. Verify 204 separately. Reserve all UI copy, diagrams, handwriting, evidence and playback graphics for code. Keep writing faces empty, including paper edges, printer margins and inactive screens. Preserve the clipboard clip, file fastener, phone camera aperture and curved CRT corners when compositing. Inset live type from those obstructions.

## Reproduction

Use built-in Codex image generation at maximum native resolution. Each key in `prompts.json` is one separate image. The exact location scaffold is `shared + "\n\n" + subjects[key]` for lounge, landing, dorm, stern and cabin. Use the same concatenation with cast or workers for people and with the individual object key for plates. Append `"\n\n" + suffixes[key]` when present. The transparent list supplies the tool's transparent_background flag. The lettering specified in a subject overrides the shared default.

Pass the five reference paths in listed order. For the lounge, substitute the supplied `lounge-guide.png` in slot 2. Its upper half contains the complete original frame 02, its lower half the accepted raw cast sheet scaled to fit. This retains all five frames and the identity sheet within the tool's five-file limit. Keep the composition and identity guides distinct in the prompt. Inspect the actual returned dimensions and retain native pixels.

Save results as KEY.png in a source directory. From the repository root run the following with Pillow, NumPy and Arial installed.

```powershell
python tools/paint/bible/finish.py --source SOURCE --board
python tools/paint/bible/finish.py
```

For file-turn, pass the native file-guide.png as input 1 and the five numbered references together in five-frame-guide.png as input 2. The clip file and turn share a 1560 × 855 crop. On the resting file the sheet spans 78% of the frame at its lower edge and 81% of its height. The right-hand desk margin is available for tabs. The two-prong fastener remains in the top margin. The report clipboard uses the same grey board, paper and metal under office light.

The first command neutralizes incidental chroma, preserves native alpha, tests the saved PNGs and lays out the original references beside finished counterparts. The second only tests. The board retains the originals' pixels subject to proportional display resizing. Use the native files for corner coordinates and lettering review. Re-measure the quads after a regeneration, even when dimensions are identical. The visual match matters more than an exact stochastic replay.

