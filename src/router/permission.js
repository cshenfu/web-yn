const whiteList = ['/login']

export function setupRouterGuard(router) {
  router.beforeEach((to, from, next) => {
    const token = localStorage.getItem('token')

    // 已登录访问登录页，直接去 cesium
    if (token && to.path === '/login') {
      next('/projectManage')
      return
    }

    // 未登录访问非白名单页面，跳登录页
    if (!token && !whiteList.includes(to.path)) {
      next('/login')
      return
    }

    next()
  })
}