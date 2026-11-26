# Dawn Ferry art direction samples

Open `public/assets/style-board/comparison.png` for a matched comparison. The eight sibling PNGs retain the generator's 1536 × 1024 native frame. Built-in Codex image generation offered no explicit pixel-size control. Both looks used the same subject descriptions and requested maximum native resolution. The lounge and desk compositions follow references 02 and 03. The locker bank faces the observer for legibility, with the foreground rail establishing the stair viewpoint.

## A · Plane

Build the face and the ferry with the same four value families. Let a continuous cheek plane describe the age and turn of a head, just as a broad side plane describes a pillar. Use thin tapering pen lines at overlaps, wider black shapes where light cannot enter, and subdued paper grain. Keep the black ponytail, coat belt, cap brim and braced feet readable in silhouette. Every joint, coat fold and fixture needs a plausible construction before it is simplified. The desk and stair titles on the board sit outside the frame.

## B · Ink

Lay out the same light and silhouette first. Carry a fine nib around the forms of the cheek, sleeve and steelwork. Change stroke direction at a change of material, add a crossing pass in shadow and join the deepest shadows into solid black. Keep white paper visible on skin, glazing and hard edges. The lighting remains directional and neutral. The narrow clue color must survive the hatch at phone width. Draw age through the shape of the lids, mouth and posture, using the same pen for both people.

## Reproduction

The exact shared scaffold, both style paragraphs, all four subject blocks and the two accepted revision instructions are in `prompts.json`. For each filename, join the following strings in order with two newline characters. Omit the suffix when the file has no corresponding entry.

```text
shared
styles[look]
subjects[subject]
accepted_suffixes[look + "-" + subject] (when present)
```

Use one opaque, landscape built-in generation per plate. These generations used text prompts with the references reviewed during art direction. For new work, keep the first two blocks verbatim and replace the subject. Compare the face, values and lighting beside the approved plates before accepting a variation. Check every digit in the sixteen locker IDs, the ON AIR lettering, the four camera feeds, finger silhouettes and face continuity at native size.

Save the accepted generations as `{look}-{subject}.png` in a source directory. From the project root, run `python tools/paint/style-board/prepare.py SOURCE public/assets/style-board` with Pillow, NumPy and Malgun Gothic Bold available. The finish converts incidental chroma to neutral luminance and maps the clue to a single spot hue per subject. The board places all eight images without cropping or scaling. The first ink stair had bright daylit windows. The first ink desk placed two extra crew in the office. Both were regenerated with the recorded suffixes. The remaining six use their first generations.

## Production allowances

Artist-hours after geometry and character direction are available, extrapolated from the painted pilot's integration allowances. They include image review, corrections and placement. These are planning estimates. Both looks use built-in generation, with no separately purchased asset or paid API call. Each location assumes 2–4 accepted plates for simple coverage or 5–6 for close inspection. Each pose needs one accepted image.

| Look | Simple location | Inspection-heavy location | First full-length identity and pose | Additional pose |
| --- | --- | --- | --- | --- |
| A · Plane | 2–4 h | 4–8 h | 1–2 h | 0.5–1.5 h |
| B · Ink | 3–6 h | 6–12 h | 1.5–3 h | 1–2 h |

The ink allowance adds time for checking hatch scale across viewpoints, separating clues from surface wear and matching the density of facial strokes. New geometry, additional reverse angles and animation production require separate estimates.
