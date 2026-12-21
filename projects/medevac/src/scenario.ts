export const chart = {
  west: 63.5, east: 70, south: 34.2, north: 37.2, standardParallel: 35.5,
  scaleNM: 100,
  references: [
    { name: 'Mazar-i-Sharif', lat: 36.71, lon: 67.11 },
    { name: 'Kabul', lat: 34.53, lon: 69.17 },
    { name: 'HINDU KUSH', lat: 35.4, lon: 68.3, terrain: true },
  ],
}

export const locations = {
  poi: {
    name: 'Ground force (~40 NM W of Maymana)', short: 'POI',
    caption: 'Ground force', subhead: '(~40 NM W of Maymana)', use: 'POI',
    lat: 35.92, lon: 63.95, role: 'Point of injury',
  },
  maymana: {
    name: 'Maymana Airfield (OAMN), Faryab Province', short: 'Maymana',
    subhead: 'Role 2 · GHOST', use: 'MEDEVAC staging base',
    lat: 35.93, lon: 64.76, role: 'Role 2: GHOST (Golden Hour Offset Surgical Team)',
  },
  bagram: {
    name: 'Bagram Airfield (OAIX), Parwan Province', short: 'Bagram',
    subhead: 'Role 3 · Craig Joint Theater Hospital', use: 'C-130 home base',
    lat: 34.95, lon: 69.27, role: 'Role 3: Craig Joint Theater Hospital',
  },
}
export type Site = keyof typeof locations
export const itinerary: Site[] = ['poi', 'maymana', 'bagram']

const blackHawk = { airframe: 'HH-60M MEDEVAC', frame: 'MED', base: 'maymana' } as const
export const aircraft = [
  { ...blackHawk, callsign: 'DUSTOFF 1' },
  { ...blackHawk, callsign: 'DUSTOFF 2' },
  { callsign: 'C-130', airframe: 'C-130 (AE)', frame: 'C-130', base: 'bagram' },
] as const
export const precedence = { A: 'Urgent', B: 'Urgent Surgical', C: 'Priority', D: 'Routine' }
export const patient = {
  id: 'CASE 01',
  precedence: 'B',
  caller: 'ANVIL 22',
  nineLine: [
    '41S [fictional grid]',
    'FREQ //// ANVIL 22',
    'B1 (1 Urgent Surgical)',
    'A (None)',
    'L1 (1 litter)',
    'N (No enemy in area)',
    'C (Smoke)',
    'A (US military)',
    'None',
  ],
  mist: [
    ['M', 'GSW'],
    ['I', 'Left thigh, pelvis'],
    ['S', 'HR 124, SBP 92, alert'],
    ['T', 'Tourniquet 0907Z'],
  ],
} as const

// Seconds since 0000Z. No calendar date or local time zone is involved.
function z(value: `${number}Z`) {
  return Number(value.slice(0, 2)) * 3600 + Number(value.slice(2, 4)) * 60
}

export const times = {
  injury: z('0905Z'),
  request: z('0912Z'),
  launch: z('0918Z'),
  onScene: z('0938Z'),
  departScene: z('0943Z'),
  role2: z('1003Z'),
  alert: z('1010Z'),
  refueled: z('1023Z'),
  aeLaunch: z('1040Z'),
  movementReady: z('1125Z'),
  aeArrival: z('1130Z'),
  aeReturn: z('1150Z'),
  role3: z('1240Z'),
}

export const targets = {
  launch: times.request + 15 * 60,
  surgicalCare: times.injury + 60 * 60,
}

export const custody = [
  { with: 'Ground force medic', label: 'Ground force medic', at: times.injury },
  { with: 'DUSTOFF flight medic', label: 'DUSTOFF flight medic', at: times.onScene },
  { with: 'GHOST', label: 'GHOST (Maymana)', at: times.role2 },
  { with: 'AE crew + CCATT', label: 'AE crew + CCATT (C-130)', at: times.aeReturn },
  { with: 'Role 3 (Bagram)', label: 'Role 3 (Bagram)', at: times.role3 },
]

export const transports = [
  {
    id: 'T1.1', name: 'DUSTOFF pair', members: [aircraft[0], aircraft[1]],
    base: blackHawk.base, via: 'poi', label: '40 NM · ~20 MIN',
    tasked: times.request, depart: times.launch, arrive: times.onScene, stop: 'ON SCENE',
    return: times.departScene, end: times.role2, ready: times.refueled,
  },
  {
    id: 'T1.2', name: aircraft[2].callsign, members: [aircraft[2]],
    base: aircraft[2].base, via: 'maymana', label: '~230 NM · ~50 MIN',
    tasked: times.alert, depart: times.aeLaunch, arrive: times.aeArrival, stop: 'LANDED',
    return: times.aeReturn, end: times.role3, ready: null,
  },
] as const
export type Transport = (typeof transports)[number]

export const launchMinutes = (times.aeLaunch - times.alert) / 60
export const flightMinutes = (times.aeArrival - times.aeLaunch) / 60
export const leadTime = `~${launchMinutes} MIN LAUNCH + ~${flightMinutes} MIN FLIGHT`
export const arrivalWithoutAlert = times.movementReady + times.aeArrival - times.alert

export const comparison = [
  { name: 'Pre-alert', request: times.alert, arrival: times.aeArrival },
  { name: 'Wait', request: times.movementReady, arrival: arrivalWithoutAlert },
] as const

export type Event = {
  at: number
  title: string
  radioCall?: string
  note?: string
  handoff?: string
  action?: string
  recorded?: string
  hold?: boolean
}
export const events: readonly Event[] = [
  {
    at: times.request, title: '9-line received', note: `1 litter patient · ${patient.caller}`,
    action: 'Task DUSTOFF pair', recorded: 'Both helicopters tasked',
  },
  {
    at: times.launch, title: 'DUSTOFF pair wheels up from Maymana',
    radioCall: `${aircraft[0].callsign}, wheels up en route to POI.`,
    note: `${(times.launch - times.request) / 60} min from 9-line receipt to launch`,
  },
  {
    at: times.onScene, title: 'DUSTOFF pair wheels down at POI',
    radioCall: `${aircraft[0].callsign}, wheels down POI.`,
    handoff: 'Ground force medic → DUSTOFF 1 flight medic',
  },
  {
    at: times.departScene, title: 'DUSTOFF pair returning to Maymana',
    radioCall: `${aircraft[0].callsign}, wheels up POI and is RTB.`,
  },
  {
    at: times.role2, title: 'DUSTOFF pair back at Maymana',
    radioCall: `${aircraft[0].callsign}, wheels down safe and sound.`,
    handoff: 'DUSTOFF flight medic → GHOST',
    action: 'Confirm handoff to GHOST', recorded: 'GHOST accepted care', hold: true,
  },
  {
    at: times.alert, title: 'GHOST begins damage control surgery', note: 'Likely Role 3',
    action: 'Pre-alert C-130 / submit PMR', recorded: 'PMR submitted · C-130 tasked', hold: true,
  },
  { at: times.refueled, title: 'Both helicopters refueled', note: 'Pair ready for the next call' },
  { at: times.aeLaunch, title: 'C-130 wheels up Bagram' },
  { at: times.movementReady, title: 'GHOST completes damage control surgery', note: 'Patient ready for movement' },
  { at: times.aeArrival, title: 'C-130 landed at Maymana', note: 'Handoff pending' },
  { at: times.aeReturn, title: 'C-130 wheels up Maymana', handoff: 'GHOST → AE crew + CCATT' },
  { at: times.role3, title: 'C-130 landed at Bagram', handoff: 'Role 3, Craig Joint Theater Hospital' },
]

export const brief = {
  terms: [
    'POI: Point of injury. Role 1 is not a separate stop in this profile.',
    'RTB: Return to base.',
    'Patient Movement Request (PMR)',
    'AE crew (aeromedical evacuation)',
    'CCATT (Critical Care Air Transport Team)',
  ],
  scope: 'Two Black Hawks fly together on one DUSTOFF task. DUSTOFF 1 carries the patient and reports for the pair. The C-130 takes the second task. Patient details, grid, calls and times are simulated. No live connection.',
  playback: 'Play pauses at the GHOST handoff and the PMR. Record the action in Care handoffs, then resume. Opening the case record pauses playback. Step controls review the recorded sequence.',
  timing: 'The 15-minute launch target starts when DUSTOFF receives the 9-line. Patient time starts at the simulated injury. Landing is an estimate until arrival, and the surgical team must confirm the handoff separately.',
}
