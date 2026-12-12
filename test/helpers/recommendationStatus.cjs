const { bundleSource: bundle } = require('./bundleSource.cjs');
const { compile, css } = require('./chatDialogHarness.cjs');

const recommendationNotes = bundle('helpers/recommendationNotes.ts');
const authTokenIdentity = bundle('helpers/authTokenIdentity.ts');
const RecommendationNoteText = bundle('components/RecommendationNoteText.tsx');
const ClampedText = bundle('components/ClampedText.tsx');
const PublicAuthorReply = bundle('components/RecommendationResponse/PublicAuthorReply.tsx');

const noop = () => {};
const checkUserChange = () => false;
const context = (myState, requestHelpers = {}, actions = {}) => ({
  useKeyContext: select => select({ myState, helpers: { checkUserChange } }),
  useAppContext: select => select({ requestHelpers, user: { actions } }),
  useContentContext: select => select({ actions })
});

// `saveNote` is the editor's note save. Since 2.7.65 every note save from the
// editor is the edit-only PUT /content/recommend/note (editRecommendationNote),
// so the mock backs that helper unless a test passes its own.
function loadStatus(view, saveNote = noop, loadRecommendationNoteStatus = noop, account = { userId: 1 }, onSetUserState = noop, extraHelpers = {}) {
  return compile('src/components/RecommendationStatus.tsx', {
    react: view.hooks,
    '~/helpers/analyticsEvents': { recommendationResult: reward => reward?.status },
    '~/helpers/analytics': { trackEvent: noop },
    '~/helpers/featureHealthBeacon': { featureHealthErrorCode: noop, reportFeatureHealth: noop },
    '@emotion/css': { css },
    'react-router-dom': { Link: 'a' },
    '~/contexts': context(account, { recommendContent: saveNote, editRecommendationNote: saveNote, loadRecommendationNoteStatus, ...extraHelpers }, { onSetUserState }),
    '~/components/Icon': noop,
    '~/components/Modals/UserListModal': Modal,
    '~/components/RecommendationNoteText': RecommendationNoteText,
    '~/components/ClampedText': ClampedText,
    '~/components/RecommendationResponse/PublicAuthorReply': PublicAuthorReply,
    '~/helpers/recommendationNotes': recommendationNotes,
    '~/helpers/authTokenIdentity': authTokenIdentity,
    '~/components/ContentActions': { TactileActionButton: 'button' },
    '~/constants/defaultValues': { RECOMMENDATION_BOOST_MULTIPLIERS: [1, 2, 3, 5] },
    '~/constants/css': { mobileMaxWidth: '767px' }
  }, { window: { setTimeout, clearTimeout } }).default;
}

function Modal() { return null; }

module.exports = { authTokenIdentity, bundle, ClampedText, context, loadStatus, Modal, PublicAuthorReply, recommendationNotes, RecommendationNoteText };
