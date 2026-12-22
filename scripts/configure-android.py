#!/usr/bin/env python3
"""Configure generated Capacitor Android project for Isla Cuervo:
- Fixes sensorLandscape orientation
- Adds Android TV (Leanback) compatibility + no-touchscreen feature flags
- Injects launcher icons (all densities + adaptive icon foreground/round)
- Injects 320x180 Android TV banner & landscape splash art
- Validates resulting AndroidManifest.xml with ElementTree
"""

from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
ANDROID_DIR = ROOT / "android"
APP_MAIN = ANDROID_DIR / "app" / "src" / "main"
MANIFEST_PATH = APP_MAIN / "AndroidManifest.xml"
RES_DIR = APP_MAIN / "res"

ICON_SRC = ROOT / "src" / "assets" / "images" / "apk_icon_isla_cuervo_1797956086924.jpg"
BANNER_SRC = ROOT / "src" / "assets" / "images" / "tv_banner_isla_cuervo_1797956086363.jpg"


def patch_manifest(has_banner: bool) -> None:
    if not MANIFEST_PATH.exists():
        print(f"ERROR: {MANIFEST_PATH} not found", file=sys.stderr)
        sys.exit(1)

    txt = MANIFEST_PATH.read_text(encoding="utf-8")

    # 1. Ensure TV banner attribute on <application> only when drawable exists
    if has_banner and "android:banner=" not in txt:
        txt, count = re.subn(
            r"(<application\b)",
            r'\1\n        android:banner="@drawable/tv_banner"',
            txt,
            count=1,
        )
        if count != 1:
            print("WARNING: Could not patch <application> banner", file=sys.stderr)

    # 2. Ensure sensorLandscape on MainActivity
    if "android:screenOrientation=" not in txt:
        txt, count = re.subn(
            r'(<activity\b[^>]*android:name="[^"]*MainActivity")',
            '\\1\n            android:screenOrientation="sensorLandscape"',
            txt,
            count=1,
        )
        if count != 1:
            print("WARNING: Could not patch MainActivity screenOrientation", file=sys.stderr)

    # 3. Add LEANBACK_LAUNCHER category for Android TV / Google TV home screen
    if "android.intent.category.LEANBACK_LAUNCHER" not in txt:
        txt = txt.replace(
            '<category android:name="android.intent.category.LAUNCHER" />',
            '<category android:name="android.intent.category.LAUNCHER" />\n                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />',
            1,
        )

    # 4. Declare touchscreen & leanback as optional so phones, tablets & TVs can all install
    features_to_add = []
    if "android.hardware.touchscreen" not in txt:
        features_to_add.append(
            '    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />'
        )
    if "android.software.leanback" not in txt:
        features_to_add.append(
            '    <uses-feature android:name="android.software.leanback" android:required="false" />'
        )
    if features_to_add:
        block = "\n".join(features_to_add) + "\n</manifest>"
        txt = txt.replace("</manifest>", block, 1)

    # Strict XML validation so Gradle never crashes on malformed manifest
    ET.fromstring(txt)
    MANIFEST_PATH.write_text(txt, encoding="utf-8")
    print("OK: AndroidManifest.xml patched and validated for Mobile + Android TV")


def generate_images() -> bool:
    try:
        from PIL import Image, ImageDraw
    except ImportError:
        print("WARNING: Pillow not installed; skipping icon/banner generation", file=sys.stderr)
        return False

    if not ICON_SRC.exists():
        print(f"WARNING: Icon source missing: {ICON_SRC}", file=sys.stderr)
        return False
    if not BANNER_SRC.exists():
        print(f"WARNING: Banner source missing: {BANNER_SRC}", file=sys.stderr)
        return False

    icon_img = Image.open(ICON_SRC).convert("RGBA")
    banner_img = Image.open(BANNER_SRC).convert("RGBA")

    # Helper to center-crop/fit an image to target (w, h)
    def cover_resize(img: Image.Image, tw: int, th: int) -> Image.Image:
        iw, ih = img.size
        target_ratio = tw / th
        src_ratio = iw / ih
        if src_ratio > target_ratio:
            new_w = int(ih * target_ratio)
            left = (iw - new_w) // 2
            crop = img.crop((left, 0, left + new_w, ih))
        else:
            new_h = int(iw / target_ratio)
            top = (ih - new_h) // 2
            crop = img.crop((0, top, iw, top + new_h))
        return crop.resize((tw, th), Image.Resampling.LANCZOS)

    # Launcher icon densities (legacy square, round mask, adaptive foreground)
    densities = {
        "mdpi": (48, 108),
        "hdpi": (72, 162),
        "xhdpi": (96, 216),
        "xxhdpi": (144, 324),
        "xxxhdpi": (192, 432),
    }

    for dpi, (sq_size, fg_size) in densities.items():
        folder = RES_DIR / f"mipmap-{dpi}"
        folder.mkdir(parents=True, exist_ok=True)

        # Standard launcher icon
        sq = cover_resize(icon_img, sq_size, sq_size)
        sq.save(folder / "ic_launcher.png", "PNG")

        # Round launcher icon
        mask = Image.new("L", (sq_size, sq_size), 0)
        draw = ImageDraw.Draw(mask)
        draw.ellipse((0, 0, sq_size - 1, sq_size - 1), fill=255)
        rnd = Image.new("RGBA", (sq_size, sq_size), (0, 0, 0, 0))
        rnd.paste(sq, (0, 0), mask)
        rnd.save(folder / "ic_launcher_round.png", "PNG")

        # Adaptive icon foreground (scaled inside 68% safe zone so nothing clips)
        fg = Image.new("RGBA", (fg_size, fg_size), (14, 18, 17, 255))
        inner = int(fg_size * 0.72)
        inset_art = cover_resize(icon_img, inner, inner)
        offset = (fg_size - inner) // 2
        fg.paste(inset_art, (offset, offset), inset_art)
        fg.save(folder / "ic_launcher_foreground.png", "PNG")

    # Adaptive icon background color XML (matches game deep slate palette #0e1211)
    bg_xml = RES_DIR / "drawable" / "ic_launcher_background.xml"
    bg_xml.parent.mkdir(parents=True, exist_ok=True)
    bg_xml.write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<vector xmlns:android="http://schemas.android.com/apk/res/android"\n'
        '    android:width="108dp"\n'
        '    android:height="108dp"\n'
        '    android:viewportWidth="108"\n'
        '    android:viewportHeight="108">\n'
        '    <path android:fillColor="#0E1211" android:pathData="M0,0h108v108h-108z"/>\n'
        '</vector>\n',
        encoding="utf-8",
    )

    # Point adaptive icons at our raster foreground + deep slate background
    for name in ("ic_launcher.xml", "ic_launcher_round.xml"):
        xml_path = RES_DIR / "mipmap-anydpi-v26" / name
        xml_path.parent.mkdir(parents=True, exist_ok=True)
        xml_path.write_text(
            '<?xml version="1.0" encoding="utf-8"?>\n'
            '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
            '    <background android:drawable="@drawable/ic_launcher_background"/>\n'
            '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
            '</adaptive-icon>\n',
            encoding="utf-8",
        )

    # Android TV Banner (exact 320x180 spec in drawable & drawable-xhdpi)
    tv_banner = cover_resize(banner_img, 320, 180)
    for dname in ("drawable", "drawable-xhdpi"):
        out_dir = RES_DIR / dname
        out_dir.mkdir(parents=True, exist_ok=True)
        tv_banner.save(out_dir / "tv_banner.png", "PNG")

    # Landscape splash screens using our cinematic artwork
    splash_sizes = {
        "drawable": (1280, 720),
        "drawable-land-mdpi": (480, 320),
        "drawable-land-hdpi": (800, 480),
        "drawable-land-xhdpi": (1280, 720),
        "drawable-land-xxhdpi": (1600, 960),
        "drawable-land-xxxhdpi": (1920, 1280),
    }
    for dname, (sw, sh) in splash_sizes.items():
        out_dir = RES_DIR / dname
        out_dir.mkdir(parents=True, exist_ok=True)
        cover_resize(banner_img, sw, sh).save(out_dir / "splash.png", "PNG")

    print("OK: Generated APK launcher icons, adaptive icons, TV banner (320x180), and splashes")
    return True


if __name__ == "__main__":
    banner_ok = generate_images()
    patch_manifest(banner_ok)
