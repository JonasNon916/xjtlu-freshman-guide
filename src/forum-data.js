import { guides } from './guide-data.js';

export const boards = [
  '入学与报到', '上课与学习', '校园生活', '办事与求助',
  '规则与重要节点', '探索与发展', '站务与纠错',
];
export const campuses = ['工业园区', '太仓', '通用'];
export const natures = ['官方规则', '操作说明', '学生经验'];
export const views = [
  { id: 'all', label: '全部动态' },
  { id: 'wiki', label: '精华速查（Wiki）' },
  { id: 'unanswered', label: '待解答' },
  { id: 'hot', label: '热门讨论' },
];
export const roles = { guest: '游客只读', student: '模拟西浦学生', moderator: '模拟版主' };

const dateFormatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function localDate(date = new Date()) {
  return dateFormatter.format(date);
}

const [calendarYear, calendarMonth] = localDate().split('-').map(Number);
export const currentYear = calendarMonth < 9 ? calendarYear - 1 : calendarYear;
export const formatYear = year => Number.isInteger(year) ? `${year}–${year + 1} 学年` : '常设指南';

const importedYear = 2026;
const wikiBoards = {
  入学报到: '入学与报到',
  上课学习: '上课与学习',
  校园生活: '校园生活',
  办事求助: '办事与求助',
};

export const wikiPosts = guides.map(guide => {
  const board = guide.id === 'attendance' ? '规则与重要节点' : wikiBoards[guide.category];
  return {
    id: guide.id,
    kind: 'wiki',
    title: guide.title,
    summary: guide.summary,
    board,
    campus: '通用',
    nature: '操作说明',
    year: importedYear,
    author: { id: `wiki-${board}`, label: `${board}组` },
    date: null,
    verifiedAt: null,
    guide,
    replies: [],
    bestReplyId: null,
    votes: 0,
  };
});

export const demoAuthors = {
  student: { id: 'demo-student', label: `${currentYear} 级新生` },
  moderator: { id: 'demo-moderator', label: '模拟版主' },
};
const student = { id: demoAuthors.student.id, label: '2026 级新生' };
const mentor = { id: 'seed-peer-mentor', label: '学生志愿者' };

// The five scenarios below are fixtures for the local demo, including all dates and engagement counts.
export const seedPosts = [
  {
    id: 'lmo-course-missing',
    kind: 'question',
    title: 'Learning Mall 里找不到 EAP 课程，先查哪里？',
    summary: '先对照 e-Bridge 的选课记录，确认课程代码，再到 Learning Mall Core 搜索。',
    body: '遇到的问题\n我能登录 Learning Mall Core，但课程列表没有看到 EAP。\n\n试过的办法\n刷新了 Dashboard，也退出重登过。\n\n想确认的事\n该先核对课表还是在学习超市里查课程代码？',
    board: '上课与学习', campus: '工业园区', nature: '操作说明', year: importedYear,
    author: student, date: '2026-12-06', verifiedAt: null,
    keywords: ['EAP', 'LMO', '学习超市', '找不到课程', '课程代码', 'Dashboard'],
    replies: [
      { id: 'lmo-accepted', text: '先在 e-Bridge 核对课程是否已出现在你的记录里，并记下课程代码。然后打开 Learning Mall Core 的 My Courses，用代码找对应课程；如果仍未显示，把课程代码和报错截图发给课程老师确认。', author: mentor, date: '2026-12-06', votes: 9 },
      { id: 'lmo-reply', text: '可以检查自己是否进到了 Learning Mall Core。我昨天从校内入口重新打开后，才确认之前进的是另一个页面。', author: { id: 'seed-lmo-reader', label: '2026 级同学' }, date: '2026-12-06', votes: 2 },
    ],
    bestReplyId: 'lmo-accepted', votes: 16,
  },
  {
    id: 'taicang-study-space',
    kind: 'question',
    title: '太仓校区晚上哪里能安静自习？',
    summary: '想找下课后能自习的校内空间，有没有明确的开放时间或预约入口？',
    body: '遇到的问题\n周中下课后想在太仓校区自习，需要一个可以坐下来写作业的地方。\n\n试过的办法\n看过楼里的指示牌，还没找到晚间开放安排。\n\n想确认的事\n应去哪里核对当日开放时间，是否需要预约？',
    board: '校园生活', campus: '太仓', nature: '操作说明', year: importedYear,
    author: { id: 'seed-taicang-student', label: '太仓校区新生' }, date: '2026-12-05', verifiedAt: null,
    keywords: ['太仓', '晚自习', '自习室', '开放时间', '占座', '预约'],
    replies: [], bestReplyId: null, votes: 3,
  },
  {
    id: 'north-south-class-change',
    kind: 'experience',
    title: '南北校区连着上课，我怎么给换楼留时间？',
    summary: '我提前用校园地图走了一遍，从上一间教室的门口算到下一间。',
    body: '我第一次排课只看了两节课的开始时间，发现教室分别在南北校区。后来在个人课表记下两处楼名和教室号，课前抽空走了一遍。\n\n到楼后还要算找入口、等电梯的时间。我通常会提前收好东西，从上一间教室门口算到下一间。\n\n这是我自己的经验。路线、出入口和步行时间，建议以你自己的实测为准。',
    board: '校园生活', campus: '工业园区', nature: '学生经验', year: importedYear,
    author: { id: 'seed-commuter', label: '园区在校学生' }, date: '2026-12-04', verifiedAt: null,
    keywords: ['南北校区', '北校区', '南校区', '赶课', '走路', '课表', '教学楼'],
    replies: [
      { id: 'route-reply', text: '谢谢，我之前只算了从楼到楼，试走时才发现找教室还要额外花时间。', author: student, date: '2026-12-05', votes: 2 },
    ], bestReplyId: null, votes: 11,
  },
  {
    id: '2025-timetable-notes',
    kind: 'experience',
    title: '2025 级留档：第一次查个人课表时记下的入口',
    summary: '旧版 e-Bridge 的课表入口笔记，页面名称与位置请按本学年通知核对。',
    body: '这是我在上一学年保存的操作笔记：登录后查找含 Timetable 的入口，再按教学周核对上课地点。\n\n记录仅供对照，系统界面和流程可能已变化。请优先阅读论坛里的当年速查和学校通知。',
    board: '上课与学习', campus: '通用', nature: '学生经验', year: importedYear - 1,
    author: { id: 'seed-archive-student', label: '2025 级往届学生' }, date: '2025-09-15', verifiedAt: null,
    keywords: ['课表', 'timetable', '教务系统', '个人课表'],
    replies: [], bestReplyId: null, votes: 6,
  },
  {
    id: 'wiki-academic-writing-correction',
    kind: 'correction',
    title: '词条纠错建议：在交作业指南里补上 AI 与引用提醒',
    summary: '建议把课程对 AI、查重与引用的要求指回课程任务说明，避免把个人做法写成规定。',
    body: '对应词条\n《作业在哪里交？》\n\n建议修改\n在核对文件格式之后，加一句“确认这门课对此作业的引用及 AI 使用要求”。\n\n理由\n不同课程和作业的要求可能不同，建议读者优先查看对应的任务说明。',
    board: '站务与纠错', campus: '通用', nature: '学生经验', year: importedYear,
    author: { id: 'seed-wiki-editor', label: '学生共建编辑组' }, date: '2026-12-03', verifiedAt: null,
    keywords: ['AI', '查重', '引用', '学术诚信', '词条纠错', '作业', '引用格式'],
    replies: [], bestReplyId: null, votes: 2,
  },
];

export function getPostBadge(post) {
  if (post.kind === 'wiki') return { label: '精华速查', tone: 'plum' };
  if (post.bestReplyId) return { label: '已解决', tone: 'success' };
  if (post.kind === 'experience') return { label: '学生经验', tone: 'neutral' };
  if (post.kind === 'correction') return { label: '词条纠错', tone: 'neutral' };
  return { label: '待解答', tone: 'neutral' };
}

export function postHref(post) {
  return `#${post.kind === 'wiki' ? 'guide' : 'post'}-${encodeURIComponent(post.id)}`;
}

const synonyms = [
  ['学生卡', '校园卡', '一卡通'],
  ['学习超市', 'Learning Mall', 'LMO', 'Learning Mall Core'],
  ['教务系统', 'e-Bridge', 'eb'],
  ['校园网', 'eduroam', 'Wi-Fi', '连不上网', '无线网'],
  ['AI', '查重', '引用'],
].map(group => group.map(normalize));

function normalize(text = '') {
  return text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

function searchForms(query) {
  const full = normalize(query);
  const intent = full
    .replace(/^(?:请问|我想知道|我想|我该|可以|如何|怎样|怎么|在哪儿|在哪里|在哪|去哪里)+/u, '')
    .replace(/(?:在哪里看|在哪里查|在哪儿查|在哪查|在哪看|去哪看|在哪里|怎么弄|怎么做|怎么办|怎么找|怎么看|怎么查|在哪儿|在哪|怎么|吗|呢|呀|啊)+$/u, '');
  const forms = new Set([full, intent].filter(Boolean));
  for (const group of synonyms) {
    if (group.some(alias => forms.has(alias) || (alias.length > 2 && full.includes(alias)))) {
      for (const alias of group) forms.add(alias);
    }
  }
  return [...forms];
}

function matchPost(post, forms) {
  const title = normalize(post.title);
  const aliases = [...(post.guide?.keywords ?? []), ...(post.keywords ?? [])].map(normalize).filter(Boolean);
  const description = normalize([post.summary, post.body, post.board, post.campus].filter(Boolean).join(' '));
  let score = 0;
  let titleHit = false;
  for (const term of forms) {
    if (title.includes(term)) {
      titleHit = true;
      score = Math.max(score, title === term ? 90 : 70);
    }
    if (aliases.includes(term)) score = Math.max(score, 60);
    else if (aliases.some(alias => alias.includes(term) || ((alias.length > 2 || /\p{Script=Han}/u.test(alias)) && term.includes(alias)))) {
      score = Math.max(score, 45);
    }
    if (description.includes(term)) score = Math.max(score, 30);
  }
  return { post, titleHit, score };
}

function older(post) {
  return Number.isInteger(post.year) && post.year < currentYear;
}

function matchPriority(entry) {
  const { post, titleHit } = entry;
  if (older(post)) return 0;
  if (post.kind === 'wiki' && titleHit) return 5;
  if (post.bestReplyId) return 4;
  if (post.kind === 'wiki') return 3;
  if (post.kind === 'question') return 2;
  return 1;
}

const featuredOrder = ['timetable', 'lmo-course-missing', 'registration', 'taicang-study-space', 'coursework', 'north-south-class-change'];

function recentFirst(a, b) {
  if (Boolean(a.createdAt) !== Boolean(b.createdAt)) return b.createdAt ? 1 : -1;
  if (a.createdAt && b.createdAt) return b.createdAt.localeCompare(a.createdAt);
  const indexA = featuredOrder.indexOf(a.id);
  const indexB = featuredOrder.indexOf(b.id);
  if (indexA >= 0 || indexB >= 0) return (indexA < 0 ? Infinity : indexA) - (indexB < 0 ? Infinity : indexB);
  return (b.date ?? '').localeCompare(a.date ?? '');
}

function engagement(post) {
  return post.votes + post.replies.length * 2;
}

function compareMatches(a, b) {
  return matchPriority(b) - matchPriority(a) || b.score - a.score || recentFirst(a.post, b.post);
}

function fromFilter(value, target) {
  return !value || value === 'all' || value === '全部' || value === target;
}

export function selectPosts(posts, { view = 'all', board, campus, nature, solved = false, query = '' } = {}) {
  const filtered = posts.filter(post => (
    fromFilter(board, post.board) && fromFilter(campus, post.campus) && fromFilter(nature, post.nature)
    && (!solved || Boolean(post.bestReplyId))
    && (view !== 'wiki' || post.kind === 'wiki')
    && (view !== 'unanswered' || (post.kind === 'question' && !post.bestReplyId))
    && ((view !== 'hot' && view !== 'discussion') || post.kind !== 'wiki')
  ));
  if (query.trim()) {
    const forms = searchForms(query);
    return filtered.map(post => matchPost(post, forms)).filter(match => match.score > 0).sort(compareMatches).map(match => match.post);
  }
  return filtered.sort((a, b) => Number(older(a)) - Number(older(b))
    || (view === 'hot' ? engagement(b) - engagement(a) : 0)
    || recentFirst(a, b));
}

export function suggestPosts(posts, query = '') {
  if (Array.from(query.trim()).length < 2) return [];
  const forms = searchForms(query);
  return posts
    .filter(post => !older(post) && (post.kind === 'wiki' || post.bestReplyId))
    .map(post => matchPost(post, forms))
    .filter(match => match.score > 0)
    .sort(compareMatches)
    .slice(0, 3)
    .map(match => match.post);
}
