// Tableau de bord : « À faire » (DSH-11 à DSH-13) et état de chaque page (DSH-14).
export default defineEventHandler((event) => {
  const { databasePath } = useRuntimeConfig(event)
  return { items: todoList(databasePath), tiles: pageTiles(databasePath) }
})
