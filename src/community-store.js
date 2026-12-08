import { useMemo, useRef, useState } from 'react';
import { categories, entities as baseEntities, entityById as baseEntityById, searchEntities as searchCatalog, seedPosts, seedReviews } from './entity-data.js';
import { findBuilding, findFloor } from './campus-data.js';
import { currentYear, demoAuthors, localDate } from './forum-data.js';
import { guideById } from './guide-data.js';

const storageKey = 'xjtlu-campus-community-v1';
const previousKey = 'xjtlu-forum-demo-v1';
const checklistKey = 'xjtlu-fresher-checked-v1';
const postKinds = new Set(['question', 'experience', 'warning', 'correction']);
const seedPostIds = new Set(seedPosts.map(post => post.id));
const seedReviewIds = new Set(seedReviews.map(review => review.id));
const entityCategories = new Set(categories.map(category => category.id));

export const postKindLabels = {
  question: '提问求助', experience: '经验分享', warning: '避坑排雷', correction: '资料补充',
};

function freshState() {
  return {
    version: 1, role: 'guest', checked: [], favorites: [],
    posts: [], reviews: [], customEntities: [], removedPosts: [], removedReviews: [], replies: {}, votes: {}, best: {},
  };
}

const list = value => Array.isArray(value) ? value : [];
const dictionary = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const text = value => typeof value === 'string' ? value.trim() : '';
const validRole = role => role === 'guest' || Object.hasOwn(demoAuthors, role);
const validAuthor = author => typeof author?.id === 'string' && typeof author?.label === 'string';
const hasEntity = (id, local = []) => baseEntityById.has(id) || local.some(entity => entity.id === id);
const entityIds = (ids, local) => [...new Set(list(ids).filter(id => hasEntity(id, local)))];

function coordinate(input) {
  const value = typeof input === 'number' || (typeof input === 'string' && input.trim()) ? Number(input) : NaN;
  return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 50;
}

function cleanCustomEntity(draft, id, previous) {
  const title = text(draft?.title);
  const summary = text(draft?.summary);
  const category = text(draft?.category);
  const help = text(draft?.help);
  if (!title || title.length > 120 || !summary || summary.length > 400 || help.length > 600 || !entityCategories.has(category)) return null;
  const lines = typeof draft.steps === 'string' ? draft.steps.split(/\r?\n/u) : list(draft.steps);
  const steps = lines.map(text).filter(Boolean).slice(0, 8).map(step => step.slice(0, 240));
  const requestedMap = draft.map ?? previous?.map;
  let map;
  if (requestedMap) {
    const building = findBuilding(text(requestedMap.buildingId));
    const floor = findFloor(building, text(requestedMap.floorId));
    if (category !== 'building' || !floor || building.campusId !== requestedMap.campusId) return null;
    map = {
      campusId: building.campusId, buildingId: building.id, floorId: floor.id,
      roomId: previous?.map?.roomId ?? id,
      x: coordinate(requestedMap.x ?? previous?.map?.x), y: coordinate(requestedMap.y ?? previous?.map?.y),
    };
  }
  const code = text(draft.code ?? previous?.code).slice(0, 30);
  return {
    id, title, summary, category, steps, help, local: true, demo: true,
    subtitle: '本机自定义演示', aliases: [], tags: ['演示资料'],
    ...(code && { code }), ...(map && { map }),
  };
}

function postSummary(body) {
  return body.split(/\r?\n/u).map(line => line.trim().replace(/^(?:我想解决|我已经试过|我还卡在|遇到的问题|问题描述|我想问|已经试过)[：:]?\s*/u, ''))
    .find(Boolean)?.slice(0, 220) ?? '';
}

function parse(value) {
  try { return JSON.parse(value); } catch { return null; }
}

function isPost(post, local) {
  return typeof post?.id === 'string' && postKinds.has(post.kind)
    && typeof post.title === 'string' && typeof post.body === 'string' && validAuthor(post.author)
    && typeof post.date === 'string' && entityIds(post.entityIds, local).length > 0;
}

function isReview(review, local) {
  return typeof review?.id === 'string' && hasEntity(review.entityId, local) && validAuthor(review.author)
    && Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5
    && typeof review.text === 'string' && typeof review.date === 'string';
}

const isReply = reply => typeof reply?.id === 'string' && typeof reply.text === 'string'
  && typeof reply.date === 'string' && validAuthor(reply.author) && Number.isFinite(reply.votes);

const previousBoardEntity = {
  入学与报到: 'registration', 上课与学习: 'timetable', 校园生活: 'library',
  办事与求助: 'help', 规则与重要节点: 'exam-timetable-2026', 探索与发展: 'classroom', 站务与纠错: 'help',
};

function recoverState(saved, previous, checklist) {
  const current = saved?.version === 1;
  const old = previous?.version === 1 ? previous : null;
  const origin = current ? saved : old;
  const state = freshState();
  if (origin && validRole(origin.role)) state.role = origin.role;
  state.checked = [...new Set(list(origin?.checked ?? checklist).filter(id => guideById.has(id)))];
  const local = new Map();
  if (current) for (const record of list(saved.customEntities)) {
    if (!/^custom-[a-z0-9-]+$/u.test(text(record?.id))) continue;
    const entity = cleanCustomEntity(record, record.id);
    if (entity) local.set(entity.id, entity);
  }
  state.customEntities = [...local.values()];
  state.favorites = entityIds(origin?.favorites, state.customEntities);
  state.posts = current ? list(saved.posts).filter(post => isPost(post, state.customEntities))
    .map(post => ({ ...post, entityIds: entityIds(post.entityIds, state.customEntities) })) : list(old?.created)
    .map(post => ({ ...post, entityIds: [previousBoardEntity[post?.board] || 'help'] }))
    .filter(post => isPost(post));
  state.reviews = current ? list(saved.reviews).filter(review => isReview(review, state.customEntities))
    .map(review => ({ ...review, tags: list(review.tags).filter(tag => typeof tag === 'string') })) : [];
  state.replies = Object.fromEntries(Object.entries(dictionary(origin?.replies)).map(([id, values]) => [id, list(values).filter(isReply)]));
  state.votes = dictionary(origin?.votes);
  state.best = dictionary(origin?.best);
  state.removedPosts = list(origin?.removedPosts).filter(id => typeof id === 'string');
  state.removedReviews = list(origin?.removedReviews).filter(id => typeof id === 'string');
  if (!current && old) {
    for (const [id, replies] of Object.entries(state.replies)) {
      const entity = baseEntityById.get(id);
      if (!entity || seedPostIds.has(id)) continue;
      for (const reply of replies) {
        state.posts.push({ id: `migrated-${reply.id}`, kind: 'correction', title: `有关${entity.title}的补充`,
          body: reply.text, summary: postSummary(reply.text), entityIds: [id], author: reply.author, date: reply.date,
          board: '站务与纠错', campus: '通用', nature: '学生经验', year: Number(reply.date.slice(0, 4)) || currentYear,
          votes: reply.votes, replies: [], bestReplyId: null });
      }
    }
  }
  return state;
}

function readStore() {
  try {
    const saved = parse(window.localStorage.getItem(storageKey));
    const previous = parse(window.localStorage.getItem(previousKey));
    const checklist = parse(window.localStorage.getItem(checklistKey));
    return { data: recoverState(saved, previous, checklist), available: true };
  } catch {
    return { data: freshState(), available: false };
  }
}

function mergeSeed(seed, changes, removed) {
  const result = new Map(seed.map(record => [record.id, record]));
  for (const record of changes) result.set(record.id, record);
  for (const id of removed) result.delete(id);
  return [...result.values()];
}

const currentPosts = data => mergeSeed(seedPosts, data.posts, data.removedPosts);
const currentReviews = data => mergeSeed(seedReviews, data.reviews, data.removedReviews);
const voteKey = (role, postId, replyId) => JSON.stringify([role, postId, replyId ?? '']);
const repliesFor = (post, data) => [...list(post.replies), ...list(data.replies[post.id])];

function materialize(data) {
  const voteTotal = (postId, replyId) => Object.keys(demoAuthors).reduce((total, role) => total + Number(data.votes[voteKey(role, postId, replyId)] === true), 0);
  return currentPosts(data).map(post => {
    const replies = repliesFor(post, data).map(reply => ({ ...reply, votes: reply.votes + voteTotal(post.id, reply.id) }));
    const accepted = Object.hasOwn(data.best, post.id) ? data.best[post.id] : post.bestReplyId;
    return {
      ...post, replies,
      bestReplyId: post.kind === 'question' && replies.some(reply => reply.id === accepted) ? accepted : null,
      votes: (Number.isFinite(post.votes) ? post.votes : 0) + voteTotal(post.id),
    };
  });
}

export function canEdit(author, role) {
  return Boolean(author && Object.hasOwn(demoAuthors, role)
    && (role === 'moderator' || author.id === demoAuthors[role].id));
}

const makeId = prefix => `${prefix}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`;
const upsert = (records, record) => records.some(item => item.id === record.id)
  ? records.map(item => item.id === record.id ? record : item)
  : [...records, record];
const toggle = (values, value) => values.includes(value) ? values.filter(item => item !== value) : [...values, value];

export function useCommunityStore() {
  const [snapshot, setSnapshot] = useState(readStore);
  const { data, available: storageAvailable } = snapshot;
  const latest = useRef(data);
  const posts = useMemo(() => materialize(data), [data]);
  const reviews = useMemo(() => currentReviews(data), [data.reviews, data.removedReviews]);
  const checked = useMemo(() => new Set(data.checked), [data.checked]);
  const favorites = useMemo(() => new Set(data.favorites), [data.favorites]);
  const entities = useMemo(() => [...baseEntities, ...data.customEntities], [data.customEntities]);
  const entityById = useMemo(() => new Map(entities.map(entity => [entity.id, entity])), [entities]);

  function save(next) {
    latest.current = next;
    let available = true;
    try { window.localStorage.setItem(storageKey, JSON.stringify(next)); }
    catch { available = false; }
    setSnapshot({ data: next, available });
  }

  function setRole(role) {
    if (validRole(role)) save({ ...latest.current, role });
  }

  function toggleCheck(id) {
    if (guideById.has(id)) save({ ...latest.current, checked: toggle(latest.current.checked, id) });
  }

  function toggleFavorite(id) {
    const state = latest.current;
    if (hasEntity(id, state.customEntities)) save({ ...state, favorites: toggle(state.favorites, id) });
  }

  function searchEntities(query, options) {
    return searchCatalog(query, { ...options, extra: data.customEntities });
  }

  function addEntity(draft, editingId) {
    const state = latest.current;
    if (state.role !== 'moderator') return null;
    const previous = editingId ? state.customEntities.find(entity => entity.id === editingId) : null;
    if (editingId && !previous) return null;
    const entity = cleanCustomEntity(draft, previous?.id ?? makeId('custom'), previous);
    if (!entity) return null;
    save({ ...state, customEntities: upsert(state.customEntities, entity) });
    return entity;
  }

  function removeEntity(id) {
    const state = latest.current;
    if (state.role !== 'moderator' || !state.customEntities.some(entity => entity.id === id)) return false;
    save({
      ...state,
      customEntities: state.customEntities.filter(entity => entity.id !== id),
      favorites: state.favorites.filter(entityId => entityId !== id),
      reviews: state.reviews.filter(review => review.entityId !== id),
      posts: state.posts.map(post => {
        if (!post.entityIds.includes(id)) return post;
        const linked = post.entityIds.filter(entityId => entityId !== id);
        return { ...post, entityIds: linked.length ? linked : ['help'] };
      }),
    });
    return true;
  }

  function addPost(draft, editingId) {
    const state = latest.current;
    const author = demoAuthors[state.role];
    const { kind } = draft;
    const title = text(draft.title);
    const body = text(draft.body);
    const summary = postSummary(body);
    const linked = entityIds(draft.entityIds, state.customEntities);
    if (!author || !postKinds.has(kind) || title.length < 2 || title.length > 120 || !linked.length || !summary || body.length > 6000) return null;
    const previous = editingId ? currentPosts(state).find(post => post.id === editingId) : null;
    if (editingId && !canEdit(previous?.author, state.role)) return null;
    const now = new Date();
    const post = {
      id: makeId('local'), author, date: localDate(now), createdAt: now.toISOString(), year: currentYear,
      board: '校园社区', campus: '通用', votes: 0, replies: [], bestReplyId: null, ...previous,
      kind, title, body, summary, entityIds: linked, nature: kind === 'question' ? '操作说明' : '学生经验',
    };
    save({ ...state, posts: upsert(state.posts, post) });
    return post;
  }

  function removePost(id) {
    const state = latest.current;
    if (!canEdit(currentPosts(state).find(post => post.id === id)?.author, state.role)) return false;
    const next = { ...state, posts: state.posts.filter(post => post.id !== id) };
    if (seedPostIds.has(id)) next.removedPosts = [...state.removedPosts, id];
    next.replies = { ...state.replies };
    delete next.replies[id];
    next.best = { ...state.best };
    delete next.best[id];
    next.votes = Object.fromEntries(Object.entries(state.votes).filter(([key]) => parse(key)?.[1] !== id));
    save(next);
    return true;
  }

  function addReview(entityId, draft, editingId) {
    const state = latest.current;
    const author = demoAuthors[state.role];
    const rating = Number(draft.rating);
    const reviewText = text(draft.text);
    if (!author || !hasEntity(entityId, state.customEntities) || !Number.isInteger(rating) || rating < 1 || rating > 5 || !reviewText || reviewText.length > 800) return null;
    const previous = editingId ? currentReviews(state).find(review => review.id === editingId) : null;
    if (editingId && (previous?.entityId !== entityId || !canEdit(previous.author, state.role))) return null;
    const tags = [...new Set(list(draft.tags).map(text).filter(Boolean))].slice(0, 5).map(tag => tag.slice(0, 20));
    const verdict = ['recommend', 'avoid'].includes(draft.verdict) ? draft.verdict : undefined;
    const review = { id: makeId('review'), author, date: localDate(), ...previous, entityId, rating, text: reviewText, tags, verdict };
    save({ ...state, reviews: upsert(state.reviews, review) });
    return review;
  }

  function removeReview(id) {
    const state = latest.current;
    if (!canEdit(currentReviews(state).find(review => review.id === id)?.author, state.role)) return false;
    const next = { ...state, reviews: state.reviews.filter(review => review.id !== id) };
    if (seedReviewIds.has(id)) next.removedReviews = [...state.removedReviews, id];
    save(next);
    return true;
  }

  function addReply(postId, input) {
    const state = latest.current;
    const author = demoAuthors[state.role];
    const replyText = text(input);
    if (!author || !replyText || replyText.length > 6000 || !currentPosts(state).some(post => post.id === postId)) return null;
    const reply = { id: makeId('reply'), text: replyText, author, date: localDate(), votes: 0 };
    save({ ...state, replies: { ...state.replies, [postId]: [...list(state.replies[postId]), reply] } });
    return reply;
  }

  function toggleVote(postId, replyId) {
    const state = latest.current;
    const post = currentPosts(state).find(item => item.id === postId);
    if (!demoAuthors[state.role] || !post || (replyId && !repliesFor(post, state).some(reply => reply.id === replyId))) return;
    const key = voteKey(state.role, postId, replyId);
    const votes = { ...state.votes };
    if (votes[key] === true) delete votes[key];
    else votes[key] = true;
    save({ ...state, votes });
  }

  function hasVote(postId, replyId) {
    return data.votes[voteKey(data.role, postId, replyId)] === true;
  }

  function toggleBest(postId, replyId) {
    const state = latest.current;
    const post = currentPosts(state).find(item => item.id === postId);
    if (post?.kind !== 'question' || !canEdit(post.author, state.role) || !repliesFor(post, state).some(reply => reply.id === replyId)) return;
    const previous = Object.hasOwn(state.best, postId) ? state.best[postId] : post.bestReplyId;
    save({ ...state, best: { ...state.best, [postId]: previous === replyId ? null : replyId } });
  }

  function reset() {
    const next = freshState();
    latest.current = next;
    let available = true;
    try {
      window.localStorage.removeItem(checklistKey);
      window.localStorage.removeItem(previousKey);
      window.localStorage.removeItem(storageKey);
    } catch { available = false; }
    setSnapshot({ data: next, available });
  }

  return {
    entities, entityById, searchEntities, addEntity, removeEntity,
    posts, reviews, role: data.role, setRole, checked, favorites, storageAvailable,
    toggleCheck, toggleFavorite, addPost, removePost, addReview, removeReview,
    toggleVote, hasVote, addReply, toggleBest, reset,
  };
}
