import type { CatalogItem, DownloadFile, PersonWorkRef } from './types';

const textKey = (value: unknown) => String(value ?? '').normalize('NFKC').toLowerCase()
  .replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d]/g,' ')
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const koreanName = (value: unknown) => /^(?:kr|kor|south korea|republic of korea|korea republic of|korea|کره جنوبی|کره ای|کره|جمهوری کره|대한민국|한국)$/.test(textKey(value));
const koreanLanguage = (value: unknown) => /^(?:ko|kor|ko kr|korean|کره ای|کره|한국어)$/.test(textKey(value));
const knownLanguage = (value: unknown) => {
  const name = textKey(value);
  return Boolean(name && !/^(?:unknown|und|none|null|mul|zxx|n a|نامشخص)$/.test(name));
};
const koreaOnly = (values: string[] = []) => values.length > 0 && values.every(koreanName);

const reviewedSeries: Array<[number,string[]]> = [
  [2022,['Rookie Cops','پلیس های تازه کار','پلیس تازه کار','پلیس های تازهکار','너와 나의 경찰수업']],
  [2017,['While You Were Sleeping','وقتی تو خواب بودی','وقتی خواب بودی','당신이 잠든 사이에']],
  [2022,["Under the Queen's Umbrella",'زیر چتر ملکه','슈룹']],
  [2021,['Law School','دانشکده حقوق','دانشکده ی حقوق','로스쿨']],
  [2017,['Tunnel','تونل','터널']],
  [2025,['The Moon Flows Through the River','Moon River','طلوع ماه در رودخانه','이강에는 달이 흐른다']],
  [2025,['Bon Appetit, Your Majesty','Bon Appétit Your Majesty','نوش جان، اعلی‌حضرت','폭군의 셰프']],
  [2017,["I'm Not a Robot",'I Am Not a Robot','من ربات نیستم','로봇이 아니야']],
  [2016,['Cinderella and the Four Knights','Cinderella and Four Knights','سیندرلا و چهار شوالیه','신데렐라와 네 명의 기사']],
  [2022,['Poong the Joseon Psychiatrist','پونگ روانپزشک چوسان','پونگ روان پزشک چوسان','پونگ روانشناس چوسان','조선 정신과 의사 유세풍']],
];
const reviewedTitleKey = (name: unknown) => textKey(String(name ?? '').normalize('NFKD').replace(/\p{M}+/gu,'').replace(/[’']/g,''));
const reviewedByYear = new Map<number,Set<string>>();
for(const [year,aliases] of reviewedSeries) {
 const set=reviewedByYear.get(year)||new Set<string>();
 aliases.forEach(alias=>set.add(reviewedTitleKey(alias)));
 reviewedByYear.set(year,set);
}
export const reviewedKoreanSeries = (item: CatalogItem) => {
  if(item.type!=='series')return false;
  const aliases=reviewedByYear.get(Number(item.year));
  return Boolean(aliases && [item.name,item.nameFa].some(name=>aliases.has(reviewedTitleKey(name))));
};

const koreanTextHint = (item: CatalogItem) => /[가-힣]{2,}/u.test(String(item.name || '')) ||
  /^(?:(?:این|یک)\s+)?(?:فیلم(?: سینمایی)?|سریال|مجموعه(?: تلویزیونی)?)\s+(?:کره(?: ای| جنوبی)?(?:\s|$|[،.,])|ساخت کره|محصول کره)|^(?:an? |the )?(?:south )?korean\s+(?:television|tv|drama|series|film|movie)\b/i.test(String(item.overview || '').replace(/\u200c/g,' ').trim());

export function isRegionalClassificationPending(item: CatalogItem) {
  if (catalogShelfIdentity(item).korean || item.ir) return false;
  if (item.regionalClassificationPending) return true;
  return koreanTextHint(item) || (!knownLanguage(item.originalLanguage) && !item.countryCodes?.length &&
    (koreanLanguage(item.sourceOriginalLanguage) || koreaOnly(item.sourceCountryCodes)));
}

export function isKoreanIdentity(item: CatalogItem) {
  if (reviewedKoreanSeries(item)) return true;
  if (koreanLanguage(item.originalLanguage) || koreaOnly(item.originCountryCodes) || koreaOnly(item.countryCodes)) return true;
  const hasLanguage = knownLanguage(item.originalLanguage);
  const primaryCountry = item.originCountryCodes?.[0] || item.countryCodes?.[0];
  if (!hasLanguage && koreanName(primaryCountry)) return true;
  if (!item.countryCodes?.length && (koreaOnly(item.countryLabels) || koreaOnly(item.countryNames))) return true;
  const trusted = Number(item.tmdbValidationVersion || 0) >= 7;
  if (!trusted && !item.originCountryCodes?.length &&
    (koreanLanguage(item.sourceOriginalLanguage) || koreaOnly(item.sourceCountryCodes))) return true;
  // Server's dedicated shelf is a useful fallback only when no validated
  // contradictory regional identity exists. Never use dubbed language.
  if ((!trusted || (!hasLanguage && !item.countryCodes?.length)) &&
    (item.categoryKeys || []).includes(item.type === 'series' ? 'korean-series' : 'korean-movies')) return true;
  return false;
}

type AnimationState = 'animation' | 'anime' | 'pending' | 'live';
const animationGenre = (value: string) => value.split(/\s*(?:[,،;|/&]|\s+و\s+|\s+and\s+)\s*/i)
  .some(part => /^(?:animation|anime|animated|cartoon|animated film|animated series|انیمیشن|انیمه|پویانمایی|انیمیشن سریالی|انیمه سریالی|انیمیشن سینمایی|انیمه سینمایی)$/.test(textKey(part)));
const exactLiveAction = (item: CatalogItem) => reviewedKoreanSeries(item) ||
  [item.name,item.nameFa].some(value => ['عشق احتمالی','muhtemel ask','muhtemel aşk','خاله نسرین','aunt nasrin','ترانه های کودکانه خاله نسرین'].includes(textKey(value)));

export function animationShelfState(item: CatalogItem): AnimationState {
  if (exactLiveAction(item)) return 'live';
  const suffix = item.type === 'series' ? 'series' : 'movies';
  const keys = item.categoryKeys || [];
  const animeKey = keys.includes('anime-' + suffix);
  const animationKey = keys.includes('animation-' + suffix);
  const kindAnime = item.contentKind === 'anime-' + (item.type === 'series' ? 'series' : 'movie');
  const kindAnimation = item.contentKind === 'animation-' + (item.type === 'series' ? 'series' : 'movie');
  const flagged = item.isAnimation === true || item.isAnime === true;
  const trusted = Number(item.tmdbValidationVersion || 0) >= 7;
  const explicitAnimatedWork = /^(?:(?:فیلم|سریال|مجموعه)\s+(?:انیمیشن|انیمه|پویانمایی)|(?:انیمیشن|انیمه|پویانمایی)\s+(?:سینمایی|سریالی|ساخته|محصول)|(?:an? |the )?(?:animated|animation|anime)\s+(?:movie|film|series|television series)|(?:این|یک)\s+(?:انیمیشن|انیمه|پویانمایی))(?:\s|$|[.,،])/i.test(String(item.overview || '').replace(/[\u200c\u200d]/g,' ').trim());
  const tagged = (item.genres || []).some(animationGenre);
  const corroborated = (flagged && (animationKey || animeKey || kindAnimation || kindAnime)) ||
    ((animationKey || animeKey) && (kindAnimation || kindAnime)) || (tagged && explicitAnimatedWork);
  if (trusted && !flagged && (animationKey || animeKey || kindAnimation || kindAnime)) return 'pending';
  // Positive validated flag, or concordant work identity, beats the stale
  // foreign shelf. A lone unverified genre/tag never makes something animated.
  if ((trusted && flagged) || corroborated) {
    return item.isAnime || animeKey || kindAnime ||
      item.originalLanguage === 'ja' || item.countryCodes?.includes('JP') ? 'anime' : 'animation';
  }
  if (item.animationClassificationPending || flagged || animationKey || animeKey || kindAnimation || kindAnime || (tagged && !trusted)) return 'pending';
  return 'live';
}

const cached = new WeakMap<CatalogItem,{korean:boolean;animation:AnimationState}>();
export function catalogShelfIdentity(item: CatalogItem) {
  let result = cached.get(item);
  if (!result) {
    result = {korean:isKoreanIdentity(item),animation:animationShelfState(item)};
    cached.set(item,result);
  }
  return result;
}

const isRetiredPortal = (url?: string) => {
  try {
    const parsed = new URL(String(url || ''));
    return /(^|\.)upera\.tv$/i.test(parsed.hostname) &&
      /^\/stream\/(?:movie|episode)\//i.test(decodeURIComponent(parsed.pathname)) ||
      parsed.searchParams.get('trafficOo') === '1';
  } catch { return false; }
};
const retiredFile = (file: DownloadFile) => Boolean(file.operatorOnly ||
  String(file.mode || '').startsWith('operator-') || isRetiredPortal(file.url));
const hasDirectUrl = (url?: string) => {
  if (!/^https?:\/\//i.test(String(url || '')) || isRetiredPortal(url)) return false;
  if (/\.(?:m3u8|mp4|m4v|mov|webm|mkv)(?:$|[?#])/i.test(String(url))) return true;
  try {
    const parsed = new URL(String(url));
    return parsed.protocol === 'https:' && /(^|\.)upera\.tv$/i.test(parsed.hostname) &&
      !/(^|\/)embed(?:\/|$)/i.test(decodeURIComponent(parsed.pathname)) && parsed.pathname.length > 1;
  } catch { return false; }
};
export function withoutRetiredOperator(item: CatalogItem): CatalogItem | null {
  if (/--operator$/i.test(String(item.id))) return null;
  const marked = item.operatorOnly || item.access === 'operator' || item.operatorAccess || item.supportedOperators?.length ||
    item.retiredOperatorOnly;
  const staleCategory = item.categoryKeys?.includes('mobile-operator') ||
    item.categoryLabels?.some(label => /ویژه\s*(?:اینترنت\s*)?همراه|mobile\s*operator/i.test(label));
  const hasRetiredFiles = item.downloads?.some(section => section.files.some(retiredFile));
  const hasRetiredStream = isRetiredPortal(item.streamUrl);
  if (!marked && !hasRetiredFiles && !hasRetiredStream && !staleCategory) return item;
  const downloads = (item.downloads || []).flatMap(section => {
    const files = section.files.filter(file => !retiredFile(file));
    return files.length ? [{...section,files}] : [];
  });
  const hasNormalMedia = hasDirectUrl(item.streamUrl) ||
    downloads.some(section => section.files.some(file => hasDirectUrl(file.url) && file.mode !== 'purchase'));
  if (!hasNormalMedia && (marked || hasRetiredFiles || hasRetiredStream)) return null;
  return {...item, downloads, ...(hasRetiredStream ? {streamUrl:undefined,streamMode:undefined} : {}), operatorOnly:false, operatorAccess:undefined, supportedOperators:undefined,
    retiredOperatorOnly:undefined, access:item.access === 'operator' ? 'free' : item.access,
    categoryKeys:(item.categoryKeys || []).filter(key=>key !== 'mobile-operator'),
    categoryLabels:(item.categoryLabels || []).filter(label=>!/ویژه\s*(?:اینترنت\s*)?همراه|mobile\s*operator/i.test(label))};
}

// The reverse actor index uses numeric positions in the original catalog.
// Removing a title from a cached catalog must never shift those references.
export function remapVisiblePeopleWorks(original: CatalogItem[], visible: CatalogItem[], index?: Record<string,PersonWorkRef[]>) {
  if (!index || original.length === visible.length) return index;
  const ids = new Set(visible.map(item => item.id));
  const result: Record<string,PersonWorkRef[]> = {};
  for (const [key,refs] of Object.entries(index)) {
    const mapped=refs.map(ref=>typeof ref === 'number' ? original[ref]?.id : ref).filter((ref):ref is string=>Boolean(ref && ids.has(ref)));
    if (mapped.length) result[key]=[...new Set(mapped)];
  }
  return result;
}
