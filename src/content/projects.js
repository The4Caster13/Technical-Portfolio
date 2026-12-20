// Your projects. Each project is one piece of the main puzzle, in reading order: About is
// the top-left piece, then the projects go left to right, top to bottom, and Contact is last.
// Inside a project, each section becomes one piece of that project's own puzzle.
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
// Project 01 is written out in full as a template. The others use the same placeholder
// sections: replace `sections: placeholderSections()` with your own list when you fill one in.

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

export default [
  {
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
  },
  placeholderProject(2),
  placeholderProject(3),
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
  placeholderProject(14),
  placeholderProject(15),
];
