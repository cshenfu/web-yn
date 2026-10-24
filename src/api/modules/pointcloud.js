import { publicService2, publicService4 } from '@/api/base';//后期需要请求两个服务中的接口，所以在这里做区分
export async function getDiffData(data) {
    return await publicService4.post('/gis-base-service/dem/cut_fill_zones', data);
}

export async function getMockData(projectId) {
    return await publicService2.get(`/admin-api/det/road/show/getShowConstructionData/${projectId}`,);
}


export async function getRoadData(data) {
    return await publicService2.post(`/admin-api/det/show/road/getRoadShowDataByProjectId`,data);
}

export async function getDeviceData(data) {
    return await publicService2.post(`/admin-api/det/show/device/getDeviceShowDataByProjectId`,data);
}



// 获取数据总览
export async function getAllViewDataById(projectId) {
    return await publicService2.get(`/admin-api/det/overview/summary?projectId=${projectId}`);
}

/**
 * 获取项目施工明细。一次返回道路、风机基础、吊装平台、升压站建筑物。
 *
 * @param {string|number} projectId - 项目 ID
 * @returns {Promise<object>} 接口响应，data 为施工明细数组
 */
export async function getConstructionData(projectId) {
    return await publicService2.get(
        `/admin-api/det/overview/construction-data?projectId=${projectId}`,
    );
}
