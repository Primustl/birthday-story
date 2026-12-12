/** Camera lifecycle controller with protection against late getUserMedia results. */
export function createCameraController({ videoElement, toggleButton, toast }) {
  let activeStream = null;
  let facing = 'user';
  let requestVersion = 0;

  function syncMirror() {
    if (videoElement) videoElement.classList.toggle('is-front', facing === 'user');
  }

  function stop() {
    // Invalidates any camera permission request that is still in flight.
    requestVersion += 1;
    if (activeStream) {
      activeStream.getTracks().forEach(track => track.stop());
      activeStream = null;
    }
    if (videoElement) videoElement.srcObject = null;
    if (toggleButton) toggleButton.textContent = 'Aktifkan Kamera';
  }

  async function start() {
    if (activeStream) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      toast('Kamera memerlukan browser yang mendukung dan koneksi HTTPS atau localhost.');
      return false;
    }

    const thisRequest = ++requestVersion;
    syncMirror();
    try {
      const requestedStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing } },
        audio: false
      });

      // The user may have left the camera room while permission was pending.
      if (thisRequest !== requestVersion) {
        requestedStream.getTracks().forEach(track => track.stop());
        return false;
      }

      activeStream = requestedStream;
      if (videoElement) videoElement.srcObject = activeStream;
      if (toggleButton) toggleButton.textContent = 'Matikan Kamera';
      return true;
    } catch {
      if (thisRequest === requestVersion) {
        toast('Kamera belum dapat diakses. Izinkan kamera di browser.');
      }
      return false;
    }
  }

  async function flip() {
    facing = facing === 'user' ? 'environment' : 'user';
    syncMirror();
    stop();
    const started = await start();
    if (started) toast(facing === 'user' ? 'Kamera depan aktif' : 'Kamera belakang aktif');
  }

  return {
    start,
    stop,
    flip,
    get stream() { return activeStream; },
    get facing() { return facing; }
  };
}
