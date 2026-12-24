/*
 * German is written, not translated. Where a sentence reads differently in the
 * two languages, that is intended: neither catalogue is derived from the other.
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
      'Software-Entwickler zwischen Flensburg und Hamburg. Den Rest der Zeit Bastler, zum\u00a0Beispiel\u00a0das\u00a0{link}.',
    /* The word in the sentence that leads to the source, and its name for a reader who
       hears it without the sentence. */
    sentenceLink: 'hier',
    sentenceLinkName: 'hier: Quellcode dieser Seite auf GitHub',
  },
  links: {
    github: 'GitHub',
    email: 'E-Mail',
    linkedin: 'LinkedIn',
    opensInNewTab: 'Öffnet in einem neuen Tab',
  },
  appearance: {
    label: 'Erscheinung',
    toLight: 'Zur hellen Erscheinung wechseln',
    toDark: 'Zur dunklen Erscheinung wechseln',
  },
  motion: {
    pause: 'Bewegung anhalten',
    play: 'Bewegung starten',
  },
  language: {
    label: 'Sprache',
    de: 'DE',
    en: 'EN',
    toGerman: 'Auf Deutsch umschalten',
    toEnglish: 'Auf Englisch umschalten',
  },
} as const
