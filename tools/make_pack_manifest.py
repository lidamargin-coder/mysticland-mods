# Собирает manifest.json сборки из локальных папок:
#   Клиентские моды (бета)\*.jar            -> mods/...
#   tools\modrinth_sources.json              -- какие из них качаются с Modrinth (обновляет tools\modrinth_sources.py)
#   Паки по умолчанию\resourcepacks\*.zip   -> resourcepacks/...   (стартовые: скачиваются один раз)
#   Паки по умолчанию\shaderpacks\*.zip     -> shaderpacks/...     (стартовые: скачиваются один раз)
# Какой пак включать по умолчанию, задаёт Паки по умолчанию\defaults.json: {"enable": {"shaderpacks/Имя.zip": "shader"}}
# Адрес сервера, версия Minecraft и Fabric берутся из текущего manifest.json на GitHub (или из --base).
#
# Запуск:  python tools\make_pack_manifest.py 1.2.0
#          python tools\make_pack_manifest.py 1.3.0 --auth ely   -- включить обязательный вход через Ely.by в лаунчере
#          python tools\make_pack_manifest.py 1.3.1 --auth off   -- вернуть вход по нику (офлайн)
# Результат: release\pack\manifest.json (папки mods/resourcepacks/shaderpacks заливаются в репозиторий как есть).
import hashlib, json, os, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODS = os.path.join(ROOT, "Клиентские моды (бета)")
PACKS = os.path.join(ROOT, "Паки по умолчанию")
OUT = os.path.join(ROOT, "release", "pack")
BASE_URL = "https://raw.githubusercontent.com/lidamargin-coder/mysticland-mods/main/manifest.json"


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def load_base(arg):
    if arg:
        return json.load(open(arg, encoding="utf-8"))
    req = urllib.request.Request(BASE_URL, headers={"User-Agent": "MysticLauncher-tools/1.0", "Cache-Control": "no-cache"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


args = sys.argv[1:]
version = args[0] if args and not args[0].startswith("--") else None
base_arg = args[args.index("--base") + 1] if "--base" in args else None
auth_arg = args[args.index("--auth") + 1] if "--auth" in args else None
manifest = load_base(base_arg)
if version:
    manifest["version"] = version
if auth_arg == "ely":
    manifest["auth"] = {"provider": "ely"}
elif auth_arg == "off":
    manifest.pop("auth", None)

enable = {}
dpath = os.path.join(PACKS, "defaults.json")
if os.path.isfile(dpath):
    enable = json.load(open(dpath, encoding="utf-8")).get("enable", {})

# моды, лицензия которых не разрешает перевыкладывать файл: лаунчер (с 2.0.1) качает их прямо с Modrinth
sources = {}
spath = os.path.join(ROOT, "tools", "modrinth_sources.json")
if os.path.isfile(spath):
    sources = json.load(open(spath, encoding="utf-8"))

# тяжёлые визуальные моды (только клиентские): в «лёгком режиме» лаунчера (с 2.0.3) не ставятся
HEAVY = ("punchy-", "subtleeffects-")

files = []
if os.path.isdir(MODS):
    for name in sorted(os.listdir(MODS)):
        full = os.path.join(MODS, name)
        if os.path.isfile(full) and name.lower().endswith(".jar"):
            entry = {"path": "mods/" + name, "sha256": sha256(full), "size": os.path.getsize(full)}
            if name in sources:
                entry["url"] = sources[name]
            if name.lower().startswith(HEAVY):
                entry["heavy"] = True
            files.append(entry)
for folder in ("resourcepacks", "shaderpacks"):
    base = os.path.join(PACKS, folder)
    if not os.path.isdir(base):
        continue
    for name in sorted(os.listdir(base)):
        full = os.path.join(base, name)
        if os.path.isfile(full) and name.lower().endswith(".zip"):
            rel = folder + "/" + name
            entry = {"path": rel, "sha256": sha256(full), "size": os.path.getsize(full), "seed": True}
            if rel in enable:
                entry["enable"] = enable[rel]
            files.append(entry)

manifest["files"] = sorted(files, key=lambda f: f["path"].lower())
os.makedirs(OUT, exist_ok=True)
with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as out:
    json.dump(manifest, out, ensure_ascii=False, indent=2)
    out.write("\n")
mods = sum(1 for f in files if f["path"].startswith("mods/"))
print("с Modrinth (в репозиторий не заливать): %d" % sum(1 for f in files if "url" in f))
print("версия %s: модов %d, стартовых паков %d, вход: %s -> %s" % (manifest["version"], mods, len(files) - mods, manifest.get("auth", {}).get("provider", "по нику (офлайн)"), os.path.join(OUT, "manifest.json")))
