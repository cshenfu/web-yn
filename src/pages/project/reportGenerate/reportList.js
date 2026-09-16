export const reportTableColumns = [
    {
      prop: 'projectName',
      label: '项目名称',
      width: 210
    },
    {
      prop: 'address',
      label: '位置',
      width: 210
    },
    {
      prop: 'manager',
      label: '负责人',
      width: 120
    },
    {
      prop: 'finishDate',
      label: '完工日期',
      width: 150
    },
    {
      prop: 'priceLibrary',
      label: '单价库管理',
      width: 140,
      slot: 'priceLibrary'
    },
    {
      prop: 'settlementReport',
      label: '工程结算报告',
      width: 170,
      slot: 'settlementReport'
    },
    {
      prop: 'acceptanceReport',
      label: '工程验收报告',
      width: 170,
      slot: 'acceptanceReport'
    },
    {
      label: '操作',
      // width: 170,
      fixed: 'right',
      slot: 'action'
    }
  ]