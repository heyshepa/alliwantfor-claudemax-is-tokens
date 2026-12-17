// Les formes d'énigmes proposées aux pères Noël.
// build() transforme le formulaire de l'auteur en { public, answer } :
//  - public : ce que le destinataire aura le droit de voir
//  - answer : la solution, normalisée, qui reste en base et n'est jamais envoyée au navigateur
import crypto from 'node:crypto'

function normalize(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]/g, '')
}
const clean = (s, max = 600) =>
  String(s || '')
    .trim()
    .slice(0, max)

function caesar(text, shift) {
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97
    return String.fromCharCode(((((c.charCodeAt(0) - base + shift) % 26) + 26) % 26) + base)
  })
}
function shuffleWord(word) {
  const letters = word.toUpperCase().split('')
  for (let t = 0; t < 20; t++) {
    for (let i = letters.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1)
      ;[letters[i], letters[j]] = [letters[j], letters[i]]
    }
    if (letters.join('') !== word.toUpperCase()) break
  }
  return letters.join(' ')
}
function fail(msg) {
  const e = new Error(msg)
  e.userMessage = msg
  throw e
}

const TYPES = {
  coin_du_feu: {
    label: 'La Veillée au coin du feu',
    icon: '🔥',
    pitch: 'Une devinette classique à lire à voix basse. Une question, une réponse.',
    build(b) {
      const question = clean(b.question, 1200)
      const answer = clean(b.answer, 120)
      if (question.length < 10) fail('La devinette doit faire au moins 10 caractères.')
      if (!normalize(answer)) fail('Il faut une réponse.')
      return { public: { question }, answer: normalize(answer) }
    },
  },
  quiz_traineau: {
    label: 'Le Quiz du Traîneau',
    icon: '🛷',
    pitch: 'Une question à choix multiples : 3 ou 4 propositions, une seule tire le traîneau.',
    build(b) {
      const question = clean(b.question, 600)
      const options = [b.opt1, b.opt2, b.opt3, b.opt4].map((o) => clean(o, 120)).filter(Boolean)
      const correct = parseInt(b.correct, 10)
      if (question.length < 5) fail('La question est trop courte.')
      if (options.length < 3) fail('Il faut au moins 3 propositions.')
      if (new Set(options.map(normalize)).size !== options.length)
        fail('Les propositions doivent être différentes.')
      const good = clean([b.opt1, b.opt2, b.opt3, b.opt4][correct - 1], 120)
      if (!good) fail('Choisis la bonne proposition parmi celles remplies.')
      // ordre mélangé côté serveur ; le navigateur ne sait pas laquelle est juste
      const shuffled = options.slice()
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = crypto.randomInt(i + 1)
        ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
      }
      return { public: { question, options: shuffled }, answer: normalize(good) }
    },
    // le joueur envoie l'index de la proposition affichée
    readAnswer(pub, body) {
      const i = parseInt(body.choice, 10)
      return Number.isInteger(i) && pub.options[i] !== undefined ? pub.options[i] : ''
    },
  },
  lettres_givrees: {
    label: 'Les Lettres givrées',
    icon: '❄️',
    pitch:
      'Un mot gelé dont les lettres ont été mélangées par le blizzard. À remettre dans l’ordre.',
    build(b) {
      const word = clean(b.word, 30)
      if (!/^[\p{L}\- ]{4,30}$/u.test(word))
        fail('Le mot doit contenir entre 4 et 30 lettres (sans chiffres).')
      const letters = word.replace(/[\s-]/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      return {
        public: { letters: shuffleWord(letters), clue: clean(b.clue, 300), length: letters.length },
        answer: normalize(word),
      }
    },
  },
  parchemin_chiffre: {
    label: 'Le Parchemin chiffré',
    icon: '📜',
    pitch:
      'Un message codé par décalage de lettres (chiffre de César). Ton indice dit de combien décaler.',
    build(b) {
      const message = clean(b.message, 200)
      const shift = parseInt(b.shift, 10)
      const clue = clean(b.clue, 300)
      if (normalize(message).length < 4) fail('Le message doit faire au moins 4 lettres.')
      if (!(shift >= 1 && shift <= 25)) fail('Le décalage doit être entre 1 et 25.')
      if (clue.length < 5) fail('Donne un indice sur le décalage (sinon c’est cruel !).')
      const plain = message.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
      return { public: { cipher: caesar(plain, shift), clue }, answer: normalize(message) }
    },
  },
  rebus_flocons: {
    label: 'Le Rébus en flocons',
    icon: '🧩',
    pitch: 'Un rébus en emojis et syllabes. Ex. : 🐟 + 🧠 → « poisson » + « cerveau »…',
    build(b) {
      const rebus = clean(b.rebus, 200)
      const answer = clean(b.answer, 120)
      if ([...rebus].length < 2) fail('Le rébus doit contenir au moins 2 symboles.')
      if (!normalize(answer)) fail('Il faut une réponse.')
      return { public: { rebus, clue: clean(b.clue, 300) }, answer: normalize(answer) }
    },
  },
  coffre_a_jouets: {
    label: 'Le Coffre à jouets',
    icon: '🔐',
    pitch:
      'Un cadenas à code : chaque indice donne un chiffre. Trouver la combinaison ouvre le coffre.',
    build(b) {
      const clues = [b.clue1, b.clue2, b.clue3, b.clue4, b.clue5]
        .map((c) => clean(c, 250))
        .filter(Boolean)
      const code = String(b.code || '').replace(/\D/g, '')
      if (clues.length < 3) fail('Il faut au moins 3 indices.')
      if (code.length !== clues.length)
        fail(`Le code doit contenir exactement ${clues.length} chiffres (un par indice).`)
      return { public: { clues, digits: code.length }, answer: code }
    },
  },
}

// Modèles originaux : des trames SANS réponse, que le père Noël personnalise.
// (Une réponse toute faite serait lisible par tous les membres : triche assurée.)
const TEMPLATES = {
  coin_du_feu: [
    {
      name: 'Le souvenir de famille',
      question:
        'Je suis arrivé(e) dans la famille un hiver de grand froid, j’ai mangé une chaussette entière et personne n’a jamais oublié mon nom. Qui suis-je ?',
    },
    {
      name: 'Le plat maudit',
      question:
        'Chaque année au réveillon, il arrive sur la table, chaque année tout le monde fait semblant de l’aimer. Quel est ce plat ?',
    },
    {
      name: 'La photo floue',
      question:
        'Sur la photo de l’album de ______ , quelqu’un porte un bonnet ridicule. De quelle couleur était le pompon ?',
    },
  ],
  quiz_traineau: [
    { name: 'Le Noël d’enfance', question: 'Quel était mon jouet préféré quand j’avais 7 ans ?' },
    {
      name: 'La destination',
      question: 'Où ai-je passé mon tout premier réveillon loin de la famille ?',
    },
    { name: 'Le rituel', question: 'Que fait toujours Papy juste avant de couper la bûche ?' },
  ],
  lettres_givrees: [
    {
      name: 'Le prénom caché',
      clue: 'Le prénom d’un ancêtre dont on parle encore à chaque repas.',
    },
    { name: 'Le lieu des vacances', clue: 'Le village où la famille passait ses étés.' },
    { name: 'La gourmandise', clue: 'Ce que je dévore en cachette pendant les fêtes.' },
  ],
  parchemin_chiffre: [
    {
      name: 'Les rennes',
      clue: 'Décale chaque lettre d’autant de rangs qu’il y a de rennes devant le traîneau, sans compter le nez rouge.',
    },
    {
      name: 'Les bougies',
      clue: 'Recule chaque lettre du nombre de bougies sur le dernier gâteau d’anniversaire du benjamin.',
    },
    {
      name: 'Les marches',
      clue: 'Le décalage est le nombre de marches devant la maison de famille.',
    },
  ],
  rebus_flocons: [
    {
      name: 'Le lieu secret',
      rebus: '🏠 + 🌲 + ❄️',
      clue: 'Un endroit où l’on fait la fête le 24 au soir.',
    },
    {
      name: 'La tradition',
      rebus: '🎵 + 🕯️ + 🌙',
      clue: 'Ce que la famille fait toujours le soir du 24.',
    },
    { name: 'Le dessert', rebus: '🪵 + 🎄', clue: 'Indispensable à la fin du repas.' },
  ],
  coffre_a_jouets: [
    {
      name: 'La famille en chiffres',
      clues: [
        'Le nombre de petits-enfants de Mamie.',
        'Le nombre de chats qu’a eus la famille.',
        'L’âge du plus jeune cousin.',
      ],
    },
    {
      name: 'Le salon',
      clues: [
        'Le nombre de boules rouges sur le sapin de l’an dernier.',
        'Le nombre de chaussettes accrochées à la cheminée.',
        'Le nombre de fauteuils dans le salon.',
        'Le chiffre des unités de l’année de mariage des grands-parents.',
      ],
    },
  ],
}

function check(riddleRow, body) {
  const t = TYPES[riddleRow.type]
  const pub = JSON.parse(riddleRow.public_json)
  const raw = t.readAnswer ? t.readAnswer(pub, body) : body.answer
  const given = normalize(raw)
  if (!given) return false
  const a = Buffer.from(given),
    b = Buffer.from(riddleRow.answer_norm)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

// Délai anti-force-brute après des erreurs (en secondes)
function cooldownFor(attempts) {
  return attempts < 2 ? 0 : Math.min(60, 5 * (attempts - 1))
}

export { TYPES, TEMPLATES, normalize, check, cooldownFor }

// Fausses énigmes pour le membre détesté par plus de la moitié de la famille :
// des problèmes mathématiques ouverts (personne ne connaît la réponse). Aucune réponse n'est juste.
const DECOYS = [
  {
    title: 'Les deux premiers de la cordée',
    question:
      'Tout entier pair strictement supérieur à 2 peut-il s’écrire comme la somme de deux nombres premiers ?',
  },
  {
    title: 'Les jumeaux du Pôle Nord',
    question: 'Existe-t-il une infinité de paires de nombres premiers de la forme (p, p + 2) ?',
  },
  {
    title: 'Le nombre parfait impair',
    question:
      'Existe-t-il un entier impair égal à la somme de ses diviseurs stricts (comme 6 = 1 + 2 + 3, qui est pair) ?',
  },
  {
    title: 'Le triangle du sapin',
    question:
      'À quelle condition un entier donné est-il l’aire d’un triangle rectangle dont les trois côtés sont rationnels ?',
  },
]
/** Durée du compte à rebours affiché sur la fausse énigme, en secondes. */
const DECOY_SECONDS = 2 * 60 * 60

export { DECOYS, DECOY_SECONDS }
