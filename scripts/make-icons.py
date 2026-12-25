from PIL import Image, ImageDraw
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ICONS = ROOT / "app" / "icons"
ICONS.mkdir(parents=True, exist_ok=True)
SCALE = 4


def rounded_rect(draw, box, radius, fill):
    draw.rounded_rectangle(box, radius=radius, fill=fill)


def draw_icon(size, maskable=False):
    # Supersample for clean edges.
    big = size * SCALE
    if maskable:
        canvas_size = big
        # Maskable safe-zone: keep the artwork inside the central 80%.
        scale = 0.76
    else:
        canvas_size = big
        scale = 1.0
    image = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    orange = (229, 149, 92, 255)
    cream = (255, 248, 236, 255)
    green = (29, 92, 79, 255)
    radius = int(big * 0.235)
    if maskable:
        draw.rectangle((0, 0, big, big), fill=orange)
    else:
        rounded_rect(draw, (0, 0, big - 1, big - 1), radius, orange)

    # Draw the artwork in its own square, scaled and centered.
    art = int(big * scale)
    off = (big - art) // 2

    def p(x, y):
        return (off + int(x * art), off + int(y * art))

    def rect(x1, y1, x2, y2, r, fill):
        a = p(x1, y1)
        b = p(x2, y2)
        rounded_rect(draw, (a[0], a[1], b[0], b[1]), int(r * art), fill)

    # Binding rings (behind the card, extending above it).
    rect(0.295, 0.145, 0.36, 0.36, 0.033, cream)
    rect(0.64, 0.145, 0.705, 0.36, 0.033, cream)

    # Calendar card.
    rect(0.205, 0.255, 0.795, 0.84, 0.095, cream)

    # Green calendar header band.
    top_y = 0.405
    band_h = 0.052
    rect(0.185, top_y, 0.815, top_y + band_h, 0.025, green)
    # Restore the top corners of the card above the band (band is contained).
    # The band intentionally overlaps both sides very slightly for an editorial look.

    # Check mark.
    pts = [p(0.315, 0.635), p(0.44, 0.76), p(0.69, 0.505)]
    draw.line(pts, fill=green, width=int(0.07 * art), joint="curve")
    for x, y in pts:
        r = int(0.036 * art)
        draw.ellipse((x - r, y - r, x + r, y + r), fill=green)

    # Subtle darker orange bottom sheen for non-maskable icons.
    if not maskable:
        overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
        od = ImageDraw.Draw(overlay)
        od.ellipse((-big * 0.25, big * 0.68, big * 0.55, big * 1.42), fill=(190, 103, 50, 46))
        image = Image.alpha_composite(image, overlay)
        # Re-clip to the rounded square shape.
        mask = Image.new("L", image.size, 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, big - 1, big - 1), radius=radius, fill=255)
        image.putalpha(mask)

    return image.resize((size, size), Image.Resampling.LANCZOS)


def main():
    regular = draw_icon(512, maskable=False)
    regular.save(ICONS / "icon-512.png")
    draw_icon(192, maskable=False).save(ICONS / "icon-192.png")
    draw_icon(384, maskable=False).save(ICONS / "icon-384.png")
    draw_icon(180, maskable=False).save(ICONS / "apple-touch-icon.png")
    draw_icon(512, maskable=True).save(ICONS / "icon-maskable-512.png")
    draw_icon(1024, maskable=False).save(ROOT / "release" / "icon-1024.png")
    # Windows icon
    sizes = [16, 24, 32, 48, 64, 128, 256]
    regular.save(ROOT / "release" / "icon.ico", format="ICO", sizes=[(s, s) for s in sizes])
    print("icons written to", ICONS)


if __name__ == "__main__":
    main()
