<template>
  <div class="space-y-6">
    <section class="bg-indigo-600 text-white rounded-2xl p-6 sm:p-10 shadow-sm">
      <h1 class="text-3xl sm:text-4xl font-bold">Discover Upcoming Events</h1>
      <p class="mt-2 text-indigo-100 max-w-2xl">
        Browse workshops, conferences, concerts, and community meetups. Reserve your spot instantly and receive a verifiable QR digital ticket.
      </p>

      <form @submit.prevent="fetchEvents(1)" class="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <input
          v-model="filters.search"
          type="text"
          placeholder="Search events..."
          class="px-3 py-2 rounded-lg text-slate-900"
        />
        <select v-model="filters.category" class="px-3 py-2 rounded-lg text-slate-900">
          <option value="">All Categories</option>
          <option v-for="c in categories" :key="c._id" :value="c._id">{{ c.name }}</option>
        </select>
        <input
          v-model="filters.location"
          type="text"
          placeholder="Location..."
          class="px-3 py-2 rounded-lg text-slate-900"
        />
        <select v-model="filters.isFree" class="px-3 py-2 rounded-lg text-slate-900">
          <option value="">Any Price</option>
          <option value="true">Free only</option>
          <option value="false">Paid only</option>
        </select>
        <button type="submit" class="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 font-medium">
          Filter
        </button>
      </form>
    </section>

    <div v-if="loading" class="text-center py-12 text-slate-500">Loading events...</div>
    <div v-else-if="error" class="p-4 bg-red-50 text-red-700 rounded-xl">{{ error }}</div>
    <div v-else-if="events.length === 0" class="text-center py-12 bg-white rounded-2xl border">
      <p class="text-slate-500">No published events match your filters yet.</p>
    </div>

    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      <article
        v-for="ev in events"
        :key="ev._id"
        class="bg-white rounded-2xl border overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
      >
        <div class="h-44 bg-slate-200 relative">
          <img
            v-if="ev.imageUrl"
            :src="ev.imageUrl"
            :alt="ev.title"
            class="w-full h-full object-cover"
          />
          <div v-else class="w-full h-full flex items-center justify-center text-slate-400 text-sm">
            EventHub
          </div>
          <span class="absolute top-3 right-3 text-xs font-semibold px-2.5 py-1 rounded-full bg-white/90 text-slate-800">
            {{ ev.price === 0 ? 'Free' : `$${ev.price}` }}
          </span>
        </div>

        <div class="p-5 flex-1 flex flex-col">
          <div class="flex items-center justify-between text-xs text-indigo-600 font-medium">
            <span>{{ ev.category?.name || 'General' }}</span>
            <span v-if="ev.ratingsCount > 0">★ {{ ev.averageRating }} ({{ ev.ratingsCount }})</span>
          </div>
          <h2 class="mt-1 text-lg font-semibold line-clamp-1">{{ ev.title }}</h2>
          <p class="mt-1 text-sm text-slate-600 line-clamp-2 flex-1">{{ ev.description }}</p>

          <div class="mt-4 pt-3 border-t text-xs text-slate-500 space-y-1">
            <div>📅 {{ new Date(ev.startDate).toLocaleString() }}</div>
            <div>📍 {{ ev.location }}</div>
            <div>🎟️ {{ ev.availableSpots }} / {{ ev.maxCapacity }} spots available</div>
          </div>

          <RouterLink
            :to="`/events/${ev._id}`"
            class="mt-4 block text-center py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
          >
            View & Reserve
          </RouterLink>
        </div>
      </article>
    </div>

    <div v-if="meta.totalPages > 1" class="flex justify-center items-center gap-4 pt-4">
      <button
        :disabled="meta.page <= 1"
        @click="fetchEvents(meta.page - 1)"
        class="px-3 py-1.5 border rounded-lg disabled:opacity-40 bg-white"
      >
        Previous
      </button>
      <span class="text-sm text-slate-600">Page {{ meta.page }} of {{ meta.totalPages }}</span>
      <button
        :disabled="meta.page >= meta.totalPages"
        @click="fetchEvents(meta.page + 1)"
        class="px-3 py-1.5 border rounded-lg disabled:opacity-40 bg-white"
      >
        Next
      </button>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import api from '../api/client';

const events = ref([]);
const categories = ref([]);
const loading = ref(true);
const error = ref('');
const meta = reactive({ page: 1, totalPages: 1 });
const filters = reactive({ search: '', category: '', location: '', isFree: '' });

async function fetchEvents(page = 1) {
  loading.value = true;
  error.value = '';
  try {
    const params = { page, limit: 9 };
    if (filters.search) params.search = filters.search;
    if (filters.category) params.category = filters.category;
    if (filters.location) params.location = filters.location;
    if (filters.isFree) params.isFree = filters.isFree;

    const res = await api.get('/events', { params });
    events.value = res.data.data || [];
    meta.page = res.data.meta?.page || 1;
    meta.totalPages = res.data.meta?.totalPages || 1;
  } catch (err) {
    error.value = err.response?.data?.error?.message || 'Failed to load events';
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  try {
    const catRes = await api.get('/categories');
    categories.value = catRes.data.data || [];
  } catch {
    // Categories optional on initial load
  }
  await fetchEvents(1);
});
</script>
