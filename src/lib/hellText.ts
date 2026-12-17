// Textes du mode enfer : chaque texte affiché passe par ce dictionnaire tant que le mode est actif.
// D'abord des phrases entières (réécrites à la main), puis des mots. Chaque règle s'applique aussi
// avec une majuscule initiale. Les mots ne sont remplacés qu'entiers (pas « sapinière »).
const PHRASES: [string, string][] = [
  ['Super Secret Santa', 'Super Secret Satan'],
  ['Un père Noël chacun.', 'Un démon chacun.'],
  ['Encore faut-il le mériter.', 'Encore faut-il le mériter. Mwahaha.'],
  ['Bon retour au Pôle Nord', 'Bon retour aux Enfers'],
  ['Créer un compte', 'Vendre son âme'],
  ['Créer mon compte', 'Vendre mon âme'],
  ['S’inscrire', 'Signer le pacte'],
  ['Crée-le en 20 secondes', 'Signe le pacte en 20 secondes'],
  ['Pas encore de compte ?', 'Ton âme est encore libre ?'],
  ['Déjà inscrit ?', 'Déjà damné ?'],
  ['Se déconnecter', 'Remonter à la surface'],
  ['Tu es déconnecté. À bientôt sous le sapin.', 'Tu es remonté à la surface. Le feu t’attend.'],
  ['Ho ho ho !', 'Mwahaha !'],
  ['Ho ho ho', 'Mwahaha'],
  ['L’Atelier du Grand Lutin', 'La Forge de Lucifer'],
  ['Atelier du Grand Lutin', 'Forge de Lucifer'],
  ['Atelier', 'Forge'],
  ['Le bureau secret des lutins', 'Le bureau secret des diablotins'],
  ['Ce qui me fait plaisir', 'Mes péchés mignons'],
  ['Cocher mes envies', 'Cocher mes vices'],
  ['Centres d’intérêt', 'Vices favoris'],
  ['Je refuse d’offrir un cadeau à…', 'Je refuse de maudire…'],
  ['Tu offres un cadeau à', 'Tu maudis'],
  ['Ta mission de père Noël', 'Ta mission démoniaque'],
  ['Un mot pour mon père Noël', 'Un mot pour mon démon'],
  ['Rien de neuf sous le sapin', 'Rien de neuf dans les flammes'],
  ['Du nouveau sous le sapin', 'Du nouveau dans les flammes'],
  ['sous le sapin', 'dans les flammes'],
  ['Tempête de neige', 'Pluie de cendres'],
  ['Réveillon de Noël', 'Sabbat de l’Enfer'],
  ['bien au chaud', 'à feu doux'],
  ['Fabriqué au Pôle Nord', 'Forgé aux Enfers'],
  ['au Pôle Nord', 'aux Enfers'],
  ['du Pôle Nord', 'des Enfers'],
  ['Pôle Nord', 'Enfers'],
  ['de Noël', 'de l’Enfer'],
  ['Joyeux Noël', 'Joyeux sabbat'],
  [
    'Il faut au moins 3 membres pour garder le secret.',
    'Il faut au moins 3 damnés pour garder le secret.',
  ],
  ['Tu es invité·e à', 'Tu es convoqué·e à'],
]

const WORDS: [string, string][] = [
  ['pères Noël', 'démons'],
  ['père Noël', 'démon'],
  ['Noël', 'l’Enfer'],
  ['familles', 'sectes'],
  ['famille', 'secte'],
  ['énigmes', 'épreuves'],
  ['énigme', 'épreuve'],
  ['tirages', 'jugements'],
  ['tirage', 'jugement'],
  ['cadeaux', 'maléfices'],
  ['cadeau', 'maléfice'],
  ['lutins', 'diablotins'],
  ['lutin', 'diablotin'],
  ['rennes', 'cerbères'],
  ['renne', 'cerbère'],
  ['sapins', 'bûchers'],
  ['sapin', 'bûcher'],
  ['traîneau', 'char infernal'],
  ['cheminée', 'fournaise'],
  ['neige', 'cendre'],
  ['flocons', 'braises'],
  ['chaussettes', 'chaînes'],
  ['chaussette', 'chaîne'],
  ['jouets', 'sortilèges'],
  ['jouet', 'sortilège'],
  ['réveillon', 'sabbat'],
  ['envies', 'vices'],
  ['membres', 'damnés'],
  ['membre', 'damné'],
  ['administrateur', 'grand prêtre'],
  ['invitations', 'convocations'],
  ['invitation', 'convocation'],
  ['étoile', 'flamme'],
]

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

type Rule = [RegExp, string]
const rules: Rule[] = []
for (const [list, whole] of [
  [PHRASES, false],
  [WORDS, true],
] as const) {
  for (const [from, to] of list) {
    for (const [f, t] of new Map([
      [from, to],
      [cap(from), cap(to)],
    ])) {
      const body = esc(f).replace(/’/g, "['’]")
      rules.push([new RegExp(whole ? `(?<!\\p{L})${body}(?!\\p{L})` : body, 'gu'), t])
    }
  }
}

export function toHell(text: string) {
  if (!/\p{L}/u.test(text)) return text
  let out = text
  for (const [re, to] of rules) out = out.replace(re, to)
  return out
}
