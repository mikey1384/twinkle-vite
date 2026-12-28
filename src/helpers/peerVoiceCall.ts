import URL from '~/constants/URL';
import { clientVersion } from '~/constants/defaultValues';
import { socket } from '~/constants/sockets/api';
import request from '~/contexts/requestHelpers/axiosInstance';
import { aiVoiceSession, endAiVoiceCall } from '~/helpers/aiVoiceCall';
import {
  getBlockListSnapshot,
  subscribeBlockList
} from '~/helpers/blockList';
import { getStoredItem, getTwinkleDeviceId } from '~/helpers/userDataHelpers';
import {
  createPeerVoiceCallController,
  PEER_VOICE_AUDIO_DUCK_GAIN,
  PEER_VOICE_DISCONNECT_GRACE_MS,
  PEER_VOICE_HANDSHAKE_TIMEOUT_MS,
  type PeerVoiceIceServersResponse,
  type PeerVoicePeerConnectionLike,
  type PeerVoiceSnapshot,
  type RequestPeerVoiceCallInput
} from './peerVoiceController';

export * from './peerVoiceController';

let customIceServersFetcher:
  | (() => Promise<PeerVoiceIceServersResponse>)
  | null = null;

export function setPeerVoiceIceServersFetcher(
  fetcher: (() => Promise<PeerVoiceIceServersResponse>) | null
) {
  customIceServersFetcher = fetcher;
}

async function defaultFetchVoiceIceServers(): Promise<PeerVoiceIceServersResponse> {
  if (customIceServersFetcher) {
    return await customIceServersFetcher();
  }
  const token = getStoredItem('token');
  const { data } = await request.post(
    `${URL}/build/runtime/rtc/voice-ice-servers`,
    {},
    {
      headers: {
        ...(token ? { authorization: token } : {}),
        'x-twinkle-device-id': getTwinkleDeviceId(),
        'x-twinkle-client-version': clientVersion
      },
      meta: { maxRetries: 0 }
    } as any
  );
  return data;
}

let remoteAudioElement: HTMLAudioElement | null = null;

function ensureRemoteAudioElement(): HTMLAudioElement | null {
  if (typeof document === 'undefined') return null;
  if (remoteAudioElement) return remoteAudioElement;
  const audio = document.createElement('audio');
  audio.autoplay = true;
  audio.setAttribute('playsinline', '');
  audio.setAttribute('webkit-playsinline', '');
  audio.style.display = 'none';
  if (document.body) {
    document.body.appendChild(audio);
  }
  remoteAudioElement = audio;
  return audio;
}

function primeAudioPlayback() {
  const audio = ensureRemoteAudioElement();
  if (!audio) return;
  audio.muted = false;
  audio.volume = 1;
}

async function attachRemoteStream(stream: MediaStream): Promise<boolean> {
  const audio = ensureRemoteAudioElement();
  if (!audio) return true;
  audio.srcObject = stream;
  audio.muted = false;
  audio.volume = 1;
  try {
    await audio.play();
    return true;
  } catch {
    return false;
  }
}

async function retryRemoteAudioPlay(): Promise<boolean> {
  const audio = remoteAudioElement;
  if (!audio) return true;
  audio.muted = false;
  try {
    await audio.play();
    return true;
  } catch {
    return false;
  }
}

function clearRemoteStream() {
  if (!remoteAudioElement) return;
  try {
    remoteAudioElement.pause();
  } catch {
    // ignore pause error
  }
  remoteAudioElement.srcObject = null;
}

export const peerVoiceCall = createPeerVoiceCallController({
  socket,
  fetchIceServers: defaultFetchVoiceIceServers,
  getUserMedia: () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      return Promise.reject(
        new Error('This browser cannot use a microphone.')
      );
    }
    return navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: { ideal: 1 },
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    });
  },
  createPeerConnection: (config) => {
    if (typeof RTCPeerConnection !== 'function') {
      throw new Error('RTCPeerConnection is unavailable');
    }
    return new RTCPeerConnection(
      config
    ) as unknown as PeerVoicePeerConnectionLike;
  },
  attachRemoteStream,
  retryRemoteAudioPlay,
  clearRemoteStream,
  isRemoteAudioPlaying: () =>
    remoteAudioElement?.srcObject
      ? !remoteAudioElement.paused && !remoteAudioElement.muted
      : null,
  primeAudioPlayback,
  subscribeBlockList,
  isUserBlocked: (userId) => getBlockListSnapshot().blockedIds.has(userId),
  endAiVoiceCall: () => endAiVoiceCall(false),
  disconnectGraceMs: PEER_VOICE_DISCONNECT_GRACE_MS,
  handshakeTimeoutMs: PEER_VOICE_HANDSHAKE_TIMEOUT_MS
});

// Bidirectional mutual exclusion: if Zero/Ciel AI voice starts, end peer voice.
if (typeof aiVoiceSession?.subscribe === 'function') {
  aiVoiceSession.subscribe(() => {
    const phase = aiVoiceSession.getSnapshot().phase;
    if (
      (phase === 'connecting' || phase === 'voice') &&
      peerVoiceCall.getSnapshot().status !== 'idle'
    ) {
      peerVoiceCall.hangup('ai_voice_started');
    }
  });
}

// Clean up any active/ringing voice call on page unload.
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    if (peerVoiceCall.getSnapshot().status !== 'idle') {
      peerVoiceCall.hangup('pagehide');
    }
  });
}

export function requestPeerVoiceCall(input: RequestPeerVoiceCallInput) {
  return peerVoiceCall.requestCall(input);
}

export function acceptIncomingPeerVoiceCall() {
  return peerVoiceCall.acceptIncoming();
}

export function declineIncomingPeerVoiceCall() {
  peerVoiceCall.declineIncoming();
}

export function cancelOutgoingPeerVoiceCall() {
  peerVoiceCall.cancelOutgoing();
}

export function hangupPeerVoiceCall(reason = 'hangup') {
  peerVoiceCall.hangup(reason);
}

export function togglePeerVoiceMute() {
  peerVoiceCall.toggleMuted();
}

export function setPeerVoiceMuted(muted: boolean) {
  peerVoiceCall.setMuted(muted);
}

export function resumePeerVoiceMedia() {
  return peerVoiceCall.resumeMedia();
}

export function clearPeerVoiceError() {
  peerVoiceCall.clearError();
}

export function getPeerVoiceSnapshot(): PeerVoiceSnapshot {
  return peerVoiceCall.getSnapshot();
}

export function subscribePeerVoice(
  listener: (next: PeerVoiceSnapshot) => void
) {
  return peerVoiceCall.subscribe(listener);
}

export function resetPeerVoiceCallForAccountChange() {
  peerVoiceCall.hangup('logout');
  peerVoiceCall.clearError();
}

export { PEER_VOICE_AUDIO_DUCK_GAIN };
