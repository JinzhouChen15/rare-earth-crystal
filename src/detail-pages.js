// Keys, rather than page positions, keep home shortcuts attached when pages are reordered.
export const FACE_DETAIL_TARGETS = [
  ['people', 'development', 'people', 'development', 'development', 'people'],
  ['network', 'research', 'research', 'research', 'network', 'network'],
  ['policy', 'policy', 'technology', 'technology', 'cases/biomining', 'cases/standard'],
];
const safe = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const number = n => String(n).padStart(2, '0');

function slideHTML(slide) {
  const photo = slide.image ? `<figure class="reader-photo">
    <div class="reader-photo-frame">
      <img src="${safe(slide.image)}" alt="${safe(slide.caption || slide.title)}"
        draggable="false"${slide.rotation ? ` style="--photo-turn:${slide.rotation}deg"` : ''}>
    </div>
    ${slide.caption ? `<figcaption>${safe(slide.caption)}</figcaption>` : ''}
  </figure>` : `<figure class="reader-photo" aria-hidden="true">
    <div class="reader-photo-frame is-placeholder"></div>
  </figure>`;
  return `<div class="reader-slide">
    ${photo}<div class="reader-slide-copy">
      ${slide.title ? `<h3>${safe(slide.title)}</h3>` : ''}
      ${slide.text ? `<p>${safe(slide.text)}</p>` : ''}
    </div>
  </div>`;
}

function metricsHTML(items) {
  if (!items.length) return '';
  return `<section class="reader-metrics" aria-label="关键数据与概念">
    ${items.map(item => `<div><strong>${safe(item.value)}</strong>${item.unit ? `<span class="reader-unit">${safe(item.unit)}</span>` : ''}
      ${item.note ? `<p>${safe(item.note)}</p>` : ''}</div>`).join('')}
  </section>`;
}

function newsHTML(items) {
  if (!items.length) return '';
  return `<section class="reader-news" aria-labelledby="reader-news-title">
    <h3 id="reader-news-title">专题要点</h3>
    ${items.map(item => item.body
      ? `<details class="reader-news-item"><summary>${safe(item.title)}<i aria-hidden="true"></i></summary><p>${safe(item.body)}</p></details>`
      : `<div class="reader-news-item is-static">${safe(item.title)}</div>`).join('')}
  </section>`;
}

const arrow = direction => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${direction < 0 ? 'm15 5-7 7 7 7' : 'm9 5 7 7-7 7'}"/></svg>`;
const controls = `<div class="reader-carousel-controls">
  <div class="reader-carousel-nav">
    <button type="button" data-slide-step="-1" aria-label="上一组图文">${arrow(-1)}</button>
    <output data-slide-count></output>
    <button type="button" data-slide-step="1" aria-label="下一组图文">${arrow(1)}</button>
  </div>
  <button type="button" class="reader-play" data-slide-play aria-pressed="false">自动播放</button>
</div>`;

export function createDetailReader(host, { onActivity, onSlide, onImageError }) {
  let page;
  let index = 0;
  let playing = false;
  let timer;
  const interval = 8000;
  const find = selector => host.querySelector(selector);

  function pause() {
    clearTimeout(timer);
    playing = false;
    updatePlay();
  }

  function updatePlay() {
    const button = find('[data-slide-play]');
    if (!button) return;
    button.textContent = playing ? '暂停播放' : '自动播放';
    button.setAttribute('aria-pressed', String(playing));
    find('.reader-carousel-frame').setAttribute('aria-live', playing ? 'off' : 'polite');
  }

  function showSlide() {
    const frame = find('.reader-carousel-frame');
    const slide = page.slides[index];
    frame.innerHTML = slideHTML(slide);
    const image = frame.querySelector('img');
    image?.addEventListener('error', () => {
      onImageError(slide.image);
      if (!image.isConnected) return;
      const figure = image.closest('figure');
      figure.setAttribute('aria-hidden', 'true');
      image.parentElement.classList.add('is-placeholder');
      figure.querySelector('figcaption')?.remove();
      image.remove();
    });
    const count = find('[data-slide-count]');
    if (count) count.textContent = `图文 ${number(index + 1)} / ${number(page.slides.length)}`;
  }

  function step(direction, automatic = false) {
    if (!page || page.slides.length < 2) return;
    if (!automatic) {
      onActivity();
      pause();
    }
    index = (index + direction + page.slides.length) % page.slides.length;
    showSlide();
    onSlide();
  }

  function schedule() {
    timer = setTimeout(() => {
      if (!playing) return;
      step(1, true);
      schedule();
    }, interval);
  }

  function pinNewsLayout() {
    const news = find('.reader-news');
    if (!find('.reader-carousel') || news.style.marginTop) return;
    const metrics = find('.reader-metrics');
    const margin = getComputedStyle(news).marginTop;
    if (metrics) {
      metrics.style.minHeight = getComputedStyle(metrics).height;
      metrics.style.flexGrow = '0';
    }
    news.style.marginTop = margin;
  }

  host.addEventListener('click', event => {
    if (event.target.closest('.reader-news-item summary')) pinNewsLayout();
    const direction = event.target.closest('[data-slide-step]');
    if (direction) return step(Number(direction.dataset.slideStep));
    if (event.target.closest('[data-slide-play]')) {
      onActivity();
      if (playing) pause();
      else {
        playing = true;
        updatePlay();
        schedule();
      }
    }
  });
  host.addEventListener('toggle', event => {
    if (!event.target.matches('.reader-news-item') || find('.reader-news-item[open]')) return;
    find('.reader-news').style.removeProperty('margin-top');
    const metrics = find('.reader-metrics');
    metrics?.style.removeProperty('min-height');
    metrics?.style.removeProperty('flex-grow');
  }, true);
  host.addEventListener('pointerdown', event => {
    if (!event.target.closest('[data-slide-play]')) pause();
  });
  host.addEventListener('keydown', event => {
    if (!event.target.closest('[data-slide-play]') && ['Enter', ' '].includes(event.key)) pause();
    if (!isCarousel(event.target) || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    step(event.key === 'ArrowRight' ? 1 : -1);
  });
  host.addEventListener('scroll', event => {
    if (!event.target.classList?.contains('reader-scroll')) return;
    onActivity();
    pause();
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });

  function isCarousel(target) {
    return Boolean(page?.slides.length > 1 && target.closest('.reader-carousel'));
  }

  function render(next, { theme, pageIndex, count, slideId, direction = 0 }) {
    pause();
    page = next;
    index = Math.max(0, page.slides.findIndex(slide => slide.id === slideId));
    host.style.setProperty('--page-entry-x', `${direction * 44}px`);
    host.innerHTML = `<div class="reader-scroll" tabindex="0" aria-label="可上下滚动的主题正文">
      <article class="topic-page" aria-labelledby="topic-title">
        <header class="topic-heading">
          <div class="topic-context"><span>${safe(theme)}</span>
            <span class="topic-count" aria-label="主题第 ${pageIndex + 1} 页，共 ${count} 页">${number(pageIndex + 1)} <i>/</i> ${number(count)}</span></div>
          <h2 id="topic-title">${safe(page.title)}</h2>
        </header>
        ${page.slides.length ? `<section class="reader-carousel" aria-label="专题图文">
          <div class="reader-carousel-frame" aria-live="polite"></div>
          ${page.slides.length > 1 ? controls : ''}
        </section>` : ''}
        ${metricsHTML(page.highlights)}
        ${newsHTML(page.stories)}
      </article>
    </div>`;
    if (page.slides.length) showSlide();
  }

  return {
    render, pause, step, isCarousel,
    get slideId() { return index > 0 ? page.slides[index]?.id : ''; },
    get isPlaying() { return playing; },
  };
}
