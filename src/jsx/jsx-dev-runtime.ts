import * as runtime from 'react/jsx-dev-runtime';
import { drawEmoji } from './drawEmoji';

export const Fragment = runtime.Fragment;
export function jsxDEV(type: any, props: any, ...rest: any[]) {
  return (runtime as any).jsxDEV(type, drawEmoji(type, props), ...rest);
}
