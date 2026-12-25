#!/usr/bin/env bash
# Construction du site pour Cloudflare Pages (commande de build : « bash cloudflare-build.sh », dossier de sortie : « dist »).
# - copie le site sans les anciens installateurs 0.1.0 (download/*.exe à la racine, conservés dans Git mais jamais publiés) ;
# - publie uniquement download/1.0.0/, après contrôle des empreintes SHA-256 et de la limite de 25 Mio par fichier ;
# - aucun secret, aucune clé, aucun accès réseau.
set -euo pipefail

rm -rf dist
mkdir dist
tar --exclude=./.git --exclude=./dist --exclude=./download --exclude=./cloudflare-build.sh --exclude=./functions -cf - . | tar -xf - -C dist

if [ -d download/1.0.0 ]; then
  mkdir -p dist/download/1.0.0
  # Mastering Windows (44,5 Mio) : hébergé hors Cloudflare (voir _redirects) ; son empreinte reste dans SHA256.txt pour la page.
  # Mastering macOS (91,7 Mio) : idem.
  EXTS="Hannibal-Mastering-Chain-1.0.0-Windows-Setup.exe Hannibal-Mastering-Chain-1.0.0-macOS.pkg"
  for EXT in $EXTS; do
    [ ! -e "download/1.0.0/$EXT" ] || { echo "ERREUR : $EXT doit rester hors Cloudflare"; exit 1; }
    grep -q "^/download/1.0.0/$EXT https://" _redirects || { echo "ERREUR : redirection de $EXT absente"; exit 1; }
  done
  ( cd download/1.0.0 && grep -v -e "  Hannibal-Mastering-Chain-1.0.0-Windows-Setup.exe\$" -e "  Hannibal-Mastering-Chain-1.0.0-macOS.pkg\$" SHA256.txt | sha256sum -c ) || { echo "ERREUR : empreinte SHA-256 différente, publication refusée"; exit 1; }
  for f in download/1.0.0/*; do
    s=$(stat -c %s "$f")
    [ "$s" -le 26214400 ] || { echo "ERREUR : $f dépasse 25 Mio (limite Cloudflare Pages)"; exit 1; }
    cp "$f" dist/download/1.0.0/
  done
fi

# les empreintes affichées sur les pages produits doivent être celles de SHA256.txt
for page in vocal-chain kick-chain mastering-chain; do
  for v in WIN MAC; do
    f=$(sed -n "s/^const ${v}_FILE=\"\([^\"]*\)\".*/\1/p" "$page/index.html")
    h=$(sed -n "s/.*${v}_SHA=\"\([0-9a-f]*\)\".*/\1/p" "$page/index.html")
    [ -n "$f" ] && [ -n "$h" ] || { echo "ERREUR : $page : ${v}_FILE / ${v}_SHA introuvables"; exit 1; }
    grep -qx "$h  $f" download/1.0.0/SHA256.txt || { echo "ERREUR : $page affiche une empreinte $v différente de SHA256.txt"; exit 1; }
  done
done

# aucun ancien installateur ne doit être publié
if [ -n "$(find dist/download -maxdepth 1 -type f 2>/dev/null)" ] || [ -n "$(find dist -name '*0.1.0*' 2>/dev/null)" ]; then
  echo "ERREUR : ancien installateur détecté dans dist"; exit 1
fi
echo "Site prêt dans dist/ :"; find dist -type f | wc -l; du -sh dist
