import { campuses, faculty } from './campus-data.js';
import { guides } from './guide-data.js';
import { noticePosts } from './forum-notices.js';
import { roles } from './forum-data.js';
import seed from './data/community.seed.json' with { type: 'json' };

export { roles };
export const categories = [
  { id: 'system', label: '官方系统' },
  { id: 'process', label: '办事流程' },
  { id: 'building', label: '教学楼宇' },
  { id: 'faculty', label: '教师库' },
  { id: 'life', label: '生活后勤' },
];

const campusSource = { label: '西浦校方校园地图', url: 'https://www.xjtlu.edu.cn/zh/campus-life/our-campus' };
const facultySource = { label: '西浦院系与教师入口', url: 'https://www.xjtlu.edu.cn/en/study/departments' };
const indoorHelp = '真实楼层布局、办公室与通行路线请以校方地图、现场门牌和当期通知为准。';
const normalize = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const slug = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[^a-z0-9-]/gu, '-').replace(/-+/gu, '-');

export function placeEntityId({ buildingId, floorId, roomId } = {}) {
  return ['place', buildingId, floorId, roomId].filter(Boolean).map(slug).join('-');
}

const guideCategory = {
  repair: 'life', wifi: 'life', library: 'life', 'move-in': 'life', classroom: 'building',
};
const migratedGuides = guides.map(guide => ({
  ...guide,
  category: guideCategory[guide.id] ?? 'process',
  subtitle: `${guide.category} · 原版指南`,
  aliases: guide.keywords,
  tags: [guide.category],
  guide,
}));

const examEntities = noticePosts.map(post => ({
  ...post.guide,
  id: post.id, title: post.title, summary: post.summary, subtitle: '校历与考试',
  category: 'process', tags: ['校历', '考试安排'], aliases: post.guide.keywords,
  verifiedAt: post.verifiedAt, scope: post.scope, guide: post.guide,
}));

function campusPlaces() {
  const catalog = [];
  for (const campus of campuses) {
    for (const building of campus.buildings) {
      const map = { campusId: campus.id, buildingId: building.id };
      const buildingName = `${building.code} ${building.name}`;
      const base = {
        category: 'building', source: campusSource, demo: true, help: indoorHelp,
        subtitle: campus.label,
      };
      catalog.push({
        ...base, id: placeEntityId(map), title: buildingName, code: building.code, map,
        aliases: [building.name, building.en, building.id, ...(building.aliases ?? [])],
        summary: `在校园白模中查看${building.name}，并选择示例楼层。`,
        steps: ['在地图选择这栋楼。', '从面板选择楼层，再查看该层的示意点位。'],
        tags: [campus.shortLabel, '楼宇示意'],
      });
      for (const floor of building.floors) {
        const floorMap = { ...map, floorId: floor.id };
        const floorName = `${building.code} ${floor.label || floor.id}`;
        catalog.push({
          ...base, id: placeEntityId(floorMap), code: floorName, title: `${buildingName} · ${floor.label || floor.id}`, map: floorMap,
          aliases: [floorName, `${building.name} ${floor.id}`],
          summary: `查看${buildingName} ${floor.label || floor.id} 的示意平面与空间入口。`,
          steps: ['打开该楼层的 SVG 示意平面。', '在图中或点位列表中选择房间。'],
          tags: ['楼层示意'],
        });
        for (const room of floor.rooms) {
          const roomMap = { ...floorMap, roomId: room.id };
          const code = room.code || room.id;
          const roomName = `${code} · ${room.name}`;
          catalog.push({
            ...base, id: placeEntityId(roomMap), code, title: roomName, map: roomMap,
            subtitle: `${campus.label} · ${buildingName} · ${floor.label || floor.id}`,
            aliases: [room.name, room.id, `${floorName} ${room.name}`, ...(room.type === 'study' ? [`${floorName} 自习`, `${floorName} 自习区`] : [])],
            summary: `${buildingName} ${floor.label || floor.id} 的${room.name}，为示意点位。`,
            steps: ['打开地图并选择所在楼层。', '在平面示意图或房间列表中选择这个点位。'],
            tags: ['点位示意', ...(room.type === 'study' ? ['自习区'] : [])],
          });
        }
      }
    }
  }
  return catalog;
}

const facultyEntities = faculty.map(person => ({
  id: `faculty-${person.id}`, category: 'faculty', title: person.name, subtitle: person.role,
  code: person.abbr, email: person.email, map: person.office, demo: true, source: facultySource,
  summary: `${person.zh ? `${person.zh} · ` : ''}${person.school}。本条目的姓名、联系方式与办公室均为演示资料。`,
  aliases: [person.zh, person.office.code, person.email, person.school, person.abbr, ...person.courses].filter(Boolean),
  steps: ['从学校院系目录核对教师与授课信息。', '以课程网页公布的联系方式和预约方式为准。'],
  help: '示例邮箱不可投递。请使用课程主页或学校院系官网公布的联系方式。',
  tags: ['虚构示例', ...person.courses],
}));

export const entities = [...seed.entities, ...migratedGuides, ...examEntities, ...facultyEntities, ...campusPlaces()];
export const entityById = new Map(entities.map(entity => [entity.id, entity]));
export const popularEntityIds = ['registration', 'timetable', 'card', 'wifi', 'repair'];

const equivalent = [
  ['学生卡', '校园卡', '一卡通'],
  ['学习超市', 'Learning Mall', 'LMO', 'Learning Mall Core'],
  ['教务系统', 'e-Bridge', 'eBridge', 'eb'],
  ['校园网', 'eduroam', 'Wi-Fi', '连不上网', '无线网'],
].map(group => group.map(normalize));

function termsFor(query) {
  const floorNumbers = '零一二三四五六七八九';
  const term = normalize(query.replace(/([一二三四五六七八九]|\d{1,2})[楼层]/gu, (_, level) => `${floorNumbers.includes(level) ? floorNumbers.indexOf(level) : level}F`));
  const intent = term.replace(/^(?:请问|我想知道|怎么|如何|怎样)+/u, '')
    .replace(/(?:在哪里看|在哪里查|怎么弄|怎么查|怎么看|怎么办|在哪里|在哪|怎么做|呢|吗)+$/u, '');
  const terms = new Set([term, intent, intent.replace(/自习室|自习位/gu, '自习区')].filter(Boolean));
  for (const group of equivalent) {
    if (group.some(alias => terms.has(alias) || (alias.length >= 3 && term.includes(alias)))) {
      for (const alias of group) terms.add(alias);
    }
  }
  return [...terms];
}

const indexEntity = entity => ({
  entity, title: normalize(entity.title), code: normalize(entity.code),
  aliases: [...(entity.aliases ?? []), ...entity.tags].filter(Boolean).map(normalize),
  context: normalize(`${entity.summary} ${entity.subtitle ?? ''}`),
});
const index = entities.map(indexEntity);

function scoreSearch(entry, term) {
  if (entry.title === term) return 110;
  if (entry.code === term) return 105;
  if (entry.title.startsWith(term)) return 94;
  if (entry.aliases.includes(term)) return 89;
  if (entry.title.includes(term)) return 78;
  if (entry.aliases.some(alias => alias.includes(term))) return 59;
  if (entry.context.includes(term)) return 32;
  return 0;
}

export function searchEntities(query = '', { category, extra = [] } = {}) {
  const matchesCategory = entity => !category || category === 'all' || entity.category === category;
  if (!query.trim()) return [...entities, ...extra].filter(matchesCategory);
  const terms = termsFor(query);
  if (!terms.length) return [];
  const records = extra.length ? [...index, ...extra.map(indexEntity)] : index;
  return records.filter(({ entity }) => matchesCategory(entity))
    .map(entry => ({ entity: entry.entity, score: Math.max(...terms.map(term => scoreSearch(entry, term))) }))
    .filter(entry => entry.score > 0).sort((a, b) => b.score - a.score).map(({ entity }) => entity);
}

export const seedPosts = seed.posts.map(post => ({
  replies: [], bestReplyId: null, year: 2026, nature: post.kind === 'question' ? '操作说明' : '学生经验',
  ...post, entityIds: post.entityIds.filter(id => entityById.has(id)), demo: true,
}));
export const seedReviews = seed.reviews.filter(review => entityById.has(review.entityId)).map(review => ({ ...review, demo: true }));
