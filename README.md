<!-- made by m0rc1 | README.md -->
# MYSTICLAND

Клиентская сборка для Minecraft 26.3 (Fabric 0.20.1). Скачивается и обновляется лаунчером Mystic Launcher.

- `manifest.json` — версия сборки, список файлов с SHA-256. Лаунчер сверяет версию и хеши при каждом запуске и скачивает только изменившееся.
- `mods/` — моды.

Выпуск новой версии: заменить/добавить jar в `mods/`, обновить `manifest.json` (скрипт `tools/make_manifest.py`), поднять `version`, сделать commit в `main`.
