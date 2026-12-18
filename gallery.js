const viewer = document.querySelector('#viewer');
const archive = document.querySelector('#archive');
const imageLink = viewer.querySelector('.image-link');
const shareButton = viewer.querySelector('.viewer-share');
const shareStatus = viewer.querySelector('.share-status');
const shareLink = viewer.querySelector('.share-link');
const navigation = viewer.querySelector('.viewer-navigation');
const ordered = [...works].sort((a, b) =>
  (b.date || '').localeCompare(a.date || '') || (Number(b.number) || 0) - (Number(a.number) || 0)
);

const isLocalFile = window.location.protocol === 'file:';

let pendingImage;
let currentWork;

function workId(work) {
  return work.date || work.image.split('/').pop().replace(/\.[^.]+$/, '');
}

async function showWork(work) {
  const wasOpen = viewer.open;
  const image = new Image();
  pendingImage = image;
  image.alt = work.alt;
  image.src = work.image;

  // Keep the gallery visible until the selected image is ready to paint.
  await image.decode().catch(() => {
    image.alt = '作品画像を読み込めませんでした。';
  });
  if (pendingImage !== image || (wasOpen && !viewer.open)) return;
  if (!viewer.open && document.querySelector('dialog[open]')) return;

  viewer.querySelector('img').replaceWith(image);
  currentWork = work;
  navigation.hidden = ordered.length < 2 || !ordered.includes(work);
  shareStatus.textContent = '';
  shareLink.hidden = true;
  viewer.setAttribute('aria-label', work.title);
  viewer.querySelector('h2').textContent = work.title;
  imageLink.hidden = work.fullImageLink === false;
  if (!imageLink.hidden) {
    imageLink.href = work.image;
  } else {
    imageLink.removeAttribute('href');
  }
  if (!viewer.open) viewer.showModal();
}

function stepThroughWorks(offset) {
  if (navigation.hidden) return;
  const index = (ordered.indexOf(currentWork) + offset + ordered.length) % ordered.length;
  showWork(ordered[index]);
}

navigation.querySelector('.viewer-previous').onclick = () => stepThroughWorks(-1);
navigation.querySelector('.viewer-next').onclick = () => stepThroughWorks(1);
viewer.addEventListener('keydown', event => {
  if (navigation.hidden || event.target === shareLink || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  stepThroughWorks(event.key === 'ArrowLeft' ? -1 : 1);
});

shareButton.onclick = async () => {
  if (isLocalFile) {
    shareStatus.textContent = 'サイト公開後にこの作品をシェアできます。';
    return;
  }

  const work = currentWork;
  const url = new URL(window.location.href);
  url.hash = '';
  url.search = '';
  url.searchParams.set('work', workId(work));

  try {
    if (navigator.share) {
      await navigator.share({ title: work.title, url: url.href });
    } else {
      await navigator.clipboard.writeText(url.href);
      if (viewer.open && currentWork === work) shareStatus.textContent = 'リンクをコピーしました。';
    }
  } catch (error) {
    if (error.name === 'AbortError' || !viewer.open || currentWork !== work) return;
    shareStatus.textContent = 'このリンクをコピーしてシェアできます。';
    shareLink.value = url.href;
    shareLink.hidden = false;
    shareLink.select();
  }
};

const latest = ordered[0];
const latestImage = document.querySelector('.latest-photo img');
latestImage.src = latest.image;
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
  image: cakeImage.src,
  alt: cakeImage.alt,
  fullImageLink: false
};
cakePhoto.onclick = () => showWork(cakeWork);

document.querySelector('#about-button').onclick = () => document.querySelector('#about').showModal();
document.querySelector('#image-use-button').onclick = () => document.querySelector('#image-use').showModal();

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.onclick = event => {
    if (event.target === dialog) dialog.close();
  };
}

if (ordered.length > 1) {
  archive.hidden = false;
  document.querySelector('nav a').hidden = false;
  for (const work of ordered) {
    const button = document.createElement('button');
    const image = document.createElement('img');
    image.src = work.thumbnail || work.image;
    image.alt = work.alt;
    image.loading = 'lazy';
    const label = document.createElement('span');
    if (work.date) label.textContent = work.date.replaceAll('-', ' . ');
    else if (work.number) label.textContent = 'No. ' + work.number;
    button.append(image, label, work.title);
    button.onclick = () => showWork(work);
    archive.querySelector('div').append(button);
  }
}

const requestedId = new URLSearchParams(window.location.search).get('work');
const requestedWork = [...ordered, cakeWork].find(work => workId(work) === requestedId || work.number === requestedId);
if (requestedWork) showWork(requestedWork);


