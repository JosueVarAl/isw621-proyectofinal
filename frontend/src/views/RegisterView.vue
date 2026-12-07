<template>
  <div class="max-w-md mx-auto bg-white p-8 rounded-2xl border shadow-sm space-y-6">
    <div>
      <h1 class="text-2xl font-bold">Create an EventHub account</h1>
      <p class="text-sm text-slate-500 mt-1">Join as an attendee or organizer.</p>
    </div>

    <div v-if="error" class="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{{ error }}</div>

    <form @submit.prevent="submit" class="space-y-4">
      <div>
        <label class="block text-sm font-medium mb-1">Full Name</label>
        <input v-model="form.name" type="text" required class="w-full px-3 py-2 border rounded-lg" />
      </div>
      <div>
        <label class="block text-sm font-medium mb-1">Email</label>
        <input v-model="form.email" type="email" required class="w-full px-3 py-2 border rounded-lg" />
      </div>
      <div>
        <label class="block text-sm font-medium mb-1">Password</label>
        <input v-model="form.password" type="password" required class="w-full px-3 py-2 border rounded-lg" />
        <p class="text-xs text-slate-400 mt-1">Min 8 chars, uppercase, lowercase, and a number.</p>
      </div>
      <div>
        <label class="block text-sm font-medium mb-1">Account Type</label>
        <select v-model="form.role" class="w-full px-3 py-2 border rounded-lg bg-white">
          <option value="attendee">Attendee</option>
          <option value="organizer">Organizer</option>
        </select>
      </div>
      <button
        :disabled="submitting"
        class="w-full py-2.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50"
      >
        {{ submitting ? 'Creating account...' : 'Create Account' }}
      </button>
    </form>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const auth = useAuthStore();
const router = useRouter();
const form = reactive({ name: '', email: '', password: '', role: 'attendee' });
const error = ref('');
const submitting = ref(false);

async function submit() {
  submitting.value = true;
  error.value = '';
  try {
    await auth.register(form);
    router.push('/');
  } catch (err) {
    error.value = err.response?.data?.error?.message || 'Registration failed';
  } finally {
    submitting.value = false;
  }
}
</script>
