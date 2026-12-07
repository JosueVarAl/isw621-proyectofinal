<template>
  <div class="space-y-8">
    <h1 class="text-2xl font-bold">Administrator Dashboard</h1>

    <!-- Global Stats (RF-09) -->
    <div v-if="stats" class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="bg-white p-5 rounded-2xl border">
        <div class="text-xs text-slate-500">Total Users</div>
        <div class="text-2xl font-bold mt-1">{{ stats.users.total }}</div>
      </div>
      <div class="bg-white p-5 rounded-2xl border">
        <div class="text-xs text-slate-500">Total Events</div>
        <div class="text-2xl font-bold mt-1">{{ stats.events.total }}</div>
      </div>
      <div class="bg-white p-5 rounded-2xl border">
        <div class="text-xs text-slate-500">Total Reservations</div>
        <div class="text-2xl font-bold mt-1">{{ stats.reservations.total }}</div>
      </div>
      <div class="bg-white p-5 rounded-2xl border">
        <div class="text-xs text-slate-500">Active Categories</div>
        <div class="text-2xl font-bold mt-1">{{ stats.activeCategories }}</div>
      </div>
    </div>

    <!-- Category Management -->
    <section class="bg-white p-6 rounded-2xl border space-y-4">
      <h2 class="text-lg font-semibold">Manage Categories</h2>
      <form @submit.prevent="addCategory" class="flex flex-col sm:flex-row gap-3">
        <input v-model="newCatName" required placeholder="New category name" class="flex-1 px-3 py-2 border rounded-lg" />
        <button class="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Add Category</button>
      </form>
      <div class="flex flex-wrap gap-2">
        <span
          v-for="c in categories"
          :key="c._id"
          class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 text-sm"
        >
          {{ c.name }}
          <button @click="deleteCategory(c._id)" class="text-red-500 hover:text-red-700 font-bold">×</button>
        </span>
      </div>
    </section>

    <!-- User Management (RF-03) -->
    <section class="bg-white rounded-2xl border overflow-x-auto">
      <div class="p-5 border-b font-semibold">Users & Roles</div>
      <table class="w-full text-sm text-left">
        <thead class="bg-slate-50 border-b text-xs uppercase text-slate-500">
          <tr>
            <th class="px-4 py-3">Name</th>
            <th class="px-4 py-3">Email</th>
            <th class="px-4 py-3">Role</th>
            <th class="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody class="divide-y">
          <tr v-for="u in users" :key="u.id">
            <td class="px-4 py-3 font-medium">{{ u.name }}</td>
            <td class="px-4 py-3">{{ u.email }}</td>
            <td class="px-4 py-3">
              <select
                :value="u.role"
                @change="(e) => updateRole(u.id, e.target.value)"
                class="px-2 py-1 border rounded bg-white text-xs"
              >
                <option value="attendee">attendee</option>
                <option value="organizer">organizer</option>
                <option value="administrator">administrator</option>
              </select>
            </td>
            <td class="px-4 py-3">
              <button
                @click="toggleStatus(u)"
                class="text-xs px-2.5 py-1 rounded font-medium"
                :class="u.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'"
              >
                {{ u.isActive ? 'Active' : 'Disabled' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <!-- Review Moderation (RF-07) -->
    <section class="bg-white rounded-2xl border p-5 space-y-3">
      <h2 class="text-lg font-semibold">Comment Moderation</h2>
      <div v-if="reviews.length === 0" class="text-sm text-slate-500">No comments to moderate.</div>
      <div v-else class="divide-y text-sm">
        <div v-for="r in reviews" :key="r._id" class="py-3 flex justify-between items-start gap-4">
          <div>
            <strong>{{ r.author?.name }}</strong> on <em>{{ r.event?.title }}</em> ({{ r.rating }}★)
            <p class="text-slate-600 mt-0.5">{{ r.comment }}</p>
          </div>
          <button
            @click="toggleModeration(r)"
            class="text-xs px-3 py-1 rounded border shrink-0"
          >
            {{ r.isModerated ? 'Restore' : 'Hide' }}
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import api from '../api/client';

const stats = ref(null);
const users = ref([]);
const categories = ref([]);
const reviews = ref([]);
const newCatName = ref('');

async function load() {
  const [dashRes, usersRes, catRes, revRes] = await Promise.all([
    api.get('/dashboard/admin'),
    api.get('/users'),
    api.get('/categories?includeInactive=true'),
    api.get('/reviews/moderation'),
  ]);
  stats.value = dashRes.data.data;
  users.value = usersRes.data.data || [];
  categories.value = catRes.data.data || [];
  reviews.value = revRes.data.data || [];
}

async function addCategory() {
  await api.post('/categories', { name: newCatName.value });
  newCatName.value = '';
  await load();
}

async function deleteCategory(id) {
  await api.delete(`/categories/${id}`);
  await load();
}

async function updateRole(id, role) {
  await api.patch(`/users/${id}/role`, { role });
  await load();
}

async function toggleStatus(user) {
  await api.patch(`/users/${user.id}/status`, { isActive: !user.isActive });
  await load();
}

async function toggleModeration(review) {
  await api.patch(`/reviews/${review._id}/moderate`, {
    isModerated: !review.isModerated,
    moderationReason: review.isModerated ? null : 'Moderated by admin',
  });
  await load();
}

onMounted(load);
</script>
