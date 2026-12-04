"""Prepare comparison photos locally with Pillow.

Usage: python scripts/prepare-device-photos.py CLOSEUPS_DIR [HEADER_PHOTO]
Crop coordinates refer to the EXIF-oriented originals in the take_2 shoot.
Each 3:4 crop centers the device and gives it a consistent height in the frame.
"""

import sys
from pathlib import Path

from PIL import Image, ImageOps


CROPS = {
    'booxpicco_front': (482, 437, 2900, 3661),
    'booxpicco_left': (510, 206, 3093, 3650),
    'eego_front': (459, 329, 3021, 3745),
    'eego_left': (453, 215, 3222, 3907),
    'm5papermono_front': (298, 294, 2695, 3490),
    'm5papermono_left': (82, 135, 2935, 3939),
    'metalioplus_front': (276, 171, 2985, 3783),
    'metalioplus_left': (3, 0, 3456, 4604),
    'mindreset_front': (257, 0, 3005, 3664),
    'mindreset_left': (175, 0, 3256, 4108),
    'onepage_front': (230, 182, 2813, 3626),
    'onepage_left': (129, 0, 3456, 4436),
    'sticky_front': (303, 230, 2886, 3674),
    'sticky_left': (528, 432, 3318, 4152),
    'x3_front': (551, 476, 2783, 3452),
    'x3_right': (471, 544, 2766, 3604),
    'x4_og_front': (291, 182, 3165, 4014),
    'x4_og_left': (357, 141, 3456, 4273),
    'x4classic_front': (248, 44, 3038, 3764),
    'x4classic_left': (300, 44, 3399, 4176),
    'x4pro_front': (232, 169, 2980, 3833),
    'x4pro_left': (24, 0, 3456, 4576),
}


def prepare(closeups, header=None):
    output = Path(__file__).resolve().parents[1] / 'public' / 'device-comparison'
    output.mkdir(parents=True, exist_ok=True)
    for name, (left, top, right, bottom) in CROPS.items():
        with Image.open(closeups / f'{name}.JPG') as source:
            image = ImageOps.exif_transpose(source).convert('RGB')
            assert 0 <= left < right <= image.width
            assert 0 <= top < bottom <= image.height
            assert (right - left) * 4 == (bottom - top) * 3
            image = image.crop((left, top, right, bottom))
            image = image.resize((900, 1200), Image.Resampling.LANCZOS)
            image.save(output / f'{name}.webp', quality=77, method=6)
    if header is not None:
        with Image.open(header) as source:
            image = ImageOps.exif_transpose(source).convert('RGB')
            image.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
            image.save(output / 'hero.webp', quality=82, method=6)
    for path in sorted(output.glob('*.webp')):
        with Image.open(path) as image:
            print(f'{path.name}: {image.width}×{image.height}, {path.stat().st_size / 1024:.0f} KiB')


if __name__ == '__main__':
    prepare(*map(Path, sys.argv[1:]))
