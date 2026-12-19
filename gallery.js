const viewer = document.querySelector('#viewer');
const archive = document.querySelector('#archive');
const imageLink = viewer.querySelector('.image-link');
const navigation = viewer.querySelector('.viewer-navigation');
const ordered = [...works].sort((a, b) =>
  (b.date || '').localeCompare(a.date || '') || (Number(b.number) || 0) - (Number(a.number) || 0)
);

let pendingImage;
let currentWork;
const preparedImages = new Map();

function workId(work) {
  return work.date || work.image.split('/').pop().replace(/\.[^.]+$/, '');
}

function prepareImage(work, priority) {
  const prepared = preparedImages.get(work);
  if (prepared) {
    if (priority === 'high') prepared.image.fetchPriority = 'high';
    return prepared;
  }

  const image = new Image();
  image.alt = work.alt;
  image.fetchPriority = priority;
  image.src = work.image;
  const entry = { image, ready: image.decode().catch(() => {
    image.alt = '作品画像を読み込めませんでした。';
    if (preparedImages.get(work) === entry) preparedImages.delete(work);
  }) };
  preparedImages.set(work, entry);
  return entry;
}

function adjacentWork(work, offset) {
  const index = ordered.indexOf(work);
  if (index < 0 || ordered.length < 2) return null;
  return ordered[(index + offset + ordered.length) % ordered.length];
}

function prepareAdjacent(work) {
  const neighbors = [adjacentWork(work, -1), adjacentWork(work, 1)].filter(Boolean);
  for (const cached of preparedImages.keys()) {
    if (cached !== work && !neighbors.includes(cached)) preparedImages.delete(cached);
  }
  for (const neighbor of neighbors) prepareImage(neighbor, 'low');
}

async function showWork(work) {
  const wasOpen = viewer.open;
  const { image, ready } = prepareImage(work, 'high');
  pendingImage = image;
  prepareAdjacent(work);

  // Keep the current image visible until the selected image is ready to paint.
  await ready;
  if (pendingImage !== image || (wasOpen && !viewer.open)) return;
  if (!viewer.open && document.querySelector('dialog[open]')) return;

  imageLink.replaceChildren(image);
  imageLink.href = work.image;
  currentWork = work;
  navigation.hidden = ordered.length < 2 || !ordered.includes(work);
  viewer.setAttribute('aria-label', work.title);
  viewer.querySelector('h2').textContent = work.title;
  if (!viewer.open) viewer.showModal();
}

function stepThroughWorks(offset) {
  const work = adjacentWork(currentWork, offset);
  if (work) showWork(work);
}

navigation.querySelector('.viewer-previous').onclick = () => stepThroughWorks(-1);
navigation.querySelector('.viewer-next').onclick = () => stepThroughWorks(1);
viewer.addEventListener('keydown', event => {
  if (navigation.hidden || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  stepThroughWorks(event.key === 'ArrowLeft' ? -1 : 1);
});

const latest = ordered[0];
const latestImage = document.querySelector('.latest-photo img');
latestImage.src = latest.preview || latest.image;
document.querySelector('.latest-heading h2').textContent = latest.displayTitle || latest.title;
document.querySelector('.latest-expand').onclick = () => showWork(latest);

if (latest.date) {
  const date = document.querySelector('.latest-heading time');
  date.dateTime = latest.date;
  date.textContent = latest.date.replaceAll('-', '.');
  date.hidden = false;
}

const cakePhoto = document.querySelector('.cake-photo');
const cakeImage = cakePhoto.querySelector('img');
const cakeWork = {
  title: '野生のケーキをショベルカーで掘削する。',
  image: './cake.webp',
  alt: cakeImage.alt
};
cakePhoto.onclick = () => showWork(cakeWork);

const about = document.querySelector('#about');
const aboutBanner = about.querySelector('.banner');
document.querySelector('#about-button').onclick = () => {
  if (!aboutBanner.hasAttribute('src')) aboutBanner.src = aboutBanner.dataset.src;
  about.showModal();
};
document.querySelector('#image-use-button').onclick = () => document.querySelector('#image-use').showModal();

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.onclick = event => {
    if (event.target === dialog) dialog.close();
  };
}

if (ordered.length > 1) {
  archive.hidden = false;
  document.querySelector('nav a').hidden = false;
  const archiveImages = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const image = entry.target;
      image.src = image.dataset.src;
      observer.unobserve(image);
    }
  }, { rootMargin: '240px 0px' });
  const archiveGrid = archive.querySelector('div');
  for (const work of ordered) {
    const button = document.createElement('button');
    const image = document.createElement('img');
    image.dataset.src = work.thumbnail || work.image;
    image.alt = work.alt;
    image.decoding = 'async';
    const label = document.createElement('span');
    if (work.date) label.textContent = work.date.replaceAll('-', ' . ');
    else if (work.number) label.textContent = 'No. ' + work.number;
    button.setAttribute('aria-label', work.title);
    button.append(image, label);
    button.onclick = () => showWork(work);
    archiveGrid.append(button);
    archiveImages.observe(image);
  }
}

const requestedId = new URLSearchParams(window.location.search).get('work');
const requestedWork = [...ordered, cakeWork].find(work => workId(work) === requestedId || work.number === requestedId);
if (requestedWork) showWork(requestedWork);


