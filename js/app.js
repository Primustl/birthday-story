import { MEDIA_PATHS, STORY_MEDIA, WA_CONFIG, resolveMediaPath } from './config/media-config.js';
import { COUNTDOWN_CONFIG } from './config/countdown-config.js';
import { resolveCountdownTarget } from './utils/countdown-utils.js';
import { getPhotos, savePhotos, formatPhotoTime, downloadPhoto } from './utils/photo-storage.js';
import { getAudioContext, playShutterSound } from './utils/audio-context.js';
import { createCameraController } from './modules/camera.js';

// Nomor WhatsApp dibaca dari file privat yang tidak ikut di-commit (lihat js/config/private-config.example.js).
let waNumber = '';

try {
  ({ WA_NUMBER: waNumber } = await import('./config/private-config.js'));
} catch {
  try {
    ({ WA_NUMBER: waNumber } = await import('./config/private-config.example.js'));
  } catch {
    console.warn('Konfigurasi WhatsApp tidak ditemukan.');
  }
}
const waLinkEl = document.querySelector('#waLink');
if (waNumber) {
  waLinkEl.href = `https://wa.me/${waNumber}?text=${encodeURIComponent(WA_CONFIG.message)}`;
} else {
  waLinkEl.removeAttribute('href');
  waLinkEl.setAttribute('aria-disabled', 'true');
}


const rooms=[...document.querySelectorAll('.room')];
let current=0;
let pendingPhoto=null;
const progress=document.querySelector('#progress');
const roomNav=document.querySelector('#roomNav');
const modalImg=document.querySelector('#modalImg');
const modalVideo=document.querySelector('#modalVideo');
const bgMusic=document.querySelector('#bgMusic');
const musicBtn=document.querySelector('#musicBtn');
const wishCircle=document.querySelector('#wishCircle');
const wishVideo=document.querySelector('#wishVideo');
const wishHint=document.querySelector('#wishHint');
const cameraVideoEl = document.querySelector('#v');
const cameraFlipBtn = document.querySelector('#fl');
const camera = createCameraController({
  videoElement: cameraVideoEl,
  toggleButton: null,
  toast: message => toast(message)
});
const storyVideos=new Set();
let musicEnabledByUser=false;
let pausedByVideo=false;
let pausedByPhoto=false;
let isSwitchingVideo=false;
let wishModalMode=false;
let wishVideoUnlocked=false;
let bgMusicWasPlayingBeforeWishVideo=false;
let restartedFromEnd=false;
let countdownAlertTimer=null;
let countdownAlertHideTimer=null;

wishVideo.src=MEDIA_PATHS.wishVideo;
wishVideo.muted=true;
wishVideo.loop=true;

function playMusic(showMsg=false,markUser=true){
  if(markUser)musicEnabledByUser=true;
  pausedByVideo=false;
  pausedByPhoto=false;
  bgMusic.play().then(()=>{
    musicBtn.classList.add('playing');
    if(showMsg)toast('Musik diputar');
  }).catch(()=>{
    if(showMsg){
      try{
        const ctx=getAudioContext();
        const o=ctx.createOscillator(),g=ctx.createGain();
        o.frequency.value=523.25;g.gain.value=.025;
        o.connect(g);g.connect(ctx.destination);
        o.start();o.stop(ctx.currentTime+.35);
        toast('Letakkan musik.mp3 di assets/audio/');
      }catch{
        toast('Musik tidak tersedia di browser ini');
      }
    }
  });
}

function pauseMusic(showMsg=false,reason='manual'){
  if(!bgMusic.paused){
    bgMusic.pause();
  }
  musicBtn.classList.remove('playing');
  if(reason==='video')pausedByVideo=true;
  if(reason==='photo')pausedByPhoto=true;
  if(showMsg)toast('Musik dijeda');
}

function stopMusicAndReset(){
  restartedFromEnd=true;
  musicEnabledByUser=false;
  pausedByVideo=false;
  pausedByPhoto=false;
  bgMusicWasPlayingBeforeWishVideo=false;
  pauseMusic(false,'manual');
  try{bgMusic.currentTime=0;}catch{}
}

function stopMusicAndGoHome(){
  stopMusicAndReset();
  showRoom(0);
}

function stopAllVideos(resetTime=false){
  isSwitchingVideo=true;
  storyVideos.forEach(v=>{
    if(!v.paused)v.pause();
    if(resetTime){
      try{v.currentTime=0;}catch{}
    }
  });
  if(!modalVideo.paused)modalVideo.pause();
  if(resetTime){
    try{modalVideo.currentTime=0;}catch{}
  }
  setTimeout(()=>{isSwitchingVideo=false;},40);
}

function showWishVideo(keepTime=false){
  wishVideoUnlocked=true;
  document.querySelector('.flame').textContent='◇';
  wishVideo.muted=true;
  wishVideo.loop=true;
  wishVideo.controls=false;
  wishCircle.classList.add('video-active');
  wishHint.textContent='Tekan ajahh';
  if(!keepTime){
    try{wishVideo.currentTime=0;}catch{}
  }
  wishVideo.play().catch(()=>{});
}

function hideWishVideo(){
  wishVideo.pause();
  wishVideo.muted=true;
  wishVideo.loop=true;
  wishCircle.classList.remove('video-active');
  wishHint.textContent='';
}

function bindVideoMusicSync(videoEl){
  if(videoEl!==modalVideo)storyVideos.add(videoEl);

  videoEl.addEventListener('play',()=>{
    if(videoEl===modalVideo && wishModalMode){
      if(!bgMusic.paused){
        bgMusicWasPlayingBeforeWishVideo=true;
        musicEnabledByUser=true;
        pauseMusic(false,'video');
      }else if(musicEnabledByUser){
        bgMusicWasPlayingBeforeWishVideo=true;
      }
      return;
    }
    isSwitchingVideo=true;
    if(videoEl!==modalVideo && !modalVideo.paused)modalVideo.pause();
    storyVideos.forEach(other=>{
      if(other!==videoEl && !other.paused){
        other.pause();
        try{other.currentTime=0;}catch{}
      }
    });
    if(!bgMusic.paused || musicEnabledByUser){
      pauseMusic(false,'video');
    }
    setTimeout(()=>{isSwitchingVideo=false;},40);
  });

  const resumeIfNeeded=()=>{
    if(isSwitchingVideo)return;
    if(videoEl===modalVideo && wishModalMode){
      if(bgMusicWasPlayingBeforeWishVideo && musicEnabledByUser && current!==2){
        bgMusicWasPlayingBeforeWishVideo=false;
        playMusic(false,false);
      }
      return;
    }
    const anyPlaying=[...storyVideos].some(v=>!v.paused) || (!wishModalMode && !modalVideo.paused);
    if(!anyPlaying && pausedByVideo && musicEnabledByUser && current!==2){
      playMusic(false,false);
    }
  };

  videoEl.addEventListener('pause',resumeIfNeeded);
  videoEl.addEventListener('ended',resumeIfNeeded);
}
bindVideoMusicSync(modalVideo);

function openFullModal(src,alt='Tampilan penuh'){
  wishModalMode=false;
  modalVideo.controls=true;
  modalVideo.loop=false;
  modalVideo.muted=false;
  stopAllVideos(false);
  modalVideo.removeAttribute('src');
  modalVideo.style.display='none';
  modalImg.src=src;
  modalImg.alt=alt;
  modalImg.style.display='block';
  document.querySelector('#modal').classList.add('show');
}

function openVideoModal(src){
  wishModalMode=false;
  modalVideo.controls=true;
  modalVideo.loop=false;
  modalVideo.muted=false;
  stopAllVideos(true);
  modalImg.removeAttribute('src');
  modalImg.style.display='none';
  modalVideo.src=src;
  modalVideo.style.display='block';
  document.querySelector('#modal').classList.add('show');
  modalVideo.play().catch(()=>{});
}

function openWishVideoModal(){
  wishModalMode=true;
  bgMusicWasPlayingBeforeWishVideo=!bgMusic.paused || musicEnabledByUser;
  wishVideo.pause();
  wishVideo.muted=true;
  wishVideo.loop=true;
  modalImg.removeAttribute('src');
  modalImg.style.display='none';
  modalVideo.controls=false;
  modalVideo.loop=true;
  modalVideo.muted=false;
  modalVideo.src=wishVideo.getAttribute('src')||MEDIA_PATHS.wishVideo;
  try{modalVideo.currentTime=wishVideo.currentTime||0;}catch{}
  modalVideo.pause();
  modalVideo.style.display='block';
  document.querySelector('#modal').classList.add('show');
}

modalVideo.onclick=(e)=>{
  if(!wishModalMode)return;
  e.stopPropagation();
  if(modalVideo.paused){
    modalVideo.muted=false;
    modalVideo.play().catch(()=>{});
  }else{
    modalVideo.muted=true;
    modalVideo.pause();
  }
};

function closeModal(goingBackRoom=false){
  const wasWish=wishModalMode;
  const wasPlayingVideo=!wasWish && !modalVideo.paused && modalVideo.style.display!=='none';
  const resumeTime=modalVideo.currentTime||0;
  modalVideo.muted=true;
  modalVideo.pause();
  modalVideo.removeAttribute('src');
  modalVideo.controls=true;
  modalVideo.loop=false;
  modalVideo.muted=false;
  wishModalMode=false;
  document.querySelector('#modal').classList.remove('show');
  if(wasWish && current===1 && wishVideoUnlocked){
    try{wishVideo.currentTime=resumeTime;}catch{}
    showWishVideo(true);
    if((bgMusicWasPlayingBeforeWishVideo || goingBackRoom) && musicEnabledByUser && current!==2){
      bgMusicWasPlayingBeforeWishVideo=false;
      playMusic(false,false);
    }
  }else if(wasPlayingVideo && pausedByVideo && musicEnabledByUser && current!==2){
    playMusic(false,false);
  }
}

wishVideo.onclick=(e)=>{
  e.stopPropagation();
  if(!wishCircle.classList.contains('video-active'))return;
  openWishVideoModal();
};

document.querySelector('#profileImg').onclick=()=>{
  const src=document.querySelector('#profileImg').src;
  if(src)openFullModal(src,'Foto Aku & Kamu');
};

function clearPendingPortrait() {
  pendingPhoto = null;
}

function generatePortraitCaption(existingPhotos = []) {
  const beginnings = [
    'Senyum ini','Momen kecil ini','Potret manis ini','Kenangan hari ini',
    'Tatapan hangat ini','Cerita kecil ini','Satu potret indah ini',
    'Bahagia sederhana ini','Detik berharga ini','Senyum terindah ini'
  ];
  const middles = [
    'akan selalu menjadi','diam-diam menyimpan','menghadirkan kembali',
    'menjadi pengingat tentang','menyimpan begitu banyak','akan selalu membawa',
    'mengabadikan sebuah','menjadi bagian dari','menggambarkan indahnya',
    'menyimpan cerita tentang'
  ];
  const endings = [
    'hari yang penuh kebahagiaan.','kenangan yang tak ingin dilupakan.',
    'cerita indah kita.','momen yang begitu berharga.',
    'kebahagiaan sederhana hari ini.','senyum yang selalu dirindukan.',
    'perjalanan penuh cerita.','hari istimewa yang penuh cinta.',
    'memori manis sepanjang waktu.','sebuah cerita yang layak dikenang.'
  ];
  const used = new Set(existingPhotos.map(p => p.caption).filter(Boolean));
  const total = beginnings.length * middles.length * endings.length;
  const start = Math.floor(Math.random() * total);

  for (let i = 0; i < total; i++) {
    const index = (start + i) % total;
    const a = Math.floor(index / 100);
    const b = Math.floor((index % 100) / 10);
    const c = index % 10;
    const caption = `${beginnings[a]} ${middles[b]} ${endings[c]}`;
    if (!used.has(caption)) return caption;
  }

  return `Kenangan istimewa nomor ${existingPhotos.length + 1}, yang akan selalu punya tempat di hati.`;
}

// =====================================
// ROOM 2 - AMBIL, ULANGI, DAN SIMPAN FOTO
// =====================================
const saveSelfieBtn = document.querySelector('#saveSelfie');
const retakeBtn = document.querySelector('#retake');
const previewEl = document.querySelector('#preview');
const previewImgEl = document.querySelector('#previewImg');
const canvasEl = document.querySelector('#canvas');
// AMBIL DAN SIMPAN FOTO ROOM 2
const captureBtn = document.querySelector('#sh');

if (captureBtn) {
  captureBtn.addEventListener('click', () => {
    if (!camera.stream || !cameraVideoEl.videoWidth) {
      toast('Kamera belum siap');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = cameraVideoEl.videoWidth;
    canvas.height = cameraVideoEl.videoHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      toast('Foto gagal diproses');
      return;
    }

<<<<<<< HEAD

=======
>>>>>>> c07c1a75934bcf827211e90170a45dfbf1a7b971
    ctx.drawImage(cameraVideoEl, 0, 0, canvas.width, canvas.height);

    const existingPhotos = getPhotos();
    const newPhoto = {
      id: Date.now(),
      src: canvas.toDataURL('image/jpeg', 0.92),
      caption: generatePortraitCaption(existingPhotos)
    };

    if (savePhotos([newPhoto, ...existingPhotos], toast)) {
      pendingPhoto = null;
<<<<<<< HEAD
      playShutterSound();
=======
>>>>>>> c07c1a75934bcf827211e90170a45dfbf1a7b971
      toast('Potret berhasil disimpan');
    }
  });
}

// GANTI KAMERA
if (cameraFlipBtn) {
  cameraFlipBtn.onclick = () => camera.flip();
}
// BUKA ROOM 3 DARI KAMERA
['nx', 'th'].forEach(id => {
  const btn = document.querySelector(`#${id}`);
  if (btn) {
    btn.addEventListener('click', () => showRoom(3));
  }
});

// =====================================
// LOVE QUEST - ROOM NAVIGATION CONTROL
// =====================================

function isLoveQuestChildView() {
  const confirmView = document.querySelector('#loveConfirm');
  const readingView = document.querySelector('#loveQuestReadingView');

  return current === 6 && (
    (confirmView && !confirmView.hidden) ||
    (readingView && !readingView.hidden)
  );
}

function updateRoomNavigation() {
  if (!roomNav) return;

  roomNav.classList.toggle(
    'hidden',
    current === 0 || isLoveQuestChildView()
  );
}

function showRoom(i){
  const prevRoom=current;
  const modalIsOpen=document.querySelector('#modal').classList.contains('show');
  if(modalIsOpen){
    closeModal(true);
  }
  stopAllVideos(true);
  if(current!==1 || i!==1){
    hideWishVideo();
  }
  current=Math.max(0,Math.min(rooms.length-1,i));

  if(current===1 && wishVideoUnlocked){
    showWishVideo(true);
  }

  if(current!==2){
    camera.stop();
    clearPendingPortrait();
  }

  const isEndingRoom=current===rooms.length-1;
  rooms.forEach((r,n)=>r.classList.toggle('active',n===current));
  updateRoomNavigation();
  progress.style.width=(current/(rooms.length-1)*100)+'%';
  document.querySelector('#prev').disabled=current===0;
  document.querySelector('#next').textContent=isEndingRoom?'Selesai':'Lanjut →';

  if(current===2){
    if(!bgMusic.paused){
      musicEnabledByUser=true;
      pauseMusic(false,'photo');
    }else if(musicEnabledByUser){
      pausedByPhoto=true;
    }
    clearPendingPortrait();
    camera.start();
  }else if((prevRoom===2 && pausedByPhoto && musicEnabledByUser) || (pausedByVideo && musicEnabledByUser) || (bgMusicWasPlayingBeforeWishVideo && musicEnabledByUser)){
    bgMusicWasPlayingBeforeWishVideo=false;
    playMusic(false,false);
  }

  // RENDER ISI ROOM SAAT DIBUKA
  if(current===3)renderGallery();
  if(current===4)renderMemories();
  if(current===5)typeLetter();
  if(current===6){
  // Saat masuk Room 6 dari Room lain,
  // tampilkan kembali daftar level.
  if(prevRoom!==6){
    pendingLoveLevel=null;
    document.querySelector('#loveQuestListView').hidden=false;
    document.querySelector('#loveConfirm').hidden=true;
    document.querySelector('#loveQuestReadingView').hidden=true;
  }

  renderLoveQuest();
}

updateRoomNavigation();

  window.scrollTo({top:0,behavior:'smooth'});
}
  

function toast(t,duration=900){const el=document.querySelector('#toast');el.textContent=t;el.classList.add('show');clearTimeout(window.__toast);window.__toast=setTimeout(()=>el.classList.remove('show'),duration)}
function getCountdownAlertEl(){
  const startBtn=document.querySelector('[data-room="0"] [data-next]');
  if(!startBtn)return null;
  const actionsContainer=startBtn.closest('.actions')||startBtn.parentElement;
  if(!actionsContainer)return null;

  let wrap=actionsContainer.querySelector('.countdown-alert-wrap');
  if(!wrap){
    wrap=document.createElement('div');
    wrap.className='countdown-alert-wrap';
    wrap.setAttribute('aria-live','polite');

    const alertBox=document.createElement('div');
    alertBox.className='countdown-alert';
    alertBox.setAttribute('role','status');

    wrap.appendChild(alertBox);
    actionsContainer.insertBefore(wrap,startBtn);
  }
  return wrap.querySelector('.countdown-alert');
}

function clearCountdownAlert(){
  clearTimeout(countdownAlertTimer);
  clearTimeout(countdownAlertHideTimer);
  countdownAlertTimer=null;
  countdownAlertHideTimer=null;
}

function showCountdownAlert(message){
  const alertEl=getCountdownAlertEl();
  if(!alertEl){
    toast(message);
    return;
  }

  clearCountdownAlert();
  alertEl.textContent=message;
  alertEl.classList.remove('is-sliding-right','is-visible');
  void alertEl.offsetWidth;
  alertEl.classList.add('is-visible');

  countdownAlertTimer=setTimeout(()=>{
    alertEl.classList.remove('is-visible');
    alertEl.classList.add('is-sliding-right');

    countdownAlertHideTimer=setTimeout(()=>{
      alertEl.classList.remove('is-sliding-right');
      alertEl.textContent='';
    },460);
  },5000);
}

document.querySelectorAll('[data-next]').forEach(b=>b.onclick=()=>{
    if(current===0 && !countdownFinished && !PREVIEW_MODE){
    const msg=(typeof COUNTDOWN_CONFIG!=='undefined' && COUNTDOWN_CONFIG.lockedMessage)
      ||'Tunggu sampai pergantian tanggal dari 14 Desember ke 15 Desember jam 00:00 ya, baru ceritanya bisa dibuka.';
    showCountdownAlert(msg);
    return;
  }

  clearCountdownAlert();
  const nextIndex=current+1;
  if(current===0 || (restartedFromEnd && nextIndex===1)){
    restartedFromEnd=false;
    try{bgMusic.currentTime=0;}catch{}
    playMusic(false,true);
  }
  showRoom(nextIndex);
});
document.querySelector('#next').onclick=()=>{
  if(current===rooms.length-1){
    stopMusicAndGoHome();
    return;
  }
  showRoom(current+1);
};
document.querySelector('#prev').onclick=()=>{
  if(wishModalMode && document.querySelector('#modal').classList.contains('show')){
    closeModal(true);
    return;
  }
  showRoom(current-1);
};
document.querySelector('#restart').onclick=()=>stopMusicAndGoHome();
document.querySelector('#waLink').addEventListener('click',()=>stopMusicAndReset());

const target=resolveCountdownTarget(COUNTDOWN_CONFIG);
const PREVIEW_MODE=true;
let countdownFinished=false;

function tick(){
  const remaining=Math.max(0,target.getTime()-Date.now());
  countdownFinished=remaining<=0;
  if(countdownFinished)clearCountdownAlert();
  const vals=[
    Math.floor(remaining/864e5),
    Math.floor(remaining/36e5)%24,
    Math.floor(remaining/6e4)%60,
    Math.floor(remaining/1e3)%60
  ];
  document.querySelectorAll('#countdown .time b').forEach((e,i)=>e.textContent=String(vals[i]).padStart(2,'0'));

  const startBtn=document.querySelector('[data-room="0"] [data-next]');
  if(startBtn){
  const isLocked=!countdownFinished && !PREVIEW_MODE;
  startBtn.classList.toggle('is-locked',isLocked);
  startBtn.setAttribute('aria-disabled',String(isLocked));
  }
}

tick();
setInterval(tick,1000);

document.querySelector('#wishBtn').onclick=()=>{
  showWishVideo(false);
    toast('Yeayyy! 🥳✨ Semoga semua doa dan harapanmu segera menjadi nyata, sayangku. 💖🕯️', 5000);
};



// =====================================
// ROOM 1 - NAVIGASI SUB-ROOM PESAN
// =====================================

const wishMainView = document.querySelector('#wishMainView');
const wishMessageView = document.querySelector('#wishMessageView');
const wishMessageEditor = document.querySelector('#wishMessageEditor');

const wishMessageGrid = document.querySelector('#wishMessageGrid');
const wishMessageAdd = document.querySelector('#wishMessageAdd');
const wishMessageBack = document.querySelector('#wishMessageBack');
const wishEditorBack = document.querySelector('#wishEditorBack');

const wishMessageTitle = document.querySelector('#wishMessageTitle');
const wishMessageSender = document.querySelector('#wishMessageSender');
const wishMessageInput = document.querySelector('#wishMessageInput');
const wishMessageCounter = document.querySelector('#wishMessageCounter');
const wishMessageSave = document.querySelector('#wishMessageSave');
const wishMessageDelete = document.querySelector('#wishMessageDelete');

const WISH_MESSAGE_STORAGE = 'wish-messages-v1';

let wishMessages = [];

try {
  wishMessages = JSON.parse(
    localStorage.getItem(WISH_MESSAGE_STORAGE) || '[]'
  );

  if (!Array.isArray(wishMessages)) wishMessages = [];
} catch {
  wishMessages = [];
}


// SIMPAN DATA PESAN
function saveWishMessages(){
  localStorage.setItem(
    WISH_MESSAGE_STORAGE,
    JSON.stringify(wishMessages)
  );
}


// BUKA KOLEKSI PESAN
function showWishMessageView(){
  wishMainView.hidden = true;
  wishMessageEditor.hidden = true;
  wishMessageView.hidden = false;

  renderWishMessages();
}

// BUKA EDITOR
function showWishMessageEditor(){
  wishMessageView.hidden = true;
  wishMessageEditor.hidden = false;

  document.querySelector('#roomNav').classList.add('hidden');
}


// BUKA SUB-ROOM PESAN
document.querySelector('#wishDone').onclick = () => {
  showWishMessageView();
  document.querySelector('#roomNav').classList.add('hidden');
};


// KEMBALI KE MAKE A WISH
wishMessageBack.onclick = () => {
  wishMessageView.hidden = true;
  wishMessageEditor.hidden = true;
  wishMainView.hidden = false;

  document.querySelector('#roomNav').classList.remove('hidden');
};

// TAMBAH PESAN BARU
wishMessageAdd.onclick = () => {
  wishMessageTitle.value = '';
  wishMessageSender.value = '';
  wishMessageInput.value = '';

  wishMessageCounter.textContent = '0 / 1200';
  wishMessageSave.dataset.editId = '';

  wishMessageDelete.hidden = true;

  document.querySelector('#roomNav').classList.add('hidden');

  showWishMessageEditor();

  wishMessageTitle.focus();
};


// KEMBALI DARI EDITOR
wishEditorBack.onclick = () => {
  document.querySelector('#roomNav').classList.add('hidden');
  showWishMessageView();
};

// =====================================
// ROOM 1 - SIMPAN, TAMPILKAN, EDIT, HAPUS
// =====================================

// TAMPILKAN KOLEKSI PESAN
function renderWishMessages(){
  wishMessageGrid.innerHTML = '';

  if(wishMessages.length === 0){
    const empty = document.createElement('p');
    empty.className = 'wish-message-empty';
    empty.textContent = 'Belum ada pesan yang tersimpan.';
    wishMessageGrid.appendChild(empty);
    return;
  }

  wishMessages.forEach(item => {
    const card = document.createElement('div');
    card.className = 'wish-message-card';

    const title = document.createElement('h3');
    title.className = 'wish-message-card-title';
    title.textContent = item.title || 'Pesan untukmu';

    const sender = document.createElement('p');
    sender.className = 'wish-message-card-sender';
    sender.textContent = item.sender || '';

    const message = document.createElement('p');
    message.className = 'wish-message-card-text';
    message.textContent = item.message || '';

    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'wish-message-open';
    editButton.textContent = 'Buka Pesan';

    editButton.onclick = () => {
      wishMessageTitle.value = item.title || '';
      wishMessageSender.value = item.sender || '';
      wishMessageInput.value = item.message || '';

      wishMessageCounter.textContent =
        `${wishMessageInput.value.length} / 1200`;

      wishMessageSave.dataset.editId = String(item.id);
      wishMessageDelete.hidden = false;

      showWishMessageEditor();
    };

    card.append(title, sender, message, editButton);
    wishMessageGrid.appendChild(card);
  });
}


// SIMPAN PESAN BARU ATAU PERUBAHAN
wishMessageSave.onclick = () => {
  const title = wishMessageTitle.value.trim();
  const sender = wishMessageSender.value.trim();
  const message = wishMessageInput.value.trim();

  if(!message){
    toast('Pesan belum diisi');
    return;
  }

  const editId = wishMessageSave.dataset.editId;

  if(editId){
    const index = wishMessages.findIndex(
      item => String(item.id) === editId
    );

    if(index !== -1){
      wishMessages[index] = {
        ...wishMessages[index],
        title,
        sender,
        message
      };
    }
  }else{
    wishMessages.unshift({
      id: String(Date.now()),
      title,
      sender,
      message,
      createdAt: Date.now()
    });
  }

  try{
    saveWishMessages();
    toast('Berhasil tersimpan');
    wishMessageSave.dataset.editId = '';
    wishMessageDelete.hidden = true;
    showWishMessageView();
  }catch(error){
    console.error(error);
    toast('Gagal menyimpan pesan');
  }
};


// HAPUS PESAN
wishMessageDelete.onclick = () => {
  const editId = wishMessageSave.dataset.editId;

  if(!editId) return;

  if(!confirm('Hapus pesan ini?')) return;

  wishMessages = wishMessages.filter(
    item => String(item.id) !== editId
  );

  try{
    saveWishMessages();
    toast('Pesan berhasil dihapus');

    wishMessageSave.dataset.editId = '';
    wishMessageDelete.hidden = true;

    showWishMessageView();
  }catch(error){
    console.error(error);
    toast('Gagal menghapus pesan');
  }
};


// HITUNG KARAKTER PESAN
wishMessageInput.addEventListener('input', () => {
  wishMessageCounter.textContent =
    `${wishMessageInput.value.length} / 1200`;
});
// =====================================
// ROOM 3 - SAVED PORTRAIT GALLERY
// GRID MENGIKUTI ROOM 4
// FOTO DAN BINGKAI RASIO POTRET 3:4
// TOMBOL SIMPAN IKON SAJA (↓)
// NOTIFIKASI BERHASIL TERSIMPAN 5 DETIK
// TOMBOL HAPUS DENGAN KONFIRMASI
// FITUR ZOOM FOTO TETAP AKTIF
// =====================================


function renderGallery() {
  const g = document.querySelector('#gallery');
  const photos = getPhotos();

  g.innerHTML = '';
  g.className = 'memory-grid portrait-grid';

  if (!photos.length) {
    g.innerHTML = `
      <div class="media-empty portrait-empty">
        Belum ada potret tersimpan.
        Ambil sebuah potret di Selfie Studio untuk memulai cerita.
      </div>
    `;
    return;
  }

  let migrated = false;

  photos.forEach(photo => {
    if (!photo.caption) {
      photo.caption = generatePortraitCaption(photos);
      migrated = true;
    }
  });

  if (migrated) savePhotos(photos, toast);

  photos.forEach((photo, idx) => {
    const card = document.createElement('div');
    card.className = 'memory portrait-memory';

    // NOMOR DAN TANGGAL
    const head = document.createElement('div');
    head.className = 'portrait-memory-head';

    const number = document.createElement('span');
    number.textContent = `POTRET #${String(photos.length - idx).padStart(2, '0')}`;

    const date = document.createElement('span');
    date.textContent = formatPhotoTime(photo.id);

    head.append(number, date);

    // FOTO
    const img = document.createElement('img');
    img.alt = photo.caption;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.onclick = () => openFullModal(img.src, photo.caption);




    // CAPTION MENGIKUTI ROOM 4
    const caption = document.createElement('p');
    caption.textContent = photo.caption;

    // TOMBOL SIMPAN DAN HAPUS
    const actions = document.createElement('div');
    actions.className = 'portrait-memory-actions';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'portrait-icon-btn portrait-save-btn';
    saveBtn.innerHTML = '<span aria-hidden="true">↓</span>';
    saveBtn.title = 'Simpan potret ke perangkat';
    saveBtn.setAttribute('aria-label', 'Simpan potret');

    saveBtn.onclick = () => downloadPhoto(
      photo.src,
      photo.id,
      () => toast('Berhasil tersimpan')
    );

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'portrait-icon-btn portrait-delete-btn';
    deleteBtn.innerHTML = '<span aria-hidden="true">🗑</span>';
    deleteBtn.title = 'Hapus potret';
    deleteBtn.setAttribute('aria-label', 'Hapus potret');

    deleteBtn.onclick = () => {
      if (!confirm('Hapus potret ini dari koleksi kenanganmu?')) return;

      const updated = getPhotos().filter(
        item => item.id !== photo.id
      );

      if (savePhotos(updated, toast)) {
        renderGallery();
        toast('Potret berhasil dihapus');
      }
    };

    card.append(head, img, caption, actions);
    actions.append(saveBtn, deleteBtn);
    g.append(card);

    // MULAI MEMUAT FOTO
    img.src = photo.src;
  });
}

  // =====================================
  // FUNGSI RENDER OUR MEMORIES
  // =====================================

  function renderMemories() {
    const g = document.querySelector('#memories');
    const vg = document.querySelector('#videos');

    if (!g || !vg) return;

    // =====================================
    // CEK STATUS GALERI
    // =====================================

    if (
      g.dataset.rendered === 'true' &&
      vg.dataset.rendered === 'true'
    ) {
      return;
    }

    g.dataset.rendered = 'true';
    vg.dataset.rendered = 'true';

    g.innerHTML = '';
    vg.innerHTML = '';
    storyVideos.clear();

    // =====================================
    // FOTO OUR MEMORIES
    // =====================================

    const photoItems = (STORY_MEDIA?.photos || [])
      .map((item, idx) => {
        const src = resolveMediaPath(MEDIA_PATHS.photoFolder, item);

        const caption =
          typeof item === 'object' && item?.caption
            ? String(item.caption).trim()
            : `Our memory #${idx + 1}`;

        return { src, caption };
      })
      .filter(item => item.src);

    if (!photoItems.length) {
      g.innerHTML = `<div class="media-empty">
        Letakkan foto di <b>${MEDIA_PATHS.photoFolder}</b>
        lalu daftarkan namanya di <b>js/config/media-config.js</b>.
      </div>`;
    } else {
      let loadedPhotos = 0;
      let settledPhotos = 0;

      function renderPhoto(item, idx) {
        const d = document.createElement('div');
        d.className = 'memory';

        const im = document.createElement('img');
        im.alt = item.caption;
        im.decoding = 'async';
        im.loading = idx < 2 ? 'eager' : 'lazy';

        if (idx === 0) {
          im.fetchPriority = 'high';
        }

        im.onload = () => {
          loadedPhotos++;
          settledPhotos++;
        };

        im.onerror = () => {
          settledPhotos++;
          d.remove();

          if (
            settledPhotos === photoItems.length &&
            loadedPhotos === 0 &&
            !g.querySelector('.memory')
          ) {
            g.innerHTML = `<div class="media-empty">
              Foto tidak ditemukan. Periksa folder
              <b>${MEDIA_PATHS.photoFolder}</b>.
            </div>`;
          }
        };

        im.onclick = () => openFullModal(im.src, item.caption);

        const p = document.createElement('p');
        p.textContent = item.caption;

        d.append(im, p);
        g.append(d);

        // Mulai memuat setelah elemen dibuat.
        im.src = item.src;
      }

      // =====================================
      // BATCH LOADING FOTO
      // =====================================

      let photoIndex = 0;

      function renderPhotoBatch() {
        const end = Math.min(photoIndex + 8, photoItems.length);

        while (photoIndex < end) {
          renderPhoto(photoItems[photoIndex], photoIndex);
          photoIndex++;
        }

        if (photoIndex < photoItems.length) {
          requestAnimationFrame(renderPhotoBatch);
        }
      }

      renderPhotoBatch();
    }

    

    // =====================================
    // VIDEO OUR MEMORIES
    // =====================================

    const videoItems = (STORY_MEDIA?.videos || [])
      .map((item, idx) => {
        const src = resolveMediaPath(MEDIA_PATHS.videoFolder, item);

        const label =
          typeof item === 'object' && item?.label
            ? String(item.label).trim()
            : `Video cerita #${idx + 1}`;

        return { src, label };
      })
      .filter(item => item.src);

    if (!videoItems.length) {
      vg.innerHTML = `<div class="media-empty">
        Letakkan video di <b>${MEDIA_PATHS.videoFolder}</b>
        lalu daftarkan namanya di <b>js/config/media-config.js</b>.
      </div>`;
    } else {
      let loadedVideos = 0;
      let settledVideos = 0;

      // =====================================
      // VIDEO LAZY LOADING
      // =====================================

      const videoObserver = 'IntersectionObserver' in window
        ? new IntersectionObserver(entries => {
            entries.forEach(entry => {
              if (!entry.isIntersecting) return;

              const vid = entry.target.querySelector('video');

              if (vid && vid.dataset.loaded !== 'true') {
                vid.dataset.loaded = 'true';
                vid.src = vid.dataset.src;
                vid.load();
                vid.removeAttribute('data-src');
              }

              videoObserver.unobserve(entry.target);
            });
          }, { rootMargin: '300px' })
        : null;

      function loadVideo(vid, src) {
        if (vid.dataset.loaded === 'true') return;

        vid.dataset.loaded = 'true';
        vid.src = src;
        vid.load();
        vid.removeAttribute('data-src');
      }

      // =====================================
      // BATCH LOADING VIDEO
      // =====================================

      let videoIndex = 0;

      function renderVideoBatch() {
        const end = Math.min(videoIndex + 4, videoItems.length);

        while (videoIndex < end) {
          const item = videoItems[videoIndex];

          const card = document.createElement('article');
          card.className = 'video-card';

          const vid = document.createElement('video');
          vid.controls = true;
          vid.preload = 'none';
          vid.playsInline = true;
          vid.dataset.src = item.src;

          bindVideoMusicSync(vid);

          vid.onloadedmetadata = () => {
            loadedVideos++;
            settledVideos++;
          };

          vid.onerror = () => {
            settledVideos++;
            storyVideos.delete(vid);
            card.remove();

            if (
              settledVideos === videoItems.length &&
              loadedVideos === 0 &&
              !vg.querySelector('.video-card')
            ) {
              vg.innerHTML = `<div class="media-empty">
                Video tidak ditemukan. Periksa folder
                <b>${MEDIA_PATHS.videoFolder}</b>.
              </div>`;
            }
          };

          // =====================================
          // KONTROL VIDEO
          // =====================================

          const foot = document.createElement('div');
          foot.className = 'video-card-foot';

          const lbl = document.createElement('p');
          lbl.textContent = item.label;

          const expandBtn = document.createElement('button');
          expandBtn.type = 'button';
          expandBtn.className = 'btn btn-secondary';
          expandBtn.textContent = 'Lihat Luas';

          expandBtn.onclick = () => {
            loadVideo(vid, item.src);
            vid.pause();
            openVideoModal(item.src);
          };

          foot.append(lbl, expandBtn);
          card.append(vid, foot);
          vg.append(card);

          if (videoObserver) {
            videoObserver.observe(card);
          } else {
            loadVideo(vid, item.src);
          }

          videoIndex++;
        }

        if (videoIndex < videoItems.length) {
          requestAnimationFrame(renderVideoBatch);
        }
      }

      renderVideoBatch();
    }
  }

  // =====================================
  // MODAL CONTROL
  // =====================================

  document.querySelector('#closeModal').onclick = () => closeModal(false);

  document.querySelector('#modal').onclick = e => {
    if (e.target.id === 'modal') closeModal(false);
  };

  // =====================================
  // BIRTHDAY LETTER
  // =====================================

  let typed = false;

  const letterText = `Untuk kamu yang selalu punya tempat istimewa di hatiku,

Selamat ulang tahun, sayang. ❤️

Semoga hari ini membawa banyak kebahagiaan untukmu. Terima kasih sudah hadir dan menjadi bagian indah dalam hidupku. Aku mungkin tidak selalu pandai mengungkapkan perasaan, tetapi aku ingin kamu tahu bahwa kehadiranmu sangat berarti bagiku.

Semoga semua harapan yang kamu simpan perlahan menjadi nyata. Semoga langkahmu selalu dimudahkan, hatimu selalu dikuatkan, dan senyummu tidak pernah kehilangan alasannya.

Aku ingin terus menemanimu, merayakan hal-hal kecil bersamamu, melewati hari-hari sulit bersamamu, dan menciptakan lebih banyak kenangan indah.

Tetaplah menjadi dirimu sendiri. Kamu berharga, kamu istimewa, dan kamu selalu punya tempat di hatiku.

Dengan penuh cinta,
Seseorang yang selalu menyayangimu. ❤️`;

  function typeLetter() {
    if (typed) return;

    typed = true;

    const el = document.querySelector('#letter');
    let i = 0;

    const go = () => {
      el.textContent = letterText.slice(0, i++);

      if (i <= letterText.length) {
        setTimeout(go, 22);
      }
    };

    go();
  }

  // =====================================
  // BACKGROUND MUSIC CONTROL
  // =====================================

  musicBtn.onclick = () => {
    if (!bgMusic.paused) {
      musicEnabledByUser = false;
      pausedByVideo = false;
      pausedByPhoto = false;
      bgMusicWasPlayingBeforeWishVideo = false;
      pauseMusic(true, 'manual');
      return;
    }

    playMusic(true, true);
  };

 // =====================================
// ROOM 6 - LOVE QUEST
// =====================================
 
// =====================================
// ROOM LEVEL - 30 PESAN ROMANTIS & LUCU
// =====================================

const LOVE_QUEST_MESSAGES = [
  '🥰 Kamu itu aneh, ya. Aku sudah tahu semua tingkahmu, sudah hafal kebiasaanmu, bahkan sudah tahu kalau kamu kadang menyebalkan. Tapi anehnya, bukannya bosan, aku malah semakin sayang. Ini hati apa lem super kuat, sih? Sekali nempel sama kamu, susah banget dilepas! 😂',

  '😘 Kalau setiap kali aku memikirkanmu mendapatkan uang, mungkin sekarang aku sudah jadi miliarder. Soalnya kamu muncul terus di pikiranku, bahkan saat aku sedang sibuk sekalipun. Jadi kalau suatu hari aku kaya raya, jangan lupa kamu punya saham terbesar di hatiku! 🤣💗',

  '🧸 Aku sebenarnya ingin marah kalau kamu bikin aku kesal, tetapi setiap melihat wajahmu, niat marahku langsung berubah menjadi ingin mencubit pipimu. Kamu beruntung sekali punya wajah selucu itu, karena kalau tidak, mungkin sudah kena ceramah panjang dariku! 🤭',

  '💋 Aku nggak butuh alarm mahal untuk bangun pagi, cukup ingat kalau ada kamu yang harus aku sayangi setiap hari. Tapi kalau boleh jujur, aku juga butuh notifikasi darimu supaya semangatku nggak kesiangan. 😂❤️',

  '🥺 Kalau kamu merasa dirimu biasa saja, coba pinjam mataku sebentar. Biar kamu tahu bagaimana seseorang bisa terlihat begitu istimewa hanya karena senyumnya. Tapi hati-hati, jangan lama-lama, nanti kamu malah jatuh cinta lagi sama dirimu sendiri! 😆💕',

  '🍓 Kamu itu seperti makanan kesukaanku, selalu berhasil membuatku bahagia meskipun dinikmati berulang kali. Bedanya, kalau makanan bisa bikin kenyang, kamu bisa bikin hatiku penuh. Walaupun kadang tingkahmu juga bikin kepalaku penuh! 🤣',

  '🐻 Aku punya cita-cita sederhana, yaitu menjadi alasan kamu tersenyum setiap hari. Kalau bisa, aku juga ingin menjadi alasan kamu tertawa sampai sakit perut. Tapi jangan sampai tertawa melihat wajahku, ya, aku maunya kamu tertawa karena candaan, bukan karena kasihan! 😂',

  '💗 Kadang aku berpikir, mungkin aku harus berterima kasih kepada semesta karena sudah mempertemukan kita. Sebab kalau tidak, siapa lagi yang akan aku ganggu setiap hari, siapa lagi yang akan aku rindukan, dan siapa lagi yang akan menjadi korban rayuan recehku? 🤭',

  '😍 Kamu tahu apa bedanya kamu dengan bintang? Bintang memang indah dilihat dari jauh, tetapi kamu lebih indah ketika berada dekat denganku. Jadi jangan jauh-jauh, ya. Aku belum punya teleskop untuk melihatmu setiap saat! 🔭💕',

  '🫶 Aku nggak janji akan selalu membuatmu tertawa setiap detik, karena kadang aku juga bisa jadi manusia paling menyebalkan sedunia. Tapi aku janji akan terus berusaha membuatmu merasa dicintai, bahkan pada hari-hari ketika senyummu sedang sulit muncul. ❤️',

  '🤣 Sepertinya kamu harus mengganti nama kontakmu di HP-ku menjadi "Penyebab Senyum Mendadak". Soalnya setiap namamu muncul, bibirku langsung tersenyum sendiri. Kalau ada yang bertanya kenapa aku senyum-senyum, ya salahkan saja kamu! 😂',

  '🌷 Aku suka caramu membuat hal sederhana terasa istimewa. Bahkan obrolan nggak penting sekalipun bisa menjadi momen yang ingin aku ulang. Ternyata bahagia itu nggak harus mahal, terkadang cukup kamu, aku, dan percakapan absurd yang nggak ada ujungnya. 🥰',

  '😚 Kalau aku punya mesin waktu, aku nggak akan menggunakannya untuk mengubah masa lalu. Aku justru ingin mengulang momen pertama kali mengenalmu, supaya bisa merasakan lagi bagaimana rasanya jatuh hati kepada orang yang sekarang menjadi kesayanganku. 💞',

  '🐣 Aku ingin mengajukan komplain kepada kamu. Sejak kapan kamu boleh membuat seseorang sekangen ini? Belum juga lama berpisah, rasanya sudah ingin bertemu lagi. Tolong segera bertanggung jawab dengan memberikan satu pelukan panjang! 🤗',

  '💝 Kamu nggak perlu menjadi orang paling sempurna di dunia, karena aku juga bukan manusia sempurna. Kita cukup menjadi dua manusia yang kadang lucu, kadang menyebalkan, kadang salah paham, tetapi tetap mau saling memahami. Asalkan jangan sama-sama keras kepala, nanti siapa yang mengalah? 😂',

  '🥹 Aku suka ketika kamu tertawa lepas. Rasanya seperti melihat matahari muncul setelah hujan panjang. Jadi kalau suatu hari aku melakukan hal konyol hanya untuk membuatmu tertawa, jangan heran. Harga diri boleh turun sedikit, yang penting senyummu naik! 🤣💗',

  '💌 Kalau rindu bisa diukur, mungkin rinduku sudah melewati batas maksimal alat ukur. Kalau sayang bisa ditimbang, mungkin timbangan sudah menyerah. Dan kalau cinta bisa dihitung, kalkulatorku pasti sudah minta pensiun karena kamu! 😂❤️',

  '🧁 Aku ingin menjadi orang yang kamu cari ketika sedang bahagia maupun sedih. Tapi ada satu syarat tambahan: kalau sedang makan enak, jangan lupa ajak aku juga. Aku ingin menjadi pasangan yang romantis sekaligus teman menghabiskan makananmu! 🤭',

  '🌙 Aku nggak tahu apakah aku bisa menjadi orang paling hebat dalam hidupmu, tetapi aku ingin menjadi orang yang selalu berusaha membuatmu merasa berharga. Dan kalau kamu sedang merasa kurang percaya diri, tenang saja, aku siap menjadi penggemar nomor satumu dengan tepuk tangan paling heboh! 👏💕',

  '😆 Katanya cinta itu buta, tetapi cintaku kepadamu sepertinya punya mata yang sangat tajam. Soalnya aku bisa melihat semua kebiasaan kecilmu, bahkan kebiasaan menyebalkan yang kadang kamu sembunyikan. Tenang, semuanya tetap aku sayang, meskipun kadang ingin aku laporkan ke pihak berwajib! 🤣',

  '🎀 Aku ingin mengoleksi banyak hal bersamamu: foto-foto lucu, cerita memalukan, kenangan indah, dan momen-momen kecil yang mungkin suatu hari membuat kita tertawa ketika mengingatnya. Pokoknya aku ingin punya album kehidupan yang isinya banyak sekali cerita tentang kita. 💗',

  '🥰 Kalau suatu hari kamu bertanya apakah aku masih menyayangimu, jawabanku tetap iya. Bahkan kalau kamu bertanya seratus kali, aku akan menjawab seratus kali juga. Walaupun setelah pertanyaan ke-101, mungkin aku akan menjawab sambil membawa papan bertuliskan: "MASIH SAYANG, SAYANGKU!" 😂',

  '🐼 Kamu itu seperti boneka kesayangan, rasanya ingin selalu dekat, ingin dipeluk, dan kadang ingin dicubit karena terlalu menggemaskan. Bedanya, kamu bisa membalas cubitanku, jadi aku harus berhati-hati agar tidak kalah dalam pertandingan manja! 🤣',

  '💞 Aku berharap kita selalu punya waktu untuk saling menggoda, saling bercerita, dan saling membuat tertawa. Karena aku nggak ingin hubungan kita hanya dipenuhi kata-kata romantis, tetapi juga dipenuhi tawa yang membuat kita lupa sejenak pada beratnya dunia. 🫂',

  '🍒 Kalau kamu merasa hari ini kurang menyenangkan, sini aku kasih sedikit rayuan. Kamu itu tetap cantik atau tampan meskipun rambut berantakan, tetap menggemaskan meskipun sedang ngambek, dan tetap menjadi favoritku meskipun sedang banyak maunya. Nah, sekarang senyum dulu, dong! 😘',

  '😂 Aku kadang iri dengan HP-ku. Dia bisa melihat fotomu kapan saja, bisa menyimpan banyak kenanganmu, bahkan bisa menerima pesan darimu lebih cepat daripada aku. Tapi tenang, HP-ku hanya tempat menyimpan fotomu, sedangkan tempat paling istimewa untukmu tetap ada di hatiku! ❤️',

  '🌻 Aku ingin terus mengenalmu, bahkan ketika rambut kita nanti mulai berubah warna dan langkah kita tidak secepat sekarang. Aku ingin tetap bisa menggoda kamu, mengajakmu tertawa, dan bilang bahwa kamu masih menjadi orang paling manis di mataku. Walaupun mungkin nanti kita sudah harus pakai kacamata untuk membaca pesan cinta! 🤓💗',

  '🥺 Jangan pernah berpikir bahwa kamu harus selalu terlihat bahagia di depanku. Kamu boleh mengeluh, boleh menangis, boleh bercerita tentang hari yang buruk. Aku nggak akan meminta kamu selalu tersenyum. Tapi kalau sudah selesai menangis, izinkan aku mencoba membuatmu tertawa lagi dengan lelucon recehku. 🤗',

  '💍 Kalau cinta adalah sebuah perjalanan, aku nggak ingin hanya menikmati bagian jalannya yang mulus. Aku juga ingin tetap berjalan bersamamu ketika ada tanjakan, hujan, dan jalan yang berliku. Walaupun kalau tersesat, kita harus sepakat tidak saling menyalahkan dan segera mencari jalan sambil tetap bergandengan tangan. 😂❤️',

  '🎂 Sayangku, aku cuma ingin kamu tahu bahwa kehadiranmu adalah salah satu hal yang paling aku syukuri. Terima kasih sudah menjadi orang yang bisa membuatku tersenyum, tertawa, kesal, rindu, dan jatuh cinta berkali-kali dalam waktu yang bersamaan. Tetaplah menjadi dirimu sendiri, ya. Jangan terlalu berubah, karena aku sudah terlanjur jatuh cinta dengan versi kamu yang sekarang. Tapi kalau mau berubah, berubah jadi semakin sayang sama aku juga boleh! 🤣🥰💗'
];

const LOVE_QUEST_STORAGE = 'birthday_love_quest_v1';

let loveQuestState;

try {
  const saved = JSON.parse(localStorage.getItem(LOVE_QUEST_STORAGE));

  loveQuestState = {
    unlocked: Math.min(30, Math.max(1, Number(saved?.unlocked) || 1)),
    completed: Array.isArray(saved?.completed)
      ? [...new Set(saved.completed.filter(
          n => Number.isInteger(n) && n >= 1 && n <= 30
        ))]
      : []
  };
} catch {
  loveQuestState = {
    unlocked: 1,
    completed: []
  };
}

function saveLoveQuestState() {
  localStorage.setItem(
    LOVE_QUEST_STORAGE,
    JSON.stringify(loveQuestState)
  );
}

let pendingLoveLevel = null;

function renderLoveQuest() {
  const grid = document.querySelector('#loveLevelGrid');
  const progressText = document.querySelector('#loveProgressText');
  const progressBar = document.querySelector('#loveProgressBar');

  if (!grid || !progressText || !progressBar) return;

  grid.innerHTML = '';

  LOVE_QUEST_MESSAGES.forEach((message, index) => {
    const level = index + 1;
    const unlocked = level <= loveQuestState.unlocked;
    const completed = loveQuestState.completed.includes(level);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'love-level';

    if (unlocked) button.classList.add('unlocked');
    if (completed) button.classList.add('completed');

    button.disabled = !unlocked;

    const icon = document.createElement('span');
    icon.className = 'love-level-icon';
    icon.textContent = completed ? '💙' : unlocked ? '🔓' : '🔒';

    const number = document.createElement('span');
    number.className = 'love-level-number';
    number.textContent = `LEVEL ${String(level).padStart(2, '0')}`;

    const status = document.createElement('span');
    status.className = 'love-level-status';
    status.textContent = completed
      ? 'Sudah dibaca'
      : unlocked
        ? 'Buka cerita'
        : 'Masih terkunci';

    button.append(icon, number, status);

    if (unlocked) {
      button.addEventListener('click', () => {
        pendingLoveLevel = level;

        document.querySelector('#loveQuestListView').hidden = true;
        document.querySelector('#loveQuestReadingView').hidden = true;
        document.querySelector('#loveConfirm').hidden = false;
        updateRoomNavigation();
      });
    }

    grid.append(button);
  });

  const count = loveQuestState.completed.length;

  progressText.textContent = `${count} / 30`;
  progressBar.style.width = `${(count / 30) * 100}%`;
}


// TOMBOL BATAL
document.querySelector('#loveCancelBtn').onclick = () => {
  pendingLoveLevel = null;

  document.querySelector('#loveConfirm').hidden = true;
  document.querySelector('#loveQuestReadingView').hidden = true;
  document.querySelector('#loveQuestListView').hidden = false;

  updateRoomNavigation();
};

// TOMBOL BUKA
document.querySelector('#loveOpenBtn').onclick = () => {
  if (pendingLoveLevel === null) return;

  const level = pendingLoveLevel;
  pendingLoveLevel = null;

  openLoveLevel(level);
};


// BUKA KARTU BACAAN
function openLoveLevel(level) {
  if (level < 1 || level > 30 || level > loveQuestState.unlocked) {
    return;
  }

  const listView = document.querySelector('#loveQuestListView');
  const confirmView = document.querySelector('#loveConfirm');
  const readingView = document.querySelector('#loveQuestReadingView');

  const levelLabel = document.querySelector('#loveLetterLevel');
  const title = document.querySelector('#loveLetterTitle');
  const message = document.querySelector('#loveLetterText');
  const backButton = document.querySelector('#loveBackBtn');

  if (!listView || !confirmView || !readingView ||
      !levelLabel || !title || !message || !backButton) {
    return;
  }

  levelLabel.textContent = `LEVEL ${String(level).padStart(2, '0')}`;

  title.textContent = level === 30
    ? 'Satu cerita terakhir...'
    : 'Khusus untuk kamu...';

  message.textContent = LOVE_QUEST_MESSAGES[level - 1];

  if (!loveQuestState.completed.includes(level)) {
    loveQuestState.completed.push(level);
  }

  if (level === loveQuestState.unlocked && level < 30) {
    loveQuestState.unlocked = level + 1;
  }

  saveLoveQuestState();
  renderLoveQuest();

  listView.hidden = true;
  confirmView.hidden = true;
  readingView.hidden = false;

  updateRoomNavigation();

  backButton.onclick = () => {
    readingView.hidden = true;
    confirmView.hidden = true;
    listView.hidden = false;

    renderLoveQuest();
    updateRoomNavigation();
  };

  readingView.scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  });
}

// ATUR NAVIGASI GLOBAL
function hideWishGlobalNav(){
  const nav = document.querySelector('#roomNav');
  if(!nav) return;

  nav.style.setProperty('display', 'none', 'important');
}

function showWishGlobalNav(){
  const nav = document.querySelector('#roomNav');
  if(!nav) return;

  nav.style.removeProperty('display');
}
// =====================================
// INITIALIZE BIRTHDAY STORY
// =====================================

showRoom(0);
