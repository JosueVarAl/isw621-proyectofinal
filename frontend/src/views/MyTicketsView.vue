<template>
  <div class="space-y-8">
    <h1 class="text-2xl font-bold">My Reservations & Digital Tickets</h1>

    <section class="space-y-4">
      <h2 class="text-lg font-semibold">Digital QR Tickets</h2>
      <div v-if="tickets.length === 0" class="p-6 bg-white rounded-xl border text-slate-500 text-sm">
        No digital tickets yet. Book an event to generate a QR ticket!
      </div>
      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <div v-for="t in tickets" :key="t._id" class="bg-white rounded-2xl border p-5 flex flex-col items-center text-center shadow-sm">
          <span
            class="text-xs font-semibold uppercase px-2.5 py-0.5 rounded-full"
            :class="{
              'bg-emerald-100 text-emerald-800': t.status === 'valid',
              'bg-slate-200 text-slate-700': t.status === 'used',
              'bg-red-100 text-red-700': t.status === 'cancelled',
            }"
          >
            {{ t.status }}
          </span>
          <h3 class="mt-2 font-bold text-lg">{{ t.event?.title }}</h3>
          <p class="text-xs text-slate-500">{{ t.event?.location }} · {{ new Date(t.event?.startDate).toLocaleString() }}</p>
          <img :src="t.qrDataUrl" :alt="t.ticketCode" class="w-44 h-44 my-3 border rounded-lg p-1" />
          <code class="text-xs bg-slate-100 px-2.5 py-1 rounded font-mono">{{ t.ticketCode }}</code>
        </div>
      </div>
    </section>

    <section class="space-y-4">
      <h2 class="text-lg font-semibold">Reservation History</h2>
      <div class="bg-white rounded-2xl border overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="bg-slate-50 border-b text-xs uppercase text-slate-500">
            <tr>
              <th class="px-4 py-3">Event</th>
              <th class="px-4 py-3">Date</th>
              <th class="px-4 py-3">Spots</th>
              <th class="px-4 py-3">Total</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            <tr v-for="r in reservations" :key="r._id">
              <td class="px-4 py-3 font-medium">{{ r.event?.title }}</td>
              <td class="px-4 py-3">{{ new Date(r.event?.startDate).toLocaleDateString() }}</td>
              <td class="px-4 py-3">{{ r.quantity }}</td>
              <td class="px-4 py-3">${{ r.totalAmount }}</td>
              <td class="px-4 py-3 capitalize">{{ r.status }}</td>
              <td class="px-4 py-3">
                <button
                  v-if="r.status === 'confirmed'"
                  @click="cancelReservation(r._id)"
                  class="text-xs text-red-600 hover:underline font-medium"
                >
                  Cancel
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import api from '../api/client';

const tickets = ref([]);
const reservations = ref([]);

async function load() {
  const [tRes, rRes] = await Promise.all([
    api.get('/tickets/my'),
    api.get('/reservations/my'),
  ]);
  tickets.value = tRes.data.data || [];
  reservations.value = rRes.data.data || [];
}

async function cancelReservation(id) {
  if (!window.confirm('Cancel this reservation and release your spots?')) return;
  await api.patch(`/reservations/${id}/cancel`, { reason: 'Cancelled by user' });
  await load();
}

onMounted(load);
</script>
