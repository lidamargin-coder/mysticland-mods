# Обновляет tools\modrinth_sources.json: какие моды сборки нельзя перевыкладывать в свой репозиторий.
# Лицензия берётся с Modrinth по хэшу файла (отправляются только хэши). Запускать после добавления или замены модов:
#   python tools\modrinth_sources.py
import glob, hashlib, json, os, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODS = os.path.join(ROOT, "Клиентские моды (бета)")
OUT = os.path.join(ROOT, "tools", "modrinth_sources.json")
HEADERS = {"User-Agent": "MysticLauncher-tools/1.0", "Content-Type": "application/json"}


def call(url, body=None):
    req = urllib.request.Request(url, headers=HEADERS, data=json.dumps(body).encode() if body else None)
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def restricted(license_id):
    # свободные лицензии (MIT, LGPL, Apache, CC-BY...) разрешают перевыкладывать; остальные берём с Modrinth
    return license_id.startswith("LicenseRef") or "-ND" in license_id


files = {}
for path in glob.glob(os.path.join(glob.escape(MODS), "*.jar")):
    with open(path, "rb") as f:
        files[hashlib.sha512(f.read()).hexdigest()] = os.path.basename(path)
found = call("https://api.modrinth.com/v2/version_files", {"hashes": list(files), "algorithm": "sha512"})
ids = sorted({v["project_id"] for v in found.values()})
projects = {p["id"]: p for p in call("https://api.modrinth.com/v2/projects?ids=" + urllib.parse.quote(json.dumps(ids)))}

sources = {}
for digest, name in sorted(files.items(), key=lambda kv: kv[1].lower()):
    version = found.get(digest)
    if not version:
        print("нет на Modrinth (останется в репозитории):", name)
        continue
    if restricted(projects[version["project_id"]]["license"]["id"]):
        sources[name] = next(x["url"] for x in version["files"] if x["hashes"]["sha512"] == digest)

with open(OUT, "w", encoding="utf-8") as out:
    json.dump(sources, out, ensure_ascii=False, indent=2)
    out.write("\n")
print("модов %d, с Modrinth: %d -> %s" % (len(files), len(sources), OUT))
