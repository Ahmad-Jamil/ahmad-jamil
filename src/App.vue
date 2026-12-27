<template>
  <NavBar />
  <AppLayout>
    <router-view />
  </AppLayout>
  <SiteFooter />
</template>

<script setup>
import NavBar from './components/NavBar.vue';
import AppLayout from './components/AppLayout.vue';
import SiteFooter from './components/SiteFooter.vue';
</script>
