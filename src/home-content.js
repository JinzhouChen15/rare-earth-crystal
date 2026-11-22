import { iconHTML } from './exhibit-guide.js';

// A detail page can contain several subjects. Select the passages and figures
// that belong to this face, even when their source page has been reordered.
const focus = {
  定制培养与荣誉: {
    prose: /一人一策/, metrics: /定制方案|科研保障/, notes: /特殊津贴|创新争先奖|青年科技支撑计划/,
  },
  科研队伍与引才: {
    metrics: /科研人员|高层次科技人才/, notes: /项目合作与柔性引才|离岸基地/, trend: true,
  },
  高校联培: { metrics: /工程硕博士|参与联培/, notes: /联培将新增/ },
  协同创新平台: { metrics: /联合申报/, notes: /共建原创技术策源地|深圳创新总部基地/ },
  科研平台与创新企业: {
    metrics: [/^院士工作站$/, /博士后科研工作站/, /省级科技平台/, /国家企业技术中心/, /小巨人/, /单项冠军/],
    relatedPages: true,
  },
  创新激励: { metrics: /./, notes: /./ },
  核心技术攻关: { metrics: /./, notes: /./ },
  生物开采案例: { metrics: /生物开采技术评价|化学试剂/, notes: /工业级试验|生物浸取/ },
  国家标准: { metrics: /技术标准优秀奖/, notes: /国家标准 GB|一等奖/ },
  创新成果落地: { metrics: /./, notes: /./ },
};

const figures = {
  定制培养与荣誉: ['cover', '个性化培养与科研保障', '为顶尖专家制定培养方案，为科技骨干提供“一人一策”科研保障。'],
  高校联培: ['cover', '工程人才联合培养', '集团与重点高校联合培养工程硕博士，落实导师选配、项目支撑和培养保障。'],
  协同创新平台: ['cover', '深圳创新总部基地', '以深圳创新总部为自主创新平台，联动全国科研力量。'],
  科研平台与创新企业: ['cover', '科研平台协作', '科研工作站、省级科技平台和企业技术中心共同支撑科研。'],
  创新激励: ['cover', '科研激励机制', '三项管理办法涉及成果转化、科技奖励和科技型企业分红激励。'],
  核心技术攻关: ['cover', '高端稀土新材料研发', '制备技术覆盖高纯稀土氧化物、稀土金属、合金、磁材、储氢和催化等方向。'],
  生物开采案例: ['evidence', '科技成果评价会', '中国有色金属学会组织评价，专家组由两院院士领衔。', [
    ['评价时间', '2024 年 8 月'],
    ['评价结论', '国际领先'],
  ]],
  国家标准: ['evidence', '技术标准优秀奖一等奖', '获奖项目为《钕铁硼焙烧再生原料》，为钕铁硼二次资源循环利用提供标准依据。', [
    ['标准编号', 'GB/T 45651—2025'],
    ['证书编号', '稀土标证字[2025]001号'],
  ]],
  创新成果落地: ['portrait', '稀土技术应用', '创新成果应用于稀土、生物医药、半导体和新能源等领域。'],
};

const safe = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

function graphicHTML(face) {
  return `<div class="home-visual home-graphic" aria-hidden="true">${iconHTML(face.icon)}</div>`;
}

function trendHTML(story) {
  const points = story?.figures?.slice(-4) ?? [];
  if (points.length < 2) return '';
  const maximum = Math.max(1, ...points.map(point => point.total));
  return `<figure class="home-visual home-trend">
    <figcaption>${safe(story.caption || '科研人员数量')}</figcaption>
    <div class="home-trend-bars" style="--columns:${points.length}">
      ${points.map(point => `<div>
        <strong>${point.total}</strong>
        <span class="home-trend-track" aria-hidden="true"><i style="--level:${100 * point.total / maximum}%"></i></span>
        <span>${point.year}</span>
      </div>`).join('')}
    </div>
    <p class="home-trend-note">统计范围为集团科研人员。</p>
  </figure>`;
}

function photoHTML(face, slide) {
  const [layout, title, caption, details] = Object.hasOwn(figures, face.title)
    ? figures[face.title]
    : ['evidence', slide.title || face.title, ''];
  return `<figure class="home-visual home-photo" data-image-layout="${layout}">
    <div class="home-photo-frame">
      <img src="${safe(slide.image)}" alt="${safe(slide.caption || slide.title || face.title)}" draggable="false">
    </div>
    <figcaption>
      <div class="home-photo-copy">
        <strong>${safe(title)}</strong>
        ${caption ? `<p>${safe(caption)}</p>` : ''}
      </div>
      ${details ? `<dl class="home-photo-details">${details.map(([label, value]) => `<div>
        <dt>${safe(label)}</dt><dd>${safe(value)}</dd>
      </div>`).join('')}</dl>` : ''}
      ${slide.caption ? `<span class="home-photo-source">${safe(slide.caption)}</span>` : ''}
    </figcaption>
  </figure>`;
}

function transitionTopic(previous, current, heading) {
  const style = getComputedStyle(previous);
  const start = { opacity: style.opacity, translate: style.translate };
  previous.getAnimations().forEach(animation => animation.cancel());
  previous.inert = true;
  previous.classList.add('is-outgoing');
  previous.animate([start, { opacity: 0, translate: '0 -42px' }], {
    duration: 260, easing: 'cubic-bezier(.4, 0, .8, 1)', fill: 'forwards',
  }).onfinish = () => previous.remove();
  current.animate([
    { opacity: 0, translate: '0 66px' },
    { opacity: 1, translate: '0 0' },
  ], { duration: 430, delay: 65, easing: 'cubic-bezier(.18, .65, .25, 1)', fill: 'backwards' });
  heading.getAnimations().forEach(animation => animation.cancel());
  heading.animate([
    { opacity: .4, translate: '0 23px' },
    { opacity: 1, translate: '0 0' },
  ], { duration: 385, easing: 'cubic-bezier(.18, .65, .25, 1)' });
}

export function renderHomeContent(host, face, pages, story, onImageError, heading) {
  const [pageId, slideId] = face.target.split('/');
  const page = /^\d+$/.test(pageId) ? pages[Number(pageId) - 1] : pages.find(item => item.id === pageId);
  const slide = page?.slides.find(item => item.id === slideId) ?? page?.slides[0];
  const selection = Object.hasOwn(focus, face.title) ? focus[face.title] : { metrics: /./, notes: /./ };
  const prose = page?.stories.find(item => selection.prose?.test(item.title))?.body;
  const chart = selection.trend ? trendHTML(story) : '';
  const usePhoto = slide?.image && !chart;
  const layout = chart ? 'trend' : usePhoto ? 'photo' : 'graphic';
  const visual = chart || (usePhoto ? photoHTML(face, slide) : graphicHTML(face));

  const pool = selection.relatedPages
    ? [...(page?.highlights ?? []), ...pages.filter(item => item !== page).flatMap(item => item.highlights)]
    : page?.highlights ?? [];
  const metricPatterns = Array.isArray(selection.metrics) ? selection.metrics : [selection.metrics];
  const relevant = metricPatterns.flatMap(pattern => pool.filter(item => pattern?.test(item.note)));
  const compact = value => value.replace(/\s+/g, '');
  const mainFact = face.value && relevant.find(item => compact(item.value + item.unit) === compact(face.value));
  const showFeature = Boolean(face.value && (layout !== 'photo' || (mainFact && relevant.length === 1)));
  const facts = relevant.filter(item => (!showFeature || item !== mainFact) && (!chart || !/科研人员/.test(item.note)));
  const feature = showFeature ? `<div class="home-topic-feature${/^\d/.test(face.value) ? '' : ' home-topic-feature-word'}">
    <strong>${safe(mainFact ? mainFact.value : face.value)}${mainFact?.unit ? `<small>${safe(mainFact.unit)}</small>` : ''}</strong>
    <span>${safe(mainFact?.note || face.summary || face.title)}</span>
  </div>` : '';
  const notes = (page?.stories ?? []).filter(item => selection.notes?.test(item.title));
  const copy = prose || slide?.text || face.summary;

  host.querySelector('.is-outgoing')?.remove();
  const previous = host.firstElementChild;
  const restoreFocus = previous?.contains(document.activeElement);
  host.insertAdjacentHTML('afterbegin', `<div class="home-topic-view" data-layout="${layout}" data-density="${facts.length + notes.length > 2 ? 'full' : 'brief'}">
    ${visual}
    <div class="home-topic-copy" tabindex="0" aria-label="当前二级内容">
      ${feature}
      ${copy && (!showFeature || copy !== (mainFact?.note || face.summary)) ? `<p class="home-topic-lead">${safe(copy)}</p>` : ''}
      ${facts.length ? `<div class="home-topic-facts" data-count="${facts.length}">${facts.map(item => `<div>
        <strong>${safe(item.value)}${item.unit ? `<small>${safe(item.unit)}</small>` : ''}</strong>
        <span>${safe(item.note)}</span>
      </div>`).join('')}</div>` : ''}
      ${notes.length ? `<ul class="home-topic-notes">${notes.map(item => `<li>
        ${item.body && item.body !== copy
          ? `<details><summary>${safe(item.title)}</summary><p>${safe(item.body)}</p></details>`
          : `<span>${safe(item.title)}</span>`}
      </li>`).join('')}</ul>` : ''}
    </div>
  </div>`);
  const current = host.firstElementChild;
  if (previous) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || typeof current.animate !== 'function') {
      previous.remove();
    } else transitionTopic(previous, current, heading);
    if (restoreFocus) current.querySelector('.home-topic-copy').focus({ preventScroll: true });
  }
  const image = current.querySelector('img');
  if (!image) return;
  const frame = image.closest('.home-photo-frame');
  if (slide.rotation) {
    frame.classList.add('is-rotated');
    image.style.setProperty('--photo-turn', `${slide.rotation}deg`);
  }
  function fitPhoto() {
    const ratio = slide.rotation
      ? image.naturalHeight / image.naturalWidth
      : image.naturalWidth / image.naturalHeight;
    if (Number.isFinite(ratio) && ratio > 0) frame.style.setProperty('--media-ratio', String(ratio));
  }
  image.addEventListener('load', fitPhoto, { once: true });
  if (image.complete && image.naturalWidth) fitPhoto();
  image.addEventListener('error', () => {
    onImageError(slide.image);
    if (!image.isConnected || current.inert) return;
    image.closest('figure').outerHTML = graphicHTML(face);
    current.dataset.layout = 'graphic';
  });
}
