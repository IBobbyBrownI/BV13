const chapters = [
  ['Активное шумоподавление', 'По тестам Apple, AirPods Pro 3 подавляют до двух раз больше шума, чем AirPods Pro 2.'],
  ['Пространственное аудио', 'Персональный профиль звука учитывает форму ушей. В совместимом контенте звук меняется при повороте головы.'],
  ['До 8 часов на одном заряде', 'Время прослушивания с включённым активным шумоподавлением.'],
];
const framesPerAtlas = 30;
const totalFrames = 60;

async function loadAtlas(tile, index) {
  const image = new Image();
  image.src = '/media/airpods-profile-' + tile + '-frames-' + index + '.webp';
  await image.decode();
  return image;
}

export async function mountScene(stage) {
  const canvas = stage.querySelector('canvas');
  const context = canvas.getContext('2d');
  if (!context) return;

  const tile = matchMedia('(max-width: 650px)').matches ? 448 : 640;
  const atlases = await Promise.all([loadAtlas(tile, 0), loadAtlas(tile, 1)]);
  canvas.width = canvas.height = tile;
  const caption = stage.querySelector('.hero-feature');
  const title = caption.querySelector('strong');
  const body = caption.querySelector('p');
  let lastFrame = -1;
  let lastChapter = -1;

  function render(progress) {
    const frame = Math.min(totalFrames - 1, Math.round(progress / .74 * (totalFrames - 1)));
    if (frame !== lastFrame) {
      const local = frame % framesPerAtlas;
      const row = Math.floor(local / 6);
      context.clearRect(0, 0, tile, tile);
      context.drawImage(atlases[Math.floor(frame / framesPerAtlas)], local % 6 * tile, row * tile, tile, tile, 0, 0, tile, tile);
      lastFrame = frame;
    }

    stage.style.setProperty('--product-progress', progress.toFixed(3));
    const chapter = progress < .57 ? 0 : progress < .82 ? 1 : 2;
    if (chapter !== lastChapter) {
      [title.textContent, body.textContent] = chapters[chapter];
      if (lastChapter !== -1) {
        caption.getAnimations().filter(animation => animation.id === 'chapter').forEach(animation => animation.cancel());
        const animation = caption.animate([{opacity:.55,translate:'0 4px'},{opacity:1,translate:'0 0'}], {
          duration:240, easing:'ease-out',
        });
        animation.id = 'chapter';
      }
      lastChapter = chapter;
    }
  }

  function scrollProgress() {
    const bounds = stage.getBoundingClientRect();
    const travel = Math.max(1, bounds.height - window.innerHeight);
    return Math.max(0, Math.min(1, -bounds.top / travel));
  }

  let progress = scrollProgress();
  let target = progress;
  let pending = 0;
  let lastTime = 0;
  function step(now) {
    const elapsed = lastTime ? now - lastTime : 16;
    lastTime = now;
    progress += (target - progress) * (1 - Math.exp(-elapsed / 57));
    if (Math.abs(target - progress) <= .001) progress = target;
    render(progress);
    pending = progress === target ? 0 : requestAnimationFrame(step);
  }

  function sync() {
    target = scrollProgress();
    if (!pending) {
      lastTime = 0;
      pending = requestAnimationFrame(step);
    }
  }

  render(progress);
  stage.dataset.framesReady = '';
  window.addEventListener('scroll', sync, {passive:true});
  window.addEventListener('resize', sync);
  new ResizeObserver(sync).observe(stage);
}
