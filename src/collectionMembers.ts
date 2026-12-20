// Count distinct films, not distribution variants. Source records remain intact.
type CollectionFilm = {
  id: string;
  type: string;
  name?: string;
  nameFa?: string;
  imdb?: string;
  year?: number;
  access?: string;
  operatorOnly?: boolean;
  collectionOrder?: number;
};

const imdbKey = (film: CollectionFilm) => {
  const value = String(film.imdb || '').trim().toLowerCase();
  return /^tt\d+$/.test(value) ? value : '';
};

function titleKey(value: unknown) {
  return String(value || '').normalize('NFKC').toLowerCase()
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[\u064b-\u065f\u0670]/g, '')
    .replace(/[\u200c\u200d]/g, ' ')
    // Remove distribution labels only, not installment numbers or subtitles.
    .replace(/(?:ویژه\s*(?:اینترنت\s*)?همراه|مخصوص\s*(?:اینترنت\s*)?همراه|mobile\s*operator(?:\s*only)?|operator\s*only)/gu, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const aliases = (film: CollectionFilm) => [titleKey(film.name), titleKey(film.nameFa)].filter(Boolean);

export function sameCollectionFilm(a: CollectionFilm, b: CollectionFilm) {
  if (a.type !== 'movie' || b.type !== 'movie') return false;
  if (a.id === b.id) return true;
  const left = imdbKey(a), right = imdbKey(b);
  if (left && right) return left === right;
  const year = Number(a.year);
  if (!Number.isInteger(year) || year < 1888 || year !== Number(b.year)) return false;
  return aliases(a).some(title => aliases(b).includes(title));
}

const operatorOnly = (film: CollectionFilm) => Boolean(film.operatorOnly || film.access === 'operator');

export function uniqueCollectionFilms<T extends CollectionFilm>(members: readonly T[], preferredId?: string): T[] {
  const groups: T[][] = [];
  for (const film of members) {
    if (film.type !== 'movie') continue;
    const imdb = imdbKey(film);
    const group = groups.find(entries =>
      // An unidentified title must not bridge two conflicting IMDb identities.
      (!imdb || entries.every(entry => !imdbKey(entry) || imdbKey(entry) === imdb)) &&
      entries.some(entry => sameCollectionFilm(entry, film)),
    );
    if (group) group.push(film);
    else groups.push([film]);
  }
  return groups.map(entries =>
    entries.find(entry => entry.id === preferredId) ||
    entries.find(entry => !operatorOnly(entry)) ||
    entries[0],
  ).sort((a, b) => {
    const aOrder = Number(a.collectionOrder || 0);
    const bOrder = Number(b.collectionOrder || 0);
    if (aOrder > 0 && bOrder > 0 && aOrder !== bOrder) return aOrder - bOrder;
    if (a.year !== b.year) return Number(a.year || 0) - Number(b.year || 0);
    return a.id.localeCompare(b.id);
  });
}
