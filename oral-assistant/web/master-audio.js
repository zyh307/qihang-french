export const masterSoundMessage = 'qihang-master-sound';
export const masterSoundRequest = 'qihang-master-sound-request';

const embedded = typeof window !== 'undefined' && window.parent !== window;
let enabled = !embedded;
const listeners = new Set();
const activeMedia = new Set();
const configuredMedia = new WeakSet();

export const masterSoundEnabled = () => enabled;

export function setMasterSound(value) {
  if (enabled === value) return;
  enabled = value;
  for (const sync of activeMedia) sync();
  for (const listener of listeners) listener(enabled);
}

export function onMasterSoundChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function manageMediaSound(player, localMute) {
  if (configuredMedia.has(player)) return player;
  configuredMedia.add(player);
  let priorMute;
  function sync() {
    if (localMute) player.muted = !enabled || localMute();
    else if (!enabled) {
      priorMute ??= player.muted;
      if (!player.muted) player.muted = true;
    } else if (priorMute !== undefined) {
      player.muted = priorMute;
      priorMute = undefined;
    }
  }
  const playing = () => { activeMedia.add(sync); sync(); };
  const idle = () => activeMedia.delete(sync);
  player.addEventListener('play', playing);
  for (const event of ['pause', 'ended', 'error', 'emptied']) player.addEventListener(event, idle);
  player.addEventListener('volumechange', () => { if (!enabled && !player.muted) sync(); });
  if (!player.paused) playing();
  else sync();
  return player;
}

function isLoopback(origin) {
  try {
    const url = new URL(origin);
    return ['http:', 'https:'].includes(url.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  } catch { return false; }
}

if (embedded) {
  window.addEventListener('message', event => {
    if (event.source !== window.parent || event.data?.type !== masterSoundMessage || typeof event.data.enabled !== 'boolean') return;
    if (event.origin === location.origin || (isLoopback(event.origin) && isLoopback(location.origin))) {
      setMasterSound(event.data.enabled);
    }
  });
  window.parent.postMessage({type:masterSoundRequest},'*');
}
