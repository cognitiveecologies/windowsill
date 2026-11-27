/**
 * Fills ./data with an invented greenhouse: a dozen made-up people across the
 * starting circles, with touches spread over the last few months so the plants
 * show every state from thriving to wilting.
 *
 *   npm run seed
 *
 * Refuses to touch a database that already has people in it.
 */
import { closeDb, openDb } from '../server/db.ts';
import * as store from '../server/store.ts';

openDb();

if (store.listPeople(undefined, true).length > 0) {
  console.log('The greenhouse already has people in it — leaving it alone.');
  closeDb();
  process.exit(0);
}

const circles = new Map(store.listCircles().map((c) => [c.id, c.id]));
const circle = (id: string) => {
  const found = circles.get(id);
  if (!found) throw new Error(`missing starting circle ${id}`);
  return found;
};

const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(18, 0, 0, 0);
  return d.toISOString();
};

// [circle, name, touches as [channel id, days ago]]
const PEOPLE: [string, string, [string, number][]][] = [
  ['full-sun', 'Alex', [['text', 1], ['call', 4], ['text', 9], ['visit', 15], ['long-text', 22]]],
  ['full-sun', 'Priya', [['voice-note', 3], ['text', 12]]],
  ['full-sun', 'Sam', [['thinking-of-you', 27]]],
  ['kitchen-table', 'Mum', [['call', 2], ['call', 9], ['video-call', 16]]],
  ['kitchen-table', 'Grandad', [['letter', 20]]],
  ['kitchen-table', 'Cousin Leo', []],
  ['bright-shade', 'Jordan', [['video-call', 10], ['text', 35]]],
  ['bright-shade', 'Mei', [['care-package', 40]]],
  ['bright-shade', 'Tomás', [['text', 58]]],
  ['perennials', 'Ruth', [['trip', 90]]],
  ['perennials', 'Old flatmate Kim', [['letter', 170]]],
  ['cuttings', 'Dana (new neighbour)', [['visit', 3], ['text', 6]]],
];

let touches = 0;
for (const [circleId, name, log] of PEOPLE) {
  const person = store.createPerson({ circleId: circle(circleId), name, pottedAt: daysAgo(200).slice(0, 10) });
  for (const [channelId, ago] of log) {
    store.logTouch({ personId: person.id, channelId, occurredAt: daysAgo(ago) });
    touches++;
  }
}

// One person resting on purpose: dormant plants don't wilt.
const kim = store.listPeople().find((p) => p.name === 'Old flatmate Kim');
if (kim) {
  const until = new Date();
  until.setMonth(until.getMonth() + 2);
  store.setDormant(kim.id, until.toISOString().slice(0, 10), 'Travelling, no signal');
}

console.log(`Seeded ${PEOPLE.length} people and ${touches} touches.`);
closeDb();
