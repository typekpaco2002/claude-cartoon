---
name: claude-cartoon
description: Make a short animated cartoon, stickman or 3D story video (9:16, 25-40 s, for YouTube Shorts, TikTok or Reels) entirely in code with Remotion. Covers the story, a free local voice (Kokoro), word timings (faster-whisper), an SVG character rig with real joints, a 2.5D story world with a real camera and depth, a 3D story world in three.js (cut-away dioramas, procedural rock, a thermal camera, a camera that never stops) that measures its own frames against a rule book from top 3D shorts, scenes cut on spoken words, captions, a contact-sheet review pass that catches the usual mistakes, and a seamless loop. Also makes the user's own drawing talk with lip-sync (Rhubarb mouth cues, poses lined up, the head bending at the neck) or walk in profile (a cut-out puppet driven by 2-bone IK). Use when the user asks for a cartoon, a stickman video, an animated short, an animated history or true-story short, a 3D animated short or 3D facts short, an animated explainer or a faceless animated video, or a talking or walking cartoon or mascot of themselves.
---

# claude-cartoon

You make the whole video yourself: no image generator, no video model, no stock footage, no Blender. Every character,
prop and background is SVG or three.js you write in Remotion, so it is exact, cheap to change and never looks like AI slop.

Four styles ship with this skill:
- **Stickman** (`templates/Stick.tsx`): a circle and lines. The easiest style to get right; best first video.
- **Flat cartoon person** (`templates/Character.tsx`): big round head, bold outlines, hats, mustache, talking mouth.
- **2.5D story world** (`templates/World2D.tsx` + `templates/StoryShort.example.tsx`): a whole street drawn as flat SVG on
  planes at real depths, one pinhole camera, depth blur, haze, light that follows the story. For true-story and history
  shorts. Its rules, measured on the top story shorts, are in `reference/story-look.md`: read it before you build one.
- **3D story world** (`templates/three/` + `templates/three/Story3D.example.tsx`): a small three.js world (a cut-away of
  the ground, a machine, a place) that the camera flies through while the voice tells one true story. Procedural rock,
  soft shadows, ambient occlusion, reflections, a thermal camera. For facts and true-story shorts about places, objects,
  machines and nature. Its rule book, measured on 14 top 3D story shorts, is `reference/3d-look.md`: read it first.
  `examples/kola/` is the finished worked example.

Read `reference/checklist.md` before the first render. Read `reference/prompts.md` if the user wants to see the exact
prompts this workflow was built from.

## What the user needs
- Claude Code, Node.js 18+, Python 3.10+, ffmpeg on PATH.
- Python packages: `pip install kokoro-onnx soundfile faster-whisper pillow`.
- Everything else is installed by you. All tools used here are free (Remotion is free for individuals and companies of up
  to 3 people; check https://www.remotion.dev/license for larger teams).

## Workflow

### 1. Project (about 1 min)
```
npx create-video@latest --yes --blank --skills anim
cd anim && npm i @remotion/media
```
Always ask for `--skills`: the Remotion team's agent skills land in `anim/.claude/skills` and make your video code better.
Copy this skill's `templates/` files into `anim/src/` and `scripts/` next to the project.

### 2. Story (about 1 min)
- 30-35 s, 90-110 words, one beat per line, second person or a tight narrator.
- First line: 10 words or fewer, and it describes the **best moment**, which is also what frame 0 shows.
- One concrete number or name the viewer can check. True facts only: for science or history keep to the textbook
  version and write the user a short list of what you left out and why (speculative, disputed, myths).
- You write from what you know; tell the user to check the facts before posting.
- The last line leads back into the first, so the short loops.

### 3. Voice (about 2 min, free, runs on the CPU)
```
python scripts/tts.py story.txt am_michael 1.1 vo_am_michael.wav
python scripts/tts.py story.txt am_puck 1.1 vo_am_puck.wav
python scripts/tts.py story.txt af_heart 1.1 vo_af_heart.wav
```
The first run downloads the Kokoro model (~340 MB) into `scripts/kokoro/`. The script trims silence and caps pauses, so
there is no dead air. Then time every take:
```
python scripts/words.py vo_am_michael.wav story.txt words_am_michael.json
```
Pick the take at **185-200 wpm with WER 0** (the checker heard every word as written). Copy it to `anim/public/vo.wav`
and its timings to `anim/public/words.json`.

### 4. Rig and props (about 4 min)
- Start from `templates/Stick.tsx` or `templates/Character.tsx`. Rules that keep the rig clean:
  - Every arm and leg is two nested `<g>` groups rotated at the shoulder/elbow and hip/knee. A limb cannot come loose.
  - Props live **inside the hand's group** (`handR`, `handL`) and point along the forearm, so they never float.
  - Lines at least 12 px at 1080 px width, even when stretched. The head is filled with the background colour so lines
    behind it disappear.
  - Blinks (`blinkAt`), several mouths, brows, `squash` that keeps the volume, a `walk(phase)` cycle.
- Draw the props for the story yourself (SVG). One accent colour, one or two background colours, white or ink lines.
- Render a **cast sheet** (all characters and props in a few poses on one frame) and look at it before any scene.
  Typical first-sheet bugs: raised arms go behind the head (move the shoulder down), worried brows come out angry (sign
  flipped), a held prop points back at the elbow.

### 5. Scenes (about 4 min)
- 7-10 scenes, 12-16 shots. Every cut lands on a word time from `words.json`; shots last 1.2-3.5 s.
- `templates/Story.example.tsx` shows the pattern: a `CUTS` array of word times, a `Shot` wrapper with a camera
  (push, pan, slight rotation), stars or background layers with parallax, and a 0.2 s punch-in on every cut.
- **Frame 0 shows the best moment already happening**, not a title and not an empty screen.
- **Loop:** the last shot is the first shot run with negative time (`tau = t - END`), so its last frame runs straight
  into frame 0.
- Captions: `templates/Captions.tsx`, 2-3 words, one line, the spoken word in the accent colour, placed **below the
  action** (bottom-anchored, inside the 9:16 safe area) so they never cover feet or faces.
- On-screen text besides captions: only short labels that add something (a number, a unit, a "?").

### 6. Render, then review like an editor (the step that makes it good)
```
npx remotion render src/index.ts Story out/v1.mp4
python scripts/sheet.py out/v1.mp4 sheet_v1.jpg 12
```
Open the contact sheet and go through `reference/checklist.md` item by item. Also make a second sheet on the key moments
(`python scripts/sheet.py out/v1.mp4 sheet_detail.jpg 12 1.0,2.5,...`). Write the list of real mistakes in plain words,
fix them in **one pass**, render again, and check the new sheet against the same list. Never ship the first render.
Count limbs on every figure (2 arms, 2 legs, all attached) on full-size stills, not only on the small sheet.

### 7. Finish
- Loudness for social video (-14 LUFS):
  `ffmpeg -i out/final_raw.mp4 -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=11 -c:a aac -b:a 192k out/final.mp4`
- Music and sound effects: only tracks you made or have a licence for. Keep music about 12 dB under the voice.
  Simple SFX (whoosh, pop, thump) can be synthesised with numpy in a few lines.
- Report to the user: the time each step took, what you fixed after the review, and what is still weak
  (for example: the mouth is not lip-synced, the free voice is good but not premium).

## 2.5D story shorts (the third style)
Same steps 1-3 and 6-7 as above. Instead of the rig and scenes:
- Read `reference/story-look.md` first. It holds the measured pace (about 3 words a second, a new shot at least every
  3.5 s, the first word in the first half second) and the look rules.
- Copy `templates/World2D.tsx` and change the world to the story: keep the depth list, the camera (`kOf`, `proj`) and
  `Plane`; redraw the landmark, the buildings and the hero thing (the wave in the example) for your story.
- Copy `templates/StoryShort.example.tsx`: six shots on word times, a camera move in every shot, a grade per shot
  (`Grade` with `danger` and `cool`), captions that auto-size to 90 % of the width.
- Never reuse a shot. If the hero thing shows twice, change the angle and put big people in front the second time.
- Review with the contact sheet, then run the director pass in a fresh Claude (see `reference/prompts.md`).

## 3D story shorts (the fourth style)
One true story with a number that sounds wrong, under 30 seconds, and the camera flies through a small 3D world while
the voice tells it. Objects, places, machines, nature; no people or faces. Same steps 1-3 (project, story, voice) and
7 (finish) as above. Instead of the rig and the scenes:

1. **Install** in the project (pin `three`: `postprocessing` 6.37 needs three below 0.179):
   ```
   npx remotion add @remotion/three
   npm i three@0.171.0 @types/three@0.171.0 @react-three/fiber@9.1.2 @react-three/postprocessing@3.0.4 postprocessing@6.37.6
   pip install opencv-python numpy
   ```
   `npx remotion add` installs `@remotion/three` at the same version as `remotion`. Copy `templates/three/` to
   `anim/src/three/` (`Captions.tsx` goes to `anim/src/`, `words.json` and `vo.wav` to `anim/public/`). To open the worked
   example, copy `templates/` and `examples/` into `anim/src/` side by side, as they are in this repo.
2. **Read `reference/3d-look.md`.** The table is what the top 3D shorts measure; the 8 rules are what the fix rounds taught.
3. **Story:** every line after the first is a picture. Check every number against a source before the voice. Only numbers
   the voice says go on screen (rule 6): the example takes each shot's number from its own sentence.
4. **Build the world** from `templates/three/Story3D.example.tsx`. Keep: `makeTiming` (one shot per sentence, the cut 3
   frames before it, the end 0.32 s after the last word), the camera moves (`move`, `orbitCam`, `mixCam`: every shot moves
   from its first frame to the cut, and a move that comes back mirrors itself), `Look`, the number and the captions.
   Rebuild the models for your story with `geo.ts` (`extrudeProfile` for a cut-away, `latticeTowerGeo`, `terrainGeo`,
   `mountainsGeo`) and `tex.ts` (`rockTex`, `layersTex`, `snowTex`, `rustTex`, `concreteTex`). Look up what the real
   thing looks like first. Close-ups get their own small set with a tiled texture (`examples/kola/Bit.tsx`), not a camera
   pushed into the big slab. Several sets in one short: see `examples/kola/Kola.tsx` (one component per shot).
5. **Heat you can't see** (anything under about 500 °C) is never glowing lava: fade in `thermal` in `Look` on the word
   that says the temperature, light the hot spot brightest, and label it THERMAL VIEW.
6. **Measure and fix before the user sees anything** (the loop in `reference/3d-look.md`):
   ```
   npx remotion render src/index.ts Story3D out/draft.mp4 --scale=0.5
   python scripts/measure_stills.py out/draft.mp4
   ```
   Every target must say ok. Fix the light, the backdrop, the exposure per shot and the camera distance first, the grade
   (`sat`, `bright`) last; render and measure again. Then the contact sheet and `reference/checklist.md`, as in the
   review step of the main workflow.
   Tell the user the numbers you started at and ended at, and any that are still off.
7. **Render the final once**, at full size. It is slow: a 27-second 3D short took 42 minutes on a desktop PC.

To check a new look against the top videos of a style, measure them yourself: download them at 480p for measuring only
(`yt-dlp`), run `python scripts/measure.py *.mp4`, and write the medians into a rule book like `reference/3d-look.md`.
Never reuse their footage.

## Talking character from your own drawing (lip-synced, the fifth style)
Use this when the user has a drawing of a character (a mascot, a caricature of themselves) and wants it to talk on camera
with their voice. It is a puppet, not a video model: the drawing never gets redrawn, and each new video costs $0.
1. **One reference drawing:** front-facing, mouth closed, plain background, from the waist up, both hands visible.
2. **8-10 poses** with any image model that edits from a reference (one call per pose, two takes each, keep the better one).
   Use the pose prompt in `reference/prompts.md`: same face and style, only the pose changes, head upright at the same
   place, MOUTH CLOSED, flat green #00B140 background. Typical set: pointing up, stop hand, three fingers, presenting,
   thinking, thumbs up, both hands up, worried, pointing down, shrug. Name the files `up.png`, `stop.png`, ...
3. **Cut and line up:** `python scripts/poses_cut.py poses_raw/ anim/public/poses --ref up`. It keys the green, lines
   every head up on the eyes and then on the whole head (the eyes alone drift when he looks sideways), and paints the drawn
   mouth out. Check the result on a sheet: switching between any two poses must not move the head.
4. **Neck maps:** `python scripts/neck_maps.py anim/public/poses` (set `ROT_M` in `Talker.tsx` to the number it prints).
5. **Voice + mouth cues:** record the user (or any voice), then
   `python scripts/lipsync.py voice.mp3 script.txt anim/public/cues.json --rhubarb <path to rhubarb>`
   (Rhubarb Lip Sync 1.14, free, MIT: https://github.com/DanielSWolf/rhubarb-lip-sync/releases). Always pass the script:
   without it Rhubarb guesses the words. Word timings for the motion: `python scripts/words.py voice.wav script.txt words.json`.
6. **Composition:** copy `templates/Talker.tsx` into `anim/src/`. Build a pose plan from the words (a new pose when the
   sentence changes, and the matching pose when the words say it: "three" -> three fingers, "stop" -> stop hand), then
   `<Talker st={talkerState(t, CUES, WORDS, PLAN)} ... />`. Restyle the mouth colours to the drawing's outline.
   The head tilts and nods on the stressed words (add them to `KEYW`), he blinks on an irregular rhythm and breathes.
7. Review a contact sheet as in step 6 above: no head jump on a pose change, the mouth sits on the face in every pose
   (watch poses with a hand near the chin), no seam at the neck when the head tilts.

## Walking character from your own drawing (cut-out puppet)
Use this when you want your drawn character to walk across the screen (and optionally talk in profile) without redrawing the
face per frame. Do not ask an image model for a walk-cycle sprite sheet or separate key-pose images: the face, clothes and
height drift between frames. Instead generate one picture of separate body parts and drive them in code:
1. **Full-body side view:** from the character reference, generate one full-body side-view standing picture in profile on flat
   green `#00B140` (prompt in `reference/prompts.md`, 2 takes, keep the cleaner one).
2. **Cut-out puppet kit:** from that side view, generate one `16:9` kit image with all 12 parts separated on green `#00B140`
   with rounded joint ends: head+neck, torso (with darker shoulder socket, no arms/legs), 2 upper arms, 2 forearms+hands,
   2 thighs, 2 lower legs+shoes.
3. **Cut into parts and pivots:**
   ```
   pip install pillow numpy scipy
   python scripts/kit_cut.py kit.png anim/public/puppet
   ```
   It keys the green (preserving glasses cutouts), finds the 12 parts, splits each lower leg into shin + separate shoe so the
   foot stays flat on the floor, erases internal joint-cap outlines (`decap`) so bent knees and elbows have no seam line, and
   writes `anim/public/puppet/parts/*.png` + `rig.json`. Adjust the colour checks in `stats()` and the shoulder-socket mask
   if your character wears different colours than the default hoodie/jeans/sneakers.
4. **Side-view talking mouth (optional):**
   ```
   python scripts/head_mouth.py anim/public/puppet
   ```
   Paints the drawn mouth line out of `parts/head.png` into `parts/head_nomouth.png` and records `head.mouth` in `rig.json`.
   Run `scripts/lipsync.py` for Rhubarb cues, then pass `cue={cueAt(CUES, t)}` to `<Walker />`.
5. **Composition:** copy `templates/Walker.tsx` and `anim/public/puppet/rig.json` into `anim/src/` (`Walker` imports
   `./rig.json`). Drive horizontal travel with `walkSpeed(opts) * s * amt` so planted feet stay locked to the ground without
   skating, and blend `amt` from `1 -> 0` to walk in and stop smoothly.

## Honest limits (tell the user)
- The SVG rigs (Stick, Character) open and close the mouth without phoneme sync. For a lip-synced talking character from a
  drawing, use the Talker section above.
- Talker: the arms switch between poses (you can see the cut), the character cannot turn, and a long video needs
  more poses or people notice them repeating.
- Walker: side-profile 2D walk and walk-in-and-stop on flat ground only. It cannot run realistically (no ballistic airborne
  flight phase or bent runner arms), turn smoothly in 3D (a 2D flip squashes flat), or climb stairs (no per-foot ground height).
- The free Kokoro voice is clear but you can hear it is not a top paid voice.
- Stickman, flat cartoon, the 2.5D flat world and the 3D world; no detailed or realistic characters.
- 3D: no people or faces yet, and renders are slow (minutes per second of video at 1080x1920 with shadows, ambient
  occlusion and depth of field).
- Claude Code needs a paid Claude plan; every prompt counts against it.
