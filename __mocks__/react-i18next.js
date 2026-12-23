/** At present, this entire mock is boilerplate. */
const React = require('react');
const reactI18next = require('react-i18next');

const hasChildren = (node) => node && (node.children || (node.props && node.props.children));

const getChildren = (node) => (node && node.children ? node.children : node.props && node.props.children);

const renderNodes = (reactNodes) => {
  if (typeof reactNodes === 'string') {
    return reactNodes;
  }

  return Object.keys(reactNodes).map((key, i) => {
    const child = reactNodes[key];
    const isElement = React.isValidElement(child);

    if (typeof child === 'string') {
      return child;
    }
    if (hasChildren(child)) {
      const inner = renderNodes(getChildren(child));
      return React.cloneElement(child, { ...child.props, key: i }, inner);
    }
    if (typeof child === 'object' && !isElement) {
      return Object.keys(child).reduce((str, childKey) => `${str}${child[childKey]}`, '');
    }

    return child;
  });
};

const useMock = [(k) => k, {}];
useMock.t = (k, o) => (o && o.defaultValue) || (typeof o === 'string' ? o : k);
useMock.i18n = { language: 'en', dir: (language) => (['ar', 'he'].includes(language) ? 'rtl' : 'ltr') };

module.exports = {
  // this mock makes sure any components using the translate HoC receive the t function as a prop
  // Without children, gives the default text with its values in and its tags out, as the page shows it.
  // Fills in the values and puts each self-closing tag's component in its place, dropping other tags.
  Trans: ({ children, defaults, values = {}, components = {} }) =>
    children
      ? renderNodes(children)
      : defaults
          .replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name) => values[name] ?? '')
          .split(/<(\w+)\s*\/>/)
          .map((part, index) =>
            index % 2 === 1 ? React.cloneElement(components[part], { key: index }) : part.replace(/<\/?\w+\s*>/g, ''),
          ),
  Translation: ({ children }) => children((k) => k, { i18n: {} }),
  useTranslation: () => useMock,

  // mock if needed
  I18nextProvider: reactI18next.I18nextProvider,
  initReactI18next: reactI18next.initReactI18next,
  setDefaults: reactI18next.setDefaults,
  getDefaults: reactI18next.getDefaults,
  setI18n: reactI18next.setI18n,
  getI18n: reactI18next.getI18n,
};
