#!/usr/bin/env bash
# Déploiement d'une version (DEP-14), lancé par le job de déploiement par SSH
# après la release :
#   - prod : sauvegarde du contenu sous la version en cours (DEP-31) ;
#   - préprod : contenu remplacé par une copie de la prod (DEP-32, DEP-33).
# Puis l'admin et le site de la nouvelle version démarrent (DEP-15) ; sans
# réponse en 60 secondes, le déploiement échoue.
#
#   deploy.sh <prod|preprod> <version>
source "$(dirname "$0")/lib.sh"

env_name="${1:?Usage : deploy.sh <prod|preprod> <version>}"
version="${2:?Usage : deploy.sh <prod|preprod> <version>}"
check_target "$env_name" "$version"

if [ "$env_name" = prod ]; then
  "$(dirname "$0")/backup.sh" "$(current_version prod)"
else
  "$(dirname "$0")/copy-prod-to-preprod.sh"
fi
set_version "$env_name" "$version"
start "$env_name"
echo "Version $version déployée en $env_name"
