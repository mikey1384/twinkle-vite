// React's own runtime, plus Twinkle's emoji (see drawEmoji).
import * as runtime from 'react/jsx-runtime';
import { drawEmoji } from './drawEmoji';

export const Fragment = runtime.Fragment;
export function jsx(type: any, props: any, key?: any) {
  return (runtime as any).jsx(type, drawEmoji(type, props), key);
}
export function jsxs(type: any, props: any, key?: any) {
  return (runtime as any).jsxs(type, drawEmoji(type, props), key);
}
