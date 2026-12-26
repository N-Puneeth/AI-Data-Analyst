"""Saves chart images on disk. The database stores only their file names."""
import base64
import os
import uuid

from app.core.config import settings

MAX_CHARTS = 10


def _folder() -> str:
    return os.path.join(settings.UPLOAD_DIR, "charts")


def save_charts(images: list[str]) -> list[str]:
    """Save base64 PNG images and return their file names."""
    os.makedirs(_folder(), exist_ok=True)
    names = []
    for image in images[:MAX_CHARTS]:
        name = f"{uuid.uuid4().hex}.png"
        with open(os.path.join(_folder(), name), "wb") as f:
            f.write(base64.b64decode(image))
        names.append(name)
    return names


def load_charts(names: list[str]) -> list[str]:
    images = []
    for name in names:
        path = os.path.join(_folder(), name)
        if os.path.exists(path):
            with open(path, "rb") as f:
                images.append(base64.b64encode(f.read()).decode())
    return images


def delete_charts(names: list[str]) -> None:
    for name in names:
        path = os.path.join(_folder(), name)
        if os.path.exists(path):
            os.remove(path)
