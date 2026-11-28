// Contenu publié de tous les blocs (CNT-08), lu par les pages du site. Lecture
// seule : le site n'a aucune route d'écriture.
export default defineEventHandler(event => publishedContentOr503(event))
