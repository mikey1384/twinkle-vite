import React, { useRef } from 'react';
import { css } from '@emotion/css';
import { Color } from '~/constants/css';
import type { ToolType } from './types';
import { COMMON_COLORS } from './constants';
import Icon from '~/components/Icon';
import Button from '~/components/Button';
import { isMobile, isTablet } from '~/helpers';

const deviceIsMobile = isMobile(navigator) || isTablet(navigator);

interface DrawingToolsUIProps {
  tool: ToolType;
  setTool: (tool: ToolType) => void;
  color: string;
  onColorChange: (color: string, commit?: boolean) => void;
  lineWidth: number;
  setLineWidth: (w: number) => void;
  fontSize: number;
  setFontSize: (s: number) => void;
  disabled: boolean;
  recentColors: string[];
  onUndo: () => void;
  onRedo: () => void;
  canvasHistory: any[];
  redoHistory: any[];
  clearCanvas: () => void;
  isAddingText: boolean;
  textInput: string;
  setTextInput: (t: string) => void;
  addTextToCanvas: () => void;
  cancelTextInput: () => void;
  onReset?: () => void;
  zoomPercent?: number;
  onZoomChange?: (percent: number) => void;
}

export default function DrawingToolsUI({
  tool,
  setTool,
  color,
  onColorChange,
  lineWidth,
  setLineWidth,
  fontSize,
  setFontSize,
  disabled,
  recentColors,
  onUndo,
  onRedo,
  canvasHistory,
  redoHistory,
  clearCanvas,
  isAddingText,
  textInput,
  setTextInput,
  addTextToCanvas,
  cancelTextInput,
  onReset,
  zoomPercent = 100,
  onZoomChange
}: DrawingToolsUIProps) {
  const pickerActiveRef = useRef(false);

  return (
    <>
      <div
        className={css`
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          font-family: var(--tw-font-ui, Inter, sans-serif);
        `}
      >
        {/* Top studio bar: Tool selector (left) + Undo/Redo/Clear actions (right) */}
        <div
          className={css`
            display: flex;
            align-items: center;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 0.75rem;
            padding: 0.55rem 0.75rem;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            background: #ffffff;
            position: sticky;
            top: 0;
            z-index: 10;
          `}
        >
          <div
            role="tablist"
            aria-label="Drawing tools"
            className={css`
              display: inline-flex;
              align-items: center;
              gap: 4px;
              padding: 3px;
              background: #f1f5f9;
              border-radius: 10px;
              overflow-x: auto;
              max-width: 100%;
            `}
          >
            {[
              { value: 'pencil', icon: 'pencil-alt', label: 'Draw' },
              { value: 'eraser', icon: 'eraser', label: 'Erase' },
              { value: 'text', icon: 'font', label: 'Text' },
              { value: 'colorPicker', icon: 'eye-dropper', label: 'Pick' },
              { value: 'fill', icon: 'fill-drip', label: 'Fill' }
            ].map((toolOption) => {
              const active = tool === toolOption.value;
              return (
                <button
                  key={toolOption.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTool(toolOption.value as ToolType)}
                  disabled={disabled}
                  className={css`
                    display: inline-flex;
                    align-items: center;
                    gap: 0.45rem;
                    height: 3.2rem;
                    padding: 0 1.05rem;
                    border-radius: 7px;
                    border: 1px solid ${active ? '#cbd5e1' : 'transparent'};
                    background: ${active ? '#ffffff' : 'transparent'};
                    color: ${active
                      ? 'var(--tw-tab-ink, #2563eb)'
                      : '#475569'};
                    box-shadow: ${active
                      ? '0 1px 2px rgba(15, 23, 42, 0.06)'
                      : 'none'};
                    font-size: 1.25rem;
                    font-weight: ${active ? 700 : 600};
                    cursor: pointer;
                    white-space: nowrap;
                    transition:
                      background-color 0.14s ease,
                      color 0.14s ease,
                      border-color 0.14s ease;
                    &:hover:not(:disabled) {
                      color: ${active
                        ? 'var(--tw-tab-ink, #2563eb)'
                        : '#0f172a'};
                      background: ${active ? '#ffffff' : 'rgba(255,255,255,0.6)'};
                    }
                    &:disabled {
                      opacity: 0.45;
                      cursor: not-allowed;
                    }
                  `}
                >
                  <Icon icon={toolOption.icon} />
                  <span>{toolOption.label}</span>
                </button>
              );
            })}
          </div>

          <div
            className={css`
              display: inline-flex;
              align-items: center;
              gap: 0.45rem;
              flex-wrap: wrap;
              margin-left: auto;
            `}
          >
            <Button
              onClick={onUndo}
              disabled={disabled || canvasHistory.length === 0}
              variant="outline"
              tone="flat"
              size="sm"
              uppercase={false}
              style={{ height: '3.2rem', padding: '0 0.95rem', fontWeight: 600 }}
            >
              <Icon icon="undo" />
              <span style={{ marginLeft: '0.45rem' }}>Undo</span>
            </Button>
            <Button
              onClick={onRedo}
              disabled={disabled || !redoHistory || redoHistory.length === 0}
              variant="outline"
              tone="flat"
              size="sm"
              uppercase={false}
              style={{ height: '3.2rem', padding: '0 0.95rem', fontWeight: 600 }}
            >
              <Icon icon="redo" />
              <span style={{ marginLeft: '0.45rem' }}>Redo</span>
            </Button>
            <Button
              onClick={clearCanvas}
              disabled={disabled}
              variant="outline"
              tone="flat"
              size="sm"
              uppercase={false}
              style={{ height: '3.2rem', padding: '0 0.95rem', fontWeight: 600 }}
            >
              <Icon icon="trash-alt" />
              <span style={{ marginLeft: '0.45rem' }}>Clear</span>
            </Button>
            {onReset && (
              <Button
                onClick={onReset}
                disabled={disabled}
                color="orange"
                variant="soft"
                tone="flat"
                size="sm"
                uppercase={false}
                style={{ height: '3.2rem', padding: '0 0.95rem', fontWeight: 600 }}
              >
                <Icon icon="undo" />
                <span style={{ marginLeft: '0.45rem' }}>Reset</span>
              </Button>
            )}
          </div>
        </div>

        {/* Compact properties bar: Colors | Size | Font | Zoom */}
        <div
          className={css`
            display: flex;
            align-items: center;
            flex-wrap: wrap;
            gap: 0.85rem 1.4rem;
            padding: 0.75rem 1rem;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            background: #f8fafc;
          `}
        >
          {/* Color Picker + Swatches */}
          <div
            className={css`
              display: flex;
              align-items: center;
              gap: 0.6rem;
              flex-wrap: wrap;
            `}
          >
            <label
              title="Custom color"
              className={css`
                position: relative;
                display: inline-flex;
                align-items: center;
                gap: 0.45rem;
                padding: 3px 8px 3px 4px;
                border-radius: 999px;
                border: 1px solid #cbd5e1;
                background: #ffffff;
                cursor: pointer;
                font-size: 1.15rem;
                font-weight: 600;
                color: #334155;
                &:hover {
                  border-color: #94a3b8;
                }
              `}
            >
              <span
                className={css`
                  position: relative;
                  width: 24px;
                  height: 24px;
                  border-radius: 999px;
                  border: 1px solid rgba(15, 23, 42, 0.16);
                  overflow: hidden;
                  flex-shrink: 0;
                `}
              >
                <input
                  type="color"
                  aria-label="Custom color"
                  value={color}
                  onFocus={() => {
                    pickerActiveRef.current = true;
                  }}
                  onBlur={(e) => {
                    const v = (e.target as HTMLInputElement).value;
                    onColorChange(v, true);
                    pickerActiveRef.current = false;
                  }}
                  onChange={(e) => {
                    const v = (e.target as HTMLInputElement).value;
                    onColorChange(
                      v,
                      pickerActiveRef.current ? false : true
                    );
                  }}
                  onInput={(e) => {
                    const v = (e.target as HTMLInputElement).value;
                    onColorChange(v, false);
                  }}
                  disabled={disabled}
                  className={css`
                    width: 140%;
                    height: 140%;
                    margin: -20%;
                    border: none;
                    padding: 0;
                    cursor: pointer;
                    background: none;
                    &::-webkit-color-swatch-wrapper {
                      padding: 0;
                    }
                    &::-webkit-color-swatch {
                      border: none;
                    }
                  `}
                />
              </span>
              <span>Color</span>
            </label>

            <div
              className={css`
                display: inline-flex;
                align-items: center;
                gap: 0.4rem;
                flex-wrap: wrap;
              `}
            >
              {COMMON_COLORS.map((commonColor) => {
                const selected = color.toLowerCase() === commonColor.toLowerCase();
                return (
                  <button
                    key={commonColor}
                    type="button"
                    aria-label={`Color ${commonColor}`}
                    onClick={() => onColorChange(commonColor, true)}
                    disabled={disabled}
                    className={css`
                      width: 26px;
                      height: 26px;
                      border-radius: 999px;
                      border: 2px solid
                        ${selected ? Color.logoBlue() : '#ffffff'};
                      box-shadow: 0 0 0 1px
                        ${selected
                          ? Color.logoBlue()
                          : 'rgba(15, 23, 42, 0.18)'};
                      background: ${commonColor};
                      cursor: pointer;
                      transition: transform 0.12s ease;
                      &:hover:not(:disabled) {
                        transform: scale(1.12);
                      }
                      &:disabled {
                        opacity: 0.4;
                        cursor: not-allowed;
                      }
                    `}
                  />
                );
              })}
              {recentColors.length > 0 && (
                <>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '1px',
                      height: '18px',
                      background: '#cbd5e1',
                      margin: '0 2px'
                    }}
                  />
                  {recentColors.map((recentColor, index) => {
                    const selected =
                      color.toLowerCase() === recentColor.toLowerCase();
                    return (
                      <button
                        key={`${recentColor}-${index}`}
                        type="button"
                        aria-label={`Recent color ${recentColor}`}
                        onClick={() => onColorChange(recentColor, true)}
                        disabled={disabled}
                        className={css`
                          width: 22px;
                          height: 22px;
                          border-radius: 999px;
                          border: 2px solid
                            ${selected ? Color.logoBlue() : '#ffffff'};
                          box-shadow: 0 0 0 1px
                            ${selected
                              ? Color.logoBlue()
                              : 'rgba(15, 23, 42, 0.18)'};
                          background: ${recentColor};
                          cursor: pointer;
                          transition: transform 0.12s ease;
                          &:hover:not(:disabled) {
                            transform: scale(1.12);
                          }
                          &:disabled {
                            opacity: 0.4;
                            cursor: not-allowed;
                          }
                        `}
                      />
                    );
                  })}
                </>
              )}
            </div>
          </div>

          <span
            aria-hidden="true"
            className={css`
              width: 1px;
              height: 22px;
              background: #e2e8f0;
            `}
          />

          {/* Brush Size */}
          <div
            className={css`
              display: inline-flex;
              align-items: center;
              gap: 0.6rem;
              min-width: calc(150 * var(--px));
            `}
          >
            <label
              className={css`
                font-size: 1.15rem;
                font-weight: 600;
                color: #475569;
                white-space: nowrap;
              `}
            >
              Size
            </label>
            <input
              type="range"
              min="1"
              max="20"
              value={lineWidth}
              onChange={(e) => setLineWidth(Number(e.target.value))}
              disabled={disabled}
              className={css`
                width: 96px;
                height: 5px;
                background: #cbd5e1;
                border-radius: 999px;
                outline: none;
                cursor: pointer;
                -webkit-appearance: none;
                &::-webkit-slider-thumb {
                  -webkit-appearance: none;
                  width: 16px;
                  height: 16px;
                  background: var(--tw-accent, ${Color.logoBlue()});
                  border: 2px solid #ffffff;
                  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.25);
                  border-radius: 50%;
                  cursor: pointer;
                }
              `}
            />
            <span
              className={css`
                font-size: 1.15rem;
                font-weight: 700;
                color: #0f172a;
                min-width: 2.2rem;
                text-align: center;
                font-variant-numeric: tabular-nums;
              `}
            >
              {lineWidth}
            </span>
          </div>

          {/* Font Size (Text tool only) */}
          {tool === 'text' && (
            <div
              className={css`
                display: inline-flex;
                align-items: center;
                gap: 0.6rem;
              `}
            >
              <label
                className={css`
                  font-size: 1.15rem;
                  font-weight: 600;
                  color: #475569;
                  white-space: nowrap;
                `}
              >
                Font
              </label>
              <input
                type="range"
                min="12"
                max="72"
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                disabled={disabled}
                className={css`
                  width: 96px;
                  height: 5px;
                  background: #cbd5e1;
                  border-radius: 999px;
                  outline: none;
                  cursor: pointer;
                  -webkit-appearance: none;
                  &::-webkit-slider-thumb {
                    -webkit-appearance: none;
                    width: 16px;
                    height: 16px;
                    background: ${Color.green()};
                    border: 2px solid #ffffff;
                    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.25);
                    border-radius: 50%;
                    cursor: pointer;
                  }
                `}
              />
              <span
                className={css`
                  font-size: 1.15rem;
                  font-weight: 700;
                  color: #0f172a;
                  min-width: 2.8rem;
                  text-align: center;
                  font-variant-numeric: tabular-nums;
                `}
              >
                {fontSize}px
              </span>
            </div>
          )}

          {/* Zoom Stepper */}
          {onZoomChange && (
            <div
              className={css`
                display: inline-flex;
                align-items: center;
                gap: 0.5rem;
                margin-left: auto;
              `}
            >
              <span
                className={css`
                  font-size: 1.15rem;
                  font-weight: 600;
                  color: #475569;
                `}
              >
                Zoom
              </span>
              <div
                className={css`
                  display: inline-flex;
                  align-items: center;
                  border: 1px solid #cbd5e1;
                  border-radius: 8px;
                  background: #ffffff;
                  overflow: hidden;
                `}
              >
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => onZoomChange(Math.max(25, zoomPercent - 25))}
                  disabled={disabled || zoomPercent <= 25}
                  className={css`
                    width: 28px;
                    height: 28px;
                    border: none;
                    background: transparent;
                    cursor: pointer;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    color: #334155;
                    &:hover:not(:disabled) {
                      background: #f1f5f9;
                    }
                    &:disabled {
                      opacity: 0.35;
                      cursor: not-allowed;
                    }
                  `}
                >
                  <Icon icon="minus" size="sm" />
                </button>
                <span
                  className={css`
                    font-size: 1.15rem;
                    font-weight: 700;
                    color: #0f172a;
                    min-width: 3.8rem;
                    text-align: center;
                    font-variant-numeric: tabular-nums;
                    border-left: 1px solid #e2e8f0;
                    border-right: 1px solid #e2e8f0;
                    padding: 0 0.35rem;
                    line-height: 28px;
                  `}
                >
                  {zoomPercent}%
                </span>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() =>
                    onZoomChange(
                      Math.min(deviceIsMobile ? 100 : 400, zoomPercent + 25)
                    )
                  }
                  disabled={
                    disabled || zoomPercent >= (deviceIsMobile ? 100 : 400)
                  }
                  className={css`
                    width: 28px;
                    height: 28px;
                    border: none;
                    background: transparent;
                    cursor: pointer;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    color: #334155;
                    &:hover:not(:disabled) {
                      background: #f1f5f9;
                    }
                    &:disabled {
                      opacity: 0.35;
                      cursor: not-allowed;
                    }
                  `}
                >
                  <Icon icon="plus" size="sm" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      {isAddingText && (
        <div
          className={css`
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: white;
            border: 1px solid var(--ui-border);
            border-radius: 8px;
            padding: 1.5rem;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
            z-index: 1001;
            min-width: calc(320 * var(--px));
          `}
        >
          <div
            className={css`
              margin-bottom: 1rem;
              font-weight: 600;
              color: ${Color.darkGray()};
              font-size: 1.1rem;
            `}
          >
            Add Text
          </div>
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="Enter text..."
            autoFocus
            className={css`
              width: 100%;
              padding: 0.75rem;
              border: 1px solid var(--ui-border);
              border-radius: 8px;
              margin-bottom: 1.5rem;
              font-size: 1.1rem;
              outline: none;

              &:focus {
                border-color: ${Color.logoBlue()};
              }
            `}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addTextToCanvas();
              else if (e.key === 'Escape') cancelTextInput();
            }}
          />
          <div
            className={css`
              margin-bottom: 1.5rem;
            `}
          >
            <div
              className={css`
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 0.5rem;
              `}
            >
              <label
                className={css`
                  font-size: 1.1rem;
                  font-weight: 500;
                  color: ${Color.darkGray()};
                `}
              >
                Font Size
              </label>
              <span
                className={css`
                  font-size: 1.1rem;
                  font-weight: 600;
                  color: ${Color.darkGray()};
                  min-width: 2rem;
                  text-align: center;
                `}
              >
                {fontSize}px
              </span>
            </div>
            <input
              type="range"
              min="12"
              max="72"
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className={css`
                width: 100%;
                height: 6px;
                background: ${Color.green(0.3)};
                border-radius: 2px;
                outline: none;
                cursor: pointer;
                -webkit-appearance: none;

                &::-webkit-slider-thumb {
                  -webkit-appearance: none;
                  width: 20px;
                  height: 20px;
                  background: ${Color.green()};
                  border-radius: 50%;
                  cursor: pointer;
                  transition: transform 0.1s ease;
                }

                &::-webkit-slider-thumb:hover {
                  transform: scale(1.2);
                }
              `}
            />
          </div>
          <div
            className={css`
              display: flex;
              gap: 0.5rem;
              justify-content: flex-end;
            `}
          >
            <Button onClick={cancelTextInput} variant="ghost">
              Cancel
            </Button>
            <Button
              onClick={addTextToCanvas}
              disabled={!textInput.trim()}
              color="blue"
            >
              Add Text
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
