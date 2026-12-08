"""Contact sheet: N frames evenly spread over a video, in a grid with timestamps.  python sheet.py in.mp4 out.jpg [n=12] [t1,t2,...]"""
import subprocess, sys, io
from PIL import Image, ImageDraw, ImageFont
src, dst = sys.argv[1], sys.argv[2]
n = int(sys.argv[3]) if len(sys.argv) > 3 else 12
dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src], capture_output=True, text=True).stdout)
ts = [float(x) for x in sys.argv[4].split(",")] if len(sys.argv) > 4 else [dur * (i + 0.5) / n for i in range(n)]
cols = 6 if len(ts) > 8 else 4; tw, th = 300, 533
rows = (len(ts) + cols - 1) // cols
sheet = Image.new("RGB", (cols * tw, rows * (th + 30)), "white"); d = ImageDraw.Draw(sheet)
try: font = ImageFont.truetype("arial.ttf", 22)
except OSError: font = ImageFont.load_default()
for i, t in enumerate(ts):
    png = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", src, "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"], capture_output=True).stdout
    im = Image.open(io.BytesIO(png)).convert("RGB").resize((tw, th))
    x, y = (i % cols) * tw, (i // cols) * (th + 30)
    sheet.paste(im, (x, y + 30)); d.text((x + 8, y + 4), f"{t:.2f}s", fill="black", font=font)
sheet.save(dst, quality=88); print(dst, len(ts), "frames")
