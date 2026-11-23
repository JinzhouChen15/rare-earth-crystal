"""Build the content snapshot for opening index.html directly from disk."""

import json
from pathlib import Path
import sys


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from folder_content import FolderContent


def local_images(content):
    for image in [
        *(topic["story"] for topic in content["home"].values() if topic.get("story")),
        *(slide for pages in content["themes"].values() for page in pages for slide in page["slides"]),
    ]:
        if image.get("image"):
            image["image"] = "./展项资料/" + image["image"].removeprefix("/media/")


content = FolderContent(ROOT / "展项资料").load()
local_images(content)
target = ROOT / "dist" / "preview-data.js"
target.parent.mkdir(exist_ok=True)
target.write_text("window.exhibitPreviewData = " + json.dumps(content, ensure_ascii=False) + ";\n", encoding="utf-8")
