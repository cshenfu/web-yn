const whiteList = ['/login', '/404']

export function setupRouterGuard(router) {
    router.beforeEach((to, from, next) => {
        const token = localStorage.getItem('accessToken')

        // ① 已登录访问登录页 → 优先回 redirect，否则默认页
        if (token && to.path === '/login') {
            return next(to.query.redirect || '/projectManage')
        }

        // ② 未登录访问非白名单 → 登录页 + redirect
        if (!token && !whiteList.includes(to.path)) {
            return next({
                path: '/login',
                query: { redirect: to.fullPath },
            })
        }

        // ③ 放行
        next()
    })
}