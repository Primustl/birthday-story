let audioContext;

export function getAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error('Web Audio API tidak didukung browser ini.');
  audioContext ||= new AudioContextClass();
  if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
  return audioContext;
}

export function playShutterSound() {
  try {
    const context = getAudioContext();
    const now = context.currentTime;
    const triggerClick = (offset, frequency, duration, amplitude) => {
      const length = Math.max(1, Math.floor(context.sampleRate * duration));
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const channel = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) channel[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.28));
      const source = context.createBufferSource();
      source.buffer = buffer;
      const bandpass = context.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(frequency, now + offset);
      bandpass.Q.setValueAtTime(2.2, now + offset);
      const gain = context.createGain();
      gain.gain.setValueAtTime(amplitude, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + duration);
      source.connect(bandpass);
      bandpass.connect(gain);
      gain.connect(context.destination);
      source.start(now + offset);
    };
    triggerClick(0, 2200, 0.035, 0.55);
    triggerClick(0.055, 1650, 0.045, 0.45);
  } catch { /* Efek suara bersifat opsional; kamera tetap dapat digunakan. */ }
}
