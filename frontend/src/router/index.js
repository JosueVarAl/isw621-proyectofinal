import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';

import HomeView from '../views/HomeView.vue';
import EventDetailView from '../views/EventDetailView.vue';
import LoginView from '../views/LoginView.vue';
import RegisterView from '../views/RegisterView.vue';
import AuthCallbackView from '../views/AuthCallbackView.vue';
import VerifyEmailView from '../views/VerifyEmailView.vue';
import ForgotPasswordView from '../views/ForgotPasswordView.vue';
import ResetPasswordView from '../views/ResetPasswordView.vue';
import MyTicketsView from '../views/MyTicketsView.vue';
import OrganizerDashboardView from '../views/OrganizerDashboardView.vue';
import EventFormView from '../views/EventFormView.vue';
import AdminDashboardView from '../views/AdminDashboardView.vue';

const routes = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/events/:id', name: 'event-detail', component: EventDetailView },
  { path: '/login', name: 'login', component: LoginView },
  { path: '/register', name: 'register', component: RegisterView },
  { path: '/auth/callback', name: 'auth-callback', component: AuthCallbackView },
  { path: '/verify-email', name: 'verify-email', component: VerifyEmailView },
  { path: '/forgot-password', name: 'forgot-password', component: ForgotPasswordView },
  { path: '/reset-password', name: 'reset-password', component: ResetPasswordView },
  {
    path: '/my-tickets',
    name: 'my-tickets',
    component: MyTicketsView,
    meta: { requiresAuth: true },
  },
  {
    path: '/organizer',
    name: 'organizer-dashboard',
    component: OrganizerDashboardView,
    meta: { requiresAuth: true, roles: ['organizer', 'administrator'] },
  },
  {
    path: '/organizer/events/new',
    name: 'event-create',
    component: EventFormView,
    meta: { requiresAuth: true, roles: ['organizer', 'administrator'] },
  },
  {
    path: '/organizer/events/:id/edit',
    name: 'event-edit',
    component: EventFormView,
    meta: { requiresAuth: true, roles: ['organizer', 'administrator'] },
  },
  {
    path: '/admin',
    name: 'admin-dashboard',
    component: AdminDashboardView,
    meta: { requiresAuth: true, roles: ['administrator'] },
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (!auth.initialized) {
    await auth.init();
  }
  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }
  if (to.meta.roles && !to.meta.roles.includes(auth.user?.role)) {
    return { name: 'home' };
  }
  return true;
});

export default router;
