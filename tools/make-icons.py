#!/usr/bin/env python3
"""Draw the Final Adblocker icons and logo files from one shape.

Run from the extension folder:  python3 tools/make-icons.py
Needs Pillow (pip install pillow). Outputs go to img/.
"""

import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = os.path.join(ROOT, 'img')

# Octagon stop sign, in a 128 x 128 box.
OCTAGON = [
    (118.0, 86.4), (86.4, 118.0), (41.6, 118.0), (10.0, 86.4),
    (10.0, 41.6), (41.6, 10.0), (86.4, 10.0), (118.0, 41.6),
]

VARIANTS = {
    '':    ('#FF4A24', '#FFF8EE'),   # normal: vermilion sign, cream slash
    '_off': ('#9AA1AB', '#FFF8EE'),  # paused: grey sign
    '_new': ('#191510', '#FF4A24'),  # update ready: ink sign, vermilion slash
}

SIZES = [16, 32, 48, 64, 128, 512]


def hex_rgb(value):
    value = value.lstrip('#')
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


def render(size, fill, slash):
    """Draw at 8x and shrink, so edges come out smooth."""
    s = 8
    n = size * s
    k = n / 128.0

    octagon = [(x * k, y * k) for x, y in OCTAGON]

    mask = Image.new('L', (n, n), 0)
    ImageDraw.Draw(mask).polygon(octagon, fill=255)

    base = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    ImageDraw.Draw(base).polygon(octagon, fill=hex_rgb(fill))

    # The slash: a long rounded bar, turned 45 degrees, kept inside the sign.
    band = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    draw = ImageDraw.Draw(band)
    half = n * 0.78
    thickness = n * 0.125
    draw.rounded_rectangle(
        (n / 2 - half, n / 2 - thickness / 2, n / 2 + half, n / 2 + thickness / 2),
        radius=thickness / 2,
        fill=hex_rgb(slash),
    )
    band = band.rotate(-45, resample=Image.BICUBIC, center=(n / 2, n / 2))

    slash_mask = Image.composite(band.split()[3], Image.new('L', (n, n), 0), mask)
    base.paste(band, (0, 0), slash_mask)

    out = base.resize((size, size), Image.LANCZOS)
    return out


def write_svg(name, fill, slash):
    points = ' '.join(f'{x},{y}' for x, y in OCTAGON)
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
<defs><clipPath id="sign"><polygon points="{points}"/></clipPath></defs>
<polygon points="{points}" fill="{fill}"/>
<g clip-path="url(#sign)"><rect x="-16" y="56" width="160" height="16" rx="8" transform="rotate(45 64 64)" fill="{slash}"/></g>
</svg>
'''
    with open(os.path.join(IMG, name), 'w') as f:
        f.write(svg)


def main():
    for suffix, (fill, slash) in VARIANTS.items():
        svg_name = 'logo.svg' if suffix == '' else f'logo{suffix}.svg'
        write_svg(svg_name, fill, slash)
        for size in SIZES:
            if suffix == '_new' and size > 128:
                continue
            image = render(size, fill, slash)
            out = os.path.join(IMG, f'icon_{size}{suffix}.png')
            image.save(out)
            print(os.path.relpath(out, ROOT))


if __name__ == '__main__':
    main()
