// Which projects this visitor has opened, kept in this browser only (localStorage) and sent nowhere.
// Projects are remembered by slug, so projects added later start unread. About and Contact are kept
// apart: opening them changes the home seams, but they don't count toward progress.
const KEY = 'portfolio-progress';

export function createProgress(slugs, storage = browserStorage()) {
  const known = new Set((Array.isArray(slugs) ? slugs : []).map(String));
  const saved = load(storage);
  const read = new Set(saved.projects.filter((slug) => known.has(slug)));
  const pages = new Set(saved.pages);

  function save() {
    try {
      storage?.setItem(KEY, JSON.stringify({ projects: [...read], pages: [...pages] }));
    } catch {
      // Storage full or turned off: progress lasts until the page closes
    }
  }

  return {
    has: (slug) => read.has(slug),
    // Returns true when the project wasn't read before
    add(slug) {
      if (!known.has(slug) || read.has(slug)) return false;
      read.add(slug);
      save();
      return true;
    },
    hasPage: (name) => pages.has(name),
    addPage(name) {
      if (pages.has(name)) return false;
      pages.add(name);
      save();
      return true;
    },
    clear() {
      read.clear();
      pages.clear();
      save();
    },
    get read() {
      return read.size;
    },
    get total() {
      return known.size;
    },
    get complete() {
      return known.size > 0 && read.size >= known.size;
    },
  };
}

function load(storage) {
  try {
    const data = JSON.parse(storage?.getItem(KEY) || 'null');
    const strings = (list) => (Array.isArray(list) ? list.filter((v) => typeof v === 'string') : []);
    return { projects: strings(data?.projects), pages: strings(data?.pages) };
  } catch {
    return { projects: [], pages: [] };
  }
}

// localStorage, or null where the browser blocks it (reading it can throw)
function browserStorage() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
