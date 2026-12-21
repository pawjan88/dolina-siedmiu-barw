"""Optional Blender build input. Fetch the original Poly Haven CC0 materials."""
import hashlib
from pathlib import Path
from urllib.request import urlopen
files={
  "grass-color-2k.jpg": [
    "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/aerial_grass_rock/aerial_grass_rock_diff_2k.jpg",
    "024018554c0002620127749d1f585f3d"
  ],
  "grass-rough-2k.jpg": [
    "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/aerial_grass_rock/aerial_grass_rock_rough_2k.jpg",
    "8d181000237d420a73f99dfc260dab17"
  ],
  "grass-normal-2k.jpg": [
    "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/aerial_grass_rock/aerial_grass_rock_nor_gl_2k.jpg",
    "0c5423ce365169df7c242933b5137696"
  ],
  "sand-color-2k.jpg": [
    "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/sandy_gravel/sandy_gravel_diff_2k.jpg",
    "0cc676a86082523f9c19c3724f0cbc39"
  ],
  "sand-rough-2k.jpg": [
    "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/sandy_gravel/sandy_gravel_rough_2k.jpg",
    "c5a296e23957f130b1ef6002f295acaf"
  ],
  "sand-normal-2k.jpg": [
    "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/sandy_gravel/sandy_gravel_nor_gl_2k.jpg",
    "59b0adcfb61ce90bf4f8e8eb1471fc50"
  ],
  "rock-color-2k.jpg": [
    "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rock_boulder_cracked/rock_boulder_cracked_diff_2k.jpg",
    "91b7d0b3d18b1d7b7705cd493149c969"
  ],
  "rock-rough-2k.jpg": [
    "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rock_boulder_cracked/rock_boulder_cracked_rough_2k.jpg",
    "750c41770beb04180ee936a45c15aecf"
  ],
  "rock-normal-2k.jpg": [
    "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rock_boulder_cracked/rock_boulder_cracked_nor_gl_2k.jpg",
    "978143a19ebc1a6acea5c4c52e954b9b"
  ],
  "bark-color-2k.jpg": [
    "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/bark_brown_02/bark_brown_02_diff_2k.jpg",
    "11a2a6039bb5b93f12dcf1689838545b"
  ],
  "bark-rough-2k.jpg": [
    "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/bark_brown_02/bark_brown_02_rough_2k.jpg",
    "1c17004a7262d26d3867198a8fd0e8c1"
  ],
  "bark-normal-2k.jpg": [
    "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/bark_brown_02/bark_brown_02_nor_gl_2k.jpg",
    "39db6c4574fb58de1ad164442e9d6287"
  ]
}
directory=Path('photos')
directory.mkdir(exist_ok=True)
for name,(url,digest) in files.items():
    path=directory/name
    if path.exists() and hashlib.md5(path.read_bytes()).hexdigest()==digest: continue
    with urlopen(url,timeout=90) as r:
        content=r.read()
    if hashlib.md5(content).hexdigest()!=digest:raise ValueError(name)
    path.write_bytes(content)
