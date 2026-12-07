<template>
  <div class="max-w-md mx-auto bg-white p-8 rounded-2xl border text-center space-y-4">
    <h1 class="text-2xl font-bold">Email Verification</h1>
    <p v-if="loading" class="text-slate-500">Verifying your email...</p>
    <p v-else-if="success" class="text-emerald-700 font-medium">{{ success }}</p>
    <p v-else class="text-red-600">{{ error }}</p>
    <RouterLink to="/login" class="inline-block px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm">
      Go to Sign In
    </RouterLink>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import api from '../api/client';

const route = useRoute();
const loading = ref(true);
const success = ref('');
const error = ref('');

onMounted(async () => {
  try {
    await api.post('/auth/verify-email', { token: route.query.token });
    success.value = 'Your email address has been verified!';
  } catch (err) {
    error.value = err.response?.data?.error?.message || 'Verification failed or link expired.';
  } finally {
    loading.value = false;
  }
});
</script>
