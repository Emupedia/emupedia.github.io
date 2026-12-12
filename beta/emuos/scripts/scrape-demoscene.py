import json
import re
import urllib.request

html = urllib.request.urlopen("https://mrdoob.com/demoscene/").read().decode("utf-8", errors="replace")
demos = []
for block in re.finditer(r'<div class="demo"([^>]*)>', html):
    attrs = block.group(1)
    d = {}
    for m in re.finditer(r'data-(\w+)="([^"]*)"', attrs):
        d[m.group(1)] = m.group(2)
    if d.get("title"):
        demos.append(d)

items = []
for d in demos:
    title = d["title"]
    group = d.get("group", "")
    pouet_url = d.get("url", "")
    youtube = d.get("youtube", "")
    date = d.get("date", "")

    if youtube:
        link = f"https://www.youtube-nocookie.com/embed/{youtube}?autoplay=1&rel=0&modestbranding=1"
        item_title = "YouTube"
    else:
        link = pouet_url
        item_title = "External Website"

    credits = (
        f'Group: {group}'
        f'<br />Released: {date}'
        f'<br />Pou&euml;t: <a href="{pouet_url}" target="_blank">pouet.net</a>'
    )
    if youtube:
        credits += (
            f'<br />YouTube: <a href="https://www.youtube.com/watch?v={youtube}" target="_blank">youtube.com/watch?v={youtube}</a>'
        )

    items.append({
        "name": title,
        "title": item_title,
        "icon": "assets/images/icons/desktop/joystick",
        "link": link,
        "credits": credits,
        "width": 960,
        "height": 540,
        "newtab": True,
        "share": True,
    })

folder = {
    "name": "Demo Scene",
    "title": "Folder",
    "icon": "assets/images/icons/desktop/folder",
    "folder": True,
    "no_flatten": True,
    "width": 780,
    "height": 560,
    "items": items,
}

with open(__file__.replace("scrape-demoscene.py", "demoscene-folder.json"), "w", encoding="utf-8") as f:
    json.dump(folder, f, indent="\t", ensure_ascii=False)
    f.write("\n")

print(f"Wrote {len(items)} items", file=__import__("sys").stderr)
