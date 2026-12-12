# 3d-look.md: the 3D story short, as rules

Measured on 12 Dec 2026 with `scripts/measure.py`: the 14 top 3D story shorts from four YouTube Shorts searches
("3d animated history", "3d animation facts", "deepest hole in the world animation", "3d animated documentary").
About 234.5 million views between them (search tiles; one has 171 million, the other 13 together 63.5 million).
Downloaded at 480p for measuring only, never shown or reused. Check your own frames with `scripts/measure_stills.py`.

## The numbers
Medians of the 14, the middle half of them (25th to 75th percentile), our first version from a plain prompt (median of
15 stills) and our final after 8 fix rounds (the Kola short in `examples/kola/`).

| number | what it means | top 3D shorts | middle half | v1, plain prompt | final |
|---|---|---|---|---|---|
| luma | brightness 0-255 | **108** | 82-129 | 70 | 112 |
| dark | share of the frame in deep shadow (below 40) | **5 %** | 3-22 % | 33 % | 2 % |
| contrast | spread of brightness (std) | **41** | 38-46 | 57 | 41.5 |
| sat | colour saturation 0-255 | **93** | 77-126 | 135 | 94 |
| warm | red minus blue | **+16** (warm) | +5 to +34 | +3 | +23 |
| edges | detail on screen (share of edge pixels) | **0.066** | 0.045-0.097 | 0.071 | |
| hi | share of the frame above 220 (highlights, glow) | **0.5 %** | 0.4-1.2 % | | |
| motion | change between frames 0.5 s apart | **23.5** (always moving) | 18-28 | | |
| shot length | | **16 s**: most are one continuous camera move; 4 of 14 cut every 2-4 s | 4.7-23 s | 7 shots | 7 shots, the camera moving in every one |
| length | | **36 s** | 23-50 s | 27 s | 27 s |

## Rules

1. Bright, not moody.
   Average brightness 100-115 of 255. Under 8 % of the frame in deep shadow. A black sky or a black backdrop fails.
   Dark and moody looks good on a big monitor; in a phone feed full of bright videos it's a black rectangle.
   (v1: 70 and a third of the frame black. Our moody night shot: 54 and half the frame black.)
2. Soft contrast, medium saturation.
   Contrast (std) 38-45, saturation 85-100. Neon and pitch black both read as "game", not "film".
3. Warm grade.
   Red about 10-20 above blue. A cold scene (snow, night, ice) still gets a warm light source in frame: floodlights,
   a lit window. A warm subject needs the opposite: a cool backdrop and a neutral fill, or it ends up at +25 to +30.
4. The camera never stops.
   Something moves on screen every frame: a push, an orbit, a track, a crane, a fall. Every shot moves from its first
   frame to the cut (`move()` in `templates/three/cam.tsx` keeps drifting after it lands). Cut on the voice, not on a timer.
5. One sharp subject.
   Depth of field on the subject (`Look` focuses on `cam.target`), the background softer. Detail stays where the eye is:
   no flat untextured planes there.
6. Every number is a fact with a source.
   Never put a number on screen that isn't in the script or a source. v1 put "expected ~100 °C" on screen: nobody gave
   it that number and no source had it. `Story3D.example.tsx` takes the on-screen number from the spoken sentence, so it
   can't make one up. Counters may count up to the spoken number; they never land anywhere else.
7. A filter doesn't fix a scene.
   Change the light and the models, not the post stack. Round 1 put every film effect on v1 at once (filmic tone mapping,
   soft shadows, bloom, depth of field, vignette) and it looked almost the same: a game with a filter on it.
8. Facts first, in the picture too.
   Look up how the real thing looks and behaves before you build it. Hot rock doesn't glow below about 500 °C (the
   Draper point, where things start to glow, is about 525 °C), so 180 °C rock is not lava. Show heat you can't see the
   way scientists do: as a thermal-camera view (`thermal` in `Look`), faded in on the word that says the temperature.

## What worked, round by round
From the real run (8 rounds, about 2 h 45 min from the plain prompt to the final file, render included).
- Measure the top shorts before you trust your own taste. This was the turn: they're bright, ours were dark.
- Relight every shot to the numbers. The first relight overshot to 154; pull back and measure again.
- Text diet: one number per shot. The title, the chips, the rings, the thermometer and the stamp all went.
- Ambient occlusion (the soft dark where two things touch) and studio reflections (`env.ts`), so steel looks like steel.
- A procedural rock texture instead of flat stripes: folded bands, fine foliation, grains, quartz veins (`rockTex`).
- Look at a cut-away from three quarters above, like a slice of cake: ocean, rock and hole read in one second.
- Model the real thing: a tricone bit has a narrow body, three domed cones and a gauge row of carbide teeth; a
  foraminifera fossil has distinct chambers on a spiral (ours has 9), calcite white, no glow; a radiolarian is an open
  lattice with spines; the 1970 rig was a plain steel oil derrick, so the red star went.
- A cool backdrop behind the warm rock, so it pops and the warm number comes down.
- A grade after tone mapping: filmic tone mapping flattened saturation to 74 and left brightness at 122.
- Rust mapped per side: a square rust map squashed onto the short side of a cylinder read as a wooden barrel.
- Measure the whole draft, not only stills: the half-size draft measured 131 and +29 warm after the stills looked fine,
  and one shot held almost still for 4 s.
- A low, close camera on the last object, snow blown against it.

## What didn't
- A plain prompt ("make it look like a viral animated story short"): 26 minutes, 2,029 lines, no crash, and it looked
  like a mobile game. Flat light, no shadows, a toy rig with a red star, a label on everything.
- Every film effect at once on that scene (round 1): almost no change.
- A moody night: 54 brightness, half the frame black.
- Solid light cones: cardboard wedges. A shader that fades at the edges and toward the ground reads as lit air.
- A bump map on the rock: in a close-up it made a brick wall.
- Glowing lava cracks on 180 °C rock: untrue, see rule 8.
- Sun shafts with ambient occlusion on: the AO pass drew them as black wedges across the sky.
- Close-ups on a big textured slab: a 1024 px texture across a 22-unit slab shows its pixels as blocks. Build a
  separate close set with its own tiled texture (the bit shot in `examples/kola/Bit.tsx`).

## The check loop (Claude runs it before the user sees anything)
1. Render one still per shot plus the key moments (a number landing, the thermal view), or a half-size draft:
   `npx remotion render src/index.ts Story3D out/draft.mp4 --scale=0.5`
2. Measure: `python scripts/measure_stills.py out/stills` (a folder of PNGs) or
   `python scripts/measure_stills.py out/draft.mp4` (one frame a second). It prints every frame, the median, and the
   median against this table: ok, LOW or HIGH.
3. Find the frames that pull the median out (the per-frame rows show them).
4. Fix the scene first: exposure per shot (`LookOpt.exposure`), the light colours and strengths, the backdrop, what's in
   frame, the camera distance. The grade (`sat`, `bright`) comes last.
5. Render the same frames again and measure again. Repeat until every target says ok, or tell the user which one is
   still off and by how much. Warm subjects tend to stay a little warm (the Kola final is +23).
6. Then look: the contact sheet (`scripts/sheet.py`) and `reference/checklist.md`. The numbers don't catch a wrong model,
   an untrue picture or a number nobody said.

What the loop did to `templates/three/Story3D.example.tsx`: the first render measured brightness 133, warm +34 and
saturation 80. Five rounds of light changes (lower exposure, a darker cool backdrop, a neutral fill, a stronger cool rim,
a duller heat band, the slide moved off the warm sediment) took it to brightness 113, warm +23, saturation 84.8 (a hair
under 85), contrast 42, deep shadow 3 %. More saturation pushed warm back up; that's where it was left.

## Time and limits
- Stills take about 12 s each at half size on a desktop PC. The final 27 s at 1080x1920 took 42 minutes (shadows,
  ambient occlusion and depth of field on every frame). Draft at half size, render the final once.
- No people or faces yet: objects, places, light and a camera.
