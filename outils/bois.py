# Fabrique les textures de bois (public/img/*.webp). Aucune image externe : tout est calculé.
# Lancer : python3 outils/bois.py   (demande numpy et Pillow)
import numpy as np
from PIL import Image
from pathlib import Path

SORTIE = Path(__file__).parent.parent / "public" / "img"

def bruit(rng, h, l, ch, cl):
    """Bruit lisse : une petite grille aléatoire agrandie en ch x cl cellules."""
    g = (rng.random((ch, cl)) * 255).astype("uint8")
    return np.asarray(Image.fromarray(g).resize((l, h), Image.BICUBIC), float) / 255

def bois(nom, sombre, clair, graine, l=900, h=600, veines=9, force=.55):
    rng = np.random.default_rng(graine)
    y = np.linspace(0, 1, h)[:, None]
    onde = bruit(rng, h, l, 4, 3) * .5 + bruit(rng, h, l, 9, 4) * .14
    cernes = .5 + .5 * np.sin((y + onde) * veines * 2 * np.pi)
    cernes = cernes ** 1.8
    fil = bruit(rng, h, l, h // 2, 7) * .6 + bruit(rng, h, l, h, 24) * .4
    pores = (bruit(rng, h, l, h, 60) > .8) * .16
    t = np.clip(.24 + force * (cernes * .55 + (bruit(rng, h, l, 5, 3) - .5) * .5) + (fil - .5) * .55 - pores, 0, 1)[..., None]
    img = np.array(sombre) * (1 - t) + np.array(clair) * t
    Image.fromarray(img.clip(0, 255).astype("uint8")).save(SORTIE / f"{nom}.webp", quality=72, method=6)

bois("noyer",  (44, 24, 15),   (122, 74, 45),   3)
bois("erable", (206, 160, 98), (244, 214, 160), 8, l=500, h=400, veines=6)
bois("rouge",  (138, 20, 20),  (204, 48, 38),   5, l=500, h=400, veines=6)
