<template>
  <div class="max-w-md mx-auto bg-white p-8 rounded-2xl border shadow-sm space-y-5">
    <h1 class="text-2xl font-bold">Set New Password</h1>
    <div v-if="message" class="p-3 bg-emerald-50 text-emerald-800 rounded-lg text-sm">{{ message }}</div>
    <div v-if="error" class="p-3 bg-red-50 text-red-700 rounded-lg text-sm">{{ error }}</div>
    <form @submit.prevent="submit" class="space-y-4">
      <input
        v-model="newPassword"
        type="password"
        required
        placeholder="New strong password"
        class="w-full px-3 py-2 border rounded-lg"
      />
      <button class="w-full py-2.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700">
        Reset Password
      </button>
    </form>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import api from '../api/client';

const route = useRoute();
const router = useRouter();
const newPassword = ref('');
const message = ref('');
const error = ref('');

async function submit() {
  error.value = '';
  try {
    const res = await api.post('/auth/reset-password', {
      token: route.query.token,
      newPassword: newPassword.value,
    });
    message.value = res.data.data.message;
    setTimeout(() => router.push('/login'), 1500);
  } catch (err) {
    error.value = err.response?.data?.error?.message || 'Reset failed';
  }
}
</script>
