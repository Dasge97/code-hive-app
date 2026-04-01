import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import LoginView from '../views/LoginView.vue'
import DashboardView from '../views/DashboardView.vue'
import ProjectOverviewView from '../views/ProjectOverviewView.vue'
import ProjectPlanView from '../views/ProjectPlanView.vue'
import ProjectSpecView from '../views/ProjectSpecView.vue'
import ProjectJobsView from '../views/ProjectJobsView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'login', component: LoginView },
    { path: '/', name: 'dashboard', component: DashboardView, meta: { requiresAuth: true } },
    { path: '/projects/:name', name: 'project-overview', component: ProjectOverviewView, meta: { requiresAuth: true } },
    { path: '/projects/:name/plan', name: 'project-plan', component: ProjectPlanView, meta: { requiresAuth: true } },
    { path: '/projects/:name/spec', name: 'project-spec', component: ProjectSpecView, meta: { requiresAuth: true } },
    { path: '/projects/:name/jobs', name: 'project-jobs', component: ProjectJobsView, meta: { requiresAuth: true } }
  ]
})

router.beforeEach(async (to) => {
  const authStore = useAuthStore()
  if (!authStore.checked) {
    await authStore.checkSession()
  }

  if (to.meta.requiresAuth && !authStore.authenticated) {
    return { name: 'login' }
  }

  if (to.name === 'login' && authStore.authenticated) {
    return { name: 'dashboard' }
  }
})

export default router
