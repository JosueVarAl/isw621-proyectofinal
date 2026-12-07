<template>
  <div v-if="loading" class="text-center py-12 text-slate-500">Loading event...</div>
  <div v-else-if="!event" class="p-6 bg-white rounded-2xl border text-center">Event not found.</div>

  <div v-else class="space-y-8">
    <div class="bg-white rounded-2xl border overflow-hidden shadow-sm">
      <div v-if="event.imageUrl" class="h-72 bg-slate-200">
        <img :src="event.imageUrl" :alt="event.title" class="w-full h-full object-cover" />
      </div>
      <div class="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div class="lg:col-span-2 space-y-4">
          <span class="text-xs font-semibold uppercase tracking-wide text-indigo-600">
            {{ event.category?.name || 'Event' }} · {{ event.status }}
          </span>
          <h1 class="text-3xl font-bold">{{ event.title }}</h1>
          <p class="text-slate-700 whitespace-pre-line">{{ event.description }}</p>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 text-sm text-slate-600">
            <div><strong>Date:</strong> {{ new Date(event.startDate).toLocaleString() }}</div>
            <div><strong>Location:</strong> {{ event.location }}</div>
            <div><strong>Organizer:</strong> {{ event.organizer?.name }}</div>
            <div><strong>Rating:</strong> ★ {{ event.averageRating || 0 }} ({{ event.ratingsCount || 0 }} reviews)</div>
          </div>
        </div>

        <div class="bg-slate-50 rounded-xl p-5 border space-y-4 h-fit">
          <div class="flex justify-between items-baseline">
            <span class="text-2xl font-bold">{{ event.price === 0 ? 'Free' : `$${event.price}` }}</span>
            <span class="text-sm text-slate-600">{{ event.availableSpots }} / {{ event.maxCapacity }} spots left</span>
          </div>

          <div v-if="bookingSuccess" class="p-3 bg-emerald-50 text-emerald-800 rounded-lg text-sm">
            {{ bookingSuccess }}
            <RouterLink to="/my-tickets" class="underline font-semibold block mt-1">View QR Ticket →</RouterLink>
          </div>
          <div v-if="bookingError" class="p-3 bg-red-50 text-red-700 rounded-lg text-sm">{{ bookingError }}</div>

          <div v-if="auth.isAuthenticated && event.status === 'published' && event.availableSpots > 0" class="space-y-3">
            <label class="block text-sm font-medium">
              Spots
              <input
                v-model.number="quantity"
                type="number"
                min="1"
                :max="Math.min(10, event.availableSpots)"
                class="mt-1 w-full px-3 py-2 border rounded-lg bg-white"
              />
            </label>
            <button
              @click="reserve"
              :disabled="reserving"
              class="w-full py-2.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50"
            >
              {{ reserving ? 'Reserving...' : 'Reserve Now' }}
            </button>
          </div>
          <div v-else-if="!auth.isAuthenticated">
            <RouterLink
              :to="`/login?redirect=/events/${event._id}`"
              class="block text-center w-full py-2.5 rounded-lg bg-indigo-600 text-white font-semibold"
            >
              Sign in to Reserve
            </RouterLink>
          </div>
          <div v-else class="text-sm text-slate-500">Reservations are currently unavailable for this event.</div>
        </div>
      </div>
    </div>

    <!-- Reviews Section (RF-07) -->
    <section class="bg-white rounded-2xl border p-6 space-y-5">
      <h2 class="text-xl font-bold">Reviews & Ratings</h2>

      <form v-if="auth.isAuthenticated" @submit.prevent="submitReview" class="space-y-3 bg-slate-50 p-4 rounded-xl border">
        <div class="flex items-center gap-4">
          <label class="text-sm font-medium">Rating:</label>
          <select v-model.number="reviewForm.rating" class="px-3 py-1.5 border rounded-lg bg-white">
            <option v-for="n in [5,4,3,2,1]" :key="n" :value="n">{{ n }} ★</option>
          </select>
        </div>
        <textarea
          v-model="reviewForm.comment"
          rows="3"
          required
          placeholder="Share your experience (requires a confirmed reservation)..."
          class="w-full px-3 py-2 border rounded-lg bg-white"
        />
        <p v-if="reviewMsg" class="text-sm text-indigo-700">{{ reviewMsg }}</p>
        <button class="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700">
          Post Review
        </button>
      </form>

      <div v-if="reviews.length === 0" class="text-sm text-slate-500">No reviews yet.</div>
      <div v-else class="divide-y">
        <div v-for="rev in reviews" :key="rev._id" class="py-4">
          <div class="flex justify-between text-sm">
            <strong>{{ rev.author?.name || 'Attendee' }}</strong>
            <span class="text-amber-500 font-semibold">{{ '★'.repeat(rev.rating) }}</span>
          </div>
          <p class="mt-1 text-slate-700 text-sm">{{ rev.comment }}</p>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import api from '../api/client';
import { useAuthStore } from '../stores/auth';

const route = useRoute();
const auth = useAuthStore();

const event = ref(null);
const reviews = ref([]);
const loading = ref(true);
const quantity = ref(1);
const reserving = ref(false);
const bookingSuccess = ref('');
const bookingError = ref('');

const reviewForm = reactive({ rating: 5, comment: '' });
const reviewMsg = ref('');

async function loadData() {
  loading.value = true;
  try {
    const [evRes, revRes] = await Promise.all([
      api.get(`/events/${route.params.id}`),
      api.get(`/reviews/event/${route.params.id}`).catch(() => ({ data: { data: [] } })),
    ]);
    event.value = evRes.data.data;
    reviews.value = revRes.data.data || [];
  } finally {
    loading.value = false;
  }
}

async function reserve() {
  reserving.value = true;
  bookingError.value = '';
  bookingSuccess.value = '';
  try {
    const res = await api.post('/reservations', { eventId: event.value._id, quantity: quantity.value });
    bookingSuccess.value = `Confirmed! Ticket code: ${res.data.data.ticket.ticketCode}`;
    await loadData();
  } catch (err) {
    bookingError.value = err.response?.data?.error?.message || 'Reservation failed';
  } finally {
    reserving.value = false;
  }
}

async function submitReview() {
  reviewMsg.value = '';
  try {
    await api.post('/reviews', {
      eventId: event.value._id,
      rating: reviewForm.rating,
      comment: reviewForm.comment,
    });
    reviewForm.comment = '';
    reviewMsg.value = 'Review published!';
    await loadData();
  } catch (err) {
    reviewMsg.value = err.response?.data?.error?.message || 'Could not post review';
  }
}

onMounted(loadData);
</script>
