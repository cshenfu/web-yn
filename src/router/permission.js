const whiteList = ['/login', '/404']

/**
 * 注册全局路由守卫：未登录时一律先进入登录页。
 *
 * @param {import('vue-router').Router} router - 路由实例
 * @returns {void}
 */
export function setupRouterGuard(router) {
    router.beforeEach((to, from, next) => {
        const token = sessionStorage.getItem('accessToken')

        // ① 已登录访问登录页 → 优先回 redirect，否则默认页
        if (token && to.path === '/login') {
            return next(to.query.redirect || '/')
        }

        // ② 未登录访问非白名单 → 登录页 + redirect
        if (!token && !whiteList.includes(to.path)) {
            return next({
                path: '/login',
                query: to.fullPath === '/' ? {} : { redirect: to.fullPath },
            })
        }

        // ③ 放行
        next()
    })
}
