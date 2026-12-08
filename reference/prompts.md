# The prompts this workflow was built from

Two real runs, typed into Claude Code one after another. Use them as they are or change the story.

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

## Next stories that fit the style
- Science: what happens if you stop sleeping, how a volcano works, why the sky is blue.
- History: a famous con, a strange law, an invention by accident.
- How stuff works: how a credit card payment travels, how GPS knows where you are.
Keep one concrete number per story and say it out loud.
