<template>
  <header class="bg-white border-b sticky top-0 z-30">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
      <RouterLink to="/" class="text-xl font-bold text-indigo-600 tracking-tight">
        EventHub
      </RouterLink>

      <nav class="hidden md:flex items-center gap-6 text-sm font-medium">
        <RouterLink to="/" class="text-slate-700 hover:text-indigo-600">Explore Events</RouterLink>
        <RouterLink v-if="auth.isAuthenticated" to="/my-tickets" class="text-slate-700 hover:text-indigo-600">
          My Tickets
        </RouterLink>
        <RouterLink v-if="auth.isOrganizer" to="/organizer" class="text-slate-700 hover:text-indigo-600">
          Organizer Panel
        </RouterLink>
        <RouterLink v-if="auth.isAdmin" to="/admin" class="text-slate-700 hover:text-indigo-600">
          Admin Panel
        </RouterLink>
      </nav>

      <div class="hidden md:flex items-center gap-3">
        <template v-if="auth.isAuthenticated">
          <span class="text-xs px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 font-medium capitalize">
            {{ auth.user.name }} ({{ auth.user.role }})
          </span>
          <button
            @click="handleLogout"
            class="text-sm px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100"
          >
            Log out
          </button>
        </template>
        <template v-else>
          <RouterLink to="/login" class="text-sm text-slate-700 hover:text-indigo-600">Sign in</RouterLink>
          <RouterLink
            to="/register"
            class="text-sm px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
          >
            Sign up
          </RouterLink>
        </template>
      </div>

      <button @click="open = !open" class="md:hidden p-2 rounded-lg border border-slate-200">
        Menu
      </button>
    </div>

    <div v-if="open" class="md:hidden border-t bg-white px-4 py-3 space-y-2 text-sm">
      <RouterLink @click="open = false" to="/" class="block py-1">Explore Events</RouterLink>
      <RouterLink v-if="auth.isAuthenticated" @click="open = false" to="/my-tickets" class="block py-1">My Tickets</RouterLink>
      <RouterLink v-if="auth.isOrganizer" @click="open = false" to="/organizer" class="block py-1">Organizer Panel</RouterLink>
      <RouterLink v-if="auth.isAdmin" @click="open = false" to="/admin" class="block py-1">Admin Panel</RouterLink>
      <div class="pt-2 border-t flex gap-3">
        <template v-if="auth.isAuthenticated">
          <button @click="handleLogout" class="text-red-600 font-medium">Log out</button>
        </template>
        <template v-else>
          <RouterLink @click="open = false" to="/login" class="text-indigo-600 font-medium">Sign in</RouterLink>
          <RouterLink @click="open = false" to="/register" class="text-slate-700">Sign up</RouterLink>
        </template>
      </div>
    </div>
  </header>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const auth = useAuthStore();
const router = useRouter();
const open = ref(false);

async function handleLogout() {
  open.value = false;
  await auth.logout();
  router.push('/');
}
</script>
