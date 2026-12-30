import type { CatalogItem } from './types';

const normalized = (s?:string) => (s || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const provider = (s?:string) => /^https?:\/\/thumb\.upera\.tv\//i.test(s || '');
const tmdb = (s?:string) => /^https?:\/\/image\.tmdb\.org\//i.test(s || '');

export function reconcileEditions(items:CatalogItem[]): CatalogItem[] {
  const groups = new Map<string,CatalogItem[]>();
  for (const item of items) {
    if (!provider(item.poster) || !item.nameFa || !item.year) continue;
    const group = groups.get(item.poster);
    if (group) group.push(item);
    else groups.set(item.poster,[item]);
  }
  return items.map(source => {
    let item = source;
    const group = groups.get(item.poster);
    if (group && group.length > 1 && group.length <= 8) {
      const peers = group.filter(x => x.id !== item.id && x.type === item.type &&
        Math.abs(x.year-item.year)<=1 && normalized(x.nameFa)===normalized(item.nameFa));
      const suffix = item.type === 'movie' ? 'movies' : 'series';
      const animated = peers.find(x => x.isAnimation && x.categoryKeys?.includes((x.isAnime?'anime-':'animation-')+suffix));
      if (animated && item.animationClassificationPending && !item.isAnimation &&
          !peers.some(x=>x.isAnimation && !!x.isAnime!==!!animated.isAnime)) {
        const kind = animated.isAnime?'anime':'animation';
        item = {...item, isAnimation:true, isAnime:!!animated.isAnime, animationClassificationPending:false,
          contentKind:kind+'-'+item.type, categoryKeys:[kind+'-'+suffix,...(item.categoryKeys||[]).filter(k=>!/(^|-)(movies|series)$/.test(k))]};
      }
      const foreign = peers.filter(x => !x.ir && x.countryCodes?.length && !x.countryCodes.includes('IR') &&
        normalized(x.name) && normalized(x.name)===normalized(item.name));
      if (item.ir && foreign.length===1 && item.categoryKeys?.some(k=>k==='dubbed'||k==='subtitled')) {
        const x=foreign[0];
        item={...item,ir:false,countryCodes:x.countryCodes,countryLabels:x.countryLabels,countryNames:x.countryNames,
          originalLanguage:x.originalLanguage,contentKind:x.contentKind,isDocumentary:x.isDocumentary,
          categoryKeys:[...(x.categoryKeys||[]).filter(k=>k!=='subtitled'&&k!=='dubbed'),
            ...item.categoryKeys.filter(k=>k==='subtitled'||k==='dubbed')]};
      }
    }
    // A provider poster and still belong to this edition. A title lookup can match a different film.
    if (item.ir && provider(item.poster) && (tmdb(item.posterFallback)||tmdb(item.backdropFallback))) {
      item={...item,posterFallback:tmdb(item.posterFallback)?undefined:item.posterFallback,
        backdropFallback:tmdb(item.backdropFallback)?undefined:item.backdropFallback};
    }
    return item;
  });
}
