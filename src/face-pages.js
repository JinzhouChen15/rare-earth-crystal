import { THEMES } from './content.js';

// Six physical faces per theme. Detail sections reuse the supplied client content.
const card = (x) => ({ type: 'lead', k: x.k, t: x.t, d: x.d || x.list?.map(v => v.zh).join('；') });
const group = (items) => ({ type: 'stats', cols: Math.min(3, items.length), items });
const face = (title, summary, metric, label, sections) => ({ title, summary, metric, label, sections });
const t = THEMES[0], p = THEMES[1], s = THEMES[2], b = THEMES[3], n = THEMES[4], r = THEMES[5];
const talentCards = t.pages[1].sections[0].items;
const bioCards = b.pages[0].sections[1].items;
const standardCards = n.pages[0].sections[1].items;
const resultsCards = r.pages[0].sections[1].items;
const crossCards = r.pages[1].sections[0].items;

export const FACE_PAGES = [
  [
    face('人才团队','为核心科技人才搭建成长“快车道”','253','科研人员 · 2025',t.pages[0].sections),
    face('定制培养','支持顶尖专家，保障科技骨干','一人一策','成长保障',[card(talentCards[0])]),
    face('柔性引才','项目合作与更加开放的引才政策','13','高层次科技人才',[{type:'lead',k:'引才',t:'项目合作 + 柔性引才',d:'通过项目合作与柔性引才，引进院士团队 3 个、国家杰青团队 2 个、博士后团队 1 个，以及 13 名高层次科技人才。'},group(t.pages[0].sections[0].items.slice(1,4))]),
    face('高校联培','携手重点高校，储备高质量人才','202','联培工程硕博士',[card(talentCards[2]),group([t.stats[1]])]),
    face('人才荣誉','激发科研人员的创新积极性','国家级','人才荣誉',[card(talentCards[3])]),
    face('离岸基地','北京 · 深圳 · 长沙','3','人才离岸基地',[{type:'lead',k:'人才基地',t:'北京 · 深圳 · 长沙',d:'在三地设立人才离岸基地，开辟“高精尖缺”人才引进绿色通道，提升引才的开放度和针对性。'},group([t.pages[0].sections[0].items[5]])]),
  ],
  [
    face('平台建设','一个中心 · 全国一盘棋','30+','联合申报单位',[p.pages[0].sections[0]]),
    face('科研工作站','院士与博士后科研力量协同','2 + 2','院士 / 博士后工作站',[group(p.pages[0].sections[1].items.slice(0,2))]),
    face('科技平台','构建多层次协同创新体系','15','省级科技平台',[group(p.pages[0].sections[1].items.slice(2,4))]),
    face('创新企业','培育专精特新企业与单项冠军','7','国家“小巨人”企业',[group(p.pages[0].sections[1].items.slice(4))]),
    face('创新总部','自主创新平台 · 深圳创新总部基地','深圳','创新总部基地',[p.pages[1].sections[0]]),
    face('技术策源','与有研稀土共建原创技术策源地','原创','技术策源地',[card(p.pages[1].sections[1].items[0])]),
  ],
  [
    face('创新体系','制度上授权赋能 · 机制上减负增富','赋能','创新机制',s.pages[0].sections),
    face('成果转化','规范成果转化，激发创新活力','转化','制度保障',[card(s.pages[0].sections[1].items[0])]),
    face('科技奖励','调动科技人员的积极性与创造性','激励','科研人才',[card(s.pages[0].sections[1].items[1]),card(s.pages[0].sections[1].items[2])]),
    face('核心攻关','突破高端稀土新材料关键技术','攻关','关键材料',[s.pages[1].sections[0],s.pages[1].sections[1]]),
    face('专利技术','低成本 · 低能耗 · 低排放 · 高收率','专利','技术积累',[s.pages[1].sections[2]]),
    face('新材料','推动产业向高端化、精细化延伸','材料','制备技术',[s.pages[1].sections[0],s.pages[1].sections[3]]),
  ],
  [
    face('生物开采','离子型稀土矿生物开采关键技术','国际领先','科技成果评价',[b.pages[0].sections[0]]),
    face('生物技术','首次将生物技术应用于稀土开采','首次','技术应用',[card(bioCards[0])]),
    face('工业试验','成功完成工业级试验','零扰动','生态保护',[card(bioCards[1])]),
    face('绿色浸取','生物浸取替代传统化学工艺','万吨级','年减少化学试剂',[card(bioCards[2])]),
    face('低碳循环','构建“以菌提稀”新范式','以菌提稀','低碳循环',[card(bioCards[3])]),
    face('成果评价','两院院士领衔专家组认定','10','两院院士',b.pages[1].sections),
  ],
  [
    face('国家标准','牵头制定《钕铁硼焙烧再生原料》','国家标准','循环利用',[n.pages[0].sections[0]]),
    face('二次资源','稀土供应链的关键组成部分','资源','供应保障',[card(standardCards[0])]),
    face('产业挑战','应对原料短缺与不规范进口','安全','产业链韧性',[card(standardCards[1])]),
    face('标准引领','借鉴再生铜铝、再生钢铁标准体系','标准','循环利用',[card(standardCards[2])]),
    face('资源安全','维护国家资源安全，促进可持续发展','可持续','产业发展',[n.pages[0].sections[0],card(standardCards[2])]),
    face('标准荣誉','全国稀土标准化技术委员会','一等奖','技术标准优秀奖',n.pages[1].sections),
  ],
  [
    face('成果落地','布局国产替代，转化创新成果','转化','创新成果',[r.pages[0].sections[0]]),
    face('稀土催化','稀土催化脱硫剂与铈锆复合氧化物','2000','吨 / 年产能',[card(resultsCards[0]),card(resultsCards[1])]),
    face('绿色开采','生物开采与微负压引流技术','绿色','矿山技术',[card(resultsCards[2]),card(resultsCards[3])]),
    face('生物医药','高端核医学影像设备的核心材料','晶体','探测器材料',[card(crossCards[0])]),
    face('半导体','刻蚀机用稀土粉体完成中试','中试','稀土粉体',[card(crossCards[1])]),
    face('新能源','高一致性烧结钕铁硼','智能','自动化生产',[card(crossCards[2])]),
  ],
];
