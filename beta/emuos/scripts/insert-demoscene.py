import json
from pathlib import Path

root = Path(__file__).resolve().parent.parent
desktop_path = root / "assets" / "data" / "desktop.json"
folder_path = Path(__file__).resolve().parent / "demoscene-folder.json"

with folder_path.open(encoding="utf-8") as f:
    folder = json.load(f)


def format_item(item):
    indent = "\t\t\t"
    lines = [
        f"{indent}{{",
        f'{indent}\t"name": {json.dumps(item["name"], ensure_ascii=False)},',
        f'{indent}\t"title": {json.dumps(item["title"])},',
        f'{indent}\t"icon": {json.dumps(item["icon"])},',
        f'{indent}\t"link": {json.dumps(item["link"])},',
        f'{indent}\t"credits": {json.dumps(item["credits"])},',
        f"{indent}\t\"width\": {item['width']},",
        f"{indent}\t\"height\": {item['height']},",
    ]
    if item.get("newtab"):
        lines.append(f"{indent}\t\"newtab\": true,")
    if item.get("share"):
        lines.append(f"{indent}\t\"share\": true")
    else:
        lines[-1] = lines[-1].rstrip(",")
    lines.append(f"{indent}}}")
    return "\n".join(lines)


item_blocks = []
for i, item in enumerate(folder["items"]):
    block = format_item(item)
    if i < len(folder["items"]) - 1:
        block += " ,"
    item_blocks.append(block)

folder_text = "\n".join(
    [
        "\t} , {",
        '\t\t"name": "Demo Scene",',
        '\t\t"title": "Folder",',
        '\t\t"icon": "assets/images/icons/desktop/folder",',
        '\t\t"folder": true,',
        '\t\t"no_flatten": true,',
        '\t\t"width": 780,',
        '\t\t"height": 560,',
        '\t\t"items": [',
        *item_blocks,
        "\t\t]",
        "\t}",
    ]
)

text = desktop_path.read_text(encoding="utf-8")
marker = '\t\t}]\n\t} , {\n\t\t"name": "Incomplete Games"'

if marker not in text:
    raise SystemExit("Insertion marker not found")
if '"name": "Demo Scene"' in text:
    raise SystemExit("Demo Scene folder already exists")

text = text.replace(
    marker,
    "\t\t}]\n" + folder_text + " , {\n\t\t\"name\": \"Incomplete Games\"",
    1,
)
desktop_path.write_text(text, encoding="utf-8", newline="\n")
print(f"Inserted Demo Scene folder with {len(folder['items'])} items")
