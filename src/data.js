/**
 * AETHER — canonical world data.
 * Shared by the 3D instruments, UI and copy decks.
 */

export const NETWORK_NODES = [
  { id: 'sol', label: 'SOL', place: 'Helios Prime', role: 'Core relay', output: '8.6 GW', status: 'ONLINE', featured: true },
  { id: 'luna', label: 'LUNA', place: 'Lunar Arc', role: 'Relay 001', output: '3.2 GW', status: 'ONLINE', featured: true },
  { id: 'ares', label: 'ARES', place: 'Ares Ring', role: 'Orbital foundry', output: '2.8 GW', status: 'ONLINE', featured: false },
  { id: 'ceres', label: 'CERES', place: 'Ceres Works', role: 'He-3 refinery', output: '1.9 GW', status: 'ONLINE', featured: false },
  { id: 'europa', label: 'EUROPA', place: 'Europa Deep', role: 'Cryo research', output: '4.1 GW', status: 'ONLINE', featured: true },
  { id: 'titan', label: 'TITAN', place: 'Titan Reach', role: 'Outer gateway', output: '3.6 GW', status: 'ONLINE', featured: true },
  { id: 'vega', label: 'VEGA', place: 'Vega Gate', role: 'Deep relay', output: '2.4 GW', status: 'ONLINE', featured: false },
  { id: 'altair', label: 'ALTAIR', place: 'Altair Relay', role: 'Long-range uplink', output: '1.7 GW', status: 'ONLINE', featured: false },
  { id: 'orion', label: 'ORION', place: 'Orion Spur', role: 'Deep-space beacon', output: '1.2 GW', status: 'ONLINE', featured: false },
  { id: 'helix', label: 'HELIX', place: 'Helix Drift', role: 'Mobile relay', output: '0.9 GW', status: 'ONLINE', featured: false },
  { id: 'aurora', label: 'AURORA', place: 'Aurora Deep', role: 'Research station', output: '2.0 GW', status: 'ONLINE', featured: false },
  { id: 'nyx', label: 'NYX', place: 'Nyx Terminus', role: 'Outer beacon', output: '1.1 GW', status: 'ONLINE', featured: true },
];

/** Featured nodes for the left-hand index. */
export const FEATURED_NODES = NETWORK_NODES.filter((n) => n.featured);

export const TIMELINE_STAGES = [
  {
    year: '2047',
    era: 'Foundation',
    index: '01',
    title: 'A question beneath the ice.',
    body: 'Aether is founded beneath the Laurentian ice with a single ambition: make a star small enough to carry.',
  },
  {
    year: '2058',
    era: 'Ignition',
    index: '02',
    title: 'Eleven seconds.',
    body: 'The first sustained fusion lattice holds for eleven seconds. In the silence that follows, nobody speaks. It is enough.',
  },
  {
    year: '2069',
    era: 'First light',
    index: '03',
    title: 'Helios 01 wakes.',
    body: 'The first portable core comes online at the Lunar Arc — and does not go dark for forty years.',
  },
  {
    year: '2086',
    era: 'Expansion',
    index: '04',
    title: 'The grid awakens.',
    body: 'Relay 001 opens above Luna. Forty-six more follow. The far side of the Moon has not seen a dark night since.',
  },
  {
    year: '2112',
    era: 'The crossing',
    index: '05',
    title: 'Beyond the map.',
    body: 'A crewed crossing carries a Helios Core past the heliopause: forty years of light, folded into two point four kilograms.',
  },
  {
    year: '2147',
    era: 'The standard',
    index: '06',
    title: 'The quiet standard.',
    body: 'Helios Core 04 enters service. Forty years of continuous burn. Certified for every crewed deep-space programme.',
  },
  {
    year: '2189',
    era: 'Tending',
    index: '07',
    title: 'The next dawn.',
    body: 'The first helium-3 harvesting swarm comes online in the outer ring. Helios Core 01 enters production — the first of the Stellar Series. The Grid is no longer something we build. It is something we tend.',
  },
];

export const TECH_TABS = [
  {
    id: 'ignition',
    index: '01',
    tab: 'Ignition, held still',
    short: 'Ignition',
    stat: '512+',
    statLabel: 'Containment geometries tested',
    title: 'Holding a star still.',
    body: 'Five hundred and twelve ways to hold a star still. Eleven made it into every Helios lattice. The rest taught us exactly where the edge was.',
    diagnostics: ['FIELD SYMMETRY 99.98%', 'LATTICE TEMP 12.4 MK', 'FLUX DRIFT ±0.002%'],
  },
  {
    id: 'precision',
    index: '02',
    tab: 'Precision at scale',
    short: 'Precision',
    stat: '19 min',
    statLabel: 'From first atom to sealed core',
    title: 'Built by silence.',
    body: 'Helios Works prints a complete core every nineteen minutes. No hands on the line. No drift from the first atom to the last.',
    diagnostics: ['LINE TOLERANCE 0.4 µm', 'UNITS / DAY 75.8', 'HUMAN TOUCHPOINTS 0'],
  },
  {
    id: 'endurance',
    index: '03',
    tab: 'Endurance, proven',
    short: 'Endurance',
    stat: '415',
    statLabel: 'Extreme-condition trials',
    title: 'Tested past the edge.',
    body: 'From nine-g launch loads to forty years of continuous burn in a single sitting. Every core meets the edge before it leaves the pad.',
    diagnostics: ['THERMAL CYCLES 40,000', 'PEAK LOAD 9.0 g', 'BURN VERIFIED 350,400 h'],
  },
];

export const PARTNERS = [
  'ORION INSTITUTE FOR ADVANCED ENERGY',
  'LUNAR ARC CONSORTIUM',
  'DEEP FIELD AUTHORITY',
  'SATURN DYNAMICS',
  'HELIX FOUNDATION',
  'VEGA PORT AUTHORITY',
];

export const BRIEFING_TOPICS = [
  'Helios Core 01 — allocation',
  'Aether Grid partnership',
  'Press & research',
  'Careers aboard Aether',
  'Something else entirely',
];

export const DOSSIER_SPECS = [
  { label: 'Peak output', value: '8.6', unit: 'GW' },
  { label: 'Continuous burn', value: '40', unit: 'yrs' },
  { label: 'Core mass', value: '2.4', unit: 'kg' },
  { label: 'Plasma temperature', value: '12.4', unit: 'MK' },
  { label: 'Fuel', value: 'He-3', unit: '1.2 g' },
  { label: 'Certification', value: 'Tier I', unit: 'crewed' },
];

export const DOSSIER_CALLOUTS = [
  { n: '01', name: 'Fusion lattice', copy: 'Nine magnetically tuned shells hold a 12.4 MK plasma steady at the centre.' },
  { n: '02', name: 'Adaptive gimbal', copy: 'Three counter-rotating rings sample local gravity 240 times a second.' },
  { n: '03', name: 'Photonic cap', copy: 'A sapphire crown turns stray radiation into a clean, steady beam.' },
  { n: '04', name: 'Containment shell', copy: 'Cold-forged titanium-ceramic, rated for nine-g launch and forty years of drift.' },
  { n: '05', name: 'He-3 inlet', copy: 'One sealed cartridge. No refuelling. No maintenance window. No noise.' },
  { n: '06', name: 'Cold-start cell', copy: 'A solid-state pilot cell wakes the core in under 90 seconds.' },
];
