/**
 * Three starter recipes so a fresh install is not an empty screen.
 * Skipped when the collection already has something in it, or when
 * OK_SEED=0 is set.
 */
import { db } from './db.js';
import { createRecipe } from './lib/repo.js';
import { recipeInputSchema } from './lib/schema.js';

const STARTERS = [
  {
    title: 'Palačinky',
    description: 'Základní tenké palačinky – těsto se míchá pět minut a zvládne je opravdu každý.',
    servings: 4,
    servingsUnit: 'porce',
    prepMinutes: 10,
    cookMinutes: 20,
    difficulty: 'easy',
    cuisine: 'česká',
    tags: ['snídaně', 'dezert', 'rychlovka'],
    ingredients: [
      { name: 'hladká mouka', quantity: 250, unit: 'g' },
      { name: 'mléko', quantity: 500, unit: 'ml' },
      { name: 'vejce', quantity: 2, unit: 'ks' },
      { name: 'cukr krupice', quantity: 1, unit: 'lžíce' },
      { name: 'sůl', quantity: 1, unit: 'špetka' },
      { name: 'máslo', quantity: 20, unit: 'g', note: 'na pánev' },
    ],
    steps: [
      { text: 'Mouku, sůl a cukr smíchej v míse. Přidej vejce a část mléka a rozšlehej do hladka.' },
      { text: 'Vmíchej zbylé mléko, aby těsto mělo konzistenci řídké smetany. Nech 15 minut odpočinout.', timerSeconds: 900 },
      { text: 'Rozpal pánev, potři máslem a nalij naběračku těsta. Peč asi minutu, dokud okraje nezezlátnou.', timerSeconds: 60 },
      { text: 'Palačinku obrať a dopeč z druhé strany. Hotové skládej na talíř a přikryj, ať nevychladnou.' },
    ],
  },
  {
    title: 'Těstoviny aglio e olio',
    description: 'Klasika z pár surovin, které máš vždycky doma. Hotovo za dvacet minut.',
    servings: 2,
    servingsUnit: 'porce',
    prepMinutes: 5,
    cookMinutes: 15,
    difficulty: 'easy',
    cuisine: 'italská',
    tags: ['večeře', 'rychlovka', 'vegetariánské'],
    ingredients: [
      { name: 'špagety', quantity: 200, unit: 'g' },
      { name: 'česnek', quantity: 4, unit: 'stroužek' },
      { name: 'olivový olej', quantity: 60, unit: 'ml' },
      { name: 'chilli vločky', quantity: 1, unit: 'lžička' },
      { name: 'petržel', quantity: 1, unit: 'hrst', optional: true },
      { name: 'sůl', quantity: null, unit: '', note: 'do vody' },
    ],
    steps: [
      { text: 'Uvař špagety v osolené vodě al dente podle návodu na obalu.', timerSeconds: 480 },
      { text: 'Mezitím nakrájej česnek na tenké plátky a pomalu ho na oleji osmahni dozlatova. Nesmí zhořknout.', timerSeconds: 180 },
      { text: 'Přidej chilli vločky, stáhni z ohně a vlij naběračku vody z těstovin.' },
      { text: 'Scezené špagety promíchej s omáčkou, dosol a posyp nasekanou petrželkou.' },
    ],
  },
  {
    title: 'Česnečka',
    description: 'Poctivá česneková polévka s bramborem a krutony. Pomáhá na všechno.',
    servings: 4,
    servingsUnit: 'porce',
    prepMinutes: 10,
    cookMinutes: 25,
    difficulty: 'easy',
    cuisine: 'česká',
    tags: ['polévka', 'oběd'],
    ingredients: [
      { name: 'česnek', quantity: 8, unit: 'stroužek' },
      { name: 'brambory', quantity: 300, unit: 'g' },
      { name: 'vývar', quantity: 1.5, unit: 'l', note: 'kuřecí nebo zeleninový' },
      { name: 'sádlo', quantity: 1, unit: 'lžíce' },
      { name: 'kmín', quantity: 1, unit: 'lžička' },
      { name: 'majoránka', quantity: 1, unit: 'lžička' },
      { name: 'chléb', quantity: 2, unit: 'plátek', note: 'na krutony' },
      { name: 'sýr', quantity: 50, unit: 'g', optional: true },
    ],
    steps: [
      { text: 'Brambory oloupej, nakrájej na kostičky a dej vařit do vývaru s kmínem.', timerSeconds: 900 },
      { text: 'Česnek utři se solí na kaši a vmíchej do polévky. Nech probublat dvě minuty.', timerSeconds: 120 },
      { text: 'Chléb nakrájej na kostky a osmaž na sádle dokřupava.', timerSeconds: 300 },
      { text: 'Polévku dochuť majoránkou, rozlij do misek a posyp krutony a sýrem.' },
    ],
  },
];

export function seedIfEmpty(): void {
  if (process.env.OK_SEED === '0') return;
  const count = (db.prepare('SELECT COUNT(*) AS n FROM recipes').get() as { n: number }).n;
  if (count > 0) return;

  for (const starter of STARTERS) {
    createRecipe(recipeInputSchema.parse(starter));
  }
  console.log(`[open-kitchen] seeded ${STARTERS.length} starter recipes`);
}
