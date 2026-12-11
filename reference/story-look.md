# story-look.md: the 2.5D story short, as rules

Measured on 11 Dec 2026: the 21 history and true-story YouTube Shorts with the most views across five searches ("animated history
shorts", "true story animation" and three more; memes, horror and kids' songs left out), 16 kept after dropping live action,
photo compilations and photoreal CG. About 114 million views between them (YouTube's rounded counts).
Tools: yt-dlp, ffmpeg scene detection (threshold 0.27), faster-whisper word timings, a 6-colour palette per short.

## Pace (measured)
- Voice: about 3.0 words a second (middle short 3.04; range 2.4 to 4.2, one music-only short left out). Our molasses short: 3.08.
- A new shot about every 3.3 seconds (middle 3.33). Our molasses short was 3.82: too slow. Cut at least every 3.5 s.
- No intro: in all 16 the first word is spoken in the first half second. Your first frame is already the story.
- Length: the middle one is 60 s, half are under a minute. A 25-40 s story is fine if every line is a picture.

## Story
- One true story. The first line sounds impossible ("In 1919, a wave of syrup killed 21 people in Boston.").
- Six to eight lines. Every line after the first is something you can draw. End on the twist.
- Check every number against two sources before writing the script. If a famous detail can't be confirmed, cut it.

## The world (templates/World2D.tsx)
- Everything is flat, ink-outlined SVG on planes at real depths: sky 9000, far city 3600, landmark 1750, buildings 1200,
  hero thing 1100, people 980, foreground 700.
- One pinhole camera: size on screen = 1000 / (depth - camera z). Slide the camera for parallax, push it for a real move in.
- Depth blur and haze grow with distance (Plane does it; DepthFx turns it off to compare).
- Warm sun from one side, cool purple shadows, a vignette, light grain. Change the grade with the story: warm and bright
  for the setup, darker when the danger arrives, cooler for the aftermath.

## Shots (templates/StoryShort.example.tsx)
- Shots start on spoken words (word timings from scripts/words.py), never on a timer.
- The camera never stops: drift, push or track in every shot.
- Never reuse a shot. If the hero thing shows twice, change the angle and put big foreground people in front the second time.
- Keep people big enough to read (at least about 1/6 of the frame height in the wide shots).
- Liquids read as liquid only with gloss, drips and a splash; a dark fill alone reads as a rock.

## Captions
- 2-3 words, uppercase, heavy weight, thick dark stroke, the spoken word in gold.
- Auto-size so the line never leaves 90 % of the width.

## Review
- Never judge by watching. Render one frame per second as a contact sheet and list what's wrong, then fix, then render again.
- Then give the sheet to a fresh Claude as a director, without telling it what you meant, and take its fixes.
