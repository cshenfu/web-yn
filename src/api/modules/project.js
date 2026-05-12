import { publicService6, publicService4 } from '@/api/base';

// ===================== 项目管理接口 ProjectDetInfoController ===================== //

/**
 * 1.1 创建项目
 */
export async function createProject(data) {
  return await publicService6.post('/admin-api/det/info/project/create', data);
}

/**
 * 1.2 更新项目
 */
export async function updateProject(data) {
  return await publicService6.put('/admin-api/det/info/project/update', data);
}

/**
 * 1.3 删除项目
 */
export async function deleteProject(id) {
  return await publicService6.delete(`/admin-api/det/info/project/delete?id=${id}`);
}

/**
 * 1.4 获取项目详情
 */
export async function getProjectDetail(id) {
  return await publicService6.get(`/admin-api/det/info/project/get?id=${id}`);
}

/**
 * 1.5 分页查询项目列表
 */
export async function getProjectPage(params) {
  return await publicService6.get('/admin-api/det/info/project/page',params);
}

/**
 * 1.6 获取项目查询选项（状态、负责人）
 */
export async function getProjectQueryOptions(params) {
  return await publicService6.get('/admin-api/det/info/project/query-options', { params });
}

// ===================== gis数据 ===================== //
export async function getDiffData(data) {
  return await publicService4.post('/gis-base-service/dem/cut_fill_zones', data);
}

export async function getMockData(data) {
  return await publicService6.get(`/mock/huadian_demo/listTasksByProjectId?projectId=${data}`);
}