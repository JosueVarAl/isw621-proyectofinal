<template>
  <div class="max-w-md mx-auto bg-white p-8 rounded-2xl border shadow-sm space-y-5">
    <h1 class="text-2xl font-bold">Forgot Password</h1>
    <p class="text-sm text-slate-600">Enter your email and we will send a single-use password reset link.</p>
    <div v-if="message" class="p-3 bg-emerald-50 text-emerald-800 rounded-lg text-sm">{{ message }}</div>
    <form @submit.prevent="submit" class="space-y-4">
      <input v-model="email" type="email" required placeholder="you@example.com" class="w-full px-3 py-2 border rounded-lg" />
      <button class="w-full py-2.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700">
        Send Reset Link
      </button>
    </form>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import api from '../api/client';

const email = ref('');
const message = ref('');

async function submit() {
  const res = await api.post('/auth/forgot-password', { email: email.value });
  message.value = res.data.data.message;
}
</script>
