import { publicService, publicService2 } from '@/api/base';//后期需要请求两个服务中的接口，所以在这里做区分

export async function login(data) {
    return await publicService2.post('/admin-api/system/auth/login', data);
}

export async function logout() {
    return await publicService2.post('/admin-api/system/auth/logout');
}