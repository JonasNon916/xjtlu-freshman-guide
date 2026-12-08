import { campuses, faculty as legacyFaculty, facilityTypes, reviewTags, seedReviews as placeReviews } from '../campus-data.js';
import { categories, entities as legacyEntities, placeEntityId, seedPosts, seedReviews } from '../entity-data.js';
import { stages } from '../guide-data.js';
import additionalSeed from './phase-one.seed.json' with { type: 'json' };

const campusSource = { label: '西浦校方校园地图', url: 'https://www.xjtlu.edu.cn/zh/campus-life/our-campus' };
const mapNotice = '室外几何依据校园参考图重绘，白模高度用于示意。室内平面、点位和评价为示例数据，请按现场导视定位。';

const legacyCampusNames = {
  north: ['工业园区·北校区（旧称）', '工业园区·中校区'],
  'sip-north': ['工业园区·北校区', '现北校区', '园区北'],
  taicang: ['太仓校区', '西浦创业家学院'],
};

const buildingAliases = {
  ADMIN: ['一站式', '学生一站式服务中心'],
  'BB-CB': ['CB/图书馆', '中心楼图书馆'],
  'HS-IR': ['HS', 'IR'],
  'SC-SD': ['SC', 'SD'],
  'TC-CORE': ['太仓教学环楼', '太仓环楼'],
};

function addMapLinks(campus) {
  const buildings = campus.id === 'taicang' ? [...campus.buildings, additionalSeed.taicangMaker] : campus.buildings;
  return {
    ...campus,
    aliases: [...(campus.aliases ?? []), ...(legacyCampusNames[campus.id] ?? [])],
    demo: true,
    buildings: buildings.map(building => ({
      ...building,
      aliases: [...(building.aliases ?? []), ...(buildingAliases[building.id] ?? [])],
      entityId: placeEntityId({ buildingId: building.id }),
      locationNote: building.locationNote ?? mapNotice,
      demo: true,
      floors: building.floors.map(floor => ({
        ...floor,
        entityId: placeEntityId({ buildingId: building.id, floorId: floor.id }),
        demo: true,
        rooms: floor.rooms.map(room => ({
          ...room,
          entityId: placeEntityId({ buildingId: building.id, floorId: floor.id, roomId: room.id }),
          demo: true,
        })),
      })),
    })),
  };
}

const mappedCampuses = campuses.map(addMapLinks);
const campusById = new Map(mappedCampuses.map(campus => [campus.id, campus]));
const buildingById = new Map(mappedCampuses.flatMap(campus => campus.buildings.map(building => [building.id, building])));

export const campusMapData = {
  campuses: mappedCampuses,
  reviews: placeReviews.map(review => ({
    ...review,
    campusId: buildingById.get(review.buildingId).campusId,
    entityId: placeEntityId(review),
    demo: true,
  })),
  facilityTypes: [...facilityTypes, { id: 'maker', label: '创客空间' }],
  reviewTags,
  source: campusSource,
  notice: mapNotice,
};

export const faculty = legacyFaculty.map(person => ({
  ...person,
  entityId: 'faculty-' + person.id,
  department: person.school,
  office: {
    ...person.office,
    floor: person.office.floorId,
    roomCode: person.office.code,
    entityId: placeEntityId(person.office),
  },
  officeHour: person.hours,
  bookingRule: person.booking,
  verifiedTerm: person.term,
  demo: true,
  datasetLabel: '示例数据',
}));

const additionalEntities = [
  {
    id: 'academic-integrity',
    title: '作业里的 AI 和引用要求去哪里查？',
    category: 'process',
    summary: '先读课程的作业说明和评分标准，再向课程老师核对适用的 AI 使用与引用要求。',
    aliases: ['AI', '查重', '引用', '学术诚信', '引用格式', '生成式 AI'],
    stages: ['term'],
    steps: [
      '打开 Learning Mall Core 对应课程中的作业说明和评分标准。',
      '核对允许的工具、使用范围和披露方式。',
      '情况不明确时，在提交前询问课程老师。',
    ],
    done: '你已确认本次任务对工具使用和引用的要求。',
    help: '课程材料暂时无法打开时，记录课程代码和作业名称，通过学校邮箱联系授课团队。',
    source: { label: '西浦学术诚信政策', url: 'https://www.xjtlu.edu.cn/wp-content/uploads/2025/11/85.-XJTLU-Academic-Integrity-Policy.pdf' },
  },
  {
    id: 'class-change-buffer',
    title: '两节课在不同校区，课间要留多久？',
    category: 'process',
    type: 'tip',
    summary: '用自己的上课路线实走一趟，从上一间教室的门口算到下一间，并留出找门牌和等电梯的时间。',
    aliases: ['跨校区赶课', '课间换校区', '换教学楼', '跨校区走路'],
    stages: ['week', 'term'],
    steps: [
      '从个人课表记下两门课的完整教室号。',
      '用校方地图确认两栋楼，提前试走一遍。',
      '把课间电梯排队和找门牌的时间也记下来。',
    ],
    done: '你已经实测门到门用时，知道从哪里进楼。',
    help: '个人课表的安排反复冲突时，向教务办公室确认。',
    source: campusSource,
    demo: true,
  },
];

const maker = buildingById.get('TC-MAKER');
const makerPlaces = [
  { id: maker.entityId, title: maker.name, code: maker.code, map: { campusId: maker.campusId, buildingId: maker.id } },
  ...maker.floors.flatMap(floor => {
    const map = { campusId: maker.campusId, buildingId: maker.id, floorId: floor.id };
    return [
      { id: floor.entityId, title: maker.name + ' · ' + floor.label, map },
      ...floor.rooms.map(room => ({
        id: room.entityId,
        title: maker.name + ' · ' + room.name,
        map: { ...map, roomId: room.id },
      })),
    ];
  }),
].map(entity => ({
  ...entity,
  category: 'building',
  summary: maker.locationNote,
  aliases: entity.map.floorId ? [] : maker.aliases,
  steps: ['通过校方项目页面确认实际活动地点和参加条件。'],
  help: '联系西浦创业与企业港，或按太仓校区现场导视通行。',
  source: maker.source,
  demo: true,
}));

const reviewsByEntity = new Map();
function attachReview(entityId, review) {
  if (!reviewsByEntity.has(entityId)) reviewsByEntity.set(entityId, []);
  reviewsByEntity.get(entityId).push(review);
}
for (const review of seedReviews) attachReview(review.entityId, review);
for (const review of campusMapData.reviews) {
  const normalizedReview = { ...review, author: { label: review.author } };
  const buildingId = placeEntityId({ buildingId: review.buildingId });
  for (const entityId of new Set([review.entityId, buildingId])) attachReview(entityId, normalizedReview);
}
for (const reviews of reviewsByEntity.values()) reviews.sort((a, b) => b.date.localeCompare(a.date));

const noReviews = Object.freeze([]);
export const getSeedReviews = entityId => reviewsByEntity.get(entityId) ?? noReviews;

export function summarizeReviews(reviews) {
  const count = reviews.length;
  const average = count ? Math.round(reviews.reduce((total, review) => total + review.rating, 0) / count * 10) / 10 : null;
  const frequencies = new Map();
  for (const review of reviews) for (const tag of review.tags) frequencies.set(tag, (frequencies.get(tag) ?? 0) + 1);
  const tags = [...frequencies.keys()].sort((a, b) => frequencies.get(b) - frequencies.get(a));
  return { average, count, tags };
}

const extraAliases = {
  registration: ['学籍注册', '入学注册'],
  library: ['西浦图书馆', '图书馆系统', '馆藏检索'],
};

function normalizeEntity(entity) {
  const { average, count, tags } = summarizeReviews(getSeedReviews(entity.id));
  const campus = campusById.get(entity.map?.campusId);
  const building = buildingById.get(entity.map?.buildingId);
  const scopedAliases = building?.entityId === entity.id ? [...building.aliases, ...campus.aliases] : [];
  const category = entity.id === 'library' ? 'system' : entity.category;
  const verifiedTerm = entity.id === 'exam-timetable-2026' ? '2026–27 学年第一学期' : null;

  return {
    ...entity,
    category,
    type: entity.type ?? (entity.official || verifiedTerm ? 'official' : 'howto'),
    directAnswer: entity.summary,
    scope: {
      audience: typeof entity.scope === 'string' ? entity.scope : '大一新生',
      campusId: campus?.id ?? null,
      term: verifiedTerm,
    },
    steps: entity.steps ?? [],
    doneSign: entity.done ?? null,
    troubleshoot: entity.help ?? null,
    source: entity.source ?? null,
    verifiedAt: entity.verifiedAt ?? null,
    owner: entity.demo ? '演示资料维护组' : '新生指南维护组',
    stages: entity.stages ?? [],
    rating: { average, count },
    reviewTags: tags,
    externalUrl: entity.source?.url ?? null,
    aliases: [...new Set([...(entity.aliases ?? []), ...(extraAliases[entity.id] ?? []), ...scopedAliases])],
  };
}

export const entities = [...legacyEntities, ...additionalEntities, ...makerPlaces].map(normalizeEntity);
export const entityById = new Map(entities.map(entity => [entity.id, entity]));

const additionalFeedLinks = {
  'wiki-academic-writing-correction': 'academic-integrity',
  'north-south-class-change': 'class-change-buffer',
};

const seedAuthorLevels = { 'demo-student': 1, 'seed-taicang-student': 1, 'seed-commuter': 3, 'seed-archive-student': 3, 'seed-wiki-editor': 5,
  'seed-first-week': 3, 'seed-campus-it': 3, 'seed-newcomer-weekend': 1 };
const campusDateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' });

export const campusDate = (date = new Date()) => campusDateFormatter.format(date);

export function academicYear(date) {
  const [year, month] = date.split('-').map(Number);
  return year - Number(month < 9);
}

export function withFeedStatus(post, currentDate = campusDate()) {
  const year = post.year ?? academicYear(post.date ?? currentDate);
  const bestAnswer = post.replies.find(reply => reply.id === post.bestReplyId) ?? null;
  const status = bestAnswer ? 'resolved' : (post.kind === 'question' ? 'open' : 'discussion');
  const archived = year < academicYear(currentDate);
  const archiveNotice = archived ? `${year} 级往届经验，系统入口与办事流程请以本学年通知为准。` : null;
  if (post.year === year && post.status === status && post.bestAnswer === bestAnswer && post.archived === archived && post.archiveNotice === archiveNotice) return post;
  return { ...post, year, status, bestAnswer, archived, archiveNotice };
}

const seedDate = campusDate();
export const feeds = seedPosts.map(post => withFeedStatus({
  ...post,
  author: { ...post.author, level: seedAuthorLevels[post.author.id] ?? null },
  entityIds: additionalFeedLinks[post.id] ? [...post.entityIds, additionalFeedLinks[post.id]] : post.entityIds,
}, seedDate));
export const checklist = stages;
export const seedData = { entities, feeds, faculty, campusMapData };
export { categories as entityCategories };

export const synonyms = [
  ['学生卡', '校园卡', '一卡通'],
  ['学习超市', 'Learning Mall', 'LMO', 'Learning Mall Core'],
  ['教务系统', 'e-Bridge', 'eb'],
  ['校园网', 'eduroam', 'Wi-Fi', '连不上网', '无线网'],
  ['AI', '查重', '引用'],
];

function normalize(value = '') {
  return String(value ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

const categoryById = new Map(categories.map(category => [category.id, category.label]));
const searchableContent = [
  ...entities.filter(entity => entity.category !== 'faculty').map(record => ({
    kind: 'entity',
    id: record.id,
    title: record.title,
    code: record.code,
    summary: record.directAnswer,
    label: categoryById.get(record.category),
    aliases: record.aliases,
    context: [record.subtitle, ...record.steps, ...(record.tags ?? []), ...record.reviewTags],
    record,
  })),
  ...faculty.map(record => ({
    kind: 'faculty',
    id: record.id,
    title: record.name,
    code: record.office.roomCode,
    summary: record.department + ' · ' + record.courses.join(' / '),
    label: record.datasetLabel,
    aliases: [record.zh, record.abbr, ...record.courses],
    context: [record.role, record.email],
    record,
  })),
];

function indexResult(result) {
  const context = [result.summary, result.label, ...result.context].join(' ');
  const searchText = [result.title, result.code, ...result.aliases, context].join(' ');
  return {
    result,
    title: normalize(result.title),
    code: normalize(result.code),
    aliases: result.aliases.filter(Boolean).map(normalize),
    context: normalize(context),
    latinTokens: new Set(searchText.normalize('NFKC').toLowerCase().match(/[\p{Script=Latin}\d]+/gu)),
  };
}

const contentIndex = searchableContent.map(indexResult);
const feedSearchCache = new WeakMap();

function indexFeed(record) {
  if (!feedSearchCache.has(record)) {
    feedSearchCache.set(record, indexResult({
      kind: 'feed',
      id: record.id,
      title: record.title,
      summary: record.summary,
      label: record.archived ? '往届动态' : '社区动态',
      aliases: record.keywords ?? [],
      context: [record.body, record.bestAnswer?.text, ...record.entityIds.map(id => entityById.get(id)?.title)].filter(Boolean),
      record,
    }));
  }
  return feedSearchCache.get(record);
}

const originalIndex = [...contentIndex, ...feeds.map(indexFeed)];
const synonymIndex = synonyms.map(group => group.map(normalize));
const floorNumbers = '零一二三四五六七八九';

function describeQuery(query) {
  const text = String(query ?? '').trim().normalize('NFKC').replace(/([一二三四五六七八九]|\d{1,2})[楼层]/gu,
    (_, level) => (floorNumbers.includes(level) ? floorNumbers.indexOf(level) : level) + 'F');
  const exact = normalize(text);
  const intent = exact.replace(/^(?:请问|我想知道|我想|如何|怎样|怎么|在哪)+/u, '')
    .replace(/(?:在哪里查|在哪里看|在哪里|怎么做|怎么查|怎么看|怎么办|在哪儿|在哪|吗|呢)+$/u, '');
  const primary = [...new Set([exact, intent, intent.replace(/自习室|自习位/gu, '自习区')].filter(Boolean))];
  const words = text.split(/[\s/、,，]+/u).map(normalize).filter(word => word.length >= 2);
  const terms = new Set(primary);
  for (const group of synonymIndex) {
    if (group.some(alias => primary.includes(alias) || words.includes(alias) || (alias.length >= 3 && intent.includes(alias)))) {
      for (const alias of group) terms.add(alias);
    }
  }
  return { terms: [...terms], primary, words };
}

function rankTerm(entry, term) {
  if (entry.title === term) return 120;
  if (entry.code === term) return 114;
  if (entry.aliases.includes(term)) return 106;
  if (/^[a-z]{1,2}$/u.test(term)) return entry.latinTokens.has(term) ? 77 : 0;
  if (entry.title.startsWith(term)) return 90;
  if (entry.title.includes(term)) return 82;
  if (entry.aliases.some(alias => alias.includes(term))) return 61;
  return entry.context.includes(term) ? 26 : 0;
}

function rankMatches(query, index) {
  const { terms, primary, words } = describeQuery(query);
  if (terms.length === 0) return [];
  return index.map(entry => {
    const match = Math.max(...terms.map(term => {
      const rank = rankTerm(entry, term);
      return rank && rank + (primary.includes(term) ? 5 : 0);
    }));
    const multiTerm = words.length > 1 && words.every(word => rankTerm(entry, word) > 0) ? 47 : 0;
    return { result: entry.result, score: Math.max(match, multiTerm) };
  }).filter(result => result.score > 0);
}

function originalScore({ result, score }) {
  return score + (result.kind === 'entity' ? 5 : (result.record.archived ? -22 : 0));
}

export function searchFoundation(query) {
  return rankMatches(query, originalIndex)
    .sort((a, b) => originalScore(b) - originalScore(a))
    .map(({ result }) => result);
}

function communityKind(result) {
  return result.kind === 'entity' && result.record.map ? 'place' : result.kind;
}

function communityPriority(result, kind) {
  if (result.record.archived) return 0;
  if (kind === 'entity') return 4;
  if (result.record.status === 'resolved') return 3;
  if (kind === 'faculty' || kind === 'place') return 2;
  return 1;
}

export function searchCommunity(query, { feeds: activeFeeds = feeds, category = '' } = {}) {
  const matches = rankMatches(query, [...contentIndex, ...activeFeeds.map(indexFeed)]);
  return matches.map(({ result, score }) => {
    const kind = communityKind(result);
    return { result, kind, score, priority: communityPriority(result, kind) };
  }).filter(({ kind }) => !category || kind === category)
    .sort((a, b) => Number(a.result.record.archived === true) - Number(b.result.record.archived === true)
      || Number(b.score >= 60) - Number(a.score >= 60)
      || b.priority - a.priority || b.score - a.score)
    .map(({ result, kind }) => kind === result.kind ? result : { ...result, kind });
}
