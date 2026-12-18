"""Version OVH (production) du site, préparée par le workflow « Déployer sur OVH ».

Usage : python3 tools/version-prod.py _site "agences cv"

- supprime les pages pas encore publiées (dossiers listés) ;
- retire des pages HTML les blocs entre <!-- prod:retirer ... --> et
  <!-- /prod:retirer -->, et du .htaccess les lignes entre # prod:retirer
  et # /prod:retirer ;
- s'arrête en erreur si un lien vers une page retirée subsiste, ou s'il
  reste un champ à compléter (<span class="todo">) dans une page.

Vercel publie le dépôt tel quel : la version complète reste en préprod.
Pour publier une page plus tard : la retirer de la liste dans
.github/workflows/deploy.yml (PAGES_HORS_LIGNE), et retirer les marqueurs.
"""
import pathlib
import re
import shutil
import sys

site = pathlib.Path(sys.argv[1])
pages = sys.argv[2].split() if len(sys.argv) > 2 else []

for page in pages:
    shutil.rmtree(site / page, ignore_errors=True)
    print(f"Page retirée : /{page}/")

html_block = re.compile(r"\n?[ \t]*<!-- prod:retirer\b.*?<!-- /prod:retirer -->", re.S)
conf_block = re.compile(r"^# prod:retirer\b.*?^# /prod:retirer[^\n]*\n", re.S | re.M)

for path in sorted(site.rglob("*.html")) + [site / ".htaccess"]:
    if not path.exists():
        continue
    text = path.read_text(encoding="utf-8")
    pattern = conf_block if path.name == ".htaccess" else html_block
    new, count = pattern.subn("", text)
    if count:
        path.write_text(new, encoding="utf-8")
        print(f"{path.relative_to(site)} : {count} bloc(s) retiré(s)")

errors = []
for path in sorted(site.rglob("*.html")) + [site / ".htaccess"]:
    if not path.exists():
        continue
    text = path.read_text(encoding="utf-8")
    for page in pages:
        if re.search(rf"/{re.escape(page)}/", text):
            errors.append(f"{path.relative_to(site)} : lien vers /{page}/")
    if "prod:retirer" in text:
        errors.append(f"{path.relative_to(site)} : marqueur prod:retirer mal fermé")
    if 'class="todo"' in text:
        errors.append(f"{path.relative_to(site)} : champ à compléter (class=\"todo\")")

if errors:
    print("\n".join(errors), file=sys.stderr)
    sys.exit(1)
print("Version OVH prête.")
