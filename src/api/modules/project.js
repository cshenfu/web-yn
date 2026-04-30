import { publicService5, publicService4 } from '@/api/base';//后期需要请求两个服务中的接口，所以在这里做区分
export async function getDiffData(data) {
    return await publicService4.post('/gis-base-service/dem/cut_fill_zones', data);
}

export async function getMockData(data) {
    return await publicService5.get(`/mock/huadian_demo/listTasksByProjectId?projectId=${data}`);
}
