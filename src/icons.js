const paths={
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2C6.5 7 6.5 17 12 22 17.5 17 17.5 7 12 2Z',
  chart:'M3 3v18h18M7 15l5-6 4 3 5-7',
  log:'M6 3h13a1 1 0 0 1 1 1v17H6a2 2 0 0 1 0-4h14M4 19V5a2 2 0 0 1 2-2M9 8h7M9 12h4',
  archive:'M3 6 6 3h12l3 3v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM3 7h18M9 11h6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2M12 17h.01',
  plus:'M12 5v14M5 12h14',minus:'M5 12h14',down:'M6 9l6 6 6-6',right:'M9 6l6 6-6 6',
  close:'M6 6l12 12M6 18 18 6',layers:'m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  expand:'M8 3H3v5M16 3h5v5M3 16v5h5M16 21h5v-5',shrink:'M3 8h5V3M16 3v5h5M3 16h5v5M16 21v-5h5',
  select:'m4 3 16.7 7.3-7.3 2.9-3 7.7Z',
  hand:'M7 12V5a1.65 1.65 0 0 1 3.3 0v6-7.5a1.65 1.65 0 1 1 3.3 0V11 5a1.65 1.65 0 1 1 3.3 0v7-4.5a1.65 1.65 0 0 1 3.3 0v7.2A7 7 0 0 1 13 22c-3.4 0-5.1-.9-7-4l-3-5c-1.5-2.7 1-4.1 3.1-1.8L8 14',
  seed:'M21 12v1a9 9 0 1 1-10-10M15 5h7M18.5 1.5v7M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6M7 8h.01M16 17h.01',
  feed:'M12 2C10 6 4.5 11 4.5 15a7.5 7.5 0 0 0 15 0C19.5 11 14 6 12 2ZM8 15c0 2 1 3 3 3.5',
  clear:'M14 2 4 14h7l-1 8 10-12h-7Z',pause:'M8.5 6v12M15.5 6v12',play:'m7 5 11 7-11 7Z',step:'M18 5v14M6 5l9 7-9 7Z',
  reset:'M3 4v6h6M3 10a9 9 0 1 1 2 8',activity:'M2 12h5l3.5-9 4 18 3-9H22',
  pie:'M10 3a9.2 9.2 0 1 0 11 11H10ZM14 2v8h8a9 9 0 0 0-8-8Z',
  sliders:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  leaf:'M20 3C15 7 4 2.5 4 13a7 7 0 0 0 7 7c10 0 10-11 9-17ZM3 21l12-11',
  dna:'M3 3c0 13 18 5 18 18M3 21c0-13 18-5 18-18M5 6h7m0 12h7M7 15l2 3M15 6l2 3',
  flask:'M8 3h8M10 3v7L4 19q-.8 2 1.5 2h13q2.3 0 1.5-2l-6-9V3M8 14h8',
  link:'M10 13a4.5 4.5 0 0 0 7 0l3-3a4.5 4.5 0 0 0-6-7l-2 2M14 11a4.5 4.5 0 0 0-7 0l-3 3a4.5 4.5 0 0 0 6 7l2-2',
  target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 1v5m0 12v5M1 12h5m12 0h5M12 12h.01',
  trails:'M2 5c14-4 4 14 19 10M1 10c9-3 4 13 18 10M6 1c14-2 6 12 16 9',
  save:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',upload:'M12 15V3m-5 5 5-5 5 5M4 16v5h16v-5',
  shuffle:'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3M14 9q2-3 4-3h3m-3-3 3 3-3 3',
  back:'M20 12H4m6 6-6-6 6-6'
}
paths.bolt=paths.clear
export function icon(name,size=19){
  return `<svg aria-hidden="true" class="i-${name}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
}
