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
    name: 'Nico Rößel',
    /* Held together, so the last words never stand alone on a line. */
    sentence:
      'Software developer between Flensburg and Hamburg. A tinkerer the rest of the time. {link},\u00a0for\u00a0example.',
    /* The word in the sentence that leads to the source, and its name for a reader who
       hears it without the sentence. */
    sentenceLink: 'This',
    sentenceLinkName: 'This: the source of this page on GitHub',
  },
  links: {
    github: 'GitHub',
    email: 'Email',
    linkedin: 'LinkedIn',
    opensInNewTab: 'Opens in a new tab',
  },
  appearance: {
    label: 'Appearance',
    toLight: 'Switch to the light appearance',
    toDark: 'Switch to the dark appearance',
  },
  motion: {
    pause: 'Pause motion',
    play: 'Play motion',
  },
  language: {
    label: 'Language',
    de: 'DE',
    en: 'EN',
    toGerman: 'Switch to German',
    toEnglish: 'Switch to English',
  },
} as const
