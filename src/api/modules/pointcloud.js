import { publicService } from '@/api/base';

export async function getMockData(projectId) {
    return await publicService.get(`/admin-api/det/road/show/getShowConstructionData/${projectId}`,);
}


export async function getRoadData(data) {
    return await publicService.post(`/admin-api/det/show/road/getRoadShowDataByProjectId`,data);
}

export async function getDeviceData(data) {
    return await publicService.post(`/admin-api/det/show/device/getDeviceShowDataByProjectId`,data);
}



// 获取数据总览
export async function getAllViewDataById(projectId) {
    return await publicService.get(`/admin-api/det/overview/summary?projectId=${projectId}`);
}

/**
 * 获取项目施工明细。一次返回道路、风机基础、吊装平台、升压站建筑物。
 *
 * @param {string|number} projectId - 项目 ID
 * @returns {Promise<object>} 接口响应，data 为施工明细数组
 */
export async function getConstructionData(projectId) {
    return await publicService.get(
        `/admin-api/det/overview/construction-data?projectId=${projectId}`,
    );
}
