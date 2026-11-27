"""
One-off content-prep script: cuts the hand-drawn plant sheets in
`plant icons/<species>.png` (4 health stages side by side, full health on
the left) into individual frames at `public/plants/<species>/<stage>.png`.

Uses Pillow (available on this Mac via python3), not a Node image library —
same reasoning as scripts/generate-icons.ts avoiding a native npm package.
Not part of the npm pipeline; run by hand with `python3 scripts/cut_plant_sheets.py`
whenever a new or replaced sheet is dropped into `plant icons/`.

cactus.png is a special case: it was exported with a checkerboard pattern
baked into opaque pixels instead of a real alpha channel. This script
detects and flood-fills that checkerboard away before cropping, same as
every other sheet's already-transparent background.
"""

from pathlib import Path
from collections import deque
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SHEETS_DIR = ROOT / "plant icons"
OUT_DIR = ROOT / "public" / "plants"

STAGES = ["thriving", "healthy", "thirsty", "wilting"]  # left to right
MIN_RUN_WIDTH = 60       # ignore stray transparency noise narrower than this
PAD_FRAC = 0.035         # padding around each cropped plant, as a fraction of its bbox
MAX_HEIGHT = 480         # output frames are capped at this height


def remove_checkerboard(im: Image.Image) -> Image.Image:
    """Flood-fills a light, near-grayscale checkerboard background to alpha=0,
    starting only from the image border so real artwork (outlined in black,
    or saturated color) is never touched unless directly connected to it."""
    arr = np.array(im.convert("RGBA")).astype(np.int32)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    grayish = (np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)) <= 10
    light = (r + g + b) / 3 >= 170
    candidate = grayish & light

    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if candidate[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if candidate[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and candidate[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    out = np.array(im.convert("RGBA"))
    out[visited, 3] = 0
    return Image.fromarray(out, "RGBA")


def find_panels(im: Image.Image) -> list[tuple[int, int, int, int]]:
    """Returns the 4 (left, top, right, bottom) content boxes, left to right."""
    arr = np.array(im)
    alpha = arr[:, :, 3]
    col_has_content = (alpha > 10).any(axis=0)

    runs = []
    in_run, start = False, 0
    for x in range(len(col_has_content)):
        if col_has_content[x] and not in_run:
            in_run, start = True, x
        elif not col_has_content[x] and in_run:
            in_run = False
            if x - start >= MIN_RUN_WIDTH:
                runs.append((start, x - 1))
    if in_run and len(col_has_content) - start >= MIN_RUN_WIDTH:
        runs.append((start, len(col_has_content) - 1))

    if len(runs) != 4:
        raise ValueError(f"expected 4 panels, found {len(runs)}: {runs}")

    boxes = []
    for x0, x1 in runs:
        col_slice = alpha[:, x0 : x1 + 1]
        rows_has_content = (col_slice > 10).any(axis=1)
        ys = np.where(rows_has_content)[0]
        boxes.append((x0, int(ys.min()), x1, int(ys.max())))
    return boxes


def crop_and_save(im: Image.Image, box: tuple[int, int, int, int], out_path: Path) -> None:
    x0, y0, x1, y1 = box
    w, h = im.size
    bw, bh = x1 - x0, y1 - y0
    padx, pady = max(4, int(bw * PAD_FRAC)), max(4, int(bh * PAD_FRAC))
    cx0, cy0 = max(0, x0 - padx), max(0, y0 - pady)
    cx1, cy1 = min(w, x1 + 1 + padx), min(h, y1 + 1 + pady)

    cropped = im.crop((cx0, cy0, cx1, cy1))
    if cropped.height > MAX_HEIGHT:
        scale = MAX_HEIGHT / cropped.height
        cropped = cropped.resize((max(1, round(cropped.width * scale)), MAX_HEIGHT), Image.LANCZOS)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    cropped.save(out_path)


def main() -> None:
    sheets = sorted(p for p in SHEETS_DIR.glob("*.png"))
    for sheet in sheets:
        species = sheet.stem
        im = Image.open(sheet).convert("RGBA")

        alpha = np.array(im)[:, :, 3]
        if alpha.min() == 255:
            print(f"{species}: no real alpha channel — removing checkerboard background")
            im = remove_checkerboard(im)

        boxes = find_panels(im)
        for stage, box in zip(STAGES, boxes):
            out_path = OUT_DIR / species / f"{stage}.png"
            crop_and_save(im, box, out_path)
        print(f"{species}: wrote {len(boxes)} frames")


if __name__ == "__main__":
    main()
