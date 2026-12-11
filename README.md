# claude-cartoon

A free Claude Code skill that makes short animated cartoons and stickman videos (9:16, 30-40 s) entirely in code.
No image generator, no video model, no stock footage: Claude draws every character and prop as SVG, rigs them with real
joints, cuts the scenes on the narration's words, adds captions, reviews its own render on a contact sheet and fixes
what's wrong before you see it.

Built from three real runs: a stickman short about falling into a black hole (16 minutes from an empty folder), a flat
cartoon about the man who sold the Eiffel Tower (27 minutes), and a 2.5D story short about the Great Molasses Flood of
1919 (about 25 minutes from script to the first finished short, then a director pass). All three cost $0 on top of
the Claude plan.

## What's inside
| Path | What it is |
|---|---|
| `SKILL.md` | The workflow Claude follows: project, story, voice, word timings, rig, scenes, review, finish |
| `reference/checklist.md` | The contact-sheet checklist: the mistakes that show up in almost every first render |
| `reference/prompts.md` | The exact prompts from both runs, including the fix prompts |
| `templates/Stick.tsx` | Stickman rig: nested joints, walk cycle, blinks, 6 mouths, brows, squash, tidal stretch, hand slots |
| `templates/Character.tsx` | Flat cartoon person: round head, bold outlines, hats, mustache, talking mouth, blush, walk |
| `templates/Captions.tsx` | 2-3 word captions, spoken word highlighted, auto-sized, bottom-anchored |
| `templates/Story.example.tsx` | Minimal story: shots on word times, camera, punch-in cuts, seamless loop |
| `templates/World2D.tsx` | 2.5D world: planes at real depths, pinhole camera, depth blur and haze, sky, city, tank, street, wave, people |
| `templates/StoryShort.example.tsx` | Six story shots on the voice, a camera move in each, a grade per shot, auto-sized captions |
| `reference/story-look.md` | The rules for the 2.5D story look, measured on 16 top animated story shorts (about 114M views) |
| `scripts/tts.py` | Free local narration with Kokoro (CPU, no API key) |
| `scripts/words.py` | Word timings with faster-whisper plus a word-error check against your script |
| `scripts/sheet.py` | Contact sheet of any video (even frames or chosen times) |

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

## Honest limits
- Mouths open and close but are not lip-synced to the words. Best with an off-screen narrator.
- The free voice is clear, but you can hear it is not a premium paid voice.
- Stickman, flat cartoon and the 2.5D flat world only.
- Check facts yourself before you post; Claude writes the story from what it knows.

## Licences
- This skill: MIT (see `LICENSE`).
- [Remotion](https://www.remotion.dev/license) is free for individuals and companies with up to 3 employees; bigger
  teams need a company licence.
- Kokoro-82M weights: Apache-2.0. kokoro-onnx and faster-whisper: MIT.

Made by Max Teach AI. Not affiliated with Anthropic.
