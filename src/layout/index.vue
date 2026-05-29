<template>
  <div class="layout-page">
    <Head theme="project" />

    <main class="layout-main">
      <router-view v-slot="{ Component, route }">
        <keep-alive :include="cachePages">
          <component :is="Component" :key="route.name" />
        </keep-alive>
      </router-view>
    </main>
  </div>
</template>

<script setup>
import Head from './components/Head.vue'

const cachePages = ['projectOverview', 'projectManage']
</script>

<style scoped>
.layout-page {
  width: 100%;
  min-height: 100vh;
  background: #f5f7fb;
}

.layout-main {
  min-height: calc(100vh - 72px);
}
</style>