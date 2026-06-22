// src/router/index.js
import { createRouter, createWebHistory } from 'vue-router'
import { setupRouterGuard } from './permission'

const routes = [
  {
    path: '/',
    redirect: '/projectManage'
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/pages/login/index.vue')
  },

  // 不显示公共 Head 的页面
  {
    path: '/cesium',
    name: 'cesium',
    component: () => import('@/pages/cesium/index.vue')
  },
  {
    path: '/potree',
    name: 'potree',
    component: () => import('@/pages/potree/index2.vue')
  },

  // 显示公共 Head 的页面都放到 layout 下面
  {
    path: '/layout',
    component: () => import('@/layout/index.vue'),
    redirect: '/projectManage',
    children: [
      {
        path: '/projectManage',
        name: 'projectManage',
        component: () => import('@/pages/project/projectManage/index.vue')
      },
      {
        path: '/projectOverview',
        name: 'projectOverview',
        component: () => import('@/pages/project/projectOverview/index.vue')
      },
      {
        path: '/reportGenerate',
        name: 'reportGenerate',
        component: () => import('@/pages/project/reportGenerate/index.vue')
      },
      {
        path: '/projectManage/createProject',
        name: 'createProject',
        component: () => import('@/pages/project/createProject/index.vue')
      },
      {
        path: '/projectManage/designData',
        name: 'designData',
        component: () => import('@/pages/project/designData/index.vue')
      },
      {
        path: '/projectManage/constructionData',
        name: 'constructionData',
        component: () => import('@/pages/project/constructionData/index.vue')
      }
    ]
  },

  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
]

const router = createRouter({
  history: createWebHistory('/yn/'),
  routes
})

// setupRouterGuard(router)

export default router