export const levels = Object.freeze([
  { level: 1, min: 0, max: 49, label: 'Lv.1 西浦新生' },
  { level: 2, min: 50, max: 199, label: 'Lv.2 校园熟手' },
  { level: 3, min: 200, max: 499, label: 'Lv.3 靠谱学长/姐' },
  { level: 4, min: 500, max: 1199, label: 'Lv.4 指南共建者' },
  { level: 5, min: 1200, max: 2499, label: 'Lv.5 核心维护者' },
  { level: 6, min: 2500, max: Infinity, label: 'Lv.6 西浦活字典' },
].map(Object.freeze));

export const badges = Object.freeze([
  { id: 'onboarding', label: '入学通关' },
  { id: 'map', label: '校园活地图' },
  { id: 'wiki', label: '首版共建者' },
  { id: 'helpful', label: '热心学长/姐' },
].map(Object.freeze));

export const experienceRules = Object.freeze({
  authenticate: { amount: 20, message: '完成西浦邮箱认证' },
  checklist: { amount: 30, message: '完成四阶段入学清单' },
  review: { amount: 5, cap: 10, message: '提交有效评价' },
  helpful: { amount: 3, cap: 30, message: '内容收到有用' },
  adopted: { amount: 25, message: '回复被采纳为最佳答案' },
  correction: { amount: 30, message: '纠错或更新建议被采纳' },
});

export const levelForXP = xp => levels.find(item => xp >= item.min && xp <= item.max)?.level ?? 1;

export function levelProgress(xp) {
  const level = levelForXP(xp);
  const floor = levels[level - 1].min;
  const next = levels[level]?.min ?? null;
  return { level, xp, floor, next, remaining: next === null ? 0 : next - xp };
}

const publicActions = new Set(['read', 'checklist']);
const accountActions = new Set(['favorite', 'sync']);
const actionLevels = Object.freeze({
  post: 1, reply: 1, review: 1, helpful: 1, correction: 1, anonymous: 1, postFavorite: 1, deletePost: 1,
  media: 2, mapCorrection: 2, overdue: 3, wikiSuggestion: 4, maintainerApplication: 5,
});

const allowed = Object.freeze({ allowed: true, reason: 'allowed', message: '' });
const denied = (reason, message, minimum) => ({ allowed: false, reason, message, ...(minimum ? { minimum } : {}) });

export function permission(action, identity, { postsToday = 0, kind } = {}) {
  if (publicActions.has(action)) return allowed;
  if (accountActions.has(action)) return identity.id === 'guest' ? denied('login', '请启用演示账号后继续。') : allowed;
  if (action === 'moderate') return identity.role === 'maintainer' ? allowed : denied('role', '此操作仅限独立维护员角色。');
  const minimum = Object.hasOwn(actionLevels, action) ? actionLevels[action] : 0;
  if (!minimum) return denied('unknown', '该操作暂不可用。');
  if (!identity.verified) return denied('verified', '请先完成西浦邮箱认证。', minimum);
  if (identity.level < minimum) return denied('level', `此操作在 Lv.${minimum} 解锁。`, minimum);
  if (action === 'post' && identity.level === 1 && postsToday >= 3) return denied('limit', 'Lv.1 每天最多发 3 条动态。明天再试，或升级到 Lv.2。', 2);
  if (action === 'media' && kind && kind !== 'experience') return denied('unknown', '照片可用于经验分享。');
  return allowed;
}

const domainPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@(student\.)?xjtlu\.edu\.cn$/iu;
export const demoCode = '202688';
export const maintainerDemoEmail = 'wiki-maintainer-demo@student.xjtlu.edu.cn';
export const freshmanDemoEmail = 'freshman-demo@student.xjtlu.edu.cn';
export const normalizedEmail = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
export const emailAllowed = value => Boolean(value && value.length <= 100 && domainPattern.test(value));

export async function hashEmail(value, salt = '') {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt ? `${salt}:${value}` : value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export function sanitizeMedia(value) {
  const source = typeof value === 'string' ? value : value?.src;
  if (typeof source !== 'string' || source.length > 1_400_000) return null;
  const match = source.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/u);
  if (!match || match[2].length % 4 !== 0) return null;
  try {
    const signature = atob(match[2].slice(0, 16));
    if (match[1] === 'png' && signature.startsWith('\x89PNG\r\n\x1a\n')) return source;
    if (match[1] === 'jpeg' && signature.startsWith('\xff\xd8\xff')) return source;
    if (match[1] === 'webp' && signature.startsWith('RIFF') && signature.slice(8, 12) === 'WEBP') return source;
  } catch {
    return null;
  }
  return null;
}

export function validReviewLength(value) {
  return (value.match(/[\p{Letter}\p{Number}]/gu) ?? []).length;
}
