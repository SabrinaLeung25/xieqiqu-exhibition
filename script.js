const slides = [...document.querySelectorAll('.slide')];
const stories = [...document.querySelectorAll('.story')];
const marks = [...document.querySelectorAll('.slide-marks span')];
const currentNumber = document.querySelector('#current-number');
const slideStatus = document.querySelector('#slide-status');
const crankButton = document.querySelector('#crank-button');
const sundialShadow = document.querySelector('#sundial-shadow');
const stage = document.querySelector('#image-stage');
const card = document.querySelector('#annotation-card');
const cardText = document.querySelector('#annotation-text');
const cardImage = document.querySelector('#annotation-image');
const closeButton = document.querySelector('.card-close');
const sundialCard = document.querySelector('#sundial-card');
const sundialCardClose = document.querySelector('#sundial-card-close');
const hotspots = [...document.querySelectorAll('.hotspot')];
const engravingSlide = document.querySelector('#engraving-slide');
const zoomHint = document.querySelector('#zoom-hint');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

const notes = {
  ionic: '“谐奇趣”建筑中使用了西洋建筑中典型的“爱奥尼柱式”，这是一种源于古希腊的建筑柱式，纤细秀美，又被称为“女性柱”，特征是柱头有一对向下的涡卷装饰。',
  rocks: '“谐奇趣”尽管由西方传教士设计，却融合了一些中式园林的元素。这样的奇石，你是否也在苏式园林中见到过？',
  fish: '这就是翻尾石鱼原本的位置哟！',
  pavilion: '八角亭不仅见于中式园林中，西方园林也有独立起源的八角亭。它常常见于欧洲的宫廷花园中，作为演奏乐器的场所来使用。'
};

let currentSlide = 0;
let holding = false;
let frameId = 0;
let advanceTimer = 0;
let startedAt = 0;
let pressStartedAt = 0;
let previousFrame = 0;
let rotation = 0;
let activeHotspot = null;
let suppressClickUntil = 0;
const interval = 2000;
const zoomScale = 2.2;

function resetZoom() {
  engravingSlide.classList.remove('is-zoomed');
  engravingSlide.style.setProperty('--zoom', '1');
  engravingSlide.style.setProperty('--marker-visual-scale', '1');
  zoomHint.classList.remove('is-zoomed');
}

function updateZoom(event) {
  if (currentSlide !== 0 || !finePointer.matches || event.pointerType !== 'mouse') return;
  if (!card.hidden && card.contains(event.target)) return;

  const bounds = stage.getBoundingClientRect();
  const x = Math.max(0, Math.min(100, ((event.clientX - bounds.left) / bounds.width) * 100));
  const y = Math.max(0, Math.min(100, ((event.clientY - bounds.top) / bounds.height) * 100));
  engravingSlide.style.transformOrigin = `${x}% ${y}%`;
  engravingSlide.style.setProperty('--zoom', String(zoomScale));
  engravingSlide.style.setProperty('--marker-visual-scale', String(1 / zoomScale));
  engravingSlide.classList.add('is-zoomed');
  zoomHint.classList.add('is-zoomed');
}

function closeCard(returnFocus = false) {
  if (card.hidden) return;
  card.hidden = true;
  hotspots.forEach((hotspot) => hotspot.setAttribute('aria-expanded', 'false'));
  if (returnFocus && activeHotspot) activeHotspot.focus();
  activeHotspot = null;
}

function positionCard(marker) {
  if (window.matchMedia('(max-width: 780px)').matches) return;
  const markerRect = marker.getBoundingClientRect();
  const stageRect = stage.getBoundingClientRect();
  const markerX = markerRect.left - stageRect.left + markerRect.width / 2;
  const markerY = markerRect.top - stageRect.top + markerRect.height / 2;
  const cardWidth = card.offsetWidth;
  const cardHeight = card.offsetHeight;
  const gap = 22;
  const padding = 12;
  let left = markerX + gap;

  if (left + cardWidth > stageRect.width - padding) {
    left = markerX - cardWidth - gap;
  }

  left = Math.max(padding, Math.min(left, stageRect.width - cardWidth - padding));
  const top = Math.max(padding, Math.min(markerY - cardHeight / 2, stageRect.height - cardHeight - padding));
  card.style.left = `${left}px`;
  card.style.top = `${top}px`;
}

function openCard(marker) {
  closeCard();
  activeHotspot = marker;
  cardText.textContent = notes[marker.dataset.note];
  cardImage.hidden = marker.dataset.note !== 'ionic';
  card.style.setProperty('--card-accent', marker.style.getPropertyValue('--marker'));
  card.hidden = false;
  marker.setAttribute('aria-expanded', 'true');
  positionCard(marker);
  card.focus({ preventScroll: true });
}

function showSlide(index) {
  currentSlide = (index + slides.length) % slides.length;
  closeCard();
  resetZoom();
  zoomHint.hidden = currentSlide !== 0 || !finePointer.matches;

  slides.forEach((slide, slideIndex) => {
    const active = slideIndex === currentSlide;
    slide.classList.toggle('is-active', active);
    slide.setAttribute('aria-hidden', String(!active));
    slide.querySelectorAll('button').forEach((button) => {
      button.tabIndex = active ? 0 : -1;
    });
  });

  stories.forEach((story, storyIndex) => {
    const active = storyIndex === currentSlide;
    story.classList.toggle('is-active', active);
    story.setAttribute('aria-hidden', String(!active));
  });

  marks.forEach((mark, markIndex) => mark.classList.toggle('is-active', markIndex === currentSlide));
  currentNumber.textContent = String(currentSlide + 1).padStart(2, '0');
  slideStatus.textContent = `第 ${currentSlide + 1} 张，共 ${slides.length} 张`;
}

function animateCrank(now) {
  if (!holding) return;
  const elapsed = now - startedAt;
  const progress = Math.min(elapsed / interval, 1);
  rotation += (now - previousFrame) * (360 / interval);
  previousFrame = now;
  sundialShadow.style.transform = `rotate(${rotation}deg)`;
  crankButton.style.setProperty('--progress', `${progress * 360}deg`);

  if (elapsed >= interval) {
    startedAt = now;
  }

  frameId = requestAnimationFrame(animateCrank);
}

function openSundialCard() {
  closeCard();
  if (!sundialCard.open) sundialCard.showModal();
}

function startHolding() {
  if (holding) return;
  closeCard();
  holding = true;
  startedAt = performance.now();
  pressStartedAt = startedAt;
  previousFrame = startedAt;
  crankButton.classList.add('is-holding');
  crankButton.setAttribute('aria-pressed', 'true');
  advanceTimer = window.setInterval(() => {
    if (!holding) return;
    showSlide(currentSlide + 1);
    startedAt = performance.now();
  }, interval);
  frameId = requestAnimationFrame(animateCrank);
}

function stopHolding() {
  if (!holding) return 0;
  const heldFor = performance.now() - pressStartedAt;
  holding = false;
  cancelAnimationFrame(frameId);
  clearInterval(advanceTimer);
  crankButton.classList.remove('is-holding');
  crankButton.setAttribute('aria-pressed', 'false');
  crankButton.style.setProperty('--progress', '0deg');
  if (heldFor >= 450) suppressClickUntil = performance.now() + 450;
  return heldFor;
}

crankButton.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  event.preventDefault();
  crankButton.setPointerCapture(event.pointerId);
  startHolding();
});

crankButton.addEventListener('pointerup', stopHolding);
crankButton.addEventListener('pointercancel', stopHolding);
crankButton.addEventListener('lostpointercapture', stopHolding);
crankButton.addEventListener('contextmenu', (event) => event.preventDefault());
crankButton.addEventListener('click', () => {
  if (performance.now() < suppressClickUntil) return;
  openSundialCard();
});

crankButton.addEventListener('keydown', (event) => {
  if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
    event.preventDefault();
    startHolding();
  }
});

crankButton.addEventListener('keyup', (event) => {
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    const heldFor = stopHolding();
    if (heldFor > 0 && heldFor < 450) openSundialCard();
  }
});

hotspots.forEach((hotspot) => {
  hotspot.setAttribute('aria-expanded', 'false');
  hotspot.setAttribute('aria-controls', 'annotation-card');
  hotspot.addEventListener('click', () => openCard(hotspot));
});

stage.addEventListener('pointermove', updateZoom);
stage.addEventListener('pointerleave', resetZoom);
finePointer.addEventListener('change', () => {
  resetZoom();
  zoomHint.hidden = currentSlide !== 0 || !finePointer.matches;
});

closeButton.addEventListener('click', () => closeCard(true));
sundialCardClose.addEventListener('click', () => sundialCard.close());
sundialCard.addEventListener('click', (event) => {
  if (event.target !== sundialCard) return;
  const bounds = sundialCard.getBoundingClientRect();
  const outside = event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
  if (outside) sundialCard.close();
});

document.addEventListener('pointerdown', (event) => {
  if (!card.hidden && !card.contains(event.target) && !event.target.closest('.hotspot')) {
    closeCard();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeCard(true);
});

window.addEventListener('blur', stopHolding);
window.addEventListener('resize', () => {
  if (activeHotspot && !card.hidden) positionCard(activeHotspot);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopHolding();
});

showSlide(0);
