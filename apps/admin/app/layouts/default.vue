<template>
  <div class="app">
    <AdminSidebar />
    <main class="main">
      <slot />
    </main>
    <ConfirmDialog />
    <AppToasts />
  </div>
</template>

<style scoped>
.app {
  display: grid;
  grid-template-columns: 248px 1fr;
  min-height: 100vh;
}

.main { min-width: 0; }
</style>
