#!/usr/bin/env bash
# Construction du site pour Cloudflare Pages (commande de build : « bash cloudflare-build.sh », dossier de sortie : « dist »).
# - copie le site sans les anciens installateurs 0.1.0 (download/*.exe à la racine, conservés dans Git mais jamais publiés) ;
# - publie uniquement download/1.0.0/, après contrôle des empreintes SHA-256 et de la limite de 25 Mio par fichier ;
# - aucun secret, aucune clé, aucun accès réseau.
set -euo pipefail

rm -rf dist
mkdir dist
tar --exclude=./.git --exclude=./dist --exclude=./download --exclude=./cloudflare-build.sh -cf - . | tar -xf - -C dist

if [ -d download/1.0.0 ]; then
  mkdir -p dist/download/1.0.0
  ( cd download/1.0.0 && sha256sum -c SHA256.txt ) || { echo "ERREUR : empreinte SHA-256 différente, publication refusée"; exit 1; }
  for f in download/1.0.0/*; do
    s=$(stat -c %s "$f")
    [ "$s" -le 26214400 ] || { echo "ERREUR : $f dépasse 25 Mio (limite Cloudflare Pages)"; exit 1; }
    cp "$f" dist/download/1.0.0/
  done
fi

# aucun ancien installateur ne doit être publié
if [ -n "$(find dist/download -maxdepth 1 -type f 2>/dev/null)" ] || [ -n "$(find dist -name '*0.1.0*' 2>/dev/null)" ]; then
  echo "ERREUR : ancien installateur détecté dans dist"; exit 1
fi
echo "Site prêt dans dist/ :"; find dist -type f | wc -l; du -sh dist
