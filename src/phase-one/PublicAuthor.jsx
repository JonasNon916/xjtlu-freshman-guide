import { Award } from 'lucide-react';
import { badges } from './account.js';
import { Icon } from './Navigation.jsx';
import { LevelBadge } from './Passport.jsx';

const badgeLabels = new Map(badges.map(badge => [badge.id, badge.label]));

export function PublicAuthor({ author, anonymous = false }) {
  const hidden = anonymous || author?.id === 'anonymous' || author?.label === '西浦已认证 · 匿名';
  if (hidden) return <strong>{author?.label === '匿名同学' ? '匿名同学' : '西浦已认证 · 匿名'}</strong>;

  return <span className="public-author">
    <strong>{author?.label ?? '校园同学'}</strong>
    {author?.level && <LevelBadge level={author.level} />}
    {author?.year && <small>{author.year} 级</small>}
    {author?.campus && <small>{author.campus}</small>}
    {author?.school && <small>{author.school}</small>}
    {author?.badges?.filter(id => badgeLabels.has(id)).map(id => <span className="public-achievement" key={id} title={badgeLabels.get(id)}><Icon as={Award} size={14} /><span className="sr-text">{badgeLabels.get(id)}</span></span>)}
  </span>;
}
