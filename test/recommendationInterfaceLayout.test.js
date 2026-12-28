import { renderToStaticMarkup } from 'react-dom/server';
import { Link, MemoryRouter } from 'react-router-dom';
import harness from './helpers/chatDialogHarness.cjs';
import statusHarness from './helpers/recommendationStatus.cjs';
import usernameText from './helpers/usernameText.cjs';

const { UsernameText } = usernameText;

const { assert, compile, driver, find, React, test } = harness;
const stub = () => null;

// Render the real list layout as well as the recommendation strip. Each is
// also used outside Home, including the single-recommender case.
test('one recommender opens an accessible list with weight and note beside their name', () => {
  const view = driver();
  const contexts = {
    useKeyContext: select => select({ myState: { userId: 7 }, helpers: {} }),
    useAppContext: select => select({ requestHelpers: {}, user: { actions: {} } }),
    useChatContext: select => select({ state: { chatStatus: {} }, actions: {} })
  };
  const router = {
    Link,
    useNavigate: () => stub
  };
  const modal = compile('src/components/Modals/UserListModal.tsx', {
    react: React, '~/contexts': contexts, 'react-router-dom': router,
    '~/components/Button': stub, '~/components/Modal': React.Fragment,
    '~/components/Modal/LegacyModalLayout': 'section', '~/components/RoundList': 'div',
    '~/components/ProfilePic': stub, '~/components/Icon': stub, '~/components/Loading': stub,
    '~/components/Texts/UsernameText': UsernameText,
    '~/components/Buttons/LoadMoreButton': stub, '~/helpers/readWithTimeout': stub,
    '~/constants/css': { Color: { green: () => 'green' } }
  }).default;
  const Status = compile('src/components/RecommendationStatus.tsx', {
    '~/helpers/analyticsEvents': { recommendationResult: stub },
    '~/helpers/analytics': { trackEvent: stub },
    '~/helpers/featureHealthBeacon': { featureHealthErrorCode: stub, reportFeatureHealth: stub },
    react: view.hooks, '~/contexts': contexts, 'react-router-dom': router,
    '@emotion/css': { css: () => 'test-style' }, '~/components/Icon': stub,
    '~/components/Texts/UsernameText': UsernameText,
    '~/constants/css': { mobileMaxWidth: '767px' },
    '~/constants/defaultValues': { RECOMMENDATION_BOOST_MULTIPLIERS: [1, 2, 3, 5] },
    './RecommendationResponse/useRecommendationPolish': statusHarness.loadPolish(view),
    '~/components/ContentActions': { TactileActionButton: stub, getTactileActionClass: () => 'tw-tactile-btn' },
    '~/components/Modals/UserListModal': modal,
    '~/components/RecommendationNoteText': statusHarness.RecommendationNoteText,
    '~/components/ClampedText': statusHarness.ClampedText,
    '~/components/RecommendationResponse/PublicAuthorReply': statusHarness.PublicAuthorReply,
    '~/helpers/recommendationNotes': statusHarness.recommendationNotes,
    '~/helpers/authTokenIdentity': statusHarness.authTokenIdentity
  }).default;
  const render = () => view.render(() => Status({
    contentType: 'subject', uploaderId: 3, recommendations: [
      { userId: 2, username: 'Hina', reason: 'Read the ending' }
    ]
  }));
  const before = renderToStaticMarkup(render());
  assert.doesNotMatch(before, /Total recommendation weight|1×/);
  find(render(), n => n.type === 'button' && n.props['aria-haspopup'] === 'dialog').props.onClick();
  const dialog = find(render(), n => n.type === modal);
  const markup = renderToStaticMarkup(React.createElement(MemoryRouter, null, dialog));
  assert.match(markup, /<strong>Total weight: 1×<\/strong>/);
  assert.match(markup, /\(from 1 recommendation\)/);
  assert.match(markup, /<b>Hina<\/b> <span[^>]*>1×<\/span><span[^>]*><q[^>]*>Read the ending<\/q><\/span>/);
  assert.match(markup, /<footer><a [^>]*href="\/settings#recommendation-boost"[^>]*>Recommendation Boost<span[^>]*>Up to 5×<\/span><\/a>/);
  view.dispose();
});
