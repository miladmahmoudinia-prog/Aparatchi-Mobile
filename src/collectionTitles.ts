// Reviewed collection identity, never an individual movie's display title.
type CollectionMember = { name?: string; nameFa?: string; collectionName?: string; collectionNameFa?: string; id?: string };
type Titles = Record<string, string>;
const clean = (value: unknown) => String(value ?? '').replace(/\s+/g, ' ').trim();
const keyOf = (value: unknown) => clean(value).normalize('NFKC').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک');
const persian = (value: string) => /[\u0600-\u06FF]/u.test(value);
export const canonicalCollectionId = (id?: string) => {
  const key = clean(id).toLowerCase().replace(/^(?:collection:\s*)+/i,'');
  return /^\d+$/.test(key) ? `tmdb:${key}` : key;
};
export function resolveCollectionLabels(id: string | undefined, members: CollectionMember[], reviewed: Titles, reviewedNames: Titles) {
  const canonical = canonicalCollectionId(id);
  const own = (map: Titles, key: string) => Object.prototype.hasOwnProperty.call(map,key) ? clean(map[key]) : '';
  const verified = own(reviewed,canonical);
  const uniqueNames = new Map<string,{name:string; count:number}>();
  const memberNames = new Set(members.flatMap(m=>[keyOf(m.name),keyOf(m.nameFa)]).filter(Boolean));
  for (const member of members) {
    const candidate = clean(member.collectionName);
    // Unverified Persian source labels may contain phonetic spellings or a
    // specific installment. Use only a stable original-language collection name.
    if (!candidate || persian(candidate)) continue;
    const k = keyOf(candidate);
    if (memberNames.has(k) && !own(reviewedNames,k)) continue;
    const previous = uniqueNames.get(k);
    uniqueNames.set(k,{name:candidate,count:(previous?.count||0)+1});
  }
  const ranked = [...uniqueNames.entries()].sort((a,b)=>b[1].count-a[1].count);
  // A contradictory source name cannot override the verified collection ID.
  const official = ranked.length && (ranked.length===1 || ranked[0][1].count>ranked[1][1].count) ? ranked[0][1].name : '';
  const named = official ? own(reviewedNames,keyOf(official)) : '';
  const titleFa = verified || named || official || 'مجموعه فیلم‌ها';
  const titleEn = official && official !== titleFa ? official : '';
  return {titleFa,titleEn,verified:Boolean(verified||named),official};
}
