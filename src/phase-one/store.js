import { useSyncExternalStore } from 'react';
import { badges, demoCode, emailAllowed, experienceRules, freshmanDemoEmail, hashEmail, levelForXP, levelProgress, maintainerDemoEmail, normalizedEmail, permission, sanitizeMedia, validReviewLength } from './account.js';
import { academicYear, campusDate, checklist, entityById, getSeedReviews, seedData, summarizeReviews, withFeedStatus } from './data.js';

export const storageKey = 'xjtlu-phase-one-v1';
const version = 2;

export const identityProfiles = Object.freeze([
  { id: 'guest', label: '未登录游客', level: null, verified: false, canPublish: false },
  { id: 'account', label: '未认证账号', level: null, verified: false, canPublish: false },
].map(Object.freeze));

const identitiesById = new Map(identityProfiles.map(profile => [profile.id, profile]));
const defaultIdentity = identityProfiles[0];
export const checklistItemId = (stageId, guideId) => `${stageId}:${guideId}`;
const validCheckIds = new Set(checklist.flatMap(stage => (
  stage.guideIds.map(guideId => checklistItemId(stage.id, guideId))
)));
const seedFeedsById = new Map(seedData.feeds.map(feed => [feed.id, feed]));
const demoPostAuthors = new Map([[freshmanDemoEmail, 'demo-student'], [maintainerDemoEmail, 'seed-wiki-editor']]);
const demoPostAuthorIds = new Set(demoPostAuthors.values());
const feedKinds = new Set(['question', 'experience', 'correction', 'warning']);
const campusesByInput = new Map([
  ['工业园区', '工业园区'], ['sip', '工业园区'],
  ['太仓', '太仓'], ['taicang', '太仓'], ['通用', '通用'], ['all', '通用'],
]);
const anonymousAuthor = Object.freeze({ id: 'anonymous', label: '西浦已认证 · 匿名' });
const legacyAnonymousAuthor = Object.freeze({ id: 'anonymous', label: '匿名同学' });
const defaultAuthor = Object.freeze({ id: 'demo-guest', label: '校园同学', level: null });
const placeReviewIds = new Set(seedData.campusMapData.reviews.map(review => review.id));
const staticReviewIndex = new Map(seedData.entities.flatMap(entity => getSeedReviews(entity.id).map(review => [review.id, review])));
const seedReplyFeeds = new Map(seedData.feeds.flatMap(feed => feed.replies.map(reply => [reply.id, feed.id])));
const suggestionKinds = new Set(['correction', 'mapCorrection', 'overdue', 'wikiSuggestion']);
const placeTagSet = new Set(seedData.campusMapData.reviewTags);
const campusBuildingIndex = new Map(seedData.campusMapData.campuses.flatMap(campus => campus.buildings.map(building => [building.id, building])));
const list = value => Array.isArray(value) ? value : [];
const trim = value => typeof value === 'string' ? value.trim() : '';
const unique = values => [...new Set(values)];
const toggle = (ids, id) => ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id];
const validDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value);
const makeId = prefix => `${prefix}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`;
const newestFirst = (a, b) => (b.date ?? '').localeCompare(a.date ?? '') || (b.createdAt ?? '').localeCompare(a.createdAt ?? '');

function profileFor(state, id = state.activeId) {
  return state.accounts.find(account => account.id === id);
}

function identityFor(state) {
  const profile = profileFor(state);
  if (!profile) return identitiesById.get(state.activeId) ?? defaultIdentity;
  const { id, nickname, year, campus, school, showAffiliation, defaultAnonymous, role, xp } = profile;
  return { id, label: nickname, nickname, year, campus, school, showAffiliation, defaultAnonymous, role, xp, level: levelForXP(xp), verified: true, canPublish: true };
}

function publicationAuthor(profile) {
  if (!profile) return defaultAuthor;
  const { id, nickname, xp, showAffiliation, year, campus, school, showBadges } = profile;
  return { id, label: nickname, level: levelForXP(xp), verified: true, ...(showAffiliation ? { year, campus, school } : {}), ...(showBadges.length ? { badges: [...showBadges] } : {}) };
}

function normalizeAuthor(record) {
  const label = trim(record?.label).slice(0, 45);
  if (record?.id === 'anonymous') return anonymousAuthor;
  return label ? { id: trim(record.id).slice(0, 80), label, level: [1, 2, 3, 4, 5, 6].includes(record.level) ? record.level : null } : defaultAuthor;
}

function normalizeDraft(draft) {
  const title = trim(draft?.title);
  const body = trim(draft?.body);
  const kind = draft?.kind;
  const campus = campusesByInput.get(draft?.campus) ?? '通用';
  const entityIds = unique(list(draft?.entityIds).filter(id => entityById.has(id)));
  if (title.length < 2 || title.length > 120 || !body || body.length > 6000 || !feedKinds.has(kind) || !entityIds.length) return null;
  const media = sanitizeMedia(draft?.media);
  const mediaAlt = trim(draft?.mediaAlt ?? draft?.media?.alt).slice(0, 120);
  return { title, body, kind, campus, entityIds, anonymous: draft.anonymous === true, ...(media && kind === 'experience' ? { media, mediaAlt } : {}) };
}

function normalizeLocalFeed(draft, { id, date, createdAt, author }) {
  return {
    ...draft, id, date, createdAt, author: draft.anonymous ? anonymousAuthor : author,
    year: academicYear(date), local: true, replies: [], bestReplyId: null, votes: 0,
    summary: draft.body.replace(/\s+/gu, ' ').slice(0, 160),
  };
}

function reviewFields(draft) {
  const entityId = draft?.entityId;
  const rating = Number(draft?.rating);
  const text = trim(draft?.text);
  const tags = unique(list(draft?.tags).map(tag => trim(tag).slice(0, 20)).filter(Boolean)).slice(0, 5);
  if (!entityById.has(entityId) || !Number.isInteger(rating) || rating < 1 || rating > 5 || !text || text.length > 800) return null;
  return { entityId, rating, text, tags };
}

function locationForReview({ entityId }) {
  const map = entityById.get(entityId)?.map;
  const building = campusBuildingIndex.get(map?.buildingId);
  if (!building) return null;
  const floor = building.floors.find(item => item.id === map.floorId);
  const room = floor?.rooms.find(item => item.id === map.roomId);
  const place = room ? [room.code, room.name !== room.code ? room.name : ''].filter(Boolean).join(' ') : [building.code, floor?.id, floor ? '整层' : '整栋'].filter(Boolean).join(' ');
  return { building, floor, room, place };
}

function freshState(storageAvailable = false) {
  return {
    activeId: 'guest', accounts: [], emailSalt: '', checklists: {}, syncedChecklists: {}, favorites: {}, postFavorites: {}, votes: {}, owners: {},
    localFeeds: [], deletedSeedFeeds: [], postUsage: {}, localReviews: [], localReplies: {}, adopted: {}, suggestions: [], entityOverrides: {}, storageAvailable,
  };
}

function decode(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function normalizeAccounts(value) {
  const accounts = new Map();
  for (const account of list(value)) {
    if (!/^member-[a-z0-9-]+$/u.test(account?.id) || !/^[a-f0-9]{64}$/u.test(account.emailHash) || accounts.has(account.id)) continue;
    const events = list(account.events).filter(event => Object.hasOwn(experienceRules, event?.kind) && typeof event.key === 'string' && validDay(event.date) && [0, experienceRules[event.kind].amount].includes(event.amount));
    const uniqueEvents = [...new Map(events.map(event => [`${event.kind}:${event.key}`, event])).values()];
    accounts.set(account.id, {
      id: account.id, emailHash: account.emailHash, emailSalted: account.emailSalted === true, nickname: safeNickname(account.nickname) || '西浦同学',
      year: Number(account.year), campus: trim(account.campus), school: trim(account.school).slice(0, 50),
      showAffiliation: account.showAffiliation === true, defaultAnonymous: account.defaultAnonymous === true,
      role: account.role === 'maintainer' ? 'maintainer' : 'member',
      seedAuthorId: demoPostAuthorIds.has(account.seedAuthorId) ? account.seedAuthorId : null,
      xp: uniqueEvents.reduce((sum, event) => sum + event.amount, 0), events: uniqueEvents,
      showBadges: unique(list(account.showBadges).filter(id => badges.some(badge => badge.id === id))).slice(0, 2),
      application: validDay(account.application?.date) ? { date: account.application.date, status: account.application.status === 'approved' ? 'approved' : 'pending' } : null,
    });
  }
  return [...accounts.values()];
}

function safeNickname(input) {
  const name = trim(input).slice(0, 24);
  return name.includes('@') ? '' : name;
}

function entriesOf(input) {
  return input && typeof input === 'object' && !Array.isArray(input) ? Object.entries(input) : [];
}

function normalizeSuggestion(record) {
  const kind = record?.kind;
  const entityId = record?.entityId;
  const text = trim(record?.text);
  if (!suggestionKinds.has(kind) || !entityById.has(entityId) || !text || text.length > 6000) return null;
  return { kind, entityId, text, ...(record.anonymous === true ? { anonymous: true } : {}) };
}

function normalizeStored(saved) {
  const deletedSeedFeeds = unique(list(saved.deletedSeedFeeds).filter(id => seedFeedsById.has(id)));
  const activeSeedFeeds = new Set([...seedFeedsById.keys()].filter(id => !deletedSeedFeeds.includes(id)));
  const localFeeds = new Map();
  for (const feed of list(saved.localFeeds)) {
    const draft = normalizeDraft(feed);
    if (draft && typeof feed.id === 'string' && feed.id.startsWith('local-') && validDay(feed.date)) {
      localFeeds.set(feed.id, normalizeLocalFeed(draft, {
        id: feed.id, date: feed.date, createdAt: typeof feed.createdAt === 'string' ? feed.createdAt : feed.date,
        author: normalizeAuthor(feed.author),
      }));
    }
  }
  const localReviews = new Map();
  for (const review of list(saved.localReviews)) {
    const fields = reviewFields(review);
    if (fields && typeof review.id === 'string' && review.id.startsWith('review-') && validDay(review.date)) {
      const anonymous = review.verifiedAnonymous === true || review.anonymous === true;
      localReviews.set(review.id, { ...fields, id: review.id, date: review.date, author: anonymous ? anonymousAuthor : normalizeAuthor(review.author), ...(anonymous ? { anonymous: true, verifiedAnonymous: true } : {}) });
    }
  }
  const hasFeed = id => activeSeedFeeds.has(id) || localFeeds.has(id);
  const localReplies = {};
  for (const id of [...activeSeedFeeds, ...localFeeds.keys()]) {
    const replies = new Map();
    for (const reply of list(saved.localReplies?.[id])) {
      const text = trim(reply?.text);
      if (text && text.length <= 6000 && typeof reply.id === 'string' && reply.id.startsWith('reply-') && validDay(reply.date)) {
        replies.set(reply.id, { id: reply.id, date: reply.date, text, author: reply.anonymous === true ? anonymousAuthor : normalizeAuthor(reply.author), votes: 0, anonymous: reply.anonymous === true });
      }
    }
    if (replies.size) localReplies[id] = [...replies.values()];
  }
  const accounts = normalizeAccounts(saved.accounts);
  const validProfiles = new Set(['guest', 'account', ...accounts.map(profile => profile.id)]);
  const activeId = validProfiles.has(saved.activeId) ? saved.activeId : saved.identityId && saved.identityId !== 'guest' ? 'account' : 'guest';
  const localReplyIds = new Set(Object.values(localReplies).flat().map(reply => reply.id));
  const suggestions = list(saved.suggestions).flatMap(record => {
    const draft = normalizeSuggestion(record);
    const sourceFeedId = record?.sourceFeedId;
    return draft && /^suggestion-[a-z0-9-]+$/u.test(record.id) && validDay(record.date) && (!sourceFeedId || hasFeed(sourceFeedId))
      ? [{ ...draft, id: record.id, date: record.date, author: draft.anonymous ? anonymousAuthor : normalizeAuthor(record.author), status: record.status === 'accepted' ? 'accepted' : 'pending', ...(sourceFeedId ? { sourceFeedId } : {}) }]
      : [];
  });
  const ids = new Set([...localFeeds.keys(), ...localReviews.keys(), ...localReplyIds, ...suggestions.map(record => record.id)]);
  const voteBuckets = (record = {}) => ({
    post: unique(list(record.post).filter(hasFeed)),
    reply: unique(list(record.reply).filter(id => activeSeedFeeds.has(seedReplyFeeds.get(id)) || localReplyIds.has(id))),
    review: unique(list(record.review).filter(id => staticReviewIndex.has(id) || localReviews.has(id))),
  });
  const votes = Object.fromEntries(entriesOf(saved.votes).filter(([id, value]) => (id === 'legacy' || validProfiles.has(id)) && value && typeof value === 'object').map(([id, value]) => [id, voteBuckets(value)]));
  if (saved.version === 1) votes.legacy = voteBuckets({ post: saved.helpfulIds, review: saved.placeHelpfulIds });
  const checklists = Object.fromEntries(entriesOf(saved.checklists).filter(([id]) => validProfiles.has(id)).map(([id, value]) => [id, unique(list(value).filter(item => validCheckIds.has(item)))]));
  const favorites = Object.fromEntries(entriesOf(saved.favorites).filter(([id]) => validProfiles.has(id)).map(([id, value]) => [id, unique(list(value).filter(item => entityById.has(item)))]));
  const postFavorites = Object.fromEntries(entriesOf(saved.postFavorites).filter(([id]) => accounts.some(profile => profile.id === id)).map(([id, value]) => [id, unique(list(value).filter(hasFeed))]));
  const postUsage = Object.fromEntries(entriesOf(saved.postUsage).filter(([id, value]) => accounts.some(profile => profile.id === id) && validDay(value?.date) && Number.isSafeInteger(value.count) && value.count > 0).map(([id, value]) => [id, { date: value.date, count: value.count }]));
  if (saved.version === 1) {
    checklists[activeId] = unique(list(saved.checkedIds).filter(id => validCheckIds.has(id)));
    favorites.account = unique(list(saved.favoriteIds).filter(id => entityById.has(id)));
  }
  return {
    activeId, accounts, emailSalt: /^[a-f0-9]{32}$/u.test(saved.emailSalt) ? saved.emailSalt : '', checklists, votes, favorites, postFavorites, localFeeds: [...localFeeds.values()], localReviews: [...localReviews.values()], localReplies, deletedSeedFeeds, postUsage,
    syncedChecklists: Object.fromEntries(entriesOf(saved.syncedChecklists).filter(([id, value]) => validProfiles.has(id) && validDay(value?.date)).map(([id, value]) => [id, { date: value.date, ids: unique(list(value.ids).filter(item => validCheckIds.has(item))) }])),
    owners: Object.fromEntries(entriesOf(saved.owners).filter(([id, owner]) => ids.has(id) && accounts.some(profile => profile.id === owner))),
    adopted: Object.fromEntries(entriesOf(saved.adopted).filter(([feedId, replyId]) => hasFeed(feedId) && (seedReplyFeeds.get(replyId) === feedId || localReplies[feedId]?.some(reply => reply.id === replyId)))),
    suggestions,
    entityOverrides: Object.fromEntries(entriesOf(saved.entityOverrides).filter(([id, value]) => entityById.has(id) && validDay(value?.verifiedAt)).map(([id, value]) => [id, { verifiedAt: value.verifiedAt }])),
    storageAvailable: true,
  };
}

function readState(browser) {
  try {
    const storage = browser?.localStorage;
    if (!storage) return freshState();
    const saved = decode(storage.getItem(storageKey));
    if (saved?.version === 1 || saved?.version === version) return normalizeStored(saved);
    return freshState(!(saved?.version > version));
  } catch {
    return freshState();
  }
}

function updateAccount(state, id, update) {
  return { ...state, accounts: state.accounts.map(account => account.id === id ? update(account) : account) };
}

function award(state, id, kind, key) {
  if (!id) return state;
  const profile = profileFor(state, id);
  if (!profile || profile.events.some(event => event.kind === kind && event.key === key)) return state;
  const date = campusDate();
  const rule = experienceRules[kind];
  const alreadyToday = profile.events.filter(event => event.kind === kind && event.date === date).reduce((total, event) => total + event.amount, 0);
  const amount = !rule.cap || alreadyToday + rule.amount <= rule.cap ? rule.amount : 0;
  const event = { id: makeId('xp'), kind, key, date, amount };
  return updateAccount(state, id, account => ({ ...account, xp: account.xp + amount, events: [event, ...account.events] }));
}

function completeChecklist(state, id = state.activeId) {
  return state.checklists[id]?.length === validCheckIds.size ? award(state, id, 'checklist', 'all-stages') : state;
}

function publicRecord(state, record) {
  if (record.anonymous || record.verifiedAnonymous) return { ...record, author: state.owners[record.id] ? anonymousAuthor : legacyAnonymousAuthor };
  const owner = state.owners[record.id] && profileFor(state, state.owners[record.id]);
  return owner ? { ...record, author: publicationAuthor(owner) } : record;
}

function contributionOrder(first, second) {
  return Number(second.author?.level >= 3) - Number(first.author?.level >= 3);
}

function associateOwner(state, id) {
  return { ...state, owners: { ...state.owners, [id]: state.activeId } };
}

function findPost(state, id) {
  return state.localFeeds.find(feed => feed.id === id) ?? (state.deletedSeedFeeds.includes(id) ? undefined : seedFeedsById.get(id));
}

function postOwner(state, id) {
  const post = findPost(state, id);
  if (!post) return null;
  if (state.owners[id]) return state.owners[id];
  return seedFeedsById.has(id) ? state.accounts.find(profile => profile.seedAuthorId === post.author.id)?.id ?? null : null;
}

function ownsPost(state, id) {
  return Boolean(id && postOwner(state, id) === state.activeId);
}

function postsMadeThatDay(state, accountId, date) {
  const previous = state.postUsage[accountId];
  const retained = state.localFeeds.filter(feed => feed.date === date && state.owners[feed.id] === accountId).length;
  return Math.max(retained, previous?.date === date ? previous.count : 0);
}

function mayAdopt(state, feedId) {
  const identity = identityFor(state);
  return identity.verified && (identity.role === 'maintainer' || ownsPost(state, feedId)) && findPost(state, feedId)?.kind === 'question';
}

function may(state, action, details) {
  const identity = identityFor(state);
  const postsToday = action === 'post' ? postsMadeThatDay(state, identity.id, campusDate()) : 0;
  const decision = permission(action, identity, { ...details, postsToday });
  if (decision.allowed && action === 'deletePost' && !ownsPost(state, details?.id ?? details?.postId)) {
    return { allowed: false, reason: 'ownership', message: '只有作者可以删除自己发布的帖子。' };
  }
  return decision;
}

export function createFoundationStore(browser) {
  const listeners = new Set();
  let current;
  let snapshot;

  function publish(state) {
    current = state;
    const { activeId, localFeeds, localReviews, localReplies, storageAvailable } = state;
    const identity = identityFor(state);
    const account = profileFor(state);
    const checkedIds = state.checklists[activeId] ?? [];
    const favoriteIds = state.favorites[activeId] ?? [];
    const postFavoriteIds = state.postFavorites[activeId] ?? [];
    const postFavoriteCounts = new Map();
    for (const saved of Object.values(state.postFavorites)) {
      for (const id of saved) postFavoriteCounts.set(id, (postFavoriteCounts.get(id) ?? 0) + 1);
    }
    const activeVotes = state.votes[activeId] ?? {};
    const didVote = { post: activeVotes.post ?? [], reply: activeVotes.reply ?? [], review: activeVotes.review ?? [] };
    const counts = { post: new Map(), reply: new Map(), review: new Map() };
    for (const bucket of Object.values(state.votes)) {
      for (const [kind, totals] of Object.entries(counts)) {
        for (const id of bucket[kind]) totals.set(id, (totals.get(id) ?? 0) + 1);
      }
    }
    const liveSeedFeeds = seedData.feeds.filter(feed => !state.deletedSeedFeeds.includes(feed.id));
    const baseVotes = {
      post: new Map(liveSeedFeeds.map(feed => [feed.id, feed.votes ?? 0])),
      reply: new Map(liveSeedFeeds.flatMap(feed => feed.replies.map(reply => [reply.id, reply.votes ?? reply.useful ?? 0]))),
      review: new Map([...staticReviewIndex].map(([id, review]) => [id, review.useful ?? review.votes ?? 0])),
    };
    const getVoteCount = (kind, id) => (baseVotes[kind]?.get(id) ?? 0) + (counts[kind]?.get(id) ?? 0);
    const today = campusDate();
    const feeds = [...localFeeds, ...liveSeedFeeds].map(feed => {
      const replies = [...feed.replies, ...(localReplies[feed.id] ?? [])].map(reply => publicRecord(state, reply)).sort(contributionOrder);
      const bestReplyId = state.adopted[feed.id] ?? feed.bestReplyId;
      return withFeedStatus(publicRecord(state, { ...feed, replies, bestReplyId }), today);
    }).sort(newestFirst);
    const reviewsByEntity = new Map();
    for (const review of localReviews) {
      const location = locationForReview(review);
      const shown = publicRecord(state, review);
      const record = location ? { ...shown, buildingId: location.building.id, floorId: location.floor?.id, roomId: location.room?.id, place: location.place, useful: 0 } : shown;
      for (const id of new Set([review.entityId, location?.building.entityId, location?.floor?.entityId].filter(Boolean))) {
        if (!reviewsByEntity.has(id)) reviewsByEntity.set(id, []);
        reviewsByEntity.get(id).push(record);
      }
    }
    const getReviews = entityId => [...(reviewsByEntity.get(entityId) ?? []), ...getSeedReviews(entityId)].sort(contributionOrder);
    const getReviewStats = entityId => summarizeReviews(getReviews(entityId));
    const getPlaceReviews = buildingId => {
      const building = campusBuildingIndex.get(buildingId);
      return building ? getReviews(building.entityId).filter(review => review.buildingId === buildingId) : [];
    };
    const ownedIds = new Set(Object.keys(state.owners).filter(id => state.owners[id] === activeId));
    if (account?.seedAuthorId) for (const feed of liveSeedFeeds) if (feed.author.id === account.seedAuthorId) ownedIds.add(feed.id);
    const myFeeds = feeds.filter(feed => ownedIds.has(feed.id));
    const mySavedFeeds = feeds.filter(feed => postFavoriteIds.includes(feed.id));
    const myReviews = localReviews.filter(review => ownedIds.has(review.id)).map(review => {
      const location = locationForReview(review);
      return location ? getPlaceReviews(location.building.id).find(item => item.id === review.id) ?? publicRecord(state, review) : publicRecord(state, review);
    });
    const suggestions = state.suggestions.map(record => publicRecord(state, record));
    const mySuggestions = suggestions.filter(record => ownedIds.has(record.id));
    const receivedHelpful = Object.entries(state.votes).reduce((total, [voter, voteBucket]) => voter === activeId ? total : total + Object.values(voteBucket).flat().filter(id => ownedIds.has(id)).length, 0);
    const xpEvents = (account?.events ?? []).filter(event => event.amount).map((event, index) => ({
      id: event.id ?? `${event.kind}-${event.date}-${index}`, kind: event.kind, amount: event.amount, date: event.date, message: experienceRules[event.kind].message,
    }));
    const earned = [
      xpEvents.some(event => event.kind === 'checklist') && 'onboarding',
      myReviews.some(review => review.buildingId) && 'map',
      mySuggestions.some(record => record.status === 'accepted') && 'wiki',
      xpEvents.some(event => event.kind === 'helpful') && 'helpful',
    ].filter(Boolean);
    const profile = account ? {
      ...identity, badges: earned, showBadges: account.showBadges.filter(id => earned.includes(id)),
      syncedAt: state.syncedChecklists[activeId]?.date ?? null,
    } : null;
    const stats = { completed: checkedIds.length, total: validCheckIds.size, receivedHelpful, reviews: myReviews.length, corrections: mySuggestions.length, acceptedCorrections: mySuggestions.filter(record => record.status === 'accepted').length };
    const availableAccounts = state.accounts.map(member => ({ id: member.id, label: member.nickname, level: levelForXP(member.xp) }));
    const pendingMaintainerApplications = identity.role === 'maintainer' ? state.accounts.filter(member => member.application?.status === 'pending').map(member => ({ id: member.id, nickname: member.nickname, date: member.application.date })) : [];
    snapshot = Object.freeze({
      identity, profile, checkedIds: Object.freeze(checkedIds), storageAvailable,
      data: { ...seedData, feeds, entities: seedData.entities.map(entity => state.entityOverrides[entity.id] ? { ...entity, ...state.entityOverrides[entity.id] } : entity) },
      availableAccounts, verifiedAccounts: availableAccounts, hasMaintainerRole: identity.role === 'maintainer',
      favoriteIds: Object.freeze(favoriteIds), postFavoriteIds: Object.freeze(postFavoriteIds), helpfulIds: Object.freeze(didVote.post), replyHelpfulIds: Object.freeze(didVote.reply), reviewHelpfulIds: Object.freeze(didVote.review), placeHelpfulIds: didVote.review,
      stats, xp: account?.xp ?? 0, xpEvents, xpProgress: account ? levelProgress(account.xp) : null, myFeeds, mySavedFeeds, myReviews, mySuggestions, suggestions,
      syncedAt: state.syncedChecklists[activeId]?.date ?? null, maintainerApplication: account?.application ?? null, pendingMaintainerApplications,
      entityOverrides: state.entityOverrides, checkPermission: (action, details) => may(current, action, details), canAdoptReply: feedId => mayAdopt(current, feedId),
      canDeleteFeed: id => may(current, 'deletePost', { id }).allowed, getPostFavoriteCount: id => postFavoriteCounts.get(id) ?? 0,
      setIdentity, authenticate, updateProfile, toggleBadge, syncChecklist, applyMaintainer, approveMaintainer, toggleCheck, createFeed, toggleFavorite, toggleHelpful, toggleReplyHelpful, toggleReviewHelpful, getVoteCount,
      addReply, addReview, getReviews, getReviewStats, addPlaceReview, getPlaceReviews, togglePlaceHelpful, createSuggestion, acceptSuggestion, adoptReply, verifyEntity, togglePostFavorite, deleteFeed, reset,
    });
    listeners.forEach(listener => listener());
  }

  function commit(mutate) {
    let storageAvailable = false;
    let base = current;
    let storage;
    try {
      storage = browser?.localStorage;
      const saved = decode(storage?.getItem(storageKey));
      if (saved?.version > version) storage = null;
      else if (storage && current.storageAvailable) base = saved?.version === 1 || saved?.version === version ? normalizeStored(saved) : freshState(true);
    } catch {
      storage = null;
    }
    const next = mutate(base);
    if (next === base) return;
    try {
      if (storage) {
        const { storageAvailable: _availability, ...stored } = next;
        storage.setItem(storageKey, JSON.stringify({ version, ...stored }));
        storageAvailable = true;
      }
    } catch {
      // Retain the current session state if the browser declines the write.
    }
    publish({ ...next, storageAvailable });
  }

  function setIdentity(id) {
    if (typeof id !== 'string') return;
    commit(state => {
      if (id === state.activeId || (!identitiesById.has(id) && !profileFor(state, id))) return state;
      const checklists = id === 'account' && !state.checklists.account ? { ...state.checklists, account: [...(state.checklists.guest ?? [])] } : state.checklists;
      return { ...state, activeId: id, checklists };
    });
  }

  async function authenticate(input) {
    const email = normalizedEmail(input?.email);
    const seedAuthorId = demoPostAuthors.get(email) ?? null;
    const year = Number(input?.year);
    const thisYear = Number(campusDate().slice(0, 4));
    const campus = campusesByInput.get(input?.campus);
    const school = trim(input?.school).slice(0, 50);
    if (!emailAllowed(email) || input?.code !== demoCode || !Number.isInteger(year) || year > thisYear || year < thisYear - 12 || !campus || campus === '通用' || !school || school.includes('@')) return false;
    let salt;
    let hasUnsalted = false;
    commit(state => {
      hasUnsalted = state.accounts.some(account => !account.emailSalted);
      salt = state.emailSalt || [...globalThis.crypto.getRandomValues(new Uint8Array(16))].map(byte => byte.toString(16).padStart(2, '0')).join('');
      return state.emailSalt === salt ? state : { ...state, emailSalt: salt };
    });
    const [emailHash, unsaltedHash] = await Promise.all([hashEmail(email, salt), hasUnsalted ? hashEmail(email) : null]);
    let verified = false;
    commit(state => {
      if (state.emailSalt !== salt) return state;
      verified = true;
      const existing = state.accounts.find(account => account.emailHash === (account.emailSalted ? emailHash : unsaltedHash));
      if (existing) {
        const next = { ...state, activeId: existing.id };
        return existing.emailSalted && existing.seedAuthorId === seedAuthorId ? next : updateAccount(next, existing.id, account => ({ ...account, emailHash, emailSalted: true, seedAuthorId }));
      }
      const id = makeId('member');
      const account = {
        id, emailHash, emailSalted: true, year, campus, school, nickname: safeNickname(input?.nickname) || '西浦同学', showAffiliation: false, defaultAnonymous: false,
        role: email === maintainerDemoEmail ? 'maintainer' : 'member', seedAuthorId, xp: 0, events: [], showBadges: [], application: null,
      };
      const next = {
        ...state, activeId: id, accounts: [...state.accounts, account],
        checklists: { ...state.checklists, [id]: [...(identitiesById.has(state.activeId) ? state.checklists[state.activeId] ?? [] : [])] },
        favorites: { ...state.favorites, [id]: [...(state.activeId === 'account' ? state.favorites.account ?? [] : [])] },
      };
      return completeChecklist(award(next, id, 'authenticate', 'first-verification'));
    });
    return verified;
  }

  function updateProfile(fields) {
    let updated = false;
    commit(state => {
      const account = profileFor(state);
      if (!account) return state;
      const nickname = fields?.nickname === undefined ? account.nickname : safeNickname(fields.nickname);
      if (!nickname) return state;
      updated = true;
      return updateAccount(state, account.id, profile => ({ ...profile, nickname,
        showAffiliation: typeof fields?.showAffiliation === 'boolean' ? fields.showAffiliation : profile.showAffiliation,
        defaultAnonymous: typeof fields?.defaultAnonymous === 'boolean' ? fields.defaultAnonymous : profile.defaultAnonymous,
      }));
    });
    return updated;
  }

  function toggleBadge(id) {
    let updated = false;
    commit(state => {
      const account = profileFor(state);
      if (!account || levelForXP(account.xp) < 3) return state;
      const owns = {
        onboarding: account.events.some(event => event.kind === 'checklist'),
        map: state.localReviews.some(review => state.owners[review.id] === account.id && locationForReview(review)),
        wiki: state.suggestions.some(record => state.owners[record.id] === account.id && record.status === 'accepted'),
        helpful: account.events.some(event => event.kind === 'helpful' && event.amount),
      };
      const capacity = levelForXP(account.xp) === 3 ? 1 : 2;
      if (!Object.hasOwn(owns, id) || !owns[id] || (!account.showBadges.includes(id) && account.showBadges.length >= capacity)) return state;
      updated = true;
      return updateAccount(state, account.id, profile => ({ ...profile, showBadges: toggle(profile.showBadges, id) }));
    });
    return updated;
  }

  function syncChecklist() {
    let synced = false;
    commit(state => {
      if (!may(state, 'sync').allowed) return state;
      const date = campusDate();
      const ids = state.checklists[state.activeId] ?? [];
      synced = true;
      return { ...state, syncedChecklists: { ...state.syncedChecklists, [state.activeId]: { date, ids: [...ids] } } };
    });
    return synced;
  }

  function applyMaintainer() {
    let applied = false;
    commit(state => {
      const account = profileFor(state);
      if (!may(state, 'maintainerApplication').allowed || account.application || account.role === 'maintainer') return state;
      applied = true;
      return updateAccount(state, account.id, profile => ({ ...profile, application: { date: campusDate(), status: 'pending' } }));
    });
    return applied;
  }

  function approveMaintainer(id) {
    if (typeof id !== 'string') return false;
    let approved = false;
    commit(state => {
      const candidate = profileFor(state, id);
      if (!may(state, 'moderate').allowed || candidate?.application?.status !== 'pending' || levelForXP(candidate.xp) < 5) return state;
      approved = true;
      return updateAccount(state, id, profile => ({ ...profile, role: 'maintainer', application: { ...profile.application, status: 'approved' } }));
    });
    return approved;
  }

  function toggleCheck(id) {
    if (validCheckIds.has(id)) commit(state => completeChecklist({ ...state, checklists: { ...state.checklists, [state.activeId]: toggle(state.checklists[state.activeId] ?? [], id) } }));
  }

  function toggleFavorite(id) {
    if (!entityById.has(id)) return false;
    let updated = false;
    commit(state => {
      if (!may(state, 'favorite').allowed) return state;
      updated = true;
      return { ...state, favorites: { ...state.favorites, [state.activeId]: toggle(state.favorites[state.activeId] ?? [], id) } };
    });
    return updated;
  }

  function hasFeed(state, id) {
    return Boolean(findPost(state, id));
  }

  function togglePostFavorite(id) {
    let updated = false;
    commit(state => {
      if (!may(state, 'postFavorite').allowed || !hasFeed(state, id)) return state;
      updated = true;
      return { ...state, postFavorites: { ...state.postFavorites, [state.activeId]: toggle(state.postFavorites[state.activeId] ?? [], id) } };
    });
    return updated;
  }

  function deleteFeed(id) {
    let deleted = false;
    commit(state => {
      if (!may(state, 'deletePost', { id }).allowed) return state;
      deleted = true;
      const post = findPost(state, id);
      const removedReplies = new Set([...post.replies, ...(state.localReplies[id] ?? [])].map(reply => reply.id));
      const removedSuggestions = state.suggestions.filter(item => item.sourceFeedId === id).map(item => item.id);
      const removedContent = new Set([id, ...removedReplies, ...removedSuggestions]);
      const deletedSeed = seedFeedsById.has(id);
      const date = campusDate();
      const postUsage = !deletedSeed && post.date === date ? { ...state.postUsage, [state.activeId]: { date, count: postsMadeThatDay(state, state.activeId, date) } } : state.postUsage;
      return {
        ...state, postUsage,
        deletedSeedFeeds: deletedSeed ? [...state.deletedSeedFeeds, id] : state.deletedSeedFeeds,
        localFeeds: state.localFeeds.filter(feed => feed.id !== id),
        localReplies: Object.fromEntries(Object.entries(state.localReplies).filter(([postId]) => postId !== id)),
        adopted: Object.fromEntries(Object.entries(state.adopted).filter(([postId]) => postId !== id)),
        owners: Object.fromEntries(Object.entries(state.owners).filter(([recordId]) => !removedContent.has(recordId))),
        suggestions: state.suggestions.filter(item => item.sourceFeedId !== id),
        postFavorites: Object.fromEntries(Object.entries(state.postFavorites).map(([accountId, ids]) => [accountId, ids.filter(postId => postId !== id)])),
        votes: Object.fromEntries(Object.entries(state.votes).map(([accountId, bucket]) => [accountId, { ...bucket, post: bucket.post.filter(postId => postId !== id), reply: bucket.reply.filter(replyId => !removedReplies.has(replyId)) }])),
      };
    });
    return deleted;
  }

  function toggleHelpful(id) {
    return toggleVote('post', id, state => hasFeed(state, id));
  }

  function toggleReplyHelpful(id) {
    return toggleVote('reply', id, state => hasFeed(state, seedReplyFeeds.get(id)) || Object.values(state.localReplies).some(replies => replies.some(reply => reply.id === id)));
  }

  function toggleReviewHelpful(id) {
    return toggleVote('review', id, state => staticReviewIndex.has(id) || state.localReviews.some(review => review.id === id));
  }

  function toggleVote(kind, id, exists) {
    let updated = false;
    commit(state => {
      if (!may(state, 'helpful').allowed || !exists(state)) return state;
      const accountId = state.activeId;
      const bucket = state.votes[accountId] ?? { post: [], reply: [], review: [] };
      const votes = bucket[kind];
      const next = { ...state, votes: { ...state.votes, [accountId]: { ...bucket, [kind]: toggle(votes, id) } } };
      const owner = kind === 'post' ? postOwner(state, id) : state.owners[id];
      updated = true;
      return votes.includes(id) || owner === accountId ? next : award(next, owner, 'helpful', `${kind}:${id}:${accountId}`);
    });
    return updated;
  }

  function createFeed(input) {
    const draft = normalizeDraft(input);
    if (!draft) return null;
    const now = new Date();
    const date = campusDate(now);
    let post = null;
    commit(state => {
      if (!may(state, 'post').allowed || (draft.kind === 'correction' && !may(state, 'correction').allowed) || (input?.media && (!draft.media || !may(state, 'media', { kind: draft.kind }).allowed))) return state;
      const owner = profileFor(state);
      const anonymous = input.anonymous === undefined ? owner.defaultAnonymous : draft.anonymous;
      post = normalizeLocalFeed({ ...draft, anonymous }, { id: makeId('local'), date, createdAt: now.toISOString(), author: publicationAuthor(owner) });
      const postUsage = { ...state.postUsage, [owner.id]: { date, count: postsMadeThatDay(state, owner.id, date) + 1 } };
      const next = associateOwner({ ...state, postUsage, localFeeds: [post, ...state.localFeeds] }, post.id);
      return draft.kind === 'correction' ? attachSuggestion(next, { entityId: draft.entityIds[0], kind: 'correction', text: draft.body, anonymous, sourceFeedId: post.id }).state : next;
    });
    return post ? withFeedStatus(post, date) : null;
  }

  function addReply(feedId, input, options) {
    const text = trim(typeof input === 'string' ? input : input?.text);
    if (!text || text.length > 6000) return null;
    let reply = null;
    commit(state => {
      if (!may(state, 'reply').allowed || !hasFeed(state, feedId)) return state;
      const owner = profileFor(state);
      const anonymous = options?.anonymous ?? input?.anonymous ?? owner.defaultAnonymous;
      reply = { id: makeId('reply'), date: campusDate(), text, author: anonymous ? anonymousAuthor : publicationAuthor(owner), votes: 0, anonymous: Boolean(anonymous) };
      return associateOwner({ ...state, localReplies: { ...state.localReplies, [feedId]: [...(state.localReplies[feedId] ?? []), reply] } }, reply.id);
    });
    return reply;
  }

  function addReview(draft) {
    return createReview(reviewFields(draft), draft?.anonymous);
  }

  function addPlaceReview(draft) {
    const fields = reviewFields(draft);
    if (!fields || !locationForReview(fields)?.floor || fields.tags.length < 1 || fields.tags.length > 3 || fields.tags.some(tag => !placeTagSet.has(tag))) return null;
    return createReview(fields, draft.anonymous);
  }

  function createReview(fields, anonymousChoice) {
    if (!fields) return null;
    let review = null;
    commit(state => {
      if (!may(state, 'review').allowed) return state;
      const owner = profileFor(state);
      const anonymous = anonymousChoice ?? owner.defaultAnonymous;
      review = { ...fields, id: makeId('review'), date: campusDate(), author: anonymous ? anonymousAuthor : publicationAuthor(owner), ...(anonymous ? { anonymous: true, verifiedAnonymous: true } : {}) };
      const next = associateOwner({ ...state, localReviews: [review, ...state.localReviews] }, review.id);
      return validReviewLength(fields.text) >= 20 ? award(next, owner.id, 'review', review.id) : next;
    });
    return review;
  }

  function togglePlaceHelpful(id) {
    return toggleVote('review', id, state => placeReviewIds.has(id) || state.localReviews.some(review => review.id === id && locationForReview(review)));
  }

  function attachSuggestion(state, draft) {
    const owner = profileFor(state);
    const anonymous = draft.anonymous ?? owner.defaultAnonymous;
    const suggestion = { ...draft, id: makeId('suggestion'), date: campusDate(), status: 'pending', anonymous, author: anonymous ? anonymousAuthor : publicationAuthor(owner) };
    return { state: associateOwner({ ...state, suggestions: [suggestion, ...state.suggestions] }, suggestion.id), suggestion };
  }

  function createSuggestion(input) {
    const draft = normalizeSuggestion(input);
    if (!draft || (draft.kind === 'mapCorrection' && !entityById.get(draft.entityId)?.map)) return null;
    let result = null;
    commit(state => {
      if (!may(state, draft.kind).allowed) return state;
      const next = attachSuggestion(state, { ...draft, anonymous: input.anonymous });
      result = next.suggestion;
      return next.state;
    });
    return result;
  }

  function acceptSuggestion(id) {
    let accepted = false;
    commit(state => {
      if (!may(state, 'moderate').allowed || !state.suggestions.some(record => record.id === id && record.status === 'pending')) return state;
      accepted = true;
      const next = { ...state, suggestions: state.suggestions.map(record => record.id === id ? { ...record, status: 'accepted' } : record) };
      return state.owners[id] === state.activeId ? next : award(next, state.owners[id], 'correction', id);
    });
    return accepted;
  }

  function adoptReply(feedId, replyId) {
    let adopted = false;
    commit(state => {
      if (!mayAdopt(state, feedId)) return state;
      const post = findPost(state, feedId);
      if ((state.adopted[feedId] ?? post.bestReplyId) === replyId || ![...post.replies, ...(state.localReplies[feedId] ?? [])].some(reply => reply.id === replyId)) return state;
      adopted = true;
      const next = { ...state, adopted: { ...state.adopted, [feedId]: replyId } };
      return state.owners[replyId] === state.activeId ? next : award(next, state.owners[replyId], 'adopted', replyId);
    });
    return adopted;
  }

  function verifyEntity(id) {
    let verified = false;
    commit(state => {
      if (!may(state, 'moderate').allowed || !entityById.has(id)) return state;
      verified = true;
      return { ...state, entityOverrides: { ...state.entityOverrides, [id]: { verifiedAt: campusDate() } } };
    });
    return verified;
  }

  function reset() {
    let storageAvailable = false;
    try {
      const storage = browser?.localStorage;
      if (storage) {
        storage.removeItem(storageKey);
        storageAvailable = true;
      }
    } catch {
      // Reset the in-memory snapshot even when browser storage is inaccessible.
    }
    publish(freshState(storageAvailable));
  }

  function onStorage(event) {
    if (event.key !== storageKey && event.key !== null) return;
    try {
      if (event.storageArea && event.storageArea !== browser.localStorage) return;
    } catch {
      return;
    }
    publish(readState(browser));
  }

  function subscribe(listener) {
    listeners.add(listener);
    if (listeners.size === 1) browser?.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) browser?.removeEventListener('storage', onStorage);
    };
  }

  publish(readState(browser));
  return { subscribe, getSnapshot: () => snapshot };
}

const store = createFoundationStore(typeof window === 'undefined' ? null : window);
const serverSnapshot = createFoundationStore(null).getSnapshot();

export function useFoundationStore() {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, () => serverSnapshot);
}
