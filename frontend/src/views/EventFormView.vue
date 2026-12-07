<template>
  <div class="max-w-2xl mx-auto bg-white p-6 sm:p-8 rounded-2xl border shadow-sm space-y-6">
    <h1 class="text-2xl font-bold">{{ isEdit ? 'Edit Event' : 'Create New Event' }}</h1>
    <div v-if="error" class="p-3 bg-red-50 text-red-700 rounded-lg text-sm">{{ error }}</div>

    <form @submit.prevent="submit" class="space-y-4">
      <div>
        <label class="block text-sm font-medium mb-1">Event Title</label>
        <input v-model="form.title" required class="w-full px-3 py-2 border rounded-lg" />
      </div>
      <div>
        <label class="block text-sm font-medium mb-1">Description</label>
        <textarea v-model="form.description" rows="4" required class="w-full px-3 py-2 border rounded-lg" />
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-sm font-medium mb-1">Category</label>
          <select v-model="form.category" required class="w-full px-3 py-2 border rounded-lg bg-white">
            <option value="" disabled>Select category</option>
            <option v-for="c in categories" :key="c._id" :value="c._id">{{ c.name }}</option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium mb-1">Location</label>
          <input v-model="form.location" required class="w-full px-3 py-2 border rounded-lg" />
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label class="block text-sm font-medium mb-1">Start Date & Time</label>
          <input v-model="form.startDateLocal" type="datetime-local" required class="w-full px-3 py-2 border rounded-lg" />
        </div>
        <div>
          <label class="block text-sm font-medium mb-1">Max Capacity</label>
          <input v-model.number="form.maxCapacity" type="number" min="1" required class="w-full px-3 py-2 border rounded-lg" />
        </div>
        <div>
          <label class="block text-sm font-medium mb-1">Price (USD, 0 = Free)</label>
          <input v-model.number="form.price" type="number" min="0" step="0.01" required class="w-full px-3 py-2 border rounded-lg" />
        </div>
      </div>
      <div v-if="!isEdit">
        <label class="block text-sm font-medium mb-1">Initial Status</label>
        <select v-model="form.status" class="w-full px-3 py-2 border rounded-lg bg-white">
          <option value="published">Published (immediately bookable)</option>
          <option value="draft">Draft</option>
        </select>
      </div>
      <div class="flex gap-3 pt-2">
        <button class="px-5 py-2.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700">
          {{ isEdit ? 'Save Changes' : 'Create Event' }}
        </button>
        <RouterLink to="/organizer" class="px-5 py-2.5 rounded-lg border">Cancel</RouterLink>
      </div>
    </form>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import api from '../api/client';

const route = useRoute();
const router = useRouter();
const isEdit = computed(() => Boolean(route.params.id));
const categories = ref([]);
const error = ref('');

const form = reactive({
  title: '',
  description: '',
  category: '',
  location: '',
  startDateLocal: '',
  maxCapacity: 50,
  price: 0,
  status: 'published',
});

onMounted(async () => {
  const catRes = await api.get('/categories');
  categories.value = catRes.data.data || [];

  if (isEdit.value) {
    const evRes = await api.get(`/events/${route.params.id}`);
    const ev = evRes.data.data;
    form.title = ev.title;
    form.description = ev.description;
    form.category = ev.category?._id || ev.category;
    form.location = ev.location;
    form.startDateLocal = new Date(ev.startDate).toISOString().slice(0, 16);
    form.maxCapacity = ev.maxCapacity;
    form.price = ev.price;
  }
});

async function submit() {
  error.value = '';
  try {
    const payload = {
      title: form.title,
      description: form.description,
      category: form.category,
      location: form.location,
      startDate: new Date(form.startDateLocal).toISOString(),
      maxCapacity: form.maxCapacity,
      price: form.price,
      ...(isEdit.value ? {} : { status: form.status }),
    };

    if (isEdit.value) {
      await api.patch(`/events/${route.params.id}`, payload);
    } else {
      await api.post('/events', payload);
    }
    router.push('/organizer');
  } catch (err) {
    error.value = err.response?.data?.error?.message || 'Failed to save event';
  }
}
</script>
