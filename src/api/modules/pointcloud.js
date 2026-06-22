import { publicService2, publicService4 } from '@/api/base';//后期需要请求两个服务中的接口，所以在这里做区分
export async function getDiffData(data) {
    return await publicService4.post('/gis-base-service/dem/cut_fill_zones', data);
}

export async function getMockData(data) {
    return await publicService2.get(`/admin-api/det/road/show/getShowConstructionData`,data);
}


export async function getRoadData(data) {
    return await publicService2.post(`/admin-api/det/road/show/getRoadShowDataByProjectId`,data);
}