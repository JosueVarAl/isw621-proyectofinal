import { defineStore } from 'pinia';
import api from '../api/client';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null,
    accessToken: localStorage.getItem('eventhub_access_token') || null,
    refreshToken: localStorage.getItem('eventhub_refresh_token') || null,
    initialized: false,
  }),

  getters: {
    isAuthenticated: (state) => Boolean(state.accessToken && state.user),
    isAdmin: (state) => state.user?.role === 'administrator',
    isOrganizer: (state) => ['organizer', 'administrator'].includes(state.user?.role),
  },

  actions: {
    setSession({ accessToken, refreshToken, user }) {
      if (accessToken) {
        this.accessToken = accessToken;
        localStorage.setItem('eventhub_access_token', accessToken);
      }
      if (refreshToken) {
        this.refreshToken = refreshToken;
        localStorage.setItem('eventhub_refresh_token', refreshToken);
      }
      if (user) this.user = user;
    },

    clearSession() {
      this.user = null;
      this.accessToken = null;
      this.refreshToken = null;
      localStorage.removeItem('eventhub_access_token');
      localStorage.removeItem('eventhub_refresh_token');
    },

    async init() {
      if (this.initialized) return;
      if (this.accessToken) {
        try {
          const res = await api.get('/auth/me');
          this.user = res.data.data;
        } catch {
          this.clearSession();
        }
      }
      this.initialized = true;
    },

    async register(payload) {
      const res = await api.post('/auth/register', payload);
      this.setSession(res.data.data);
      return res.data.data;
    },

    async login(payload) {
      const res = await api.post('/auth/login', payload);
      this.setSession(res.data.data);
      return res.data.data;
    },

    async logout() {
      try {
        await api.post('/auth/logout', { refreshToken: this.refreshToken });
      } catch {
        // Ignore network errors on logout
      } finally {
        this.clearSession();
      }
    },
  },
});
