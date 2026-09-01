/*
 * English is written, not translated. It is a peer of the German catalogue, not
 * a fallback for it — a key missing here fails the build rather than quietly
 * rendering German.
 */
export default {
  site: {
    domain: 'frufus.de',
    location: 'Flensburg / Hamburg',
  },
  person: {
    name: 'Nico Rössel',
    sentence: 'Software developer between Flensburg and Hamburg. A tinkerer the rest of the time.',
  },
  links: {
    github: 'GitHub',
    email: 'Email',
    linkedin: 'LinkedIn',
    opensInNewTab: 'Opens in a new tab',
  },
  imprint: {
    open: 'Legal notice',
    title: 'Legal notice',
    close: 'Close',
    responsible: 'Information pursuant to § 5 DDG',
    contact: 'Contact',
  },
  appearance: {
    label: 'Appearance',
    toLight: 'Switch to the light appearance',
    toDark: 'Switch to the dark appearance',
  },
  language: {
    label: 'Language',
    de: 'DE',
    en: 'EN',
    toGerman: 'Switch to German',
    toEnglish: 'Switch to English',
  },
} as const
