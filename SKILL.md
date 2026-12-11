---
name: claude-cartoon
description: Make a short animated cartoon or stickman video (9:16, 30-40 s, for YouTube Shorts, TikTok or Reels) entirely in code with Remotion. Covers the story, a free local voice (Kokoro), word timings (faster-whisper), an SVG character rig with real joints, a 2.5D story world with a real camera and depth, scenes cut on spoken words, captions, a contact-sheet review pass that catches the usual mistakes, and a seamless loop. Use when the user asks for a cartoon, a stickman video, an animated short, an animated history or true-story short, an animated explainer or a faceless animated video.
---

# claude-cartoon

You make the whole video yourself: no image generator, no video model, no stock footage. Every character, prop and
background is SVG you draw in Remotion, so it is exact, cheap to change and never looks like AI slop.

Two styles ship with this skill:
- **Stickman** (`templates/Stick.tsx`): a circle and lines. The easiest style to get right; best first video.
- **Flat cartoon person** (`templates/Character.tsx`): big round head, bold outlines, hats, mustache, talking mouth.
- **2.5D story world** (`templates/World2D.tsx` + `templates/StoryShort.example.tsx`): a whole street drawn as flat SVG on
  planes at real depths, one pinhole camera, depth blur, haze, light that follows the story. For true-story and history
  shorts. Its rules, measured on the top story shorts, are in `reference/story-look.md`: read it before you build one.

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

## Honest limits (tell the user)
- Mouths open and close, they are not phoneme-synced. Fine for an off-screen narrator, weak for a talking character.
- The free Kokoro voice is clear but you can hear it is not a top paid voice.
- Stickman, flat cartoon and the 2.5D flat world only; no detailed or realistic characters.
- Claude Code needs a paid Claude plan; every prompt counts against it.
