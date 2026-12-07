import API_URL from '~/constants/URL';
import { clientVersion } from '~/constants/defaultValues';
import { isMobile } from '~/helpers';
import {
  createPreviewLoadFailureReporter,
  detectPreviewBrowserFamily,
  extractPreviewHost,
  type PreviewLoadFailureInput
} from './previewLoadTelemetryCore';

export {
  detectPreviewBrowserFamily,
  extractPreviewHost
};
export type {
  PreviewLoadFailureBrowserFamily,
  PreviewLoadFailureInput,
  PreviewLoadFailurePayload,
  PreviewLoadFailureStage,
  PreviewLoadFailureVariant
} from './previewLoadTelemetryCore';

const defaultReporter = createPreviewLoadFailureReporter();

export function reportPreviewLoadFailure(input: PreviewLoadFailureInput): boolean {
  return defaultReporter.report(input, {
    apiUrl: API_URL,
    clientVersion,
    isMobile: typeof navigator !== 'undefined' ? isMobile(navigator) : false
  });
}
