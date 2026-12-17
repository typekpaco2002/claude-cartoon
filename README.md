# claude-cartoon

A free Claude Code skill that makes short animated cartoons, stickman videos and 3D story shorts (9:16, 25-40 s)
entirely in code. No image generator, no video model, no stock footage, no Blender: Claude draws every character and
prop as SVG or builds it in three.js, cuts the scenes on the narration's words, adds captions, reviews its own render
and fixes what's wrong before you see it. In the 3D style it also measures its own frames against a rule book taken
from the top 3D shorts.

Built from four real runs: a stickman short about falling into a black hole (16 minutes from an empty folder), a flat
cartoon about the man who sold the Eiffel Tower (27 minutes), a 2.5D story short about the Great Molasses Flood of
1919 (about 25 minutes from script to the first finished short, then a director pass), and a 3D story short about the
Kola Superdeep Borehole (26 minutes for a first version that looked like a mobile game, about 2 h 45 min with 8 fix
rounds, render included). Every picture in all four is code: $0 on top of the Claude plan.

## What's inside
| Path | What it is |
|---|---|
| `SKILL.md` | The workflow Claude follows: project, story, voice, word timings, rig, scenes, review, finish |
| `reference/checklist.md` | The contact-sheet checklist: the mistakes that show up in almost every first render |
| `reference/prompts.md` | The prompts from all four runs, including the fix prompts and, for 3D, the plain prompt that gave a mobile game |
| `templates/Stick.tsx` | Stickman rig: nested joints, walk cycle, blinks, 6 mouths, brows, squash, tidal stretch, hand slots |
| `templates/Character.tsx` | Flat cartoon person: round head, bold outlines, hats, mustache, talking mouth, blush, walk |
| `templates/Captions.tsx` | 2-3 word captions, spoken word highlighted, auto-sized, bottom-anchored |
| `templates/Story.example.tsx` | Minimal story: shots on word times, camera, punch-in cuts, seamless loop |
| `templates/World2D.tsx` | 2.5D world: planes at real depths, pinhole camera, depth blur and haze, sky, city, tank, street, wave, people |
| `templates/StoryShort.example.tsx` | Six story shots on the voice, a camera move in each, a grade per shot, auto-sized captions |
| `reference/story-look.md` | The rules for the 2.5D story look, measured on 16 top animated story shorts (about 114M views) |
| `templates/three/Story3D.example.tsx` | 3D story short: one cut-away world, a shot per sentence, a camera that never stops, one number per shot (only numbers the voice says), the thermal view, captions |
| `templates/three/Look.tsx` | The 3D look: soft shadows, ambient occlusion, studio reflections, depth of field, bloom, filmic tone mapping, a grade, the thermal camera |
| `templates/three/tex.ts` | Procedural textures, no photos: the rock (folded bands, foliation, grains, quartz veins), sediment layers, snow, rust, concrete, glows |
| `templates/three/geo.ts` | Cut-away slab from a profile, lattice tower, terrain, distant mountains |
| `templates/three/cam.tsx`, `util.ts`, `env.ts` | Camera moves and 3D-to-screen labels; shots from word timings, easing, seeded noise; reflections without image files |
| `examples/kola/` | The finished 3D short after 8 fix rounds: 7 shots on 5 sets (cut-away, Arctic rig, the shaft with fossils, the tricone bit in thermal view, the welded cap) |
| `reference/3d-look.md` | The 3D rule book: every number measured on 14 top 3D story shorts (about 234.5M views), 8 rules, what worked and what didn't, the measure-and-fix loop |
| `scripts/measure.py` | Measures reference videos: brightness, deep shadow, contrast, saturation, warmth, detail, motion, shot length |
| `scripts/measure_stills.py` | Measures your own stills or render against the 3D rule book (ok / LOW / HIGH per number) |
| `scripts/tts.py` | Free local narration with Kokoro (CPU, no API key) |
| `scripts/words.py` | Word timings with faster-whisper plus a word-error check against your script |
| `scripts/sheet.py` | Contact sheet of any video (even frames or chosen times) |
| `templates/Talker.tsx` | Talking character from your own drawing: poses, Rhubarb lip-sync with 9 SVG mouths, head that bends at the neck, blinks |
| `scripts/poses_cut.py` | Keys your green-screen poses, lines every head up (eyes, then the whole head) and paints the drawn mouth out |
| `scripts/neck_maps.py` | The two maps that let the head tilt and nod while the body stays put |
| `scripts/lipsync.py` | Mouth cues from your voice with Rhubarb Lip Sync (free, offline), using your script as the dialog |
| `templates/Walker.tsx` | Walking cut-out puppet from one side-view parts kit: 2-bone IK legs, locked feet, hip bob, optional profile Rhubarb mouths |
| `scripts/kit_cut.py` | Cuts a green-screen puppet kit into 12 RGBA parts + `rig.json` pivots, splits shins/shoes, erases knee/elbow seam outlines |
| `scripts/head_mouth.py` | Paints the drawn mouth line out of the side-view head so `Walker` can draw 9 lip-synced profile mouths |

## Install
1. You need [Claude Code](https://claude.com/claude-code) (paid Claude plan), Node.js 18+, Python 3.10+ and ffmpeg.
2. `pip install kokoro-onnx soundfile faster-whisper pillow`
3. Copy this folder into your project as `.claude/skills/claude-cartoon/` (or into `~/.claude/skills/` for all projects):
   ```
   git clone https://github.com/typekpaco2002/claude-cartoon .claude/skills/claude-cartoon
   ```
4. Open Claude Code in an empty folder and ask, for example:
   > Make a 30-second stickman short about what happens if you stop sleeping. Use the claude-cartoon skill.

The first voice run downloads the Kokoro model (~340 MB) once.

For the 3D style, also run this in your Remotion project (three is pinned: postprocessing 6.37 needs three below 0.179):
```
npx remotion add @remotion/three
npm i three@0.171.0 @types/three@0.171.0 @react-three/fiber@9.1.2 @react-three/postprocessing@3.0.4 postprocessing@6.37.6
pip install opencv-python numpy
```
Then ask, for example:
> Make a 3D story short about the deepest hole on Earth. Use the claude-cartoon skill, 3D style. Check every number
> first, and measure your frames against the rule book before you show me.

## Walking character (cut-out puppet)
To make your own drawn character walk (and optionally talk in profile) without redrawing the face per frame:
1. Generate one full-body side-view picture and one `16:9` separate-parts puppet kit on flat green `#00B140` (prompts in `reference/prompts.md`).
2. Cut the 12 parts and joint pivots, and optionally paint out the side mouth for Rhubarb lip-sync:
   ```
   pip install pillow numpy scipy
   python scripts/kit_cut.py kit.png anim/public/puppet
   python scripts/head_mouth.py anim/public/puppet
   ```
3. Copy `templates/Walker.tsx` and `rig.json` into `anim/src/` and drive horizontal travel with `walkSpeed(opts) * s * amt` so planted feet stay locked to the ground.

## Honest limits
- The SVG rigs open and close the mouth without lip-sync. For real lip-sync, use the Talker module (your drawing + Rhubarb), or `Walker` for walking + talking in profile.
- `Walker` is a 2D side-profile cut-out puppet on flat ground: no airborne running flight phase, no smooth 3D turns, no stairs.
- The free voice is clear, but you can hear it is not a premium paid voice.
- Stickman, flat cartoon, the 2.5D flat world and the 3D world.
- 3D: no people or faces yet (objects, places, light and a camera), and it renders slowly: a 27-second short took
  42 minutes at 1080x1920 on a desktop PC.
- Check facts yourself before you post; Claude writes the story from what it knows.

## Licences
- This skill: MIT (see `LICENSE`).
- [Remotion](https://www.remotion.dev/license) is free for individuals and companies with up to 3 employees; bigger
  teams need a company licence.
- Kokoro-82M weights: Apache-2.0. kokoro-onnx and faster-whisper: MIT.
- three.js, React Three Fiber and @react-three/postprocessing: MIT. postprocessing: Zlib. OpenCV: Apache-2.0.
- [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync): MIT. MediaPipe and OpenCV (pose alignment): Apache-2.0.

Made by Max Teach AI. Not affiliated with Anthropic.
