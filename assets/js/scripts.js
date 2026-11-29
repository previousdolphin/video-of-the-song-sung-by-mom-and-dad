/* ========================================================================
   HOME MOVIE ARCHIVE — INTERACTIVE PLAYBACK & ARCHIVE MANAGEMENT
   ======================================================================== */

(function(){
  'use strict';

  /* ---- DOM ELEMENTS ---- */
  const video = document.getElementById('stageVideo');
  const filmFrame = document.getElementById('filmFrame');
  const canvas = document.getElementById('filmCanvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  
  const playOverlay = document.getElementById('playOverlay');
  const transport = document.getElementById('transport');
  const toggleBtn = document.getElementById('toggleBtn');
  const scrubber = document.getElementById('scrubber');
  const timeDisplay = document.getElementById('timeDisplay');
  const muteBtn = document.getElementById('muteBtn');
  const endCard = document.getElementById('endCard');
  const replayBtn = document.getElementById('replayBtn');
  const watchNote = document.getElementById('watchNote');
  const chipRuntime = document.getElementById('chipRuntime');

  const aboutCard = document.querySelector('.about__card');
  const guestbookCard = document.querySelector('.guestbook__card');

  /* ---- STATE ---- */
  let isPlaying = false;
  let isMuted = false;
  let videoDuration = 0;
  let hasInteracted = false;
  let leaderCanvas = null;

  /* ---- UTILITY: Format time ---- */
  function formatTime(seconds) {
    if (!isFinite(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  /* ---- UTILITY: Draw countdown leader ---- */
  function drawLeader(progress) {
    if (!canvas || !ctx) return;
    
    const w = canvas.width;
    const h = canvas.height;
    
    ctx.fillStyle = '#1c1713';
    ctx.fillRect(0, 0, w, h);
    
    /* frame number & countdown */
    const frameNum = Math.floor(progress * 36);
    ctx.fillStyle = '#ece1cb';
    ctx.font = 'bold 48px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(frameNum.toString(), w / 2, h / 2 - 40);
    
    ctx.font = '24px "Courier New", monospace';
    ctx.fillText('▼', w / 2, h / 2);
    
    const countdown = Math.max(0, Math.ceil((1 - progress) * 10));
    ctx.font = 'bold 36px "Courier New", monospace';
    ctx.fillText(countdown.toString(), w / 2, h / 2 + 50);
  }

  /* ---- VIDEO: Metadata loaded ---- */
  if (video) {
    video.addEventListener('loadedmetadata', function() {
      videoDuration = this.duration;
      if (chipRuntime) {
        chipRuntime.textContent = `RUNTIME ${formatTime(videoDuration)}`;
      }
      scrubber.max = 100;
      updateTimeDisplay();
    }, { once: false });
  }

  /* ---- VIDEO: Time update ---- */
  if (video) {
    video.addEventListener('timeupdate', function() {
      const progress = videoDuration > 0 ? this.currentTime / videoDuration : 0;
      scrubber.value = progress * 100;
      updateTimeDisplay();
      drawLeader(progress);
    });
  }

  /* ---- VIDEO: Ended ---- */
  if (video) {
    video.addEventListener('ended', function() {
      isPlaying = false;
      toggleBtn.textContent = '▶';
      toggleBtn.setAttribute('aria-label', 'Play');
      showEndCard();
    });
  }

  /* ---- VIDEO: Error handler ---- */
  if (video) {
    video.addEventListener('error', function() {
      if (watchNote) {
        watchNote.textContent = '⚠ Video could not load. Check your connection and try refreshing.';
      }
    });
  }

  /* ---- UPDATE TIME DISPLAY ---- */
  function updateTimeDisplay() {
    if (!video || !timeDisplay) return;
    timeDisplay.textContent = `${formatTime(video.currentTime)} / ${formatTime(videoDuration)}`;
  }

  /* ---- PLAY OVERLAY: Click to play ---- */
  if (playOverlay && video) {
    playOverlay.addEventListener('click', function() {
      playOverlay.classList.remove('is-visible');
      transport.removeAttribute('hidden');
      video.play().catch(err => {
        console.warn('Play failed:', err);
        if (watchNote) {
          watchNote.textContent = '⚠ Could not start playback. Try again.';
        }
      });
      isPlaying = true;
      hasInteracted = true;
      toggleBtn.textContent = '⏸';
      toggleBtn.setAttribute('aria-label', 'Pause');
      hideEndCard();
    });

    playOverlay.addEventListener('keypress', function(e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.click();
      }
    });
  }

  /* ---- TOGGLE PLAY/PAUSE ---- */
  if (toggleBtn && video) {
    toggleBtn.addEventListener('click', function() {
      if (isPlaying) {
        video.pause();
        toggleBtn.textContent = '▶';
        toggleBtn.setAttribute('aria-label', 'Play');
        isPlaying = false;
      } else {
        video.play().catch(err => {
          console.warn('Play failed:', err);
        });
        toggleBtn.textContent = '⏸';
        toggleBtn.setAttribute('aria-label', 'Pause');
        isPlaying = true;
      }
    });
  }

  /* ---- SCRUBBER: Seek ---- */
  if (scrubber && video) {
    scrubber.addEventListener('input', function() {
      const progress = parseFloat(this.value) / 100;
      video.currentTime = progress * videoDuration;
    });
  }

  /* ---- MUTE BUTTON ---- */
  if (muteBtn && video) {
    muteBtn.addEventListener('click', function() {
      isMuted = !isMuted;
      video.muted = isMuted;
      muteBtn.setAttribute('aria-pressed', isMuted);
      muteBtn.textContent = isMuted ? '🔇' : '🔊';
    });
  }

  /* ---- END CARD: Show ---- */
  function showEndCard() {
    if (endCard) {
      endCard.removeAttribute('hidden');
    }
    if (transport) {
      transport.setAttribute('hidden', '');
    }
  }

  /* ---- END CARD: Hide ---- */
  function hideEndCard() {
    if (endCard) {
      endCard.setAttribute('hidden', '');
    }
  }

  /* ---- REPLAY BUTTON ---- */
  if (replayBtn && video) {
    replayBtn.addEventListener('click', function() {
      video.currentTime = 0;
      hideEndCard();
      transport.removeAttribute('hidden');
      video.play().catch(err => {
        console.warn('Replay failed:', err);
      });
      isPlaying = true;
      toggleBtn.textContent = '⏸';
      toggleBtn.setAttribute('aria-label', 'Pause');
      scrubber.value = 0;
      updateTimeDisplay();
    });
  }

  /* ---- SCROLL-IN ANIMATIONS ---- */
  function setupScrollObserver() {
    if (!('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
        }
      });
    }, {
      threshold: 0.15,
      rootMargin: '0px 0px -50px 0px'
    });

    if (aboutCard) observer.observe(aboutCard);
    if (guestbookCard) observer.observe(guestbookCard);
  }

  setupScrollObserver();

  /* ---- INIT CANVAS SIZE ---- */
  function resizeCanvas() {
    if (!canvas || !filmFrame) return;
    canvas.width = filmFrame.offsetWidth;
    canvas.height = filmFrame.offsetHeight;
    drawLeader(0);
  }

  if (canvas && filmFrame) {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
  }

  /* ---- PAUSE ON VISIBILITY CHANGE ---- */
  document.addEventListener('visibilitychange', function() {
    if (document.hidden && video && isPlaying) {
      video.pause();
    }
  });

})();