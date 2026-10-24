// src/router/index.js
import { createRouter, createWebHistory } from 'vue-router'
import { setupRouterGuard } from './permission'

const routes = [
  {
    path: '/',
    redirect: '/projectOverview'
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/pages/login/index.vue')
  },

  // potree 使用独立点云页；数据总览 /cesium 挂在下方共享地图 Layout 中
  {
    path: '/visualization',
    component: () => import('@/layout/VisualizationLayout.vue'),
    children: [
      {
        path: '/potree',
        name: 'potree',
        component: () => import('@/pages/potree/index2.vue')
      },
    ]
  },

  // 显示公共 Head 的页面（原有，保持不变）
  {
    path: '/layout',
    component: () => import('@/layout/index.vue'),
    redirect: '/projectOverview',
    children: [
      {
        path: '/projectOverview',
        name: 'projectOverview',
        component: () => import('@/pages/project/projectOverview/index.vue')
      },
      {
        path: '/projectManage',
        name: 'projectManage',
        component: () => import('@/pages/project/projectManage/index.vue')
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
      },
      {
<<<<<<< HEAD
        path: '/projectManage/calculationTracking', 
        name: 'calculationTracking',
        component: () => import('@/pages/project/calculationTracking/index.vue'),
        meta: {
          title: '计算追踪'
        }
=======
        path: '/cesium',
        name: 'cesium',
        component: () => import('@/pages/cesium/index.vue')
>>>>>>> 24eb5def1cb17b7d7a4dc0eedab711a74e5bd1b7
      }
    ]
  },

  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// setupRouterGuard(router)

export default router
