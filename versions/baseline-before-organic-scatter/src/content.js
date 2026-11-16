// Exhibition copy, curated from 多媒体文字内容.docx (创新驱动).
// Every figure and name below comes from that document or the images embedded in it.
// Each string is { zh, en }; zh is the default language.
//
// A theme has three key figures (shown large on the home screen) and a few short pages.
// A page is what a visitor reads at eye level in one look; `zoom` enlarges a sparse page.

const t = (zh, en) => ({ zh, en });

export const SITE = {
  brand: t('中国稀土集团', 'CHINA RARE EARTH GROUP'),
  title: t('创新驱动', 'INNOVATION-DRIVEN'),
  subtitle: t('INNOVATION-DRIVEN', '创新驱动'),
  hint: t('轻触魔方，或选择主题', 'Tap the cube or choose a topic'),
  back: t('返回首页', 'Home'),
  foot: t('CHINA RARE EARTH GROUP · INNOVATION-DRIVEN', '中国稀土集团 · 创新驱动'),
};

export const THEMES = [
  /* ------------------------------------------------------------ 01 */
  {
    id: 'talent',
    title: t('人才团队', 'Talent & Teams'),
    cube: t('人才团队', 'TALENT'),
    tagline: t('为核心科技人才搭建成长“快车道”', 'A fast track for core science and technology talent'),
    stats: [
      { v: '253', u: t('人', ''), l: t('科研人员 · 2025', 'R&D staff · 2025') },
      { v: '202', u: t('名', ''), l: t('联培工程硕博士', 'Joint engineering postgraduates') },
      { v: '3', u: t('个', ''), l: t('院士团队', 'Academician teams') },
    ],
    pages: [
      {
        label: t('关键数字', 'Key Figures'), zoom: 1.5,
        sections: [
          {
            type: 'stats', cols: 3,
            items: [
              { v: '253', u: t('人', ''), l: t('科研人员 · 2025', 'R&D staff · 2025'), n: t('2024年：240人', '2024: 240') },
              { v: '3', u: t('个', ''), l: t('院士团队', 'Academician teams') },
              { v: '2', u: t('个', ''), l: t('国家杰青团队', 'Distinguished Young Scholar teams') },
              { v: '13', u: t('名', ''), l: t('高层次科技人才', 'High-level sci-tech talents') },
              { v: '202', u: t('名', ''), l: t('联培工程硕博士', 'Joint engineering postgraduates') },
              { v: '3', u: t('处', ''), l: t('人才离岸基地', 'Offshore talent bases') },
            ],
          },
        ],
      },
      {
        label: t('四项举措', 'Four Initiatives'), zoom: 1.2,
        sections: [
          {
            type: 'cards', cols: 2,
            items: [
              {
                k: t('育才', 'CULTIVATE'),
                t: t('“一人一策”', 'One person, one plan'),
                d: t('2 名顶尖专家享受定制化培养方案和支持政策，7 名科技骨干配套“一人一策”科研保障。',
                  'Tailored development plans and support policies for 2 top experts; individual research support for 7 key researchers.'),
              },
              {
                k: t('引才', 'ATTRACT'),
                t: t('项目合作 + 柔性引才', 'Project partnership + flexible recruitment'),
                d: t('在北京、深圳、长沙设立人才离岸基地，为“高精尖缺”人才开辟引进绿色通道。',
                  'Offshore talent bases in Beijing, Shenzhen and Changsha open a green channel for top-end, urgently needed talent.'),
              },
              {
                k: t('联培', 'CO-TRAIN'),
                t: t('携手 8 所重点高校', 'With 8 leading universities'),
                d: t('截至 2026 年 6 月，联合中国科学技术大学等高校培养工程硕博士；后续新增清华大学、重庆大学、南昌大学、内蒙古科技大学。',
                  'As of June 2026, with USTC and others; Tsinghua University, Chongqing University, Nanchang University and Inner Mongolia University of Science and Technology are joining next.'),
              },
              {
                k: t('荣誉', 'HONORS'),
                t: t('国家级人才荣誉', 'National recognition'),
                list: [
                  t('国务院政府特殊津贴人选 1 名', '1 State Council Special Government Allowance expert'),
                  t('第四届全国创新争先奖先进个人 1 名', '1 Outstanding Individual, 4th National Innovation Award'),
                  t('第八届全国有色金属优秀青年科技支撑计划 1 名', '1 in the 8th National Nonferrous Metals Outstanding Young Scientist Program'),
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  /* ------------------------------------------------------------ 02 */
  {
    id: 'platform',
    title: t('平台建设', 'Innovation Platforms'),
    cube: t('平台建设', 'PLATFORMS'),
    tagline: t('一个中心 · 全国一盘棋', 'One center, one nationwide game plan'),
    stats: [
      { v: '30+', u: t('家', ''), l: t('单位联合申报共建', 'Partners in the joint bid') },
      { v: '15', u: t('个', ''), l: t('省级科技平台', 'Provincial sci-tech platforms') },
      { v: '7', u: t('家', ''), l: t('国家专精特新“小巨人”', 'National “Little Giant” firms') },
    ],
    pages: [
      {
        label: t('平台布局', 'Platform Network'), zoom: 1.15,
        sections: [
          {
            type: 'feature',
            v: '30+', u: t('家单位', 'partners'),
            t: t('稀土国家技术创新中心', 'National Rare Earth Technology Innovation Center'),
            d: t('联合 30 余家单位申报共建，推进协同创新平台建设。', 'A joint bid with more than 30 organizations to build a collaborative innovation platform.'),
          },
          {
            type: 'stats', cols: 3,
            items: [
              { v: '2', u: t('个', ''), l: t('院士工作站', 'Academician workstations') },
              { v: '2', u: t('个', ''), l: t('博士后科研工作站', 'Postdoctoral research stations') },
              { v: '15', u: t('个', ''), l: t('省级科技平台', 'Provincial sci-tech platforms') },
              { v: '1', u: t('个', ''), l: t('国家企业技术中心', 'National Enterprise Technology Center') },
              { v: '7', u: t('家', ''), l: t('国家专精特新“小巨人”企业', 'National “Little Giant” enterprises') },
              { v: '1', u: t('家', ''), l: t('制造业单项冠军企业', 'Manufacturing single-champion enterprise') },
            ],
          },
        ],
      },
      {
        label: t('创新总部', 'Innovation HQ'),
        sections: [
          {
            type: 'photo', src: 'assets/photos/shenzhen-hq.png', h: 840, pos: '50% 42%',
            cap: t('自主创新平台 —— 深圳创新总部基地', 'Shenzhen Innovation Headquarters Base'),
          },
          {
            type: 'cards', cols: 1,
            items: [
              {
                k: t('策源', 'ORIGIN'),
                t: t('原创技术策源地', 'A source of original technology'),
                d: t('接收中国有研所属有研稀土的股份，并与其共建原创技术策源地。',
                  'The Group took over the shares of GRIREM held by China GRINM and is co-building a source of original technology with it.'),
              },
            ],
          },
        ],
      },
    ],
  },

  /* ------------------------------------------------------------ 03 */
  {
    id: 'system',
    title: t('创新体系', 'Innovation System'),
    cube: t('创新体系', 'SYSTEM'),
    tagline: t('制度上授权赋能 · 机制上减负增富', 'Empowered by policy, rewarded by mechanism'),
    stats: [
      { v: t('低成本', 'Low cost'), l: t('独家专利技术', 'Proprietary patents') },
      { v: t('低能耗', 'Low energy'), l: t('开采 · 冶炼分离', 'Mining · separation') },
      { v: t('低排放', 'Low emission'), l: t('回收利用', 'Recycling') },
      { v: t('高收率', 'High yield'), l: t('部分达国际一流', 'Partly world-class') },
    ],
    pages: [
      {
        label: t('创新激励', 'Incentives'), zoom: 1.45,
        sections: [
          { type: 'heading', t: t('创新激励', 'Incentives'), s: t('调动科技人员的积极性、主动性和创造性', 'Unlocking the initiative and creativity of researchers') },
          {
            type: 'cards', cols: 3,
            items: [
              { k: t('制定', 'NEW'), t: t('科技成果转化管理暂行办法', 'Interim Measures for Technology Commercialization'), d: t('规范成果转化', 'Standardizes commercialization') },
              { k: t('修订', 'REVISED'), t: t('科技成果奖励管理办法', 'Measures for Sci-Tech Achievement Awards'), d: t('规范科技奖励', 'Standardizes awards') },
              { k: t('修订', 'REVISED'), t: t('科技型企业分红激励暂行管理办法', 'Interim Measures for Dividend Incentives in Tech Enterprises'), d: t('机制上减负增富', 'Lighter burdens, greater rewards') },
            ],
          },
        ],
      },
      {
        label: t('技术攻关', 'Core Technology'), zoom: 1.3,
        sections: [
          { type: 'heading', t: t('核心技术攻关', 'Core Technology'), s: t('加快高端稀土新材料技术攻关，突破关键材料“卡脖子”难题', 'Accelerating high-end rare-earth materials and breaking bottlenecks in key materials') },
          { type: 'flow', items: [t('开采', 'Mining'), t('冶炼分离', 'Smelting & Separation'), t('回收利用', 'Recycling')] },
          {
            type: 'stats', cols: 4, words: true,
            items: [
              { v: t('低成本', 'Low cost'), l: t('', '') },
              { v: t('低能耗', 'Low energy'), l: t('', '') },
              { v: t('低排放', 'Low emission'), l: t('', '') },
              { v: t('高收率', 'High yield'), l: t('', '') },
            ],
            cap: t('掌握一批独家专利技术，部分达到国际一流水平', 'A portfolio of proprietary patented technologies, some at a world-class level'),
          },
          {
            type: 'chips', label: t('新材料制备技术不断成熟', 'Maturing preparation technologies for new materials'),
            items: [t('高纯稀土氧化物', 'High-purity oxides'), t('稀土金属', 'Rare-earth metals'), t('合金', 'Alloys'), t('磁材', 'Magnets'), t('储氢', 'Hydrogen storage'), t('催化', 'Catalysts')],
          },
        ],
      },
    ],
  },

  /* ------------------------------------------------------------ 04 */
  {
    id: 'biomining',
    title: t('生物开采', 'Bio-Mining'),
    cube: t('以菌提稀', 'BIO-MINING'),
    tagline: t('“以菌提稀”新范式 · 国际领先', 'Microbes that mine rare earths — internationally leading'),
    stats: [
      { v: t('国际领先', 'World-leading'), l: t('科技成果评价结论', 'Appraisal conclusion') },
      { v: '10', u: t('位', ''), l: t('两院院士领衔专家组', 'Academicians led the panel') },
      { v: t('万吨级', '10,000 t+'), l: t('每年减少化学试剂', 'Chemical reagents saved yearly') },
    ],
    pages: [
      {
        label: t('技术突破', 'Breakthrough'),
        sections: [
          {
            type: 'lead',
            k: t('案例 · 2024 年 8 月', 'CASE · AUGUST 2024'),
            t: t('离子型稀土矿生物开采关键技术', 'Key Technology for Bio-Mining of Ion-Adsorption Rare-Earth Ores'),
            d: t('通过中国有色金属学会科技成果评价，10 位两院院士领衔的专家组认定其达到国际领先水平。',
              'Appraised by The Nonferrous Metals Society of China: a panel led by 10 academicians rated it internationally leading.'),
          },
          {
            type: 'cards', cols: 2,
            items: [
              { k: t('首次', 'A FIRST'), t: t('生物技术走进稀土开采', 'Biotechnology enters rare-earth mining'), d: t('攻克离子型稀土矿绿色高效回收的世界级难题。', 'Solving a world-class challenge: green, efficient recovery from ion-adsorption ores.') },
              { k: t('零扰动', 'ZERO DISTURBANCE'), t: t('生态零扰动 · 资源全利用', 'No ecological disturbance, full resource use'), d: t('成功完成工业级试验。', 'Industrial-scale trials completed successfully.') },
              { k: t('万吨级', '10,000 t+'), t: t('每年减少万吨级化学试剂', 'Tens of thousands of tonnes of reagents saved a year'), d: t('以生物浸取替代传统化学工艺。', 'Bio-leaching replaces the conventional chemical process.') },
              { k: t('低碳循环', 'LOW-CARBON'), t: t('“以菌提稀”新范式', 'A new paradigm'), d: t('推动我国稀土资源开发向低碳循环跃升。', 'Moving rare-earth resource development toward a low-carbon, circular model.') },
            ],
          },
        ],
      },
      {
        label: t('评价现场', 'Appraisal Meeting'),
        sections: [
          {
            type: 'photo', src: 'assets/photos/bio-mining-review.png', h: 1180, pos: '50% 30%',
            cap: t('“离子型稀土矿生物开采关键技术”项目科技成果评价会', 'Scientific appraisal meeting for the bio-mining project'),
          },
        ],
      },
    ],
  },

  /* ------------------------------------------------------------ 05 */
  {
    id: 'standard',
    title: t('国家标准', 'National Standard'),
    cube: t('国家标准', 'STANDARD'),
    tagline: t('牵头制定《钕铁硼焙烧再生原料》国家标准', 'Leading the national standard for roasted recycled NdFeB raw materials'),
    stats: [
      { v: 'GB/T 45651—2025', wide: true, l: t('《钕铁硼焙烧再生原料》', 'Roasted Recycled NdFeB Raw Materials') },
      { v: t('一等奖', '1st Prize'), l: t('技术标准优秀奖', 'Technical Standard Excellence Award') },
    ],
    pages: [
      {
        label: t('标准要点', 'The Standard'), zoom: 1.2,
        sections: [
          {
            type: 'feature', code: true,
            v: 'GB/T 45651—2025',
            t: t('《钕铁硼焙烧再生原料》', 'Roasted Recycled NdFeB Raw Materials'),
            d: t('中国稀土集团牵头研制发布，为维护国家资源安全、促进产业可持续发展奠定坚实基础。',
              'Developed and released under the Group’s leadership — a foundation for national resource security and sustainable industry growth.'),
          },
          {
            type: 'cards', cols: 3,
            items: [
              { k: t('背景', 'WHY'), t: t('二次资源是供应链的关键一环', 'Secondary resources are vital to supply'), d: t('我国稀土二次资源供应缺口持续扩大，综合利用企业面临原料短缺。', 'China’s supply gap in secondary rare-earth resources keeps widening; recyclers face raw-material shortages.') },
              { k: t('困境', 'DILEMMA'), t: t('合规风险 · 产业外流', 'Compliance risk and offshoring'), d: t('不规范进口带来合规风险，并倒逼产业向海外转移。', 'Non-standard imports create compliance risks and push the industry overseas.') },
              { k: t('破题', 'ANSWER'), t: t('以标准引领循环利用', 'A standard to lead recycling'), d: t('借鉴再生铜铝、再生钢铁标准体系的成功经验。', 'Drawing on the proven standard systems for recycled copper, aluminium and steel.') },
            ],
          },
        ],
      },
      {
        label: t('荣誉证书', 'Award'),
        sections: [
          {
            type: 'row',
            items: [
              {
                type: 'photo', grow: 1, src: 'assets/photos/standard-award.jpg', h: 1160, fit: 'contain',
                cap: t('全国稀土标准化技术委员会 · 技术标准优秀奖证书', 'Certificate of the Technical Standard Excellence Award, National Technical Committee on Rare Earth Standardization'),
              },
              {
                type: 'cards', cols: 1, grow: 1.05, center: true,
                items: [
                  { k: t('奖项', 'AWARD'), t: t('技术标准优秀奖 · 一等奖', 'Technical Standard Excellence Award — First Prize'), d: t('全国稀土标准化技术委员会颁发。', 'Presented by the National Technical Committee on Rare Earth Standardization.') },
                  { k: t('获奖项目', 'PROJECT'), t: t('钕铁硼焙烧再生原料', 'Roasted Recycled NdFeB Raw Materials'), d: t('证书号：稀土标证字[2025]001号', 'Certificate No. 稀土标证字[2025]001号') },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  /* ------------------------------------------------------------ 06 */
  {
    id: 'results',
    title: t('成果落地', 'From Lab to Industry'),
    cube: t('成果落地', 'RESULTS'),
    tagline: t('布局“国产替代”，把科技创新成果转化为生产力', 'Turning innovation into productivity through domestic substitution'),
    stats: [
      { v: '4', u: t('大', ''), l: t('重点应用领域', 'Key application fields') },
      { v: '2000', u: t('吨/年', 't/yr'), l: t('铈锆复合氧化物产能', 'Ce-Zr composite oxide capacity') },
      { v: 'PET-CT', l: t('核心材料打破国外垄断', 'Core material: monopoly broken') },
    ],
    pages: [
      {
        label: t('稀土领域', 'Rare Earths'),
        sections: [
          {
            type: 'lead',
            k: t('创新成果落地', 'INNOVATION AT WORK'),
            t: t('开辟新赛道 · 培育新动能 · 塑造新优势', 'New tracks, new momentum, new advantages'),
            d: t('聚焦新能源、新材料、电子信息、低空经济、生物医药等重点领域，布局一批“国产替代”项目。',
              'Focused on new energy, new materials, electronic information, the low-altitude economy and biomedicine, with a portfolio of domestic-substitution projects.'),
          },
          {
            type: 'cards', cols: 2,
            items: [
              { k: t('稀土 · 催化', 'RARE EARTHS · CATALYSIS'), t: t('稀土催化脱硫剂', 'Desulfurization catalyst'), d: t('实现水泥生产过程自脱硫，已通过工业化试验。', 'Self-desulfurizing cement production; industrial trials passed.') },
              { k: t('稀土 · 催化', 'RARE EARTHS · CATALYSIS'), t: t('铈锆复合氧化物', 'Ce-Zr composite oxides'), d: t('提升汽车尾气转化效率，达到 2000 吨/年生产能力，有望实现进口替代。', 'Cleaner vehicle exhaust; 2,000 t/yr capacity, set to replace imports.') },
              { k: t('稀土 · 开采', 'RARE EARTHS · MINING'), t: t('离子型稀土矿生物开采', 'Bio-mining of ion-adsorption ores'), d: t('首创技术并完成工业试验，环保、技术与经济指标优异。', 'A world first with industrial trials completed; strong environmental, technical and economic results.') },
              { k: t('稀土 · 开采', 'RARE EARTHS · MINING'), t: t('“微负压引流”技术', '“Micro-negative-pressure drainage”'), d: t('配套注收液工程智能化装备，构建完备的矿山开采工艺及装备体系。', 'With intelligent leaching equipment, forming a complete mining process and equipment system.') },
            ],
          },
        ],
      },
      {
        label: t('跨界应用', 'Beyond Rare Earths'), zoom: 1.5,
        sections: [
          {
            type: 'cards', cols: 3,
            items: [
              { k: t('生物医药', 'BIOMEDICINE'), t: t('LYSO 闪烁晶体', 'LYSO scintillation crystals'), d: t('大面积、高性能硅酸钇镥晶体，高端核医学影像设备 PET-CT 的核心探测器材料，打破国外垄断。', 'Large, high-performance crystals — the core detector material of PET-CT scanners — breaking a foreign monopoly.') },
              { k: t('半导体', 'SEMICONDUCTORS'), t: t('刻蚀机用稀土粉体', 'Powders for etching tools'), d: t('完成中试；开发氟化钇粉体材料，促进半导体产业链自主可控。', 'Pilot production completed; yttrium fluoride powders support a self-reliant chip supply chain.') },
              { k: t('新能源', 'NEW ENERGY'), t: t('高一致性烧结钕铁硼', 'High-consistency sintered NdFeB'), d: t('实现成烧工艺环节的全自动化智能生产。', 'Fully automated, intelligent production of the forming and sintering steps.') },
            ],
          },
        ],
      },
    ],
  },
];
