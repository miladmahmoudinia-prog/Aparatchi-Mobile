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

export const normalizeComparableText = (value?: string) =>
  String(value || '')
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[^a-z0-9؀-ۿ]+/g, ' ')
    .trim();

export const hasCategory = (item: CatalogItem, key: string) =>
  Boolean(item.categoryKeys?.includes(key));

export const isIranianItem = (item: CatalogItem) => {
  if (catalogShelfIdentity(item).korean) return false;
  const titleText = normalizeComparableText(`${item.nameFa || ''} ${item.name || ''}`);
  if (
    String(item.id || '') === '2fa8a430-d3de-11f1-b3f6-d5747067b29a' ||
    titleText.includes('the westies') ||
    titleText.includes('وستی ها') ||
    titleText.includes('وستی‌ها')
  ) return false;
  const language = String(item.originalLanguage || '').toLowerCase();
  const countryCodes = (item.countryCodes || []).map((value) => String(value).toUpperCase());
  const primaryCountry = countryCodes[0] || '';
  // Explicit production-country metadata is stronger than stale language/ir
  // flags. Language is only a fallback when no country was supplied at all.
  if (primaryCountry) return primaryCountry === 'IR';
  if (language) return language === 'fa';
  return Boolean(item.ir);
};

const isKoreanItem = (item: CatalogItem) => catalogShelfIdentity(item).korean;

const INDIAN_LANGUAGES = new Set(['hi', 'ta', 'te', 'ml', 'kn', 'bn', 'mr', 'pa', 'gu', 'ur']);
const isIndianItem = (item: CatalogItem) => {
  if (catalogShelfIdentity(item).korean) return false;
  const countryCodes = (item.countryCodes || []).map((value) => String(value).toUpperCase());
  const language = String(item.originalLanguage || '').toLowerCase();
  const primaryCountry = countryCodes[0] || '';
  if (primaryCountry) return primaryCountry === 'IN';
  return INDIAN_LANGUAGES.has(language);
};

export const isAnimeItem = (item: CatalogItem) => catalogShelfIdentity(item).animation === 'anime';
export const isAnimatedItem = (item: CatalogItem) => {
  const state = catalogShelfIdentity(item).animation;
  return state === 'anime' || state === 'animation';
};
export const isAnimationItem = (item: CatalogItem) => catalogShelfIdentity(item).animation === 'animation';
export const isUnresolvedAnimatedSeries = (item: CatalogItem) =>
  item.type === 'series' && catalogShelfIdentity(item).animation === 'pending';

const catalogTitleText = (item: CatalogItem) => normalizeComparableText([
  item.nameFa,
  item.name,
].join(' '));

const catalogGenreText = (item: CatalogItem) => normalizeComparableText([
  ...(item.genres || []),
].join(' '));

const catalogMetadataText = (item: CatalogItem) => normalizeComparableText([
  item.contentKind || '',
  ...(item.categoryKeys || []),
  ...(item.categoryLabels || []),
].join(' '));

const paddedTerms = new Map<string, string>();
const paddedTerm = (term: string) => {
  let text = paddedTerms.get(term);
  if (!text) {
    text = ' ' + normalizeComparableText(term) + ' ';
    paddedTerms.set(term, text);
  }
  return text;
};
const hasStandaloneTerm = (text: string, terms: string[]) => {
  const padded = ` ${normalizeComparableText(text)} `;
  return terms.some((term) => padded.includes(paddedTerm(term)));
};

export const isReligiousItem = (item: CatalogItem) => {
  const title = catalogTitleText(item);
  const genres = catalogGenreText(item);
  const metadata = catalogMetadataText(item);
  const explicitKind = ['religious-program', 'quran-program', 'religious-movie', 'religious-series'].includes(String(item.contentKind || ''));
  const strongTitle = hasStandaloneTerm(title, [
    'قرآن', 'قرآنی', 'ترتیل', 'تلاوت', 'ادعیه', 'دعا', 'دعای', 'مذهبی',
    'مداحی', 'نوحه', 'زیارت', 'عاشورا', 'کربلا', 'پیامبر', 'نبی', 'امام',
    'quran', 'recitation', 'religious',
  ]);
  const strongGenre = hasStandaloneTerm(genres, ['مذهبی', 'religious']);
  const explicitCategory = Boolean(
    hasCategory(item, 'quran') ||
    (hasCategory(item, 'religious') && (strongTitle || strongGenre)),
  );
  return explicitKind || explicitCategory || strongTitle || strongGenre ||
    hasStandaloneTerm(metadata, ['quran-program', 'religious-program']);
};

export const isQuranItem = (item: CatalogItem) => {
  const text = `${catalogTitleText(item)} ${catalogGenreText(item)} ${catalogMetadataText(item)}`;
  return hasCategory(item, 'quran') || hasStandaloneTerm(text, [
    'قرآن', 'قرآنی', 'ترتیل', 'تلاوت', 'quran', 'recitation',
  ]);
};

export const isKidsItem = (item: CatalogItem) => {
  if (isAnimatedItem(item)) return false;
  const title = catalogTitleText(item);
  const metadata = catalogMetadataText(item);
  const explicitKind = Number(item.tmdbValidationVersion || 0) >= 7 && item.contentKind === 'children-program';
  const programTitle = hasStandaloneTerm(title, [
    'برنامه کودک', 'برنامه کودکان', 'برنامه کودکانه', 'ترانه کودک', 'ترانه های کودک',
    'ترانه کودکانه', 'سرود کودک', 'قصه کودک', 'خاله نسرین', 'aunt nasrin',
    'songs for kids', 'children s songs', 'childrens songs', 'nursery rhyme', 'nursery rhymes',
    'kids show', 'children s program', 'childrens program', 'preschool show',
  ]);
  // A narrative film merely containing "children/kids" in its title or Family
  // genre is still a film; the Kids shelf is only for actual child programs.
  return Boolean(explicitKind || programTitle || (hasCategory(item, 'kids') && hasStandaloneTerm(metadata, ['children-program'])));
};

export const isProgramItem = (item: CatalogItem) => {
  // Animation/anime is never a talk show, reality program or competition.
  // This also protects the UI from stale server categoryKeys such as programs.
  if (isAnimatedItem(item)) return false;
  const title = catalogTitleText(item);
  const genres = catalogGenreText(item);
  const metadata = catalogMetadataText(item);
  const trustedKind = Number(item.tmdbValidationVersion || 0) >= 7;
  const explicitKind = Boolean(
    item.isTalkShow ||
    (trustedKind && (
      item.contentKind === 'talk-show' ||
      item.contentKind === 'reality-competition' ||
      item.contentKind === 'program' ||
      item.contentKind === 'children-program'
    )),
  );
  const explicitProgram = hasStandaloneTerm(`${title} ${genres}`, [
    'تاک شو', 'تاک‌شو', 'رئالیتی شو', 'رئالیتی‌شو', 'مسابقه تلویزیونی', 'مسابقه مافیا',
    'talk show', 'reality show', 'reality tv', 'game show', 'talent show', 'competition show',
  ]);
  const explicitCategory = Boolean(
    (hasCategory(item, 'talk-shows') || hasCategory(item, 'programs') || hasCategory(item, 'reality')) &&
    hasStandaloneTerm(metadata, ['talk-show', 'reality-competition', 'programs', 'reality']),
  );
  return explicitKind || explicitProgram || explicitCategory;
};

export const reviewedGeneralDocs = new Set(['e2591a20-ac76-11ed-8ece-ed01c158460c', 'fa868d70-d7c4-11ef-b79a-418e40569a9b', '5a6fdd80-cdb1-11ef-bbda-676e6c164e3e', '6b9d4f20-f9fd-11f0-a855-33a208b8c793']);
export const isDocumentaryItem = (item: CatalogItem) => {
  if (reviewedGeneralDocs.has(item.id)) return true;
  const title = catalogTitleText(item);
  const genres = catalogGenreText(item);
  const knownDocumentary = hasStandaloneTerm(title, ['از بی', 'از به', 'az be']);
  const explicitDocumentary = Boolean(
    item.isDocumentary === true ||
    item.contentKind === 'documentary' ||
    hasCategory(item, 'documentaries')
  );
  const narrative = hasStandaloneTerm(genres, [
    'درام', 'ترسناک', 'وحشت', 'هیجان انگیز', 'اکشن', 'کمدی', 'عاشقانه', 'خانوادگی',
    'جنایی', 'ماجراجویی', 'علمی تخیلی', 'فانتزی',
    'drama', 'horror', 'thriller', 'action', 'comedy', 'romance', 'family', 'crime',
    'adventure', 'science fiction', 'sci-fi', 'fantasy',
  ]);
  const trustedNarrative = Number(item.tmdbValidationVersion || 0) >= 7 && narrative;
  if (trustedNarrative) return false;
  if (knownDocumentary || explicitDocumentary) return true;
  if (narrative) return false;
  return (item.genres || []).some((genre) => /مستند|documentary/i.test(genre));
};

export const isWildlifeDocumentaryItem = (item: CatalogItem) => {
  if (reviewedGeneralDocs.has(item.id)) return false;
  if (!isDocumentaryItem(item)) return false;
  if (item.isWildlife === true && Number(item.tmdbValidationVersion || 0) >= 7) return true;
  const text = `${catalogTitleText(item)} ${catalogGenreText(item)} ${String(item.overview || '')}`;
  const strong = hasStandaloneTerm(text, [
    'حیات وحش', 'جانوران وحشی', 'حیوانات وحشی', 'دنیای حیوانات', 'دنیای جانوران',
    'حیات جانوری', 'زیستگاه حیوانات', 'wildlife', 'wild animals', 'animal kingdom',
    'natural history', 'nature documentary', 'marine life', 'ocean life', 'planet earth', 'our planet',
    'leopard', 'leopards', 'cheetah', 'cheetahs', 'lion', 'lions', 'tiger', 'tigers',
    'wolf', 'wolves', 'bear', 'bears', 'shark', 'sharks', 'whale', 'whales', 'dolphin', 'dolphins',
    'elephant', 'elephants', 'gorilla', 'gorillas', 'penguin', 'penguins',
    'bumblebee', 'bumblebees', 'squirrel', 'squirrels', 'rodent', 'rodents',
    'snake', 'snakes', 'crocodile', 'crocodiles', 'alligator', 'alligators',
    'پلنگ', 'یوزپلنگ', 'شیرها', 'ببرها', 'گرگ ها', 'خرس ها', 'کوسه', 'نهنگ', 'دلفین', 'فیل ها', 'گوریل', 'پنگوئن',
    'زنبور', 'زنبورها', 'سنجاب', 'سنجاب ها', 'سنجاب‌ها', 'سمور', 'سمورها', 'موش صحرایی', 'جوندگان',
    'مار', 'مارها', 'تمساح', 'تمساح‌ها', 'کروکودیل', 'کروکودیل‌ها',
  ]);
  if (strong) return true;
  const habitat = hasStandaloneTerm(text, ['طبیعت', 'جنگل', 'اقیانوس', 'دریا', 'ساوانا', 'زیست بوم', 'nature', 'forest', 'ocean', 'sea', 'savanna', 'ecosystem', 'habitat']);
  const animals = hasStandaloneTerm(text, ['حیوان', 'حیوانات', 'جانور', 'جانوران', 'گونه', 'شکارچی', 'animal', 'animals', 'species', 'predator', 'fauna']);
  return habitat && animals;
};


function verifiedMatch(item: CatalogItem, filter: string) {
  if (item.type !== (filter.endsWith('-series') ? 'series' : 'movie')) return false;
  const identity = catalogShelfIdentity(item);
  if (filter.startsWith('anime-')) return identity.animation === 'anime';
  if (filter.startsWith('animation-')) return identity.animation === 'animation';
  if (identity.animation === 'anime' || identity.animation === 'animation' ||
    identity.animation === 'pending') return false;
  if (identity.korean !== filter.startsWith('korean-')) return false;
  if ((filter === 'foreign-series' || filter === 'foreign-movies') && isRegionalClassificationPending(item)) return false;
  switch (filter) {
    case 'iranian-movies': return item.type === 'movie' && isIranianItem(item) && !isAnimatedItem(item) && !isDocumentaryItem(item);
    case 'foreign-movies': return item.type === 'movie' && !isIranianItem(item) && !isKoreanItem(item) && !isIndianItem(item) && !isAnimatedItem(item) && !isDocumentaryItem(item) && !isProgramItem(item) && !isKidsItem(item);
    case 'iranian-series': return item.type === 'series' && isIranianItem(item) && !isAnimatedItem(item) && !isProgramItem(item) && !isKidsItem(item) && !isReligiousItem(item) && !isDocumentaryItem(item);
    case 'foreign-series': return item.type === 'series' && !isIranianItem(item) && !isKoreanItem(item) && !isAnimatedItem(item) && !isProgramItem(item) && !isKidsItem(item) && !isReligiousItem(item) && !isDocumentaryItem(item);
    case 'korean-movies': return item.type === 'movie' && isKoreanItem(item) && !isAnimatedItem(item) && !isDocumentaryItem(item);
    case 'korean-series': return item.type === 'series' && isKoreanItem(item) && !isAnimatedItem(item) && !isProgramItem(item) && !isKidsItem(item) && !isReligiousItem(item) && !isDocumentaryItem(item);
    case 'indian-movies': return item.type === 'movie' && isIndianItem(item) && !isAnimatedItem(item) && !isDocumentaryItem(item) && !isProgramItem(item) && !isKidsItem(item);
    case 'indian-series': return false;
    case 'anime-movies': return item.type === 'movie' && isAnimeItem(item);
    case 'anime-series': return item.type === 'series' && isAnimeItem(item);
    case 'animation-movies': return item.type === 'movie' && isAnimationItem(item);
    case 'animation-series': return item.type === 'series' && isAnimationItem(item);
    default: return false;
  }
}

// A narrative title has exactly one primary shelf; additional tags such as
// language, short film, and collection remain independently searchable.
const resolvedShelves = new WeakMap<CatalogItem,string>();
function primaryShelf(item: CatalogItem) {
  const previous = resolvedShelves.get(item);
  if (previous !== undefined) return previous;
  const series = item.type === 'series';
  const identity = catalogShelfIdentity(item);
  const family = identity.animation !== 'live' ? identity.animation :
    identity.korean ? 'korean' : isIranianItem(item) ? 'iranian' :
    !series && isIndianItem(item) ? 'indian' : 'foreign';
  const candidate = family + (series ? '-series' : '-movies');
  const result = verifiedMatch(item,candidate) ? candidate : '';
  resolvedShelves.set(item,result);
  return result;
}

export type BrowseRecord = { shelf: string; general: boolean; iranian: boolean };
const liveRecords = new WeakMap<CatalogItem,BrowseRecord>();
export function browseRecord(item:CatalogItem, index:Record<string,BrowseRecord>):BrowseRecord {
  const saved = item.detailPath ? index[item.detailPath] : undefined;
  if (saved && typeof saved.shelf === 'string') return saved;
  const previous = liveRecords.get(item);
  if (previous) return previous;
  const general = !isDocumentaryItem(item) && !isProgramItem(item) && !isKidsItem(item) &&
    (item.type === 'movie' || (!isAnimatedItem(item) && !isReligiousItem(item)));
  const record = {shelf:primaryShelf(item),general,iranian:isIranianItem(item)};
  liveRecords.set(item,record);
  return record;
}
