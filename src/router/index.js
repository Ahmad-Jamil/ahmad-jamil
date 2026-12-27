import { createRouter, createWebHistory } from 'vue-router';
import { useAdminAuth } from '@/composables/useAdminAuth';

const SITE_NAME = 'Ahmad Jamil';

// Every route is lazy-loaded so admin screens and heavy code are not in the main bundle.
const routes = [
  { path: '/', component: () => import('../components/HomeComponent.vue'), meta: { title: 'Home' } },
  { path: '/projects', component: () => import('../components/ProjectsComponent.vue'), meta: { title: 'Projects' } },
  { path: '/contact', component: () => import('../components/ContactComponent.vue'), meta: { title: 'Contact' } },
  { path: '/resume', component: () => import('../components/ResumeComponent.vue'), meta: { title: 'Experience' } },
  { path: '/references', component: () => import('../components/ReferencesComponent.vue'), meta: { title: 'References' } },
  { path: '/messages', component: () => import('../components/ReadMessagesComponent.vue'), meta: { title: 'Messages', requiresAuth: true } },
  { path: '/admin/projects', component: () => import('../components/AdminProjects.vue'), meta: { title: 'Admin – Projects', requiresAuth: true } },
  { path: '/admin/resume', component: () => import('../components/AdminResume.vue'), meta: { title: 'Admin – Resume', requiresAuth: true } },
  { path: '/admin/references', component: () => import('../components/AdminReferences.vue'), meta: { title: 'Admin – References', requiresAuth: true } },
  { path: '/:pathMatch(.*)*', component: () => import('../components/NotFound.vue'), meta: { title: 'Page not found' } },
];

const router = createRouter({
  history: createWebHistory(process.env.BASE_URL),
  routes,
  scrollBehavior: () => ({ top: 0 }),
});

// Resolve the session once before showing an admin page so the login form
// doesn't flash for an already signed-in admin. The pages render <AdminLogin>
// themselves when not authenticated; the API enforces access regardless.
router.beforeEach(async (to) => {
  if (to.meta.requiresAuth) await useAdminAuth().checkSession();
});

router.afterEach((to) => {
  document.title = to.path === '/' ? `${SITE_NAME} – Software Engineer` : `${to.meta.title} | ${SITE_NAME}`;
  let robots = document.querySelector('meta[name="robots"]');
  if (!robots) {
    robots = document.createElement('meta');
    robots.name = 'robots';
    document.head.appendChild(robots);
  }
  robots.content = to.meta.requiresAuth ? 'noindex, nofollow' : 'index, follow';
});

export default router;
