import { publicService } from '@/api/base';

export async function login(data) {
    return await publicService.post('/admin-api/system/auth/login', data);
}

export async function logout() {
    return await publicService.post('/admin-api/system/auth/logout');
}