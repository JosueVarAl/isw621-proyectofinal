<template>
  <div class="min-h-screen flex flex-col">
    <Navbar />
    <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <RouterView />
    </main>
    <footer class="border-t bg-white py-6 text-center text-sm text-slate-500">
      EventHub — ISW-621 Full-Stack Event Management & Reservation Platform
    </footer>
  </div>
</template>

<script setup>
import Navbar from './components/Navbar.vue';
</script>
