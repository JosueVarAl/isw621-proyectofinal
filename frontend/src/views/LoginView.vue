<template>
  <div class="max-w-md mx-auto bg-white p-8 rounded-2xl border shadow-sm space-y-6">
    <div>
      <h1 class="text-2xl font-bold">Sign in to EventHub</h1>
      <p class="text-sm text-slate-500 mt-1">Access your reservations, QR tickets, or organizer dashboard.</p>
    </div>

    <div v-if="error" class="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{{ error }}</div>

    <form @submit.prevent="submit" class="space-y-4">
      <div>
        <label class="block text-sm font-medium mb-1">Email</label>
        <input v-model="email" type="email" required class="w-full px-3 py-2 border rounded-lg" />
      </div>
      <div>
        <label class="block text-sm font-medium mb-1">Password</label>
        <input v-model="password" type="password" required class="w-full px-3 py-2 border rounded-lg" />
      </div>
      <div class="text-right">
        <RouterLink to="/forgot-password" class="text-xs text-indigo-600 hover:underline">
          Forgot password?
        </RouterLink>
      </div>
      <button
        :disabled="submitting"
        class="w-full py-2.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50"
      >
        {{ submitting ? 'Signing in...' : 'Sign in' }}
      </button>
    </form>

    <div class="relative text-center text-xs text-slate-400">
      <span class="bg-white px-2">or</span>
    </div>

    <a
      :href="`${API_BASE_URL}/auth/google`"
      class="block text-center w-full py-2.5 rounded-lg border border-slate-300 font-medium text-sm hover:bg-slate-50"
    >
      Continue with Google
    </a>

    <p class="text-center text-sm text-slate-600">
      No account?
      <RouterLink to="/register" class="text-indigo-600 font-medium hover:underline">Sign up</RouterLink>
    </p>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { API_BASE_URL } from '../api/client';
import { useAuthStore } from '../stores/auth';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const email = ref('');
const password = ref('');
const error = ref('');
const submitting = ref(false);

async function submit() {
  submitting.value = true;
  error.value = '';
  try {
    await auth.login({ email: email.value, password: password.value });
    router.push(route.query.redirect || '/');
  } catch (err) {
    error.value = err.response?.data?.error?.message || 'Sign in failed';
  } finally {
    submitting.value = false;
  }
}
</script>
