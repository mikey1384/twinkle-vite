import { uiLang } from '~/ko';

const AGO_KO: [number, string][] = [
  [31536000, '년'],
  [2592000, '개월'],
  [86400, '일'],
  [3600, '시간'],
  [60, '분'],
  [1, '초']
];

function agoInKorean(dateText: string | number) {
  const seconds = Math.floor(Date.now() / 1000 - Number(dateText));
  const unit = AGO_KO.find(([size]) => seconds >= size);
  return unit ? `${Math.floor(seconds / unit[0])}${unit[1]} 전` : '방금';
}

export function timeSince(dateText: string | number) {
  if (uiLang === 'ko') return agoInKorean(dateText);
  const date = new Date(Number(dateText) * 1000);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  let interval: string | number = Math.floor(seconds / 31536000);
  let s = 's';
  if (interval >= 1) {
    if (interval === 1) {
      interval = 'a';
      s = '';
    }
    return interval + ' year' + s + ' ago';
  }
  interval = Math.floor(seconds / 2592000);
  if (interval >= 1) {
    if (interval === 1) {
      interval = 'a';
      s = '';
    }
    return interval + ' month' + s + ' ago';
  }
  interval = Math.floor(seconds / 86400);
  if (interval >= 1) {
    if (interval === 1) {
      interval = 'a';
      s = '';
    }
    return interval + ' day' + s + ' ago';
  }
  interval = Math.floor(seconds / 3600);
  if (interval >= 1) {
    if (interval === 1) {
      interval = 'an';
      s = '';
    }
    return interval + ' hour' + s + ' ago';
  }
  interval = Math.floor(seconds / 60);
  if (interval >= 1) {
    if (interval === 1) {
      interval = 'a';
      s = '';
    }
    return interval + ' minute' + s + ' ago';
  }
  s = Math.floor(seconds) > 1 ? 's' : '';
  if (seconds <= 0) {
    return 'just now';
  }
  return Math.floor(seconds) + ' second' + s + ' ago';
}

export function formatDate(dateText: string | number) {
  const date = new Date(Number(dateText) * 1000);
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function timeSinceShort(dateText: string | number) {
  if (uiLang === 'ko') return agoInKorean(dateText);
  const date = new Date(Number(dateText) * 1000);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (seconds <= 0) return 'just now';
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 2592000) return `${Math.floor(seconds / 86400)}d`;
  if (seconds < 31536000) return `${Math.floor(seconds / 2592000)}mo`;
  return `${Math.floor(seconds / 31536000)}y`;
}
