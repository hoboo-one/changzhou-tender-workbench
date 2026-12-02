/**
 * 招标平台清单，来源：assets/信息收集招标网址.xlsx
 * 两个 sheet —— 「各标平台及代理机构网站」与「各大学网站」。
 * 用途：把公告地址落到具体平台名称，供台账展示与按平台检索。
 */

export interface TenderPlatform {
  /** 平台名称，直接展示与检索 */
  name: string;
  /** 平台入口，用于「按平台查看」与说明 */
  url: string;
  /** 主域名，不含 www. */
  host: string;
  kind: '招标平台' | '高校及单位';
}

export const TENDER_PLATFORMS: TenderPlatform[] = [
  { name: '千里马招标网', url: 'https://www.qianlima.com/', host: 'qianlima.com', kind: '招标平台' },
  { name: '中国政府采购网', url: 'http://www.ccgp.gov.cn/', host: 'ccgp.gov.cn', kind: '招标平台' },
  {
    name: '常州市城投建设工程招标有限公司',
    url: 'https://www.czctzb.com/index.html',
    host: 'czctzb.com',
    kind: '招标平台',
  },
  {
    name: '常州市公共资源交易中心',
    url: 'http://ggzy.xzsp.changzhou.gov.cn/',
    host: 'ggzy.xzsp.changzhou.gov.cn',
    kind: '招标平台',
  },
  {
    name: '常州市政府采购网',
    url: 'http://zfcg.changzhou.gov.cn/',
    host: 'zfcg.changzhou.gov.cn',
    kind: '招标平台',
  },
  {
    name: '常州市第一人民医院招标网',
    url: 'http://www.czfph.com/list/5957.html',
    host: 'czfph.com',
    kind: '招标平台',
  },
  {
    name: 'E交易招标采购平台',
    url: 'https://www.ejy365.com/purchase/list?area_code=320400',
    host: 'ejy365.com',
    kind: '招标平台',
  },
  { name: '常州润邦招标代理有限公司', url: 'http://runbase.cn/', host: 'runbase.cn', kind: '招标平台' },
  {
    name: '常州中金招标有限公司',
    url: 'http://www.czzjztb.com/html/node60601.html',
    host: 'czzjztb.com',
    kind: '招标平台',
  },
  {
    name: '江苏春为全过程咨询有限公司',
    url: 'http://www.cwxm.cn/tendertype/13.html',
    host: 'cwxm.cn',
    kind: '招标平台',
  },
  {
    name: '高铁新城公司和常高新集团公开交易平台',
    url: 'https://chtc.ejy365.com/',
    host: 'chtc.ejy365.com',
    kind: '招标平台',
  },
  { name: '常高新集团招采公告', url: 'https://www.cznd.net/zcgg', host: 'cznd.net', kind: '招标平台' },
  { name: '江苏城建校工程咨询有限公司', url: 'https://www.jscjx.cn/', host: 'jscjx.cn', kind: '招标平台' },
  {
    name: '江苏信和工程建设管理房地产评估有限公司',
    url: 'https://www.xindacz.com/',
    host: 'xindacz.com',
    kind: '招标平台',
  },
  { name: '常州金诚招投标有限公司', url: 'http://www.czjcztb.com/', host: 'czjcztb.com', kind: '招标平台' },
  { name: '常州正衡招投标有限公司', url: 'http://www.czzhzb.com/', host: 'czzhzb.com', kind: '招标平台' },
  {
    name: '江苏海外集团国际工程咨询有限公司',
    url: 'https://www.joccon.cn/hwzb/',
    host: 'joccon.cn',
    kind: '招标平台',
  },
  { name: '江苏尚阳工程管理有限公司', url: 'http://www.czsyzb.com/', host: 'czsyzb.com', kind: '招标平台' },
  { name: '常州青枫招标有限公司', url: 'http://www.czqfzb.cn/', host: 'czqfzb.cn', kind: '招标平台' },
  { name: '常州绿建招投标有限公司', url: 'http://www.czljzb.com/', host: 'czljzb.com', kind: '招标平台' },
  {
    name: '常州市教育基本建设与装备采购管理平台',
    url: 'http://www.jzzx.czedu.cn/',
    host: 'jzzx.czedu.cn',
    kind: '招标平台',
  },
  {
    name: '常州市自然资源和规划局',
    url: 'http://zrzy.jiangsu.gov.cn/gtapp/nrglIndex.action?classID=2c9082b55bf0223a015bf0d14da50199',
    host: 'zrzy.jiangsu.gov.cn',
    kind: '招标平台',
  },
  { name: '江苏省招标中心有限公司', url: 'https://www.jstcc.cn/', host: 'jstcc.cn', kind: '招标平台' },
  { name: '常州常投招标有限公司', url: 'http://www.jsczctzb.com/', host: 'jsczctzb.com', kind: '招标平台' },
  { name: '江苏中冠工程咨询有限公司', url: 'https://www.czztb.com/', host: 'czztb.com', kind: '招标平台' },
  {
    name: '江苏政府采购',
    url: 'http://www.ccgp-jiangsu.gov.cn/',
    host: 'ccgp-jiangsu.gov.cn',
    kind: '招标平台',
  },
  {
    name: '常州市恒卓建设工程管理咨询有限公司',
    url: 'http://www.czhzzb.cn/',
    host: 'czhzzb.cn',
    kind: '招标平台',
  },
  {
    name: '金陵酒店采购网',
    url: 'https://jicai.jinlinghotels.com/ierp/kingdee/pur/srmportal/srmportal.html',
    host: 'jicai.jinlinghotels.com',
    kind: '招标平台',
  },
  { name: '常州沃城招标有限公司', url: 'http://www.czwczb.com/', host: 'czwczb.com', kind: '招标平台' },
  {
    name: '常州中宇建设工程管理有限公司',
    url: 'http://www.czzyzbzx.com/',
    host: 'czzyzbzx.com',
    kind: '招标平台',
  },
  { name: '金坛教育中心', url: 'http://www.jtjyfw.net/', host: 'jtjyfw.net', kind: '招标平台' },
  {
    name: '常州盈泰招标有限公司',
    url: 'https://www.czyingtai.com/tendering/purchase/2023/0525/2441.html',
    host: 'czyingtai.com',
    kind: '招标平台',
  },
  { name: '常州政采云', url: 'http://www.czzczb.com/', host: 'czzczb.com', kind: '招标平台' },
  {
    name: '华夏银行',
    url: 'https://www.hxb.com.cn/jrhx/hxzx/hxxw/cggg/gyszjgg/index.shtml',
    host: 'hxb.com.cn',
    kind: '招标平台',
  },
  {
    name: '常州中瑞工程造价咨询有限公司',
    url: 'http://www.zhongruizx.com/sub_news.asp?id=1735',
    host: 'zhongruizx.com',
    kind: '招标平台',
  },
  { name: '南京铁道职业技术学院', url: 'http://www.njrts.edu.cn/', host: 'njrts.edu.cn', kind: '高校及单位' },
  { name: '江苏卫生健康职业学院', url: 'https://www.jshvc.edu.cn/87/list.htm', host: 'jshvc.edu.cn', kind: '高校及单位' },
  { name: '江苏海事职业技术学院', url: 'https://www.jmi.edu.cn/', host: 'jmi.edu.cn', kind: '高校及单位' },
  { name: '江苏经贸职业技术学院', url: 'https://www.jvic.edu.cn/zbb/', host: 'jvic.edu.cn', kind: '高校及单位' },
  { name: '南京城市职业学院', url: 'https://www.ncc.edu.cn/', host: 'ncc.edu.cn', kind: '高校及单位' },
  { name: '南京航空航天大学', url: 'https://czzx.nuaa.edu.cn/', host: 'czzx.nuaa.edu.cn', kind: '高校及单位' },
  {
    name: '南京工业大学',
    url: 'https://ztb.njtech.edu.cn/index.htm',
    host: 'ztb.njtech.edu.cn',
    kind: '高校及单位',
  },
  {
    name: '南京中医药大学',
    url: 'https://ztb.njucm.edu.cn/pub/home.jsf',
    host: 'ztb.njucm.edu.cn',
    kind: '高校及单位',
  },
  { name: '南京审计大学', url: 'https://gzb.nau.edu.cn/', host: 'gzb.nau.edu.cn', kind: '高校及单位' },
  { name: '南京大学', url: 'https://zb.nju.edu.cn/index.chtml', host: 'zb.nju.edu.cn', kind: '高校及单位' },
  {
    name: '东南大学',
    url: 'https://dnzb.seu.edu.cn/sfw_cms/e?page=cms.index',
    host: 'dnzb.seu.edu.cn',
    kind: '高校及单位',
  },
  { name: '南京理工大学', url: 'http://zbpt.njust.edu.cn/', host: 'zbpt.njust.edu.cn', kind: '高校及单位' },
  { name: '南京农业大学', url: 'http://zbb.njau.edu.cn/', host: 'zbb.njau.edu.cn', kind: '高校及单位' },
  {
    name: '南京师范大学',
    url: 'http://zcc.njnu.edu.cn/tzgg/cggg.htm',
    host: 'zcc.njnu.edu.cn',
    kind: '高校及单位',
  },
  { name: '河海大学', url: 'http://zbb.hhu.edu.cn/index.chtml', host: 'zbb.hhu.edu.cn', kind: '高校及单位' },
  { name: '南京邮电大学', url: 'https://zbb.njupt.edu.cn/index.chtml', host: 'zbb.njupt.edu.cn', kind: '高校及单位' },
  {
    name: '南京信息工程大学',
    url: 'https://zbc.nuist.edu.cn/main.htm',
    host: 'zbc.nuist.edu.cn',
    kind: '高校及单位',
  },
  { name: '南京林业大学', url: 'https://www.njfu.edu.cn/', host: 'njfu.edu.cn', kind: '高校及单位' },
  {
    name: '南京财经大学',
    url: 'https://zbcg.nufe.edu.cn/homeA.jsf',
    host: 'zbcg.nufe.edu.cn',
    kind: '高校及单位',
  },
  { name: '南京工业职业技术大学', url: 'http://www.niit.edu.cn/', host: 'niit.edu.cn', kind: '高校及单位' },
  { name: '三江学院', url: 'https://www.sju.edu.cn/153/list.htm', host: 'sju.edu.cn', kind: '高校及单位' },
  { name: '常州大学', url: 'https://zb.cczu.edu.cn/', host: 'zb.cczu.edu.cn', kind: '高校及单位' },
  { name: '中国药科大学', url: 'http://cgzx.cpu.edu.cn/', host: 'cgzx.cpu.edu.cn', kind: '高校及单位' },
  { name: '宿迁学院', url: 'https://zbb.squ.edu.cn/index.htm', host: 'zbb.squ.edu.cn', kind: '高校及单位' },
  {
    name: '无锡职业技术学院',
    url: 'https://cght.wxit.edu.cn/sfw_zbcms/e?page=cms.index',
    host: 'cght.wxit.edu.cn',
    kind: '高校及单位',
  },
  { name: '常州工业职业技术学院', url: 'https://www.ciit.edu.cn/2551/list.htm', host: 'ciit.edu.cn', kind: '高校及单位' },
  { name: '常州工程职业技术学院', url: 'https://zb.czie.edu.cn/', host: 'zb.czie.edu.cn', kind: '高校及单位' },
  {
    name: '江苏开放大学',
    url: 'https://ztbbgs.jsou.edu.cn/zbcg/list.htm',
    host: 'ztbbgs.jsou.edu.cn',
    kind: '高校及单位',
  },
  { name: '江苏理工学院', url: 'https://ztbbgs.jsut.edu.cn/', host: 'ztbbgs.jsut.edu.cn', kind: '高校及单位' },
  { name: '南京信息职业技术学院', url: 'http://gzc.njcit.cn/', host: 'gzc.njcit.cn', kind: '高校及单位' },
  {
    name: '南京第二师范学院',
    url: 'https://zbb.jssnu.edu.cn/pub/home.jsf',
    host: 'zbb.jssnu.edu.cn',
    kind: '高校及单位',
  },
  { name: '南京机电职业技术学院', url: 'http://www.nimt.edu.cn/', host: 'nimt.edu.cn', kind: '高校及单位' },
  {
    name: '南京晓庄学院',
    url: 'https://gzc.njxzc.edu.cn/cgyzbxx/list.htm',
    host: 'gzc.njxzc.edu.cn',
    kind: '高校及单位',
  },
  { name: '南京金陵科技学院', url: 'https://www.jit.edu.cn/xwzx/tzgg.htm', host: 'jit.edu.cn', kind: '高校及单位' },
  {
    name: '南京医科大学',
    url: 'https://sjfwc.njmu.edu.cn/zbgg/list.htm',
    host: 'sjfwc.njmu.edu.cn',
    kind: '高校及单位',
  },
  {
    name: '南京工程高等职业学校',
    url: 'https://www.njevc.cn/web/service/11/519_1.shtml',
    host: 'njevc.cn',
    kind: '高校及单位',
  },
  { name: '南京市鼓楼区人民政府', url: 'http://www.njgl.gov.cn/glzx/gstg/', host: 'njgl.gov.cn', kind: '高校及单位' },
  {
    name: '常州大学资产经营管理中心',
    url: 'https://zcjygs.cczu.edu.cn/15895/list.htm',
    host: 'zcjygs.cczu.edu.cn',
    kind: '高校及单位',
  },
  { name: '南京交通职业技术学院', url: 'https://www.njitt.edu.cn/cgw/', host: 'njitt.edu.cn', kind: '高校及单位' },
];

/** 取域名，去掉 www. 前缀与端口 */
export function hostOf(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host.startsWith('www.') ? host.slice(4) : host;
  } catch {
    return '';
  }
}

/**
 * 聚合类招标站点。虽然不在 xlsx 清单里，但确实是公告的实际载体，
 * 单独列出以便「平台名称」显示成品牌名而不是裸域名。
 */
export const TENDER_AGGREGATORS: TenderPlatform[] = [
  {
    name: '常州市公共资源交易中心',
    url: 'http://ggzy.changzhou.gov.cn/',
    host: 'ggzy.changzhou.gov.cn',
    kind: '招标平台',
  },
  {
    name: '全国公共资源交易平台',
    url: 'http://deal.ggzy.gov.cn/',
    host: 'deal.ggzy.gov.cn',
    kind: '招标平台',
  },
  {
    name: '中国招标与采购网',
    url: 'https://www.bid360.com.cn/',
    host: 'bid360.com.cn',
    kind: '招标平台',
  },
  {
    name: '中国采购与招标网',
    url: 'https://www.chinabidding.com.cn/',
    host: 'chinabidding.com.cn',
    kind: '招标平台',
  },
  { name: '中国电力招标网', url: 'https://www.dlzb.com/', host: 'dlzb.com', kind: '招标平台' },
  { name: '水滴标讯', url: 'https://www.shuidibiao.com/', host: 'shuidibiao.com', kind: '招标平台' },
  {
    name: '销邦招标平台',
    url: 'https://www.xiaobang.com.cn/',
    host: 'xiaobang.com.cn',
    kind: '招标平台',
  },
  { name: '采招网', url: 'https://www.bidcenter.com.cn/', host: 'bidcenter.com.cn', kind: '招标平台' },
  { name: '采招网', url: 'https://www.caizhaowang.com/', host: 'caizhaowang.com', kind: '招标平台' },
  { name: '中国采招网', url: 'https://www.ccpc360.com/', host: 'ccpc360.com', kind: '招标平台' },
  { name: '招标网', url: 'https://www.zhaobiao.cn/', host: 'zhaobiao.cn', kind: '招标平台' },
  { name: '必联网', url: 'https://www.ebnew.com/', host: 'ebnew.com', kind: '招标平台' },
  { name: '乙方宝', url: 'https://www.yfbzb.com/', host: 'yfbzb.com', kind: '招标平台' },
  { name: '比地招标网', url: 'https://www.bidizhaobiao.com/', host: 'bidizhaobiao.com', kind: '招标平台' },
  { name: '标找找', url: 'https://www.biaozhaozhao.com/', host: 'biaozhaozhao.com', kind: '招标平台' },
  { name: '剑鱼标讯', url: 'https://www.jianyu360.cn/', host: 'jianyu360.cn', kind: '招标平台' },
  { name: '中国招标投标公共服务平台', url: 'http://www.cebpubservice.com/', host: 'cebpubservice.com', kind: '招标平台' },
];

/** 房源信息站、新闻门户、行业资讯站：不是招标公告载体，一律不采集 */
export const BLOCKED_HOSTS = [
  'anjuke.com',
  'ke.com',
  'fang.com',
  'loupan.com',
  '58.com',
  'ganji.com',
  'baixing.com',
  'soufun.com',
  'sohu.com',
  'qq.com',
  'yiyouliao.com',
  'ccement.com',
  'zhihu.com',
  'baidu.com',
  'toutiao.com',
  'weixin.qq.com',
  '163.com',
  'ifeng.com',
  'sina.com.cn',
];

function hostMatches(host: string, base: string): boolean {
  return host === base || host.endsWith(`.${base}`);
}

/** 公告地址是否来自被屏蔽的房源/资讯站 */
export function isBlockedSource(url: string): boolean {
  const host = hostOf(url);
  if (!host) {
    return false;
  }
  return BLOCKED_HOSTS.some((blocked) => hostMatches(host, blocked));
}

/**
 * 由公告地址反查平台名称。
 * 命中清单则用清单里的规范名称，否则退回搜索接口给出的站点名，再退回域名。
 */
export function detectPlatform(sourceUrl: string, fallbackName?: string | null): string {
  const host = hostOf(sourceUrl);
  if (host) {
    let best: TenderPlatform | null = null;
    for (const platform of [...TENDER_PLATFORMS, ...TENDER_AGGREGATORS]) {
      if (hostMatches(host, platform.host)) {
        if (!best || platform.host.length > best.host.length) {
          best = platform;
        }
      }
    }
    if (best) {
      return best.name;
    }
  }

  const fallback = (fallbackName ?? '').trim().replace(/(?:官网|网站)$/, '');
  if (fallback.length >= 4) {
    return fallback;
  }
  return host || '未披露';
}

/** 平台入口，用于「平台」列上的跳转 */
export function platformHome(sourceUrl: string): string | null {
  const host = hostOf(sourceUrl);
  if (!host) {
    return null;
  }
  const matched = TENDER_PLATFORMS.find(
    (platform) => host === platform.host || host.endsWith(`.${platform.host}`),
  );
  return matched ? matched.url : null;
}
