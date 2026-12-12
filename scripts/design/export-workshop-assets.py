"""Export only downscaled delivery files from the native offline render masters.
Run in a Pillow environment with AVIF support after render-workshop.py -- --final.
"""
from pathlib import Path
from shutil import copyfile
from PIL import Image, ImageStat
import json
import sys
source = Path('.local-artifacts/workshop-native4k')
target = Path('public/scenes')
archive = Path('docs/design/sources')
archive.mkdir(parents=True, exist_ok=True)
records = []
for kind, filename, dimensions, sizes in [
    ('page', 'workshop-page-4k.png', (3840, 2160), (640, 960, 2048, 3840)),
    ('panorama', 'workshop-panorama-4k.png', (4096, 2048), (1024, 2048, 4096)),
]:
    if '--page-only' in sys.argv and kind != 'page':
        continue
    image = Image.open(source / filename).convert('RGB')
    assert image.size == dimensions, 'The master must be a complete native-resolution render.'
    assert max(ImageStat.Stat(image).stddev) > 10, 'Reject an empty or flat render.'
    master = archive / f'workshop-native-v2-{kind}-{dimensions[0]}.png'
    copyfile(source / filename, master)
    records.append({'file': str(master), 'pixels': dimensions, 'role': 'native-render-master'})
    for width in sizes:
        assert width <= image.width, 'Upscaling is not an allowed delivery step.'
        output = image if width == image.width else image.resize((width, round(image.height * width / image.width)), Image.Resampling.LANCZOS)
        formats = ['webp', 'avif'] if kind == 'page' else ['webp']
        for fmt in formats:
            name = target / f'workshop-native-v2-{kind}-{width}.{fmt}'
            quality = (92 if width >= 3000 else 88 if width >= 2000 else 83) if fmt == 'webp' else (80 if width >= 3000 else 72 if width >= 2000 else 65)
            output.save(name, quality=quality, **({'method': 6} if fmt == 'webp' else {'speed': 6}))
            records.append({'file': str(name), 'pixels': output.size, 'bytes': name.stat().st_size, 'role': 'delivery'})
copyfile(source / 'workshop-original.blend', archive / 'workshop-native-v2.blend')
Path('docs/design/workshop-native-v2-manifest.json').write_text(json.dumps(records, indent=2)+'\n')
print(json.dumps(records, indent=2))
