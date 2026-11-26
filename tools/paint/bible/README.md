# Dawn Ferry · production art bible

Use the five numbered frames in `references/` as the master. At thumbnail size the viewer should see where the light falls, which way a surface turns and where a person is looking. A wrinkle, fastener or individual hair may disappear. A character's weight and the thickness of a door must survive.

## Value and depth

Paint in four neutral sRGB families. Use approximately #181818 for joined shadow masses, #535353 for unlit local color, #a4a4a4 for planes turned into light and #e5e5e5 for paper, lit edges and lamps. These are anchors. Allow a slight value roll inside a large plane and antialias the edge. Reserve pure white for a lamp core or a glint. Put the strongest contrast at the investigative distance, as on the reader in frame 01. Let distant shore lights recede.

## Drawing the light

Before adding seams or features, sketch the entire frame in four flat values. Choose one long cast shadow that passes across two objects. In 01 the slant across the wall gives the reader and door handle a place to stand out. In 02 the seated coats join into a dark mass around a tiny lit phone. In 04 the stair light cuts a large wedge out of the surrounding night. At quarter size those decisions should still be visible.

| Surface | Where to divide the drawing |
| --- | --- |
| Walls and furniture | Let a wall stay one unbroken value until a real shaft of light reaches it. Carry the same shadow across a door reveal or the arm of a sofa. Use a short contact line to distinguish overlapping parts. |
| Floors | Place a single long wedge from the practical light. On wet decking, interrupt its reflection with a handful of horizontal strokes. Spend the finest strokes on the wake, rain near a lamp, and evidence. |
| Clothing and bedding | Describe gravity with the hem and the outside contour. Choose two or three folds that show how weight pulls from a shoulder, belt or mattress edge. Join the shaded sleeve and torso wherever they meet. |
| Faces and hair | Draw the likeness in silhouette, brow, gaze and mouth. Paint a connected side shadow and leave most of the lit cheek quiet. A cap brim can shade both eyes with one stroke. Gather the hair into one dark mass and break its edge only where a lock turns. |
| Hands | Draw the gesture of the wrist and the opposition of thumb and fingers. Join touching fingers in shadow. Reserve a short crease for the knuckle carrying the grip. |

At 1600 px wide use roughly 2–4 px at a near overlap, 1–2 px for a lapel or lid, and a disappearing line in the distance. Let an edge fade where values meet. Use a soft step within a broad field only when it helps the eye follow light. Fine neutral paper tooth disappears at quarter scale.

Reject evenly tessellated patches across cheeks, hair, fabric or cushions, repeated triangular highlights, mannequin posture, toy proportions, hard glossy materials and outlines around every change of tone. Reject a flat vector treatment with uniform outlines and identical fill shapes. Leave room in the drawing for large quiet areas. Detail belongs where someone looks, touches or discovers evidence.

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

Use built-in Codex image generation at maximum native resolution. Each subject key in `prompts.json` produces one image. For locations and character sheets join `shared` and `subjects[key]` with two newlines. For the approved interface originals use their recorded `interfaceOriginalShared` paragraph in the same slot. Append two newlines and the matching suffix when present. The transparent list supplies the transparent_background flag. The subject specifies any permitted lettering.

Pass the five reference paths in listed order unless the manifest gives an ordered list of replacement inputs. For the lounge, begin with the earlier accepted blocking in `lounge-start.png`. The guide accompanying it contains reference 02 and the revised cast drawing, and the five-frame guide supplies the entire reference set. Retain the original position of the observer and use Seo's drawing to fix her contour, hair part and clothing in the new scene.

Save results as KEY.png in a source directory. From the repository root run the following with Pillow, NumPy and Arial installed.

```powershell
python tools/paint/bible/finish.py --source SOURCE --illustrations-only --board
python tools/paint/bible/finish.py
```

For file-turn, pass the native file-guide.png as input 1 and the five numbered references together in five-frame-guide.png as input 2. The clip file and turn share a 1560 × 855 crop. On the resting file the sheet spans 78% of the frame at its lower edge and 81% of its height. The right-hand desk margin is available for tabs. The two-prong fastener remains in the top margin. The report clipboard uses the same grey board, paper and metal under office light.

The first command finishes only the seven location and character drawings, tests every saved artwork PNG and rebuilds the comparison board. The worker ink mask follows the two jacket backs in this drawing. Measure the band bounds again for a new composition. The second only tests. The board retains the originals' pixels subject to proportional display resizing. Use the native files for corner coordinates and lettering review. Re-measure the quads after a regeneration, even when dimensions are identical. The visual match matters more than an exact stochastic replay.
