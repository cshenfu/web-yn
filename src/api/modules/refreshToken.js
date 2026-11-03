import { publicService } from '@/api/base';

/** 进行中的刷新请求，避免并发 401 重复刷新 */
let promise;

/**
 * 用当前刷新令牌换取新的访问令牌。
 * 与登录同一套认证服务：POST /admin-api/system/auth/refresh-token。
 *
 * @returns {Promise<boolean>} 刷新成功且写回新令牌时为 true
 */
export async function refreshToken() {
    if (promise) return promise;
    promise = requestRefreshToken().finally(() => {
        promise = null;
    });
    return promise;
}

/**
 * 判断当前请求是否为刷新令牌请求，避免 401 时再次刷新。
 *
 * @param {object} config - axios 请求配置
 * @returns {boolean} 刷新令牌请求时为 true
 */
export function isRefreshRequest(config) {
    return !!config.__isRefreshToken;
}

/**
 * 调用认证服务刷新令牌，成功后写回 sessionStorage。
 *
 * @returns {Promise<boolean>} 接口成功且返回了成对令牌时为 true
 */
async function requestRefreshToken() {
    const refreshTokenValue = sessionStorage.getItem('refreshToken');
    if (!refreshTokenValue) return false;
    const resp = await publicService.post(
        '/admin-api/system/auth/refresh-token',
        null,
        {
            params: { refreshToken: refreshTokenValue },
            __isRefreshToken: true,
        },
    );
    return saveTokenPair(resp);
}

/**
 * 将刷新结果写回本地。缺少任一令牌时不覆盖，避免把 undefined 存成字符串。
 *
 * @param {object|null|undefined} resp - 刷新接口响应
 * @returns {boolean} 已写回 accessToken 与 refreshToken 时为 true
 */
function saveTokenPair(resp) {
    const accessToken = resp?.data?.accessToken;
    const nextRefreshToken = resp?.data?.refreshToken;
    if (resp?.code !== 200 || !accessToken || !nextRefreshToken) return false;
    sessionStorage.setItem('accessToken', accessToken);
    sessionStorage.setItem('refreshToken', nextRefreshToken);
    return true;
}
