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
export const creditsClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem 1.6rem;
  color: var(--chat-text);
  font-size: 1.35rem;
  overflow-wrap: anywhere;
`;
export const page = css`
  ${form};
  max-width: 78rem;
  margin: auto;
  height: 100%;
  overflow: auto;
  padding: 3rem 2rem;
  /* The phone's bottom bar floats over the page. */
  @media (max-width: 767px) {
    padding-bottom: calc(var(--mobile-nav-total-height, 7rem) + 2.5rem);
  }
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
const addShots = `
  .add-shots {
    display: flex;
    gap: 0.6rem;
  }
  .add-shots button {
    flex: 1;
    padding: 0.8rem 0.3rem;
  }
  .add-shots small {
    display: block;
    font-weight: 500;
    font-size: 1.15rem;
    color: #64748b;
    margin-top: 0.2rem;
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
export const panel = css`
  ${addShots}
  .add-shots button {
    min-height: 44px;
    background: #fff;
    color: #1e293b;
  }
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

// The movie's characters, between the picture and the shots.
export const castClass = css`
  flex: none;
  display: flex;
  align-items: center;
  gap: 1.1rem;
  padding: 1rem 1.5rem 0;
  min-width: 0;
  > b {
    flex: none;
    font-size: 1.4rem;
  }
  > div {
    display: flex;
    gap: 0.9rem;
    min-width: 0;
    overflow-x: auto;
    padding: 0.2rem;
  }
  button {
    font: inherit;
    color: inherit;
    cursor: pointer;
    min-height: 44px;
    background: none;
    border: 0;
  }
  .who.in button:disabled {
    opacity: 1;
  }
  .who,
  .new {
    flex: none;
    border-radius: 999px;
    background: #fff;
  }
  .who {
    display: flex;
    border: 1px solid #cbd5e1;
  }
  .who.in {
    border-color: #2563eb;
    background: #eff6ff;
    box-shadow: 0 0 0 1px #2563eb;
  }
  .who > button:first-child {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    padding: 0.3rem 1.4rem 0.3rem 0.4rem;
    text-align: left;
    border-radius: 999px;
  }
  .who .edit {
    min-width: 44px;
    margin-left: -0.8rem;
    color: #64748b;
    border-radius: 999px;
  }
  .face,
  .who button > svg {
    flex: none;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: #e2e8f0;
  }
  .who button > svg {
    box-sizing: border-box;
    padding: 9px;
    color: #64748b;
  }
  .who .edit > svg {
    width: 1.4rem;
    height: 1.4rem;
    padding: 0;
    background: none;
    border-radius: 0;
  }
  .who b,
  .who small {
    display: block;
    max-width: 15rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    line-height: 1.3;
  }
  .who b {
    font-size: 1.35rem;
  }
  .who small {
    font-size: 1.2rem;
    color: #475569;
  }
  .new {
    border: 1px dashed #94a3b8;
    padding: 0 1.6rem;
    font-size: 1.35rem;
    font-weight: 700;
    color: #1f5bb5;
    white-space: nowrap;
  }
  /* The whole figure is in the drawing; this shows its head. */
  .face {
    position: relative;
    overflow: hidden;
  }
  .face img {
    position: absolute;
    top: 0;
    left: 50%;
    width: 380%;
    max-width: none;
    transform: translate(-50%, -3%);
  }
  @container (max-width: 620px) {
    padding: 0.9rem 1rem 0;
    .new span,
    &.cast > b {
      display: none;
    }
  }
`;
export const inShotClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  figure {
    margin: 0;
    width: 15rem;
    max-width: 45%;
    font-size: 1.3rem;
    font-weight: 700;
    text-align: center;
    overflow-wrap: anywhere;
  }
  img {
    display: block;
    width: 100%;
    aspect-ratio: 16/9;
    object-fit: contain;
    border-radius: 10px;
    background: #d9d9d9;
  }
`;
export const characterClass = css`
  ${form};
  width: 100%;
  min-width: 0;
  padding: 0.6rem 0.8rem;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.6rem 2rem;
  color: #192332;
  > div,
  label {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
    min-width: 0;
  }
  > div {
    gap: 1.2rem;
  }
  label {
    font-weight: 700;
  }
  textarea {
    resize: vertical;
  }
  input:not([type='range']),
  textarea {
    font-weight: 400;
  }
  small {
    font-size: 1.25rem;
    color: #475569;
    overflow-wrap: anywhere;
  }
  p {
    margin: 0;
  }
  button {
    min-height: 44px;
    width: 100%;
    white-space: normal;
  }
  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .picture {
    position: relative;
    aspect-ratio: 16/9;
    border-radius: 12px;
    overflow: hidden;
    background: #f1f5f9;
    display: flex;
    align-items: center;
    justify-content: center;
    text-align: center;
    color: #64748b;
  }
  .picture img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
    background: #d9d9d9;
  }
  .picture p {
    position: relative;
    padding: 1rem;
  }
  .picture.busy img {
    opacity: 0.35;
  }
  .picture.busy p {
    color: #0f172a;
    font-weight: 700;
  }
  footer {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  @media (max-width: 767px) {
    grid-template-columns: minmax(0, 1fr);
    /* 16px keeps iPhones from zooming in when a box is tapped. */
    input:not([type='range']),
    textarea {
      font-size: 16px;
    }
  }
`;

// Battery and Play, in the workspace toolbar.
export const toolsClass = css`
  display: flex;
  gap: 0.7rem;
  align-items: center;
  position: relative;
  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .battery > div {
    width: 32rem;
    max-width: 88vw;
    font-size: 1.35rem;
    line-height: 1.45;
    color: #334155;
    white-space: normal;
  }
  b {
    font-size: 1.5rem;
    font-weight: 800;
    color: #0f172a;
  }
  p {
    margin: 0;
  }
  [role='alert'] {
    color: #b91c1c;
    font-weight: 600;
  }
  input {
    width: 100%;
    font: inherit;
    padding: 0.8rem 1rem;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
  }
  ${addShots}
`;

// Monitor, shot strip and the writing desk.
export const stageClass = css`
  position: absolute;
  inset: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
  background: #fff;
  color: #192332;
  container-type: inline-size;
  b {
    font-weight: 800;
  }
  p {
    margin: 0;
  }
  small {
    font-size: 1.22rem;
    color: #64748b;
    line-height: 1.4;
  }
  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .none {
    margin: auto;
    padding: 2rem;
    font-size: 1.4rem;
    color: #64748b;
  }
  .monitor {
    flex: 1 0 24rem;
    min-height: 24rem;
    padding: 1.4rem 1.5rem 0.4rem;
    display: flex;
    position: relative;
  }
  .film,
  .paper {
    flex: 1;
    min-width: 0;
    border-radius: 16px;
    position: relative;
    overflow: hidden;
  }
  .film {
    background: #0f172a;
  }
  .film video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .ai {
    position: absolute;
    top: 1rem;
    left: 1rem;
    background: rgba(15, 23, 42, 0.72);
    color: #fff;
    font-size: 1.15rem;
    font-weight: 700;
    padding: 0.3rem 0.9rem;
    border-radius: 999px;
    pointer-events: none;
  }
  .paper {
    background: #f5f8ff;
    border: 1px solid #dbeafe;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1rem;
    padding: 2rem;
    text-align: center;
    font-size: 1.4rem;
    color: #475569;
  }
  .paper > svg {
    color: #93b8f0;
  }
  .paper > b {
    font-size: 1.9rem;
    color: #0f172a;
  }
  .paper .quote {
    font-size: 1.9rem;
    line-height: 1.5;
    color: #192332;
    max-width: 50rem;
    max-height: 100%;
    overflow: auto;
    overflow-wrap: anywhere;
    white-space: pre-line;
  }
  .corner {
    position: absolute;
    top: 2.2rem;
    right: 2.3rem;
    z-index: 4;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
  }
  .corner > div {
    position: static;
  }
  .strip {
    flex: none;
    display: flex;
    gap: 1rem;
    overflow-x: auto;
    padding: 1rem 1.5rem;
  }
  .shots {
    display: contents;
  }
  .shot,
  .add {
    font: inherit;
    cursor: pointer;
    color: inherit;
  }
  .shot {
    flex: none;
    width: 16rem;
    text-align: left;
    background: #fff;
    border: 1px solid #dce2eb;
    border-radius: 14px;
    padding: 0.6rem;
    box-shadow: 0 1px 3px rgba(20, 33, 59, 0.06);
  }
  .shot[aria-pressed='true'] {
    border-color: #2563eb;
    background: #eff6ff;
    box-shadow: 0 0 0 1px #2563eb;
  }
  .th {
    display: block;
    position: relative;
    aspect-ratio: 16/9;
    border-radius: 9px;
    overflow: hidden;
    background: #f1f5f9;
  }
  .th video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .th em {
    display: block;
    font-style: normal;
    font-size: 1.05rem;
    line-height: 1.35;
    color: #64748b;
    padding: 0.6rem 0.7rem;
    overflow-wrap: anywhere;
  }
  .cap {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.35rem;
    margin: 0.6rem 0.3rem 0.1rem;
    font-size: 1.25rem;
  }
  .cap b {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cap small {
    font-size: 1.05rem;
    font-weight: 800;
    border-radius: 999px;
    padding: 0.1rem 0.65rem;
    background: #f1f5f9;
    color: #475569;
  }
  .cap .in {
    background: #ecfdf5;
    color: #047857;
  }
  .cap .filming {
    background: #fffbeb;
    color: #92400e;
  }
  .cap .watch {
    background: #eff6ff;
    color: #1d4ed8;
  }
  .add {
    flex: none;
    width: 9.6rem;
    border: 1px dashed #cbd5e1;
    border-radius: 14px;
    background: #f8fafc;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.6rem;
    font-size: 1.25rem;
    font-weight: 700;
    color: #1f5bb5;
  }
  .desk {
    flex: none;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 25rem;
    gap: 1.4rem;
    padding: 1.1rem 1.5rem 1.3rem;
    border-top: 1px solid #e4e8ef;
  }
  .words {
    border: 1px solid #cbd5e1;
    border-radius: 12px;
    background: #f8fafc;
    padding: 0.7rem 1rem;
  }
  .words:focus-within {
    border-color: #2563eb;
    background: #fff;
  }
  .words > div {
    display: flex;
    gap: 0.6rem;
  }
  .words button {
    flex: none;
    border: 0;
    background: none;
    color: #64748b;
    font-size: 1.4rem;
    min-width: 3.2rem;
    cursor: pointer;
  }
  .words input,
  .words textarea {
    display: block;
    width: 100%;
    min-width: 0;
    border: 0;
    background: none;
    outline: 0;
    font: inherit;
    color: #0f172a;
    padding: 0.1rem 0.2rem;
    resize: none;
    font-size: 1.4rem;
    line-height: 1.5;
  }
  .words input {
    font-weight: 800;
  }
  .act {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.7rem;
  }
  .act > button,
  .act > span {
    width: 100%;
    white-space: normal;
  }
  .act > b {
    font-size: 1.5rem;
  }
  @media (max-width: 767px), (pointer: coarse) {
    .act > button,
    .words button {
      min-height: 44px;
      min-width: 44px;
    }
    /* 16px keeps iPhones from zooming in when a box is tapped. */
    .words input,
    .words textarea {
      font-size: 16px;
    }
  }
  .toast {
    position: absolute;
    left: 50%;
    top: 2.4rem;
    transform: translateX(-50%);
    z-index: 20;
    display: flex;
    gap: 0.6rem;
    align-items: center;
    width: max-content;
    max-width: 90%;
    background: #ecfdf5;
    border: 1px solid #6ee7b7;
    color: #047857;
    font-weight: 800;
    font-size: 1.3rem;
    padding: 0.8rem 1.4rem;
    border-radius: 12px;
    box-shadow: 0 6px 24px rgba(20, 33, 59, 0.14);
  }
  .takes {
    padding: 1.5rem;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(22rem, 1fr));
    gap: 1.2rem;
    font-size: 1.4rem;
  }
  .takes article {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    border: 1px solid #dce2eb;
    border-radius: 14px;
    padding: 0.8rem;
  }
  .takes video {
    width: 100%;
    aspect-ratio: 16/9;
    background: #0f172a;
    border-radius: 9px;
  }
  .takes article > button,
  .takes article > span {
    margin-top: auto;
  }
  @container (max-width: 620px) {
    .monitor {
      flex: 0 0 auto;
      min-height: 0;
      padding: 1rem 1rem 0.2rem;
    }
    .film,
    .paper {
      aspect-ratio: 16/9;
    }
    .paper {
      min-height: 22rem;
      padding: 1.2rem;
      gap: 0.7rem;
      font-size: 1.3rem;
    }
    .paper .quote {
      font-size: 1.45rem;
    }
    .paper > b {
      font-size: 1.6rem;
    }
    /* Small enough to leave the words readable beside Lumine. */
    .corner {
      top: 1.4rem;
      right: 1.4rem;
      transform: scale(0.62);
      transform-origin: top right;
    }
    .beside .quote,
    .beside .paper > b,
    .beside .paper > p {
      padding-right: 7.6rem;
    }
    .strip {
      padding: 0.9rem 1rem;
    }
    .shot {
      width: 15rem;
    }
    .desk {
      grid-template-columns: minmax(0, 1fr);
      padding: 1rem;
      gap: 1rem;
    }
  }
`;

const display =
  "'Trebuchet MS', 'Comic Sans MS', 'Segoe UI', 'Arial Rounded MT Bold', -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif";
export const homeClass = css`
  height: 100%;
  overflow: auto;
  color: var(--chat-text);
  font-size: 1.4rem;
  line-height: 1.45;
  .back {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 44px;
    margin-bottom: 0.4rem;
    color: #1f5bb5;
    font-weight: 700;
  }
  .start {
    margin-top: 1.6rem;
    padding-top: 1.6rem;
    border-top: 1px solid rgba(65, 140, 235, 0.18);
  }
  .start label {
    display: block;
    margin-bottom: 0.8rem;
    font-weight: 700;
  }
  .start > div {
    display: flex;
    gap: 0.8rem;
  }
  .start input,
  .start textarea {
    flex: 1;
    min-width: 0;
    padding: 0.95rem 1.25rem;
    border: 1px solid #cbd5e1;
    border-radius: 12px;
    background: #f8fafc;
    color: #0f172a;
    font: inherit;
    font-size: 1.5rem;
    resize: none;
  }
  .start button {
    min-height: 44px;
    padding: 0 1.4rem;
    border-radius: 12px;
    font-size: 1.35rem;
  }
  small {
    display: block;
    margin-top: 0.7rem;
    color: #64748b;
    font-size: 1.25rem;
  }
  .problem {
    margin-top: 1.2rem;
    color: #b91c1c;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .panel {
    margin-bottom: 2rem;
    padding: 1.8rem 2.2rem;
    border: 1px solid var(--ui-border);
    border-radius: 2.2rem;
    background: #fff;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
  }
  .panel header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }
  h2 {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    margin: 0 0 0.8rem;
    font-family: ${display};
    font-size: 1.9rem;
    font-weight: 900;
  }
  h2 svg {
    color: #418ceb;
    font-size: 1.6rem;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 1.4rem;
    padding: 1rem 0;
  }
  .row + .row,
  .ask + .row {
    border-top: 1px solid var(--ui-border);
  }
  .row > div {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .row > button {
    flex: none;
  }
  .row .cover {
    flex: none;
    width: 11rem;
    border-radius: 12px;
  }
  .row b,
  .row span {
    display: block;
  }
  .row b {
    color: #0f172a;
    font-size: 1.5rem;
    font-weight: 800;
  }
  .row span,
  .wall span {
    color: #64748b;
    font-size: 1.3rem;
  }
  .ask {
    display: grid;
    gap: 1rem;
    padding: 0.2rem 0 1.2rem;
  }
  .ask p {
    justify-self: start;
    overflow-wrap: anywhere;
  }
  .ask > div {
    display: flex;
    flex-wrap: wrap;
    gap: 0.8rem;
  }
  .ask small {
    margin: 0;
  }
  .cover {
    display: flex;
    align-items: center;
    justify-content: center;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    background: #f1f6fe;
    color: #93b8f0;
    font-size: 2.4rem;
  }
  .cover video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
  }
  .cover em {
    display: -webkit-box;
    margin: 0 1.3rem;
    overflow: hidden;
    color: #475569;
    font-size: 1.25rem;
    font-style: normal;
    line-height: 1.45;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 4;
  }
  .row .cover em {
    margin: 0 0.7rem;
    font-size: 1rem;
    -webkit-line-clamp: 3;
  }
  .wall {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 22rem), 1fr));
    gap: 1.6rem;
    margin-top: 1.2rem;
  }
  .wall a {
    min-width: 0;
    padding-bottom: 1.2rem;
    overflow: hidden;
    border: 1px solid var(--ui-border);
    border-radius: 16px;
    background: #fff;
    color: inherit;
    text-decoration: none;
  }
  .wall .cover {
    margin-bottom: 1rem;
  }
  .wall b,
  .wall span {
    display: block;
    padding: 0 1.3rem;
    overflow-wrap: anywhere;
  }
  .wall b {
    color: #0f172a;
    font-family: ${display};
    font-size: 1.5rem;
    font-weight: 900;
  }
  @media (hover: hover) and (pointer: fine) {
    .wall a:hover {
      border-color: #93b8f0;
    }
  }
  @media (max-width: 767px), (pointer: coarse) {
    section button {
      min-height: 44px;
    }
  }
  @media (max-width: 767px) {
    .panel {
      padding: 1.5rem;
    }
    .start > div {
      flex-direction: column;
    }
    .row {
      gap: 1rem;
    }
    .row .cover {
      width: 9rem;
    }
  }
  @media (max-width: 767px) {
    .wall {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1rem;
    }
  }
`;
