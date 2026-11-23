import { iconHTML, iconPath } from './exhibit-guide.js';

const HEADLINE_INTERVAL = 7000;

const safe = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

function graphicHTML(icon) {
  return `<div class="home-visual home-graphic" aria-hidden="true">${iconHTML(icon)}</div>`;
}

function trendHTML(story) {
  const points = story?.figures?.slice(-4) ?? [];
  if (points.length < 2) return '';
  const maximum = Math.max(1, ...points.map(point => point.total));
  return `<figure class="home-visual home-trend" role="img" aria-label="${safe(story.caption || '科研人员数量')}">
    <div class="home-trend-bars" style="--columns:${points.length}">
      ${points.map(point => `<div>
        <strong>${point.total}</strong>
        <span class="home-trend-track" aria-hidden="true"><i style="--level:${100 * point.total / maximum}%"></i></span>
        <span>${point.year}</span>
      </div>`).join('')}
    </div>
  </figure>`;
}

function photoHTML(slide, title) {
  const keepEntireImage = Boolean(slide.rotation) || slide.id === 'biomining';
  const rotation = slide.rotation ? ` style="--photo-turn:${slide.rotation}deg"` : '';
  return `<figure class="home-visual home-photo${keepEntireImage ? ' is-evidence' : ''}">
    <div class="home-photo-frame${slide.rotation ? ' is-rotated' : ''}"${rotation}>
      ${keepEntireImage ? `<img class="home-photo-fill" src="${safe(slide.image)}" alt="" aria-hidden="true" draggable="false">` : ''}
      <img class="home-photo-main" src="${safe(slide.image)}" alt="${safe(slide.caption || title)}" draggable="false">
    </div>
  </figure>`;
}

function findChapter(pages, key) {
  return /^\d+$/.test(key) ? pages[Number(key) - 1] : pages.find(item => item.id === key);
}

function headlinesFor(face, pages, featured) {
  if (featured?.length) return featured;
  const [pageId, slideId] = face.target.split('/');
  const page = findChapter(pages, pageId);
  const slide = page?.slides.find(item => item.id === slideId) ?? page?.slides[0];
  return [
    { title: slide?.title || face.title, summary: face.summary || slide?.text || '', slide },
    ...(page?.stories ?? []).filter(item => item.body).slice(0, 2).map(item => ({ title: item.title, summary: item.body })),
  ];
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

export function renderHomeContent(host, face, pages, home, onImageError, heading) {
  const items = headlinesFor(face, pages, home.headlines?.[face.title]).map(item => {
    const [chapterId, slideId] = (item.imageTarget || '').split('/');
    const slide = item.slide ?? findChapter(pages, chapterId)?.slides.find(slide => slide.id === slideId);
    const icon = item.icon && iconPath(item.icon) ? item.icon : face.icon;
    const chart = item.imageTarget === 'people/staff' ? trendHTML(home.story) : '';
    return { ...item, icon, slide, chart };
  });

  host.querySelector('.is-outgoing')?.remove();
  const previous = host.firstElementChild;
  const restoreFocus = previous?.contains(document.activeElement);
  host.insertAdjacentHTML('afterbegin', `<div class="home-topic-view">
    <div class="home-feature-media"></div>
    <div class="home-topic-copy">
      <div class="home-feature-story"></div>
      ${items.length > 1 ? `<ul class="home-topic-notes" aria-label="精选资讯">${items.map(({ title }, index) =>
        `<li><button type="button" data-news-index="${index}"><span>${safe(title)}</span></button></li>`).join('')}</ul>` : ''}
    </div>
  </div>`);

  const current = host.firstElementChild;
  const media = current.querySelector('.home-feature-media');
  const story = current.querySelector('.home-feature-story');
  const buttons = [...current.querySelectorAll('[data-news-index]')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0;
  let timer;

  function show(index, animate = false) {
    active = index;
    const item = items[index];
    media.innerHTML = item.chart || (item.slide?.image ? photoHTML(item.slide, item.title) : graphicHTML(item.icon));
    story.innerHTML = `<h3 class="home-feature-heading">${safe(item.title)}</h3>
      ${item.summary ? `<p class="home-topic-lead">${safe(item.summary)}</p>` : ''}`;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));

    const image = media.querySelector('.home-photo-main');
    image?.addEventListener('error', () => {
      onImageError(item.slide.image);
      if (image.isConnected && !current.inert) media.innerHTML = graphicHTML(item.icon);
    }, { once: true });

    if (animate && !reducedMotion.matches) {
      for (const element of [media, story]) {
        element.getAnimations().forEach(animation => animation.cancel());
        element.animate([{ opacity: .3, translate: '0 16px' }, { opacity: 1, translate: '0 0' }], {
          duration: 345, easing: 'cubic-bezier(.2,.65,.25,1)',
        });
      }
    }
  }

  function pause() { clearTimeout(timer); }
  function resume() {
    pause();
    if (items.length < 2) return;
    timer = setTimeout(() => {
      if (!document.hidden) show((active + 1) % items.length, true);
      resume();
    }, HEADLINE_INTERVAL);
  }

  buttons.forEach((button, index) => button.addEventListener('click', () => {
    if (index !== active) show(index, true);
    resume();
  }));

  show(0);
  if (previous) {
    if (reducedMotion.matches) previous.remove();
    else transitionTopic(previous, current, heading);
    if (restoreFocus) (buttons[0] ?? heading).focus({ preventScroll: true });
  }
  return { pause, resume };
}
