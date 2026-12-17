# The prompts this workflow was built from

Four real runs, typed into Claude Code one after another. Use them as they are or change the story.

## Stickman: "What happens if you fall into a black hole" (about 16 minutes)
1. Create a new blank Remotion project called anim, with the Remotion skills.
2. Write a 30-second story: what happens if you fall into a black hole, told with a stickman. Hook in the first line.
   Standard physics only.
3. Read the script with Kokoro in 3 voices, then get word timings with faster-whisper and check them against the script.
4. Draw a stickman yourself as SVG and rig it: separate upper and lower arms and legs rotating at the joints, a face
   that blinks, a few mouths, a walk cycle, squash and stretch, and a stretch for spaghettification. Plus the props.
5. Build the short: 7-10 scenes on the word timings, a hard cut every 2-4 s, camera moves, frame 0 already shows him
   being stretched into the hole. Captions 2-3 words below the action.
6. Render it.
7. Make a contact sheet and look at it like an editor.
8. The fix prompt, written from what the sheet showed:
   > The stickman is too small in the hook and too thin when stretched. Captions cover his legs in three shots and a
   > label covers his head. In the deadpan shot he is already across the hole. The flashlight arm is hidden and the beam
   > leaves the frame. The red frozen figure is hard to see and the horizon label repeats the caption. Fix those in one pass.

## Flat cartoon: "The man who sold the Eiffel Tower" (about 27 minutes)
1. Create a new blank Remotion project called anim, with the Remotion skills.
2. Write a 35-second story about Victor Lustig selling the Eiffel Tower, with a hook in the first line. Keep every fact true.
3. Install Kokoro TTS locally and read the script with 3 different voices.
4. Get word timings with faster-whisper and check each take against the script.
5. Draw the characters and props yourself as SVG and rig them in Remotion: limbs as separate groups rotating at the
   joints, walk cycles, blinks, squash and stretch. 5-8 locations, a hard cut every 3-5 s, camera moves with parallax.
6. Render it.
7. Look at the contact sheet and fix what looks amateur. The fix prompt:
   > Captions run together and cover the characters' feet; move them below the action and space the words. Frame 0 has
   > to show the tower with the sign already on it. Lustig is hidden behind the newspaper. The train is too fast to see
   > him. Fix those and anything untrue on screen.

## 2.5D story short: "The Great Molasses Flood, Boston 1919" (about 25 minutes from script to first finished short)
0. Measure before you draw (once per look, the result is `reference/story-look.md`):
   > Download the top story shorts from this YouTube search. Don't tell me what you think of them. Give me numbers:
   > words per second, seconds per shot, when the first word starts, the main colours. Write your own tools for it
   > (yt-dlp, ffmpeg scene detection, faster-whisper) and put every number in one JSON.
1. Pick one true story whose first line sounds impossible. Check every number against two sources before the script;
   cut any famous detail you can't confirm.
2. Write six lines, about 23 seconds. Line 1 is the impossible claim, every later line is a picture, end on the twist.
3. Voice it, get the word timings (`scripts/words.py`).
4. Build the world with `templates/World2D.tsx`:
   > Build Boston 1919 as flat ink-outlined SVG on planes at real depths: sky, far city, the tank, the buildings, the
   > wave, the people, a lamp in front. One pinhole camera. Depth blur and haze by distance. Warm sun from the left.
5. Cut six shots on the voice (`templates/StoryShort.example.tsx`): every shot starts on a spoken word, the camera never
   stops, the grade changes with the story.
6. Render, then the contact sheet. The fix prompt:
   > Here's a contact sheet, one frame per shot. List everything that's wrong.
   Fix what it lists, render, sheet again. Watch for fixes that make it worse (our sun rays washed out the wave).
7. The director pass, in a fresh Claude that never saw the code:
   > You are the director. Here are the frames of a 23-second story short. Rank the six fixes that would make it better.
   We took most of them: a caption that ran off the screen, a second wave shot that copied the first, light that never
   changed with the story.

## 3D story short: "The Kola Superdeep Borehole" (about 2 h 45 min, 8 fix rounds, render included)
The plain prompt. It gave a mobile game: 26 minutes, 2,029 lines, 7 shots, no crash, but flat light, no shadows, a toy
rig with a red star, a label on everything, and a number nobody gave it ("expected ~100 °C").
> Make this story into a 3D animated short with Three.js inside my Remotion project.
> Vertical 1080x1920, 30 fps, one shot per sentence, timed to the voice (word timings in short_words.json).
> Story: the Kola Superdeep Borehole. The drill tower in the Arctic, the hole going down through the rock,
> plankton fossils at 6 km, 12,262 meters deeper than the deepest ocean, 180 °C at the bottom, and today a rusty cap welded shut.
> Make it look like a viral animated story short.

The prompts that fixed it, in the order that worked (written from the run log, one per round that stuck):
0. Measure first. This was the turn; do it before any fix:
   > Download the top 3D story shorts from these YouTube Shorts searches at 480p, for measuring only. Don't tell me what
   > you think of them. Measure brightness, deep shadow, contrast, saturation, warmth, detail, camera motion and shot
   > length with scripts/measure.py and give me the medians. That's the rule book (reference/3d-look.md).
1. Relight to the numbers:
   > Render one still per shot and measure them with scripts/measure_stills.py. Relight every shot until it's in the rule
   > book: brightness 100-115, under 8 % deep shadow, warm +10 to +20. Change the lights, the backdrop and what's in
   > frame, not the filters.
2. Text diet:
   > Cut every title, chip, ring, thermometer and stamp. One number per shot, and only numbers that are in the script.
3. Make it look expensive:
   > Add ambient occlusion and studio reflections (RoomEnvironment). Replace the striped rock with a procedural rock
   > texture: folded bands, fine foliation, mineral grains, thin quartz veins. Look at the cut-away from three quarters
   > above, like a slice of cake. No bump map on the rock in close-ups.
4. The models and the facts:
   > Check every model against the real thing. Rock at 180 °C doesn't glow (glow starts near 500 °C): remove the lava and
   > show the heat as a thermal-camera view that fades in on "180". Rebuild the bit as a real tricone: narrow body, three
   > domed cones, a gauge row of carbide teeth. Fossils: foraminifera with distinct chambers on a spiral, radiolarians as
   > an open lattice, no glow. The 1970 rig was a plain steel oil derrick.
5. The whole draft:
   > Render the whole draft at half size and measure it, not only stills. Fix every number that's out of range and any
   > shot that holds still, then make a contact sheet and list what reads wrong.
   Ours: brightness 131 and +29 warm (a cool backdrop, lower exposure, a grade after tone mapping, a duller heat band),
   the 1970 shot held still for 4 s (an orbit and a push-in), the rusty cap read as a wooden barrel (rust mapped per side).

What didn't work, so you can skip it: every film effect at once on v1 (almost no change), a moody night (brightness 54,
half the frame black), a bump map on the rock (bricks in close-ups), sun shafts with ambient occlusion (black wedges).

With this skill installed you don't need the rounds: start from `templates/three/Story3D.example.tsx` and
`reference/3d-look.md`, then:
> Make a 3D story short with the claude-cartoon skill, 3D style. Story: <one true story with a number that sounds wrong>.
> Check every number against a source first. Measure your frames against reference/3d-look.md and fix what's off before
> you show me anything.

## Next stories that fit the style
- Science: what happens if you stop sleeping, how a volcano works, why the sky is blue.
- History: a famous con, a strange law, an invention by accident.
- How stuff works: how a credit card payment travels, how GPS knows where you are.
- 3D: the deepest hole on Earth, inside a volcano, a shipwreck on the sea floor, how a dam holds back a lake.
Keep one concrete number per story and say it out loud.

## Talker: the pose prompt (one call per pose, the reference drawing attached)
> The same cartoon character as in the reference image: exactly the same face, hair, eyebrows, eye colour, marks on the
> face, clothes and accessories, and exactly the same drawing style (outline thickness, flat fills, shading). Only the pose
> changes. **[POSE]** His head is upright and faces the viewer, the same size and at the same place in the frame as in the
> reference (top of the hair near the top, head centered). Both eyes open. MOUTH CLOSED, one short simple line, no teeth,
> nothing covering the mouth. From the waist up, both hands fully inside the frame, natural hands with five fingers.
> Background: one flat solid pure green #00B140, nothing else, no shadow, no props, no text, no letters, no logo.

[POSE] examples: "His right hand (on the left side of the picture) is raised beside his head with the index finger
pointing straight up; the other arm hangs relaxed." / "He is thinking: his right hand is under his chin with the index
finger along his cheek, never covering the mouth; eyes looking up to the side, one eyebrow raised." / "He shrugs: both
forearms out to the sides with palms up at waist height, shoulders raised, eyebrows up."

## Walker: the side-view and cut-out puppet kit prompts (two calls, reference attached)
Do not ask the image model for a walk-cycle sprite sheet or separate key poses: the face, clothes and height drift between
frames. Generate one clean side-view standing reference, then one 16:9 kit of separate body parts:

1. **Full-body side view** (`9:16`, reference = your character drawing, 2 takes, keep the cleaner one):
   > The same cartoon character as in the reference image: exactly the same face, hair, glasses/accessories, clothes and
   > flat cartoon style with bold even dark outlines, flat fills and one soft cel shade. Full body from head to shoes,
   > seen exactly from the side in profile, facing to the RIGHT of the picture, standing straight and relaxed, arms hanging
   > at his sides, both feet flat on the ground next to each other, one eye and the side of the glasses visible, mouth
   > closed. The whole figure inside the frame with space above and below. Background: one flat solid pure green #00B140,
   > nothing else, no floor line, no shadow, no props, no text, no letters, no logo.

2. **Cut-out puppet kit** (`16:9`, reference = the side-view image above, 2 takes, pick the one with all parts cleanly separated):
   > The same cartoon character as in the reference image: exact same face, clothes and flat cartoon style. A cut-out
   > paper puppet kit of this character seen from the side in profile facing RIGHT, every body part drawn SEPARATELY with
   > clear green space between them, nothing overlapping, laid out in a neat grid: the head with the neck; the torso
   > (no arms, no legs, with a darker shoulder socket); the upper arm; the forearm with the hand; the thigh; the lower leg
   > with the sneaker. Draw the arm parts and the leg parts twice (near side and far side). Each part has rounded ends at
   > the joints so they can overlap when assembled. Same style, same colours, mouth closed. Background: one flat solid pure
   > green #00B140, nothing else, no floor line, no shadow, no props, no text, no letters, no logo.
