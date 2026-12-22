// Your projects. Each project is one piece of the main puzzle, in reading order: About is
// the top-left piece, then the projects go left to right, top to bottom, and Contact is last.
// Inside a project, each section becomes one piece of that project's own puzzle.
//
// TO REORDER: go to the ORDER list at the bottom of this file and move a project's line.
// Its position in that list is its number on the site ("Project 03" is the third line).
// Nothing else needs to change: progress is remembered by slug, not by number.
//
// Shape of a project:
// {
//   slug: 'project-01',        // also the folder name in images/projects/ (its photos go there)
//   cover: 'cover.jpg',        // the photo in that folder for its own puzzle; '' shows a drawn placeholder
//   title: 'Project 01',       // printed on the piece's side when it's lifted
//   hook: 'One line',          // printed next to the title
//   tags: ['Python', 'API'],   // printed on the left and right sides
//   area: 'code',              // 'finance', 'code' or 'hobby' (labels and colours: areas in config.js)
//   year: '2026',
//   links: [{ label: 'GitHub', url: 'https://...' }],
//   sections: [
//     { id, title, peek, body: ['Paragraph', ...], bullets?: ['...'], links?: [{ label, url }], image?: 'file.jpg' },
//   ],
// }
//
// Project 01 is written out in full as a template. The placeholders use the same sections:
// replace `sections: placeholderSections()` with your own list when you fill one in.
// Design and Photography are built from galleries.js and link to design.html and photography.html.

import { photoSeries, designProjects } from './galleries.js';

const placeholderSections = () => [
  {
    id: 'overview',
    title: 'Overview',
    peek: 'What it is, in one line',
    body: [
      'Describe the project in two or three sentences: what it does and who it is for.',
      'Mention when you built it and whether you worked solo or with a team.',
    ],
  },
  {
    id: 'problem',
    title: 'Problem',
    peek: 'The problem it solves',
    body: [
      'Explain the problem or question that started this project.',
      'Say why it mattered to you or to the people it helps.',
    ],
  },
  {
    id: 'approach',
    title: 'How it works',
    peek: 'How you built it',
    body: [
      'Walk through how it works, step by step, in plain language.',
      'Call out the hardest part and how you solved it.',
    ],
  },
  {
    id: 'stack',
    title: 'Tech stack',
    peek: 'Languages, tools and data',
    body: ['List the languages, libraries, APIs and data you used, and why you picked them.'],
    bullets: ['Language', 'Framework', 'Tool'],
  },
  {
    id: 'results',
    title: 'Results',
    peek: 'What came out of it',
    body: [
      'Share the outcome: numbers, feedback, awards or what you learned.',
      'If it is still in progress, say what comes next.',
    ],
  },
  {
    id: 'links',
    title: 'Links',
    peek: 'Code, demo and write-up',
    body: ['Add links to the code, a live demo, slides or a write-up.'],
    links: [],
  },
];

const placeholderProject = (n) => {
  const id = String(n).padStart(2, '0');
  return {
    slug: `project-${id}`,
    cover: '',
    title: `Project ${id}`,
    hook: 'Your one-line hook goes here',
    tags: ['Tag one', 'Tag two'],
    area: ['finance', 'code', 'hobby'][(n - 1) % 3], // the placeholders take turns; set each one's own
    year: '',
    links: [],
    sections: placeholderSections(),
  };
};

// ---------- The projects ----------

const project01 = {
  slug: 'project-01',
  cover: '',
  title: 'Project 01',
  hook: 'Your one-line hook goes here',
  tags: ['Tag one', 'Tag two'],
  area: 'finance',
  year: '',
  links: [],
  sections: [
    {
      id: 'overview',
      title: 'Overview',
      peek: 'What it is, in one line',
      body: [
        'Describe the project in two or three sentences: what it does and who it is for.',
        'Mention when you built it and whether you worked solo or with a team.',
      ],
    },
    {
      id: 'problem',
      title: 'Problem',
      peek: 'The problem it solves',
      body: [
        'Explain the problem or question that started this project.',
        'Say why it mattered to you or to the people it helps.',
      ],
    },
    {
      id: 'approach',
      title: 'How it works',
      peek: 'How you built it',
      body: [
        'Walk through how it works, step by step, in plain language.',
        'Call out the hardest part and how you solved it.',
      ],
    },
    {
      id: 'stack',
      title: 'Tech stack',
      peek: 'Languages, tools and data',
      body: ['List the languages, libraries, APIs and data you used, and why you picked them.'],
      bullets: ['Language', 'Framework', 'Tool'],
    },
    {
      id: 'results',
      title: 'Results',
      peek: 'What came out of it',
      body: [
        'Share the outcome: numbers, feedback, awards or what you learned.',
        'If it is still in progress, say what comes next.',
      ],
    },
    {
      id: 'links',
      title: 'Links',
      peek: 'Code, demo and write-up',
      body: ['Add links to the code, a live demo, slides or a write-up.'],
      links: [],
    },
  ],
};

const GITHUB_FINANCE = 'https://github.com/The4Caster13/Financial-Dashboard';

const financialDashboard = {
  slug: 'financial-dashboard',
  cover: 'cover.png',
  title: 'Finance Research Dashboard',
  hook: 'A research terminal for checking the market before forming an investment idea',
  tags: ['Python', 'Dash', 'OpenBB'],
  area: 'finance',
  year: '2026',
  links: [{ label: 'Code on GitHub', url: GITHUB_FINANCE }],
  sections: [
    {
      id: 'overview',
      title: 'Overview',
      peek: 'Market conditions on one screen',
      body: [
        'A Python and Dash research terminal for equity analysis and investment-banking-style workflows, built on the OpenBB Platform for market data.',
        'It gives me one easy place to monitor market conditions before I come up with an investment thesis or idea.',
      ],
      image: 'cover.png',
    },
    {
      id: 'overview-page',
      title: 'The overview page',
      peek: 'Sentiment, indices, movers and news',
      body: [
        'A single-screen dashboard. Each panel has an Expand button that opens its full page.',
      ],
      bullets: [
        'CNN Fear & Greed gauge',
        'Major indices and commodities',
        'Market heatmap',
        'Top gainers, losers and most active',
        'Top headlines and potential M&A news',
      ],
    },
    {
      id: 'company-comps',
      title: 'Company and comps',
      peek: 'One company, then its peers',
      body: [
        'The Company page shows a profile, key stats, a 12-month price chart, analyst consensus, and the income statement, balance sheet and cash flow.',
        'Comps suggests a peer group from the same sector and industry, which I can edit, then lays out the multiples side by side with the peer median, mean and range.',
      ],
      bullets: ['P/E, EV/EBITDA, EV/Revenue, P/B', 'Margins, growth and leverage', 'Comparison bar charts'],
    },
    {
      id: 'market-pages',
      title: 'Market pages',
      peek: 'Heatmap, movers, M&A and screener',
      body: ['Each page goes deeper on one part of the market.'],
      bullets: [
        'Heatmap: the largest S&P 500 names by sector, sized by market cap and coloured by daily change, with sector drill-down',
        'Movers: market cap, 52-week range and forward P/E',
        'M&A: talks, bids, sale processes and announced deals, filtered by stage and lookback',
        'Screener: sector, market cap, price, beta and volume',
        'Commodities: gold, silver, WTI, Brent, natural gas, copper, corn and wheat',
        'News & Sentiment: Fear & Greed history, ticker news and a market news feed',
      ],
    },
    {
      id: 'stack',
      title: 'Tech stack',
      peek: 'Python, Dash and OpenBB',
      body: ['Written in Python as a multi-page Dash app, with Plotly charts and market data from the OpenBB Platform.'],
      bullets: ['Python', 'Dash and Dash Bootstrap Components', 'Plotly', 'OpenBB Platform', 'pandas', 'Gunicorn'],
    },
    {
      id: 'links',
      title: 'Links',
      peek: 'The code',
      body: ['The code and setup steps are on GitHub.'],
      links: [{ label: 'Financial-Dashboard on GitHub', url: GITHUB_FINANCE }],
    },
  ],
};

const design = {
  slug: 'design',
  cover: 'cover.webp',
  title: '3D Modelling & Design',
  hook: 'Houses, a snowboard launcher and a road, from sketch to model',
  tags: ['SketchUp', 'Drafting'],
  area: 'hobby',
  year: '2024–2025',
  links: [{ label: 'See every drawing and model', url: 'design.html' }],
  sections: designProjects.map((p) => ({
    id: p.id,
    title: p.title,
    peek: `${p.location}, ${p.year}`,
    body: [p.description],
    image: p.media.find((m) => m.type !== 'video')?.file,
    links: [{ label: `See all of ${p.title}`, url: `design.html#${p.id}` }],
  })),
};

const photography = {
  slug: 'photography',
  cover: 'cover.webp',
  title: 'Photography',
  hook: 'Six photo series, each planned around one idea',
  tags: ['Photography', 'Composition'],
  area: 'hobby',
  year: '2022–2025',
  links: [{ label: 'Open the photo gallery', url: 'photography.html' }],
  sections: photoSeries.map((s) => ({
    id: s.id,
    title: s.title,
    peek: `${s.location}, ${s.year}`,
    body: [s.description],
    image: s.cover,
    links: [{ label: 'View the series', url: `photography.html#${s.id}` }],
  })),
};

// Not filled in yet: placeholder text until you write it
const progress = {
  slug: 'progress',
  cover: '',
  title: 'Progress',
  hook: '',
  tags: [],
  area: 'code',
  year: '',
  links: [],
  sections: placeholderSections(),
};

// ---------- ORDER ----------
// The projects in site order: the first line is Project 01, the second Project 02, and so on.
// To move a project, cut its line and paste it where you want it.
export default [
  project01,
  placeholderProject(2),
  financialDashboard,
  placeholderProject(4),
  placeholderProject(5),
  placeholderProject(6),
  placeholderProject(7),
  placeholderProject(8),
  placeholderProject(9),
  placeholderProject(10),
  placeholderProject(11),
  placeholderProject(12),
  placeholderProject(13),
  design,
  photography,
  progress,
];
