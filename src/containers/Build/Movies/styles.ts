import { css } from '@emotion/css';
const form = css`
  font-size: 1.45rem;
  line-height: 1.45;
  input:not([type='range']),
  textarea {
    font: inherit;
    border-radius: 1rem;
    border: 1px solid #b9c9dc;
    padding: 1rem 1.2rem;
    background: var(--chat-bg, #fff);
    color: var(--chat-text, #152537);
    width: 100%;
    min-width: 0;
  }
  [role='alert'] {
    color: #b91c1c;
    font-weight: 600;
  }
`;
export const page = css`
  ${form};
  max-width: 78rem;
  margin: auto;
  height: 100%;
  overflow: auto;
  padding: 3rem 2rem;
  color: var(--chat-text);
  h1 {
    font-size: 3rem;
    font-weight: 900;
    margin: 2rem 0 1rem;
  }
  form,
  .movie {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 1.5rem 0;
    border-bottom: 1px solid #ccc;
  }
  button {
    padding: 1.2rem;
    border-radius: 0.8rem;
    background: #2465d8;
    color: white;
    font-weight: bold;
    white-space: nowrap;
  }
  button:disabled {
    opacity: 0.5;
  }
  .movie strong {
    overflow-wrap: anywhere;
  }
  .movie span {
    flex: none;
  }
`;
const controls = css`
  ${form};
  button.tool {
    font: inherit;
    font-size: 1.35rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.6rem;
    border: 1px solid #ccd8e7;
    border-radius: 0.8rem;
    padding: 0.8rem 1rem;
    background: white;
    color: #1c314d;
    font-weight: 700;
    white-space: nowrap;
  }
  @media (hover: hover) and (pointer: fine) {
    button.tool:hover {
      background: #ebf3ff;
      color: #174eaa;
    }
  }
  button.tool[aria-pressed='true'] {
    background: #e5efff;
    border-color: #265fc5;
    color: #174eaa;
  }
  button.primary {
    background: #2465d8;
    color: white;
    border-color: #1f5bb5;
    box-shadow: 0 0.2rem 0 #154991;
  }
  @media (hover: hover) and (pointer: fine) {
    button.primary:hover {
      background: #164ca9;
      color: white;
    }
  }
  button.tool:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.7rem;
    flex-wrap: wrap;
  }
`;
export const shell = css`
  && .aw-options button {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    padding: 1rem;
    border-radius: 0.6rem;
    font-size: 1.35rem;
    color: #192332;
    background: white;
  }
  @media (hover: hover) and (pointer: fine) {
    && .aw-options button:hover {
      background: #ebf3ff;
    }
  }
  @media (max-width: 600px) {
    && .bar-title-group {
      flex-direction: column;
      gap: 0.1rem;
      align-items: flex-start;
    }
    && .bar-title-group strong,
    && .bar-subtitle {
      max-width: 100%;
    }
  }
`;
export const editor = css`
  .line.actions-row {
    justify-content: flex-start;
  }
  .actions-row .primary {
    margin-left: auto;
  }
  .actions-row button.tool {
    min-height: 4rem;
    min-width: 3.8rem;
  }
  @container (max-width:400px) {
    .actions-row button.tool {
      padding: 0.65rem;
      min-width: 3.4rem;
      min-height: 4rem;
    }
  }
  ${controls};
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  overflow: auto;
  container-type: inline-size;
  background: white;
  color: #192332;
  .screen {
    flex: 1;
    position: relative;
    background: #0b151c;
    color: white;
    min-height: 16rem;
    display: grid;
    place-items: center;
    overflow: hidden;
    isolation: isolate;
  }
  .video-screen {
    container-type: size;
  }
  .video-viewport {
    position: relative;
    width: min(100cqw, 177.7778cqh);
    aspect-ratio: 16 / 9;
  }
  .direction {
    display: none;
  }
  @container (max-width:540px) {
    .screen.video-screen {
      flex: 0 0 56.25cqw;
    }
    .direction {
      display: block;
      flex: 0 0 auto;
      max-height: 18rem;
      overflow: auto;
      padding: 1.6rem;
      overflow-wrap: anywhere;
    }
    .direction p {
      margin: 0.5rem 0 0;
    }
    .timeline {
      border-top: 1px solid #e1e8ef;
    }
  }
  .screen video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .empty {
    max-width: 50rem;
    padding: 1.6rem;
    text-align: center;
    overflow-wrap: anywhere;
    max-height: 100%;
    overflow: auto;
  }
  .overlay {
    position: absolute;
    left: 1.4rem;
    top: 1.4rem;
    background: #04111fc9;
    color: white;
    font-size: 1.2rem;
    padding: 0.5rem 1rem;
    border-radius: 0.6rem;
  }
  .transport {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    padding: 1rem 1.5rem;
    background: #15232d;
    color: white;
    font-size: 1.25rem;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .transport button.tool {
    border: none;
    color: white;
    background: transparent;
    width: 3.4rem;
    height: 3.4rem;
    padding: 0;
  }
  .transport button.play {
    background: white;
    color: #17273a;
    border-radius: 50%;
  }
  .transport button.tool[aria-pressed='true'] {
    background: #274056;
    color: #9ec5ff;
  }
  .transport input {
    flex: 1;
    min-width: 0;
    accent-color: #7fb5ff;
  }
  .timeline {
    padding: 1.3rem 1.7rem;
    flex: none;
  }
  .title strong {
    font-size: 1.65rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex: 1;
    min-width: 8rem;
  }
  .clips {
    display: flex;
    gap: 1.2rem;
    overflow: auto;
    margin: 0.7rem -0.4rem;
    padding: 0.6rem 0.4rem;
  }
  .clips button.tool {
    display: block;
    position: relative;
    text-align: left;
    padding: 0.4rem;
    min-width: 0;
    overflow: hidden;
    flex: 0 0 min(19rem, max(12rem, 22%));
  }
  .clips button[aria-pressed='true'] {
    box-shadow: 0 0 0 2px #296bda;
    border-color: white;
    background: #e8f2ff;
    color: #1757ae;
  }
  .clips span {
    display: block;
    margin: 0.6rem 0.4rem 0.2rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 1.3rem;
  }
  .clips small {
    position: absolute;
    top: 1rem;
    right: 1rem;
    color: white;
    background: #0a1622cf;
    padding: 0.3rem 0.5rem;
    border-radius: 0.5rem;
    font-size: 1.1rem;
  }
  .frame {
    width: 100%;
    aspect-ratio: 16/9;
    background: #223447;
    color: #ccdaec;
    display: grid;
    place-items: center;
    border-radius: 0.5rem;
    object-fit: contain;
  }
  @container (max-width:50rem) {
    .timeline {
      padding: 1rem;
    }
    .line {
      gap: 0.5rem;
    }
    button.tool {
      font-size: 1.25rem;
      padding: 0.8rem;
    }
    .transport {
      gap: 0.35rem;
      padding: 0.8rem;
    }
  }
`;
export const panel = css`
  width: 100%;
  min-width: 0;
  padding: 0.6rem 0.8rem;
  label + .line {
    border-top: 1px solid #dce2eb;
    padding-top: 1.4rem;
  }
  ${controls};
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
  overflow-wrap: anywhere;
  label {
    display: grid;
    gap: 0.6rem;
    font-weight: 700;
  }
  textarea {
    min-height: 11rem;
    resize: vertical;
  }
  article {
    border: 1px solid #cad5e2;
    padding: 1rem;
    border-radius: 1rem;
    display: grid;
    gap: 0.8rem;
  }
  article video {
    max-height: 30vh;
    background: #081825;
  }
  p {
    margin: 0;
    white-space: pre-line;
  }
`;
