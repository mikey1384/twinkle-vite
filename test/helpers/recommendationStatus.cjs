const { bundleSource: bundle } = require('./bundleSource.cjs');
const { compile, css } = require('./chatDialogHarness.cjs');

const recommendationNotes = bundle('helpers/recommendationNotes.ts');
const RecommendationNoteText = bundle('components/RecommendationNoteText.tsx');
const ClampedText = bundle('components/ClampedText.tsx');

const noop = () => {};
const checkUserChange = () => false;
const context = (myState, requestHelpers = {}, actions = {}) => ({
  useKeyContext: select => select({ myState, helpers: { checkUserChange } }),
  useAppContext: select => select({ requestHelpers, user: { actions } }),
  useContentContext: select => select({ actions })
});

function loadStatus(view, recommendContent = noop, loadRecommendationNoteStatus = noop, account = { userId: 1 }, onSetUserState = noop, extraHelpers = {}) {
  return compile('src/components/RecommendationStatus.tsx', {
    react: view.hooks,
    '~/helpers/analyticsEvents': { recommendationResult: reward => reward?.status },
    '~/helpers/analytics': { trackEvent: noop },
    '@emotion/css': { css },
    'react-router-dom': { Link: 'a' },
    '~/contexts': context(account, { recommendContent, loadRecommendationNoteStatus, ...extraHelpers }, { onSetUserState }),
    '~/components/Icon': noop,
    '~/components/Modals/UserListModal': Modal,
    '~/components/RecommendationNoteText': RecommendationNoteText,
    '~/components/ClampedText': ClampedText,
    '~/helpers/recommendationNotes': recommendationNotes,
    '~/components/ContentActions': { TactileActionButton: 'button' },
    '~/constants/defaultValues': { RECOMMENDATION_BOOST_MULTIPLIERS: [1, 2, 3, 5] },
    '~/constants/css': { mobileMaxWidth: '767px' }
  }, { window: { setTimeout, clearTimeout } }).default;
}

function Modal() { return null; }

module.exports = { bundle, ClampedText, context, loadStatus, Modal, recommendationNotes, RecommendationNoteText };
