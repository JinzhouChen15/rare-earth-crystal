import { THEMES } from './content.js';

// Theme-level editorial views; keep the customer's supplied facts together.
// The cube's six browsing faces are deliberately independent of these pages.
const [talent,platform,system,bio,standard,results]=THEMES;
const heading=(t,s)=>({type:'heading',t,s});
const row=(...items)=>({type:'row',items});
const photo=(source,h,grow=1)=>({...source,h,grow});
const page=(label,layout,sections)=>({label,layout,sections});
const talentCards=talent.pages[1].sections[0];
const talentInitiatives={...talentCards,items:talentCards.items.map((item,i)=>i===1?{...item,d:{zh:item.d.zh+'通过项目合作与柔性引才，引进博士后团队 1 个。'}}:item)};

export const DETAIL_PAGES = [
  [page('人才结构 · 培育机制','talent',[
    talent.pages[0].sections[0],
    heading('人才培育与引进','培养、引进、联培、激励协同推进'),
    talentInitiatives,
  ])],
  [page('协同创新 · 全国布局','platform',[
    ...platform.pages[0].sections,
    row(photo(platform.pages[1].sections[0],480,1.15),{...platform.pages[1].sections[1],grow:1,center:true}),
  ])],
  [page('制度保障 · 核心技术','system',[
    ...system.pages[0].sections,
    ...system.pages[1].sections,
  ])],
  [page('技术突破 · 工业应用 · 成果评价','biomining',[
    bio.pages[0].sections[0],
    row({...photo(bio.pages[1].sections[0],430,1.55),fit:'contain',pos:'50% 50%'},{type:'stats',cols:1,grow:.8,items:bio.stats}),
    bio.pages[0].sections[1],
  ])],
  [page('标准研制 · 循环利用 · 行业荣誉','standard',[
    ...standard.pages[0].sections,
    row(photo(standard.pages[1].sections[0].items[0],550,1.05),{...standard.pages[1].sections[0].items[1],grow:1,center:true}),
  ])],
  [
    page('稀土领域 · 产业化成果','results',[
      {type:'stats',cols:3,items:results.stats},
      ...results.pages[0].sections,
    ]),
    page('跨界应用 · 国产替代','applications',[
      heading('材料创新，拓展应用边界','生物医药 · 半导体 · 新能源'),
      {...results.pages[1].sections[0],cols:1},
    ]),
  ],
];
