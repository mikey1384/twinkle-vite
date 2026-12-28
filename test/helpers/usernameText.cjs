// A member's name without its profile card, for tests about the text around it.
const nodeModule = require('node:module');

const UsernameText = ({ user, children }) => children || user?.username || null;

// For tests that import a component for real: call it, then `await import()` it.
// The card itself needs the whole site's context and pictures.
function stubUsernameText() {
  nodeModule.registerHooks({
    resolve: (specifier, context, next) =>
      specifier === '~/components/Texts/UsernameText'
        ? { url: 'twinkle-test:username-text', shortCircuit: true }
        : next(specifier, context),
    load: (url, context, next) =>
      url === 'twinkle-test:username-text'
        ? {
            format: 'module',
            shortCircuit: true,
            source: `export default ${UsernameText}`
          }
        : next(url, context)
  });
}

module.exports = { UsernameText, stubUsernameText };
