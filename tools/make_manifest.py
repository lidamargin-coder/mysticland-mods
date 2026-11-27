# made by m0rc1 | make_manifest.py
import hashlib, json, os, sys

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
path = os.path.join(root, "manifest.json")
manifest = json.load(open(path, encoding="utf-8"))
if len(sys.argv) > 1:
    manifest["version"] = sys.argv[1]

files = []
for folder in ("mods", "config", "resourcepacks", "shaderpacks"):
    base = os.path.join(root, folder)
    if not os.path.isdir(base):
        continue
    for dirpath, _, names in os.walk(base):
        for name in sorted(names):
            full = os.path.join(dirpath, name)
            rel = os.path.relpath(full, root).replace(os.sep, "/")
            data = open(full, "rb").read()
            files.append({"path": rel, "sha256": hashlib.sha256(data).hexdigest(), "size": len(data)})

manifest["files"] = sorted(files, key=lambda f: f["path"].lower())
with open(path, "w", encoding="utf-8") as out:
    json.dump(manifest, out, ensure_ascii=False, indent=2)
    out.write("\n")
print(manifest["version"], len(files), "files")
