export const reportTableColumns = [
    {
      prop: 'projectName',
      label: '项目名称',
      minWidth: 200
    },
    {
      prop: 'location',
      label: '位置',
      minWidth: 160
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
      width: 140,
      fixed: 'right',
      slot: 'action'
    }
  ]