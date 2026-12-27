// What each demo page shows. Screens are real captures, stored in demos/<slug>/<file>.webp.
export const demos = {
  'ipl-timecapsule': {
    summary: 'Every Indian Premier League champion, squad and signing since 2008.',
    screens: [
      { file: 'home', title: 'Champions', caption: 'Every title winner, one stripe per season.' },
      { file: 'season', title: 'A season', caption: 'Who won, the cap holders and each squad with what was paid.' },
      { file: 'teams', title: 'Teams', caption: 'Franchises ordered by titles, including those no longer playing.' },
      { file: 'players', title: 'Players', caption: 'Search by name or team and compare records.' },
    ],
  },
  'kids-tv-rewind': {
    summary: "A guide to the cartoons and shows on Indian kids' channels from 2000 to 2014.",
    screens: [
      { file: 'home', title: 'Browse', caption: 'Filter by channel, or search for a show by name.' },
      { file: 'shows', title: 'Shows', caption: 'When each show aired, its audio languages and your own marks.' },
    ],
  },
  'utility-belt': {
    summary: 'File conversions and everyday utilities in one place.',
    screens: [
      { file: 'json', title: 'JSON formatter', caption: 'Format, minify and check JSON.' },
      { file: 'resize', title: 'Image resizer', caption: 'Shrink an image to a target file size.' },
      { file: 'bmi', title: 'BMI calculator', caption: 'One of the health calculators.' },
    ],
  },
  nestspace: {
    summary: 'Find a PG, hostel or co-living space without a broker.',
    note: 'The listings, people and prices shown are sample data.',
    screens: [
      { file: 'market', title: 'Search', caption: 'Filter by city, type, budget and who it is for.' },
      { file: 'listing', title: 'A PG', caption: 'Photos, occupancy and a booking request straight to the owner.' },
      { file: 'coliving', title: 'Co-living', caption: 'The same view for a co-living space.' },
    ],
  },
  vaagmi: {
    summary: 'An Android app that coaches you to speak English clearly and tell stories well, on your own device.',
    screens: [
      { file: 'home', title: 'Home', caption: 'Start with five short spoken tasks. Nothing is ranked until all five are done.' },
      { file: 'practice', title: 'Practice', caption: 'Record yourself or hold a conversation, with drills offered for a stated reason.' },
      { file: 'plan', title: 'Your plan', caption: 'Seven days of practice, about 10 minutes a day, that updates as you go.' },
      { file: 'improve', title: 'Improve', caption: 'After the first recordings: what to work on, and how your pace and filler words move.' },
    ],
  },
  pragma: {
    summary: 'A Claude Code plugin that keeps code easy to change, by checking JavaScript, TypeScript and Python files as Claude writes them.',
    note: 'The code is a small sample. The findings are what Pragma really says about it.',
    screens: [
      { file: 'findings', title: 'Findings', caption: 'Each one names the principle, the line and what to do instead. It never blocks an edit.' },
      { file: 'scan', title: 'Whole project', caption: 'The same checks over a folder of JavaScript, TypeScript or Python.' },
      { file: 'modes', title: 'Modes', caption: 'Choose how much it says, project by project.' },
    ],
  },
  'personal-read-assistant': {
    summary: 'Read your PDFs and e-books, take notes, and ask questions about what is in them.',
    note: 'The books, the note and the answer shown are sample data.',
    screens: [
      { file: 'reader', title: 'Ask', caption: 'Ask a question and see the passages the answer comes from.' },
      { file: 'library', title: 'Library', caption: 'Import a PDF or EPUB and it joins your shelf.' },
      { file: 'notes', title: 'Notes', caption: 'Notes, highlights and bookmarks, each tied to its page.' },
    ],
  },
  'travel-itinerary': {
    summary: 'Plan trips and keep their dates, people and costs together.',
    note: 'The trips and prices shown are sample data.',
    screens: [
      { file: 'dashboard', title: 'Dashboard', caption: 'Recent and upcoming trips, with what they have cost so far.' },
      { file: 'create', title: 'A new trip', caption: 'Name it, set the dates and choose who can see it.' },
    ],
  },
};
