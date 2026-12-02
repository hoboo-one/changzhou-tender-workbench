import type { SeedProject } from './types';

/**
 * 常州房地产相关招投标标段种子库。
 * 全部条目均取自常州公共资源交易中心 / 常州市政府采购网 / 中国政府采购网的公开公告原文，
 * 字段值以公告正文为准；原文未给出的字段一律留 null，不做推断填充。
 * 数据核实时间见各条目 publishDate。
 */
export const SEED_PROJECTS: SeedProject[] = [
  {
    archiveNo: 'CZ-2026-1125-001',
    tenderNo: null,
    title: '江苏司能试验楼和台架测试楼建设项目施工总承包',
    category: '房建',
    district: '溧阳市',
    purchaser: '江苏司能润滑科技有限公司',
    agency: '江苏中和信工程咨询有限公司',
    budget: null,
    bidDeadline: '2026-12-08T09:30:00+08:00',
    publishDate: '2026-11-25',
    sourceName: '常州市公共资源交易中心',
    sourceUrl:
      'http://ggzy.xzsp.changzhou.gov.cn/jyzx/001001/001001001/001001001001/20261125/915f194e-ee23-42a9-9b2e-6b4bfe457532.html',
    summary:
      '试验楼与台架测试楼施工总承包，标段整体面向中小企业。投标人须具备建筑工程施工总承包三级（含）以上资质，项目负责人须为建筑工程二级（含）以上注册建造师。招标文件获取期 2026-11-25 至 2026-12-08 09:30，经“常州市工程交易系统 7.0”获取。本次招标公告为第 1 次发布。',
    changes: [],
    docs: [
      {
        name: '江苏司能试验楼和台架测试楼建设项目-招标公告.pdf',
        kind: '公告正文',
        access: 'public',
        url: null,
      },
      {
        name: '招标文件正文.pdf',
        kind: '招标文件',
        access: 'login-required',
        url: null,
      },
    ],
  },
  {
    archiveNo: 'CZ-2025-1219-002',
    tenderNo: null,
    title: '花苑路南侧、横洛东路西侧地块项目建筑工程施工总承包',
    category: '房建',
    district: '经开区',
    purchaser: '常州东方教育投资有限公司',
    agency: '—',
    budget: 42000000,
    bidDeadline: '2026-01-05T09:30:00+08:00',
    publishDate: '2025-12-19',
    sourceName: '常州市公共资源交易中心',
    sourceUrl:
      'http://ggzy.xzsp.changzhou.gov.cn/jyzx/001001/001001001/001001001001/20251219/20a0f08d-1c79-4d60-bbea-db3fca68a978.html',
    summary:
      '总用地面积 10168 ㎡（约 15.25 亩），本次实施总建筑面积约 7175.62 ㎡，含 2 幢 5 层楼及公建配套，同步实施绿化、停车位、道路及水电气配套。合同估算价 4200 万元，工期 335 日历天，计划开工 2026-01-07。不接受联合体投标，资格后审。',
    changes: [],
    docs: [
      { name: '招标公告正文', kind: '公告正文', access: 'public', url: null },
      {
        name: '招标文件（常州市建设工程交易系统 7.0 文件下载）',
        kind: '招标文件',
        access: 'login-required',
        url: null,
      },
    ],
  },
  {
    archiveNo: 'CZ-2026-0130-003',
    tenderNo: null,
    title:
      '常州经济开发区城镇老旧小区改造三期—圩墩片区整治改造工程（二期）（荷花苑二期施工总承包）',
    category: '配套工程',
    district: '经开区',
    purchaser: '常州市武进区戚墅堰街道办事处',
    agency: '—',
    budget: 6450000,
    bidDeadline: '2026-02-12T09:30:00+08:00',
    publishDate: '2026-01-30',
    sourceName: '常州市公共资源交易中心',
    sourceUrl:
      'http://ggzy.xzsp.changzhou.gov.cn/jyzx/001001/001001001/001001001001/20260130/96df2622-8e71-4677-bb0a-89de227157a9.html',
    summary:
      '整治范围劳动东路以南、河苑路以北，总建筑面积约 5.56 万 ㎡，涉及住宅 39 幢、约 660 户。建设内容包括建筑改造、市政改造、环境整治、停车设施、安防设施、公共照明及其他配套。合同估算价 645 万元，工期 180 日历天，计划开工 2026-03-10，采用合理低价法评标。',
    changes: [],
    docs: [
      { name: '招标公告正文', kind: '公告正文', access: 'public', url: null },
      {
        name: '招标文件（常州市建设工程交易系统 7.0 文件下载）',
        kind: '招标文件',
        access: 'login-required',
        url: null,
      },
    ],
  },
  {
    archiveNo: 'CZ-2026-0715-004',
    tenderNo: null,
    title: '创新大厦提升改造项目三、四标段设计',
    category: '装修',
    district: '溧阳市',
    purchaser: '江苏苏控科技企业孵化器有限公司',
    agency: '江苏大成恒睿土地房地产资产评估咨询有限公司',
    budget: 2000000,
    bidDeadline: '2026-08-05T09:30:00+08:00',
    publishDate: '2026-07-15',
    sourceName: '常州市公共资源交易中心',
    sourceUrl:
      'http://ggzy.xzsp.changzhou.gov.cn/jyzx/001001/001001001/001001001002/20260715/157ca98c-734c-43cd-b5d2-0b71d6b75aac.html',
    summary:
      '设计面积约 39250 ㎡，涵盖东楼 10–23 层、裙楼 3–6 层及地下一层局部改造的装饰装修工程设计，含方案、初设、施工图及变更设计。标段估算价约 200 万元，本标段工程投资总额约 6300 万元，设计周期 20 日历天。要求工程设计综合甲级或建筑行业（建筑工程）甲级等资质，项目负责人须一级注册建筑师。不见面开标。',
    changes: [],
    docs: [
      { name: '招标公告正文', kind: '公告正文', access: 'public', url: null },
      {
        name: '资格审查办法、评标办法（公告附件 1、2）',
        kind: '招标文件',
        access: 'login-required',
        url: null,
      },
    ],
  },
  {
    archiveNo: 'CZ-2026-1124-005',
    tenderNo: null,
    title: '太保家园常州国际康养社区改造项目建设工程设计服务',
    category: '装修',
    district: '天宁区',
    purchaser: '常州太保家园养老服务有限公司',
    agency: '上海东方投资监理有限公司',
    budget: 3000000,
    bidDeadline: '2026-12-15T09:30:00+08:00',
    publishDate: '2026-11-24',
    sourceName: '常州市公共资源交易中心',
    sourceUrl:
      'https://ggzy.xzsp.changzhou.gov.cn/jyzx/001001/001001001/001001001003/20261124/84cc6ee0-7f2d-4f50-8460-ca7dbc9a45e3.html',
    summary:
      '位于天宁区天宁街道延陵中路 472 号，建筑面积约 25550 ㎡（地上 5 层约 16860 ㎡、地下 2 层约 8690 ㎡），改造含设施更新与适老化改造。标段估算价 300 万元，投资总额 10000 万元，设计进度 30 日历天。要求工程设计综合甲级或建筑行业（建筑工程）乙级及以上，项目负责人须二级注册建筑师。评标采用综合评估法（评定分离）。',
    changes: [],
    docs: [
      { name: '招标公告正文', kind: '公告正文', access: 'public', url: null },
      {
        name: '资格审查办法、评标办法（公告附件一、二）',
        kind: '招标文件',
        access: 'login-required',
        url: null,
      },
    ],
  },
  {
    archiveNo: 'CZ-2026-1130-006',
    tenderNo: 'JSZC-320400-JZCG-G2026-0420',
    title: '松涛苑安置小区物业服务项目',
    category: '物业',
    district: '钟楼区',
    purchaser: '常州市钟楼区北港街道办事处',
    agency: '常州市政府采购中心',
    budget: 5000000,
    bidDeadline: '2026-12-23T09:30:00+08:00',
    publishDate: '2026-11-30',
    sourceName: '常州市政府采购网',
    sourceUrl:
      'https://zfcg.changzhou.gov.cn/html/ns/zhjzcg_gkzb/296164005235749.html',
    summary:
      '松涛苑小区建筑面积约 29.6691 万 ㎡（含商铺），13 幢住宅、3 个出口。服务含公共区域保洁、垃圾清运、安全保卫与秩序维护、车库车位管理、绿化养护、共用部位及设施设备维修养护。预算 500 万元，最高限价 500 万元/2 年（250 万元/年），服务期二年、合同一年一签，前三个月为试用期。专门面向中小企业采购，不接受联合体。',
    changes: [],
    docs: [
      { name: '采购公告正文', kind: '公告正文', access: 'public', url: null },
      {
        name: 'JSZC-320400-JZCG-G2026-0420 采购文件.doc',
        kind: '招标文件',
        access: 'login-required',
        url: null,
      },
    ],
  },
  {
    archiveNo: 'CZ-2026-1102-007',
    tenderNo: 'JSZC-320400-JZCG-G2026-0349',
    title: '2026 年度鑫福苑小区物业管理服务',
    category: '物业',
    district: '武进区',
    purchaser: '常州市武进区丁堰街道办事处',
    agency: '常州市政府采购中心',
    budget: 495600,
    bidDeadline: '2026-11-24T09:30:00+08:00',
    publishDate: '2026-11-02',
    sourceName: '常州市政府采购网',
    sourceUrl:
      'https://zfcg.changzhou.gov.cn/html/ns/zhjzcg_gkzb/831224844376324.html',
    summary:
      '鑫福苑小区一期 1–9 幢、二期 10–12 幢，房屋总建筑面积约 53798.21 ㎡，绿化面积 12739.57 ㎡。服务含日常管理、绿化养护、公共秩序维护、公共区域清洁、共用设施设备（含电梯）巡检维保、应急管理及外围商铺道路垃圾处理。预算 49.56 万元，合同期一年、前三个月试用期。专门面向中小企业采购。',
    changes: [],
    docs: [
      { name: '采购公告正文', kind: '公告正文', access: 'public', url: null },
      {
        name: 'JSZC-320400-JZCG-G2026-0349 采购文件.doc',
        kind: '招标文件',
        access: 'login-required',
        url: null,
      },
    ],
  },
  {
    archiveNo: 'CZ-2026-1125-008',
    tenderNo: 'JSZC-320400-JZCG-G2026-0395',
    title: '常州市环境卫生管理中心物业管理服务项目',
    category: '物业',
    district: '钟楼区',
    purchaser: '常州市环境卫生管理中心',
    agency: '常州市政府采购中心',
    budget: 1872000,
    bidDeadline: '2026-12-17T09:30:00+08:00',
    publishDate: '2026-11-25',
    sourceName: '中国政府采购网',
    sourceUrl:
      'http://www.ccgp.gov.cn/cggg/dfgg/gkzb/202611/t20261125_27754924.htm',
    summary:
      '服务范围含中心本部（钟楼区后塘河路 1 号）保安保洁、焚烧综合处置中心大楼（经开区遥观镇观庄 211 号）保安保洁与绿化、粪便处理站（天宁区关河东路 15 号）保安服务。预算 187.2 万元，最高限价 187.20 万元/3 年（62.40 万元/年），合同期三年、一年一签、前三个月试用期。',
    changes: [],
    docs: [
      { name: '采购公告正文', kind: '公告正文', access: 'public', url: null },
      {
        name: 'JSZC-320400-JZCG-G2026-0395 采购文件.doc',
        kind: '招标文件',
        access: 'login-required',
        url: null,
      },
    ],
  },
  {
    archiveNo: 'CZ-2026-0904-009',
    tenderNo: 'JSZC-320400-JZCG-G2026-0293',
    title: '常州市城乡建设工程管理中心物业管理项目',
    category: '物业',
    district: '市级',
    purchaser: '常州市城乡建设工程管理中心',
    agency: '常州市政府采购中心',
    budget: 5000000,
    bidDeadline: '2026-09-28T09:30:00+08:00',
    publishDate: '2026-09-04',
    sourceName: '常州市政府采购网',
    sourceUrl:
      'https://zfcg.changzhou.gov.cn/html/ns/zhjzcg_gkzb/55726569627873.html',
    summary:
      '常州市城乡建设管理中心大楼及城建档案馆大楼的保安、保洁服务，服务期 2 年。预算 500 万元，最高限价 342 万元。专门面向中小企业采购，不接受联合体投标。',
    changes: [],
    docs: [
      { name: '采购公告正文', kind: '公告正文', access: 'public', url: null },
      {
        name: 'JSZC-320400-JZCG-G2026-0293 采购文件.doc',
        kind: '招标文件',
        access: 'login-required',
        url: null,
      },
    ],
  },
  {
    archiveNo: 'CZ-2026-0603-010',
    tenderNo: null,
    title: '常州市金坛区东城街道丁香苑小区物业管理服务项目',
    category: '物业',
    district: '金坛区',
    purchaser: '常州市金坛区东城街道办事处',
    agency: '—',
    budget: 5100000,
    bidDeadline: '2026-06-03T09:00:00+08:00',
    publishDate: '2026-05-11',
    sourceName: '常州市公共资源交易中心',
    sourceUrl:
      'http://ggzy.xzsp.changzhou.gov.cn/jyzx/001004/001004002/20260511/baa96edd-1871-4c9f-8372-d59d62e17353.html',
    summary:
      '预算金额 510 万元（系统模板显示为三年总预算），最高限价 170 万元/年。服务含综合管理、公共秩序维护、公共区域保洁、绿化养护、共用部位及设施设备日常维保。合同期 3 年（1+1+1），前三个月试用期考核须 90 分及以上方为有效，单季度考核低于 80 分直接终止。远程不见面开标，须办理 CA 证书。',
    changes: [],
    docs: [
      { name: '采购公告正文', kind: '公告正文', access: 'public', url: null },
      {
        name: '采购文件（苏采云政府采购一体化平台下载）',
        kind: '招标文件',
        access: 'login-required',
        url: null,
      },
    ],
  },
  {
    archiveNo: 'CZ-2026-0927-011',
    tenderNo: 'JZX[2026]14号',
    title: '常州市国有建设用地使用权公开出让公告 JZX[2026]14 号（7 幅地块）',
    category: '土地出让',
    district: '市级',
    purchaser: '常州市公共资源交易中心',
    agency: '常州市公共资源交易中心',
    budget: null,
    bidDeadline: '2026-10-28T09:30:00+08:00',
    publishDate: '2026-09-27',
    sourceName: '常州市公共资源交易中心',
    sourceUrl:
      'https://ggzy.xzsp.changzhou.gov.cn/jyzx/001005/001005001/20260927/01a0d1331f766f847c03a0888ca30cdb.html',
    summary:
      '网上挂牌出让 7 幅二类城镇住宅用地，出让年限 70 年，容积率均须 ≤1.2 且 >1.01。其中 JZX20261401 常星路东侧、港务路北侧 25720 ㎡ 起始价 34000 万元；JZX20261402 怀德南路南侧、梅林路东侧 52441 ㎡ 起始价 59200 万元；JZX20261404 塘西路北侧、岳杨路南侧 89099 ㎡ 起始价 99200 万元。报名及保证金缴纳截至 2026-10-26 16:00，限时竞价自 2026-10-28 09:30 起。竞买人须具备房地产开发资质，不接受自然人报名。',
    changes: [],
    docs: [
      { name: '出让公告正文', kind: '公告正文', access: 'public', url: null },
      {
        name: '各地块出让文件（常州市自然资源网上交易系统下载）',
        kind: '招标文件',
        access: 'login-required',
        url: null,
      },
    ],
  },
  {
    archiveNo: 'CZ-2026-0928-012',
    tenderNo: 'JZX[2026]16号',
    title:
      '常州市国有建设用地使用权公开出让 JZX[2026]16 号（钟楼区常星路东侧、新昌路南侧两宗地块）',
    category: '土地出让',
    district: '钟楼区',
    purchaser: '常州市公共资源交易中心',
    agency: '常州市公共资源交易中心',
    budget: null,
    bidDeadline: '2026-12-09T09:30:00+08:00',
    publishDate: '2026-09-28',
    sourceName: '常州市公共资源交易中心',
    sourceUrl:
      'http://ggzy.xzsp.changzhou.gov.cn/jyzx/001005/001005001/20261028/e8f42c6d-b06e-49e4-ad0a-14dc2f619eb5.html',
    summary:
      '钟楼区常星路东侧、新昌路南侧及新昌路南侧、常星路西侧两宗地块网上挂牌出让。原公告于 2026-09-28 发布，经延期公告调整后：挂牌公告截止时间延长至 2026-11-27，网上报名及保证金缴纳变更为 2026-11-28 至 2026-12-07，挂牌时间变更为 2026-11-28 至 2026-12-09。除上述调整外其余内容不变。',
    changes: [
      {
        kind: '延期',
        title: '挂牌时间及报名时间延期',
        detail:
          '挂牌公告截止时间延长至 2026-11-27；网上报名、缴纳竞买保证金申请时间变更为 2026-11-28 至 2026-12-07；挂牌时间变更为 2026-11-28 至 2026-12-09。其余公告内容不变。',
        announcedAt: '2026-10-28',
        sourceUrl:
          'http://ggzy.xzsp.changzhou.gov.cn/jyzx/001005/001005001/20261028/e8f42c6d-b06e-49e4-ad0a-14dc2f619eb5.html',
      },
    ],
    docs: [
      { name: '出让公告正文', kind: '公告正文', access: 'public', url: null },
      { name: '出让延期公告', kind: '更正公告', access: 'public', url: null },
      {
        name: '出让文件（常州市自然资源网上交易系统下载）',
        kind: '招标文件',
        access: 'login-required',
        url: null,
      },
    ],
  },
  {
    archiveNo: 'CZ-2026-1103-013',
    tenderNo: 'GWJ[2026]17号 / 出呈2026039(GD2026064)',
    title:
      '常州市自然资源和规划局国有土地使用权挂牌出让 GWJ[2026]17 号（武进高新区镜湖西路南侧地块）',
    category: '土地出让',
    district: '武进区',
    purchaser: '常州市自然资源和规划局',
    agency: '常州市公共资源交易中心',
    budget: 54730000,
    bidDeadline: '2026-12-03T09:30:00+08:00',
    publishDate: '2026-11-03',
    sourceName: '全国公共资源交易平台',
    sourceUrl:
      'https://www.ggzy.gov.cn/information/deal/html/a/320000/0301/20261103/00326163624a780c4440a9a80b59522071d7.html',
    summary:
      '武进高新区镜湖西路南侧、凤林南路西侧工业用地 91215 ㎡，容积率 ≥1.5、建筑密度 ≤70%、绿化率 ≤6%，出让年限 50 年，起始价与保证金均为 5473 万元，投资强度 6750 万元/公顷，办公与服务设施用地比例 7%。报名及保证金缴纳截至 2026-12-01 16:00，挂牌时间 2026-11-23 08:30 至 2026-12-03 09:30，价高者得。',
    changes: [],
    docs: [
      { name: '出让公告正文', kind: '公告正文', access: 'public', url: null },
      {
        name: '挂牌出让文件（常州市国有建设用地使用权网上交易系统下载）',
        kind: '招标文件',
        access: 'login-required',
        url: null,
      },
    ],
  },
  {
    archiveNo: 'CZ-2026-0514-014',
    tenderNo: '金坛区工挂[2026]08号',
    title:
      '常州市金坛区自然资源和规划局国有建设用地使用权挂牌出让 金坛区工挂[2026]08 号',
    category: '土地出让',
    district: '金坛区',
    purchaser: '常州市金坛区自然资源和规划局',
    agency: '常州市公共资源交易中心金坛分中心',
    budget: 10358000,
    bidDeadline: '2026-06-10T09:00:00+08:00',
    publishDate: '2026-05-14',
    sourceName: '常州市公共资源交易中心',
    sourceUrl:
      'http://ggzy.xzsp.changzhou.gov.cn/jyzx/001005/001005001/20260514/019e069ec7f220d6eb759d8fc4651295.html',
    summary:
      '晨风路南侧、中德路东侧地块，工业用地 23016 ㎡，容积率 ≥1.5、建筑密度 ≥50%、绿化率 ≤13%，出让年限 50 年，起始价与保证金均为 1035.8 万元，增价幅度 50 万元。仅接受独立申请，不接受联合申请。挂牌报价 2026-05-29 09:00 至 2026-06-10 08:00，限时竞价自 2026-06-10 09:00 起，每轮倒计时 4 分钟。签订出让合同后须出具不低于出让价款总额 5% 的开竣工履约保证金，单宗最高 500 万元。',
    changes: [],
    docs: [
      { name: '出让公告正文', kind: '公告正文', access: 'public', url: null },
      {
        name: '出让文件（金坛区国有建设用地使用权网上交易系统下载）',
        kind: '招标文件',
        access: 'login-required',
        url: null,
      },
    ],
  },
];
