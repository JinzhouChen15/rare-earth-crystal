function quantity(source, unit, label) {
  const text = String(source ?? '');
  const match = text.match(/^\s*(\d+(?:\.\d+)?)\s*(余|多|\+)?/);
  if (!match) return null;
  const suffix = unit || text.slice(match[0].length).trim();
  if (!suffix || /^\d/.test(suffix)) return null;
  return { value: match[1] + (match[2] ? '+' : ''), unit: suffix, label };
}

const fact = (pattern, label) => data => {
  const item = data.facts.find(item => pattern.test(item.note));
  return quantity(item?.value, item?.unit, label);
};
const passage = (pattern, unit, label) => data => quantity(data.text.match(pattern)?.[1], unit, label);
const members = (pattern, unit, label) => data => {
  const list = data.text.match(pattern)?.[1];
  return list ? quantity(list.split(/、|和/).length, unit, label) : null;
};
const count = (pattern, unit, label) => data =>
  quantity(data.facts.filter(item => pattern.test(item.value)).length || null, unit, label);

const profiles = {
  定制培养与荣誉: ['team', fact(/定制方案/, '顶尖专家'), fact(/配套科研保障/, '科技骨干')],
  科研队伍与引才: ['network', fact(/2025 年科研人员/, '科研人员'), fact(/高层次科技人才/, '高层次人才')],
  高校联培: ['building', fact(/工程硕博士/, '工程硕博士'), fact(/参与联培/, '联培高校')],
  协同创新平台: ['origin', fact(/联合申报共建/, '申报单位')],
  科研工作站与平台: ['tower', fact(/省级科技平台/, '省级平台'), fact(/^院士工作站$/, '院士站')],
  创新企业: ['building', fact(/小巨人/, '小巨人'), fact(/单项冠军/, '单项冠军')],
  创新激励: ['certificate', count(/成果转化|科技奖励|分红激励/, '项', '管理办法')],
  核心技术攻关: ['layers', count(/低成本|低能耗|低排放|高收率/, '项', '技术特点'), members(/在(开采[^，。]+)等环节/, '个', '攻关环节')],
  生物开采案例: ['certificate', passage(/由\s*(\d+)\s*位两院院士/, '位', '领衔院士'), passage(/(\d{4}) 年 8 月 · 生物开采技术评价/, '年', '成果评价')],
  国家标准: ['medal', passage(/GB\/T\s*\d+\s*[—-](\d{4})/, '年', '标准发布'), count(/^一等奖$/, '项', '一等奖')],
  创新成果落地: ['chip', members(/落地到([^。]+)等领域/, '类', '应用领域')],
};

export function faceMarks(face, pages) {
  const facts = pages.flatMap(page => page.highlights);
  const stories = pages.flatMap(page => page.stories);
  const slides = pages.flatMap(page => page.slides);
  const data = {
    facts,
    stories,
    text: [
      ...facts.map(item => item.note),
      ...stories.map(item => item.title + '\n' + item.body),
      ...slides.map(item => item.text),
    ].join('\n'),
  };
  const profile = Object.hasOwn(profiles, face.title) ? profiles[face.title] : null;
  const [secondIcon, primary, secondary] = profile ?? [];
  const first = primary?.(data) ?? quantity(face.value, '', face.title);
  const marks = [{ icon: face.icon, ...first }];
  if (secondIcon) marks.push({ icon: secondIcon, ...secondary?.(data) });
  return marks;
}
