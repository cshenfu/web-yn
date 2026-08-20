import { publicService2, publicService4 } from '@/api/base';

// 分页查询项目报告
export async function getReportList(data) {
    return await publicService2.get('/admin-api/det/report/page', data);
}

// 导入价格模板Excel
export async function putPriceExcel(data) {
    return await publicService2.post('/admin-api/det/report/price-template/import', data);
}


// 手动生成报告
export async function createReport(data) {
    return await publicService2.get('/admin-api/det/report/createReportByProjectId', data);
}


// 查询价格模板明细

export async function getPriceList(data) {
    return await publicService2.get('/admin-api/det/report/price-template/list', data);
}