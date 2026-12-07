<template>
  <div class="space-y-8">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <h1 class="text-2xl font-bold">Organizer Dashboard</h1>
      <RouterLink
        to="/organizer/events/new"
        class="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
      >
        + Create Event
      </RouterLink>
    </div>

    <!-- Real MongoDB Metrics (RF-08) -->
    <div v-if="stats" class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="bg-white p-5 rounded-2xl border">
        <div class="text-xs text-slate-500">Created / Active Events</div>
        <div class="text-2xl font-bold mt-1">{{ stats.overview.createdEvents }} / {{ stats.overview.activeEvents }}</div>
      </div>
      <div class="bg-white p-5 rounded-2xl border">
        <div class="text-xs text-slate-500">Confirmed Reservations</div>
        <div class="text-2xl font-bold mt-1">{{ stats.overview.confirmedReservations }}</div>
      </div>
      <div class="bg-white p-5 rounded-2xl border">
        <div class="text-xs text-slate-500">Occupancy Rate</div>
        <div class="text-2xl font-bold mt-1">{{ stats.overview.occupancyPercentage }}%</div>
      </div>
      <div class="bg-white p-5 rounded-2xl border">
        <div class="text-xs text-slate-500">Available Spots</div>
        <div class="text-2xl font-bold mt-1">{{ stats.overview.availableSpots }}</div>
      </div>
    </div>

    <!-- QR Ticket Check-In Validator (RF-06) -->
    <section class="bg-white p-6 rounded-2xl border space-y-3">
      <h2 class="text-lg font-semibold">Validate Attendee QR Ticket</h2>
      <form @submit.prevent="verifyTicket" class="flex flex-col sm:flex-row gap-3">
        <input
          v-model="ticketCode"
          type="text"
          required
          placeholder="Enter or scan ticket code (e.g. EVH-...)"
          class="flex-1 px-3 py-2 border rounded-lg"
        />
        <button class="px-5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700">
          Verify & Check In
        </button>
      </form>
      <p v-if="verifyMsg" class="text-sm font-medium" :class="verifyOk ? 'text-emerald-700' : 'text-red-600'">
        {{ verifyMsg }}
      </p>
    </section>

    <!-- My Events + S3 Image Upload + Serverless PDF/CSV Reports -->
    <section class="bg-white rounded-2xl border overflow-x-auto">
      <div class="p-5 border-b font-semibold">My Events</div>
      <table class="w-full text-sm text-left">
        <thead class="bg-slate-50 border-b text-xs uppercase text-slate-500">
          <tr>
            <th class="px-4 py-3">Title</th>
            <th class="px-4 py-3">Status</th>
            <th class="px-4 py-3">Spots</th>
            <th class="px-4 py-3">S3 Cover Image</th>
            <th class="px-4 py-3">Actions & Serverless Reports</th>
          </tr>
        </thead>
        <tbody class="divide-y">
          <tr v-for="ev in myEvents" :key="ev._id">
            <td class="px-4 py-3 font-medium">{{ ev.title }}</td>
            <td class="px-4 py-3 capitalize">{{ ev.status }}</td>
            <td class="px-4 py-3">{{ ev.availableSpots }} / {{ ev.maxCapacity }}</td>
            <td class="px-4 py-3">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                @change="(e) => uploadCover(ev._id, e)"
                class="text-xs max-w-[180px]"
              />
            </td>
            <td class="px-4 py-3 flex flex-wrap gap-2">
              <RouterLink :to="`/organizer/events/${ev._id}/edit`" class="text-xs px-2.5 py-1 border rounded">Edit</RouterLink>
              <button v-if="ev.status === 'draft'" @click="publishEvent(ev._id)" class="text-xs px-2.5 py-1 bg-indigo-600 text-white rounded">Publish</button>
              <button v-if="ev.status !== 'cancelled'" @click="cancelEvent(ev._id)" class="text-xs px-2.5 py-1 bg-red-50 text-red-700 rounded">Cancel</button>
              <button @click="generateReport(ev._id, 'pdf')" class="text-xs px-2.5 py-1 bg-slate-900 text-white rounded">PDF Report</button>
              <button @click="generateReport(ev._id, 'csv')" class="text-xs px-2.5 py-1 border rounded">CSV Report</button>
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <!-- Reports History (RC-01/RC-03/RC-04) -->
    <section class="bg-white rounded-2xl border p-5 space-y-3">
      <h2 class="text-lg font-semibold">Generated & Scheduled S3 Reports</h2>
      <div v-if="reports.length === 0" class="text-sm text-slate-500">No reports generated yet.</div>
      <ul v-else class="divide-y text-sm">
        <li v-for="r in reports" :key="r._id" class="py-2.5 flex justify-between items-center">
          <div>
            <strong>{{ r.reportId }}</strong>
            <span class="ml-2 text-xs uppercase px-2 py-0.5 bg-slate-100 rounded">{{ r.type }} · {{ r.format }}</span>
            <div class="text-xs text-slate-500">{{ r.s3Key }}</div>
          </div>
          <a v-if="r.downloadUrl" :href="r.downloadUrl" target="_blank" class="text-indigo-600 font-medium hover:underline">
            Download
          </a>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import api from '../api/client';
import { useAuthStore } from '../stores/auth';

const auth = useAuthStore();
const stats = ref(null);
const myEvents = ref([]);
const reports = ref([]);
const ticketCode = ref('');
const verifyMsg = ref('');
const verifyOk = ref(false);

async function load() {
  const [dashRes, evRes, rptRes] = await Promise.all([
    api.get('/dashboard/organizer'),
    api.get('/events', { params: { organizer: auth.user.id, limit: 50 } }),
    api.get('/reports').catch(() => ({ data: { data: [] } })),
  ]);
  stats.value = dashRes.data.data;
  myEvents.value = evRes.data.data || [];
  reports.value = rptRes.data.data || [];
}

async function publishEvent(id) {
  await api.patch(`/events/${id}/publish`);
  await load();
}

async function cancelEvent(id) {
  if (!window.confirm('Cancel this event and notify all attendees?')) return;
  await api.patch(`/events/${id}/cancel`);
  await load();
}

async function uploadCover(eventId, e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const res = await api.post(`/events/${eventId}/image-upload-url`, {
    contentType: file.type,
    fileName: file.name,
  });
  await fetch(res.data.data.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  });
  window.alert('Cover image uploaded directly to S3!');
  await load();
}

async function generateReport(eventId, format) {
  const res = await api.post(`/reports/events/${eventId}`, { format });
  if (res.data.data.downloadUrl) {
    window.open(res.data.data.downloadUrl, '_blank');
  }
  await load();
}

async function verifyTicket() {
  verifyMsg.value = '';
  try {
    const res = await api.post('/tickets/verify', { ticketCode: ticketCode.value });
    verifyOk.value = true;
    verifyMsg.value = `Valid! Checked in ${res.data.data.ticket.attendee?.name || 'attendee'} at ${new Date(
      res.data.data.checkedInAt
    ).toLocaleTimeString()}`;
    ticketCode.value = '';
  } catch (err) {
    verifyOk.value = false;
    verifyMsg.value = err.response?.data?.error?.message || 'Verification failed';
  }
}

onMounted(load);
</script>
