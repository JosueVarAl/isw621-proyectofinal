<template>
  <div class="text-center py-16 text-slate-600">Completing Google sign-in...</div>
</template>

<script setup>
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const auth = useAuthStore();
const router = useRouter();

onMounted(async () => {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const accessToken = hash.get('accessToken');
  const refreshToken = hash.get('refreshToken');

  if (accessToken && refreshToken) {
    auth.setSession({ accessToken, refreshToken });
    auth.initialized = false;
    await auth.init();
    router.replace('/');
  } else {
    router.replace('/login');
  }
});
</script>
