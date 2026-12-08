import { useMemo, useRef, useState } from 'react';
import { guideById } from './guide-data.js';
import { boards, campuses, currentYear, demoAuthors, localDate, seedPosts, wikiPosts } from './forum-data.js';
import { noticePosts } from './forum-notices.js';

const storageKey = 'xjtlu-forum-demo-v1';
const legacyChecklist = 'xjtlu-fresher-checked-v1';
const basePosts = [...wikiPosts, ...noticePosts, ...seedPosts];
const newKinds = new Set(['question', 'experience', 'correction']);

function isAuthor(value) {
  return typeof value?.id === 'string' && typeof value?.label === 'string';
}

function isLocalPost(post) {
  return typeof post?.id === 'string' && post.id.startsWith('local-')
    && typeof post.title === 'string' && typeof post.body === 'string' && typeof post.summary === 'string'
    && newKinds.has(post.kind) && boards.includes(post.board) && campuses.includes(post.campus)
    && isAuthor(post.author) && Number.isInteger(post.year) && typeof post.date === 'string'
    && typeof post.createdAt === 'string';
}

function isReply(reply) {
  return typeof reply?.id === 'string' && typeof reply.text === 'string'
    && isAuthor(reply.author) && typeof reply.date === 'string' && typeof reply.votes === 'number';
}

function safeObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function parse(text) {
  try { return JSON.parse(text); } catch { return null; }
}

function emptyState() {
  return { version: 1, role: 'guest', checked: [], created: [], replies: {}, votes: {}, best: {} };
}

function readStore() {
  const initial = emptyState();
  try {
    const saved = parse(window.localStorage.getItem(storageKey));
    const legacy = parse(window.localStorage.getItem(legacyChecklist));
    const checked = saved?.version === 1 && Array.isArray(saved.checked) ? saved.checked : legacy;
    initial.checked = Array.isArray(checked) ? [...new Set(checked.filter(id => guideById.has(id)))] : [];
    if (saved?.version === 1) {
      initial.role = Object.hasOwn(demoAuthors, saved.role) ? saved.role : 'guest';
      initial.created = Array.isArray(saved.created) ? saved.created.filter(isLocalPost) : [];
      initial.replies = Object.fromEntries(Object.entries(safeObject(saved.replies))
        .filter(([, replies]) => Array.isArray(replies))
        .map(([id, replies]) => [id, replies.filter(isReply)]));
      initial.votes = safeObject(saved.votes);
      initial.best = safeObject(saved.best);
    }
    return { data: initial, available: true };
  } catch {
    return { data: initial, available: false };
  }
}

function voteKey(role, postId, replyId) {
  return JSON.stringify([role, postId, replyId ?? '']);
}

function voteTotal(data, postId, replyId) {
  return Object.keys(demoAuthors).reduce((sum, role) => sum + Number(data.votes[voteKey(role, postId, replyId)] === true), 0);
}

function materialize(data) {
  return [...basePosts, ...data.created].map(post => {
    const replies = [...(post.replies ?? []), ...(data.replies[post.id] ?? [])].map(reply => ({
      ...reply, votes: reply.votes + voteTotal(data, post.id, reply.id),
    }));
    const bestReply = Object.hasOwn(data.best, post.id) ? data.best[post.id] : post.bestReplyId;
    return {
      ...post, replies,
      bestReplyId: replies.some(reply => reply.id === bestReply) ? bestReply : null,
      votes: (post.votes ?? 0) + voteTotal(data, post.id),
    };
  });
}

export function canAdopt(post, role) {
  return post?.kind === 'question' && Object.hasOwn(demoAuthors, role)
    && (role === 'moderator' || post.author.id === demoAuthors[role].id);
}

function makeId(prefix) {
  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${id}`;
}

function bodySummary(body) {
  return body.split(/\r?\n/gu)
    .map(line => line.trim().replace(/^(?:我想解决|我已经试过|我还卡在|遇到的问题|问题描述|已经尝试(?:的办法)?|试过的办法|想确认的事|希望得到的帮助|我的问题|期望得到的帮助)\s*[：:]?\s*/u, ''))
    .find(Boolean) ?? '';
}

export function useForumStore() {
  const [snapshot, setSnapshot] = useState(readStore);
  const current = useRef(snapshot.data);
  const data = snapshot.data;
  const posts = useMemo(() => materialize(data), [data]);
  const checked = useMemo(() => new Set(data.checked), [data.checked]);

  function update(next) {
    current.current = next;
    let available = true;
    try { window.localStorage.setItem(storageKey, JSON.stringify(next)); }
    catch { available = false; }
    setSnapshot({ data: next, available });
  }

  function setRole(role) {
    if (role !== 'guest' && !Object.hasOwn(demoAuthors, role)) return;
    update({ ...current.current, role });
  }

  function toggleCheck(guideId) {
    if (!guideById.has(guideId)) return;
    const nextIds = new Set(current.current.checked);
    if (nextIds.has(guideId)) nextIds.delete(guideId);
    else nextIds.add(guideId);
    update({ ...current.current, checked: [...nextIds] });
  }

  function addPost({ title, body, board, campus, kind }) {
    const latest = current.current;
    const author = demoAuthors[latest.role];
    const cleanTitle = typeof title === 'string' ? title.trim() : '';
    const cleanBody = typeof body === 'string' ? body.trim() : '';
    const summary = bodySummary(cleanBody);
    if (!author || cleanTitle.length < 2 || cleanTitle.length > 120 || !summary || cleanBody.length > 6000
      || !boards.includes(board) || !campuses.includes(campus) || !newKinds.has(kind)) return null;
    const date = new Date();
    const post = {
      id: makeId('local'), title: cleanTitle, body: cleanBody, summary,
      board, campus, kind, nature: kind === 'experience' ? '学生经验' : '操作说明',
      year: currentYear, author, date: localDate(date), createdAt: date.toISOString(), verifiedAt: null,
      replies: [], bestReplyId: null, votes: 0,
    };
    update({ ...latest, created: [post, ...latest.created] });
    return post;
  }

  function addReply(postId, text) {
    const latest = current.current;
    const author = demoAuthors[latest.role];
    const cleanText = typeof text === 'string' ? text.trim() : '';
    if (!author || !cleanText || cleanText.length > 6000 || ![...basePosts, ...latest.created].some(post => post.id === postId)) return null;
    const reply = { id: makeId('reply'), text: cleanText, author, date: localDate(), votes: 0 };
    update({ ...latest, replies: { ...latest.replies, [postId]: [...(latest.replies[postId] ?? []), reply] } });
    return reply;
  }

  function toggleVote(postId, replyId) {
    const latest = current.current;
    const post = [...basePosts, ...latest.created].find(item => item.id === postId);
    if (!Object.hasOwn(demoAuthors, latest.role) || !post) return;
    if (replyId && ![...(post.replies ?? []), ...(latest.replies[postId] ?? [])].some(reply => reply.id === replyId)) return;
    const key = voteKey(latest.role, postId, replyId);
    const votes = { ...latest.votes };
    if (votes[key] === true) delete votes[key];
    else votes[key] = true;
    update({ ...latest, votes });
  }

  function hasVote(postId, replyId) {
    return data.votes[voteKey(data.role, postId, replyId)] === true;
  }

  function toggleBest(postId, replyId) {
    const latest = current.current;
    const post = [...basePosts, ...latest.created].find(item => item.id === postId);
    if (!canAdopt(post, latest.role) || ![...(post.replies ?? []), ...(latest.replies[postId] ?? [])].some(reply => reply.id === replyId)) return;
    const previous = Object.hasOwn(latest.best, postId) ? latest.best[postId] : post.bestReplyId;
    update({ ...latest, best: { ...latest.best, [postId]: previous === replyId ? null : replyId } });
  }

  function reset() {
    const next = emptyState();
    let available = true;
    try {
      // Removing the older checklist first prevents it from restoring after reset.
      window.localStorage.removeItem(legacyChecklist);
      window.localStorage.removeItem(storageKey);
    } catch { available = false; }
    current.current = next;
    setSnapshot({ data: next, available });
  }

  return { posts, role: data.role, setRole, checked, storageAvailable: snapshot.available,
    toggleCheck, addPost, addReply, toggleVote, hasVote, toggleBest, reset };
}
