import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, LockKeyhole, Mail, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { demoCode, emailAllowed, maintainerDemoEmail, normalizedEmail } from './account.js';
import { Icon } from './Navigation.jsx';
import './authentication.css';

const campusOptions = ['工业园区', '太仓'];
const schoolOptions = ['数学物理学院', '外国语学院', '人工智能与先进技术学院', '西浦国际商学院', '设计学院', '人文社科学院', '生命与自然科学学院', '西浦创业家学院（太仓）', '其他学院'];
const year = Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Shanghai', year: 'numeric' }).format(new Date()));
const yearOptions = Array.from({ length: 9 }, (_, index) => year - index);

function AccessForms({ mode, store, onComplete, onCancel }) {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [cohort, setCohort] = useState('');
  const [campus, setCampus] = useState('');
  const [school, setSchool] = useState('');
  const [issue, setIssue] = useState('');
  const [checking, setChecking] = useState(false);
  const codeRef = useRef(null);
  const normalized = normalizedEmail(email);
  const sent = Boolean(sentTo && sentTo === normalized);

  function send() {
    if (!emailAllowed(normalized)) {
      setIssue('请输入完整的西浦邮箱，检查 @ 后的域名。');
      return;
    }
    setIssue('');
    setSentTo(normalized);
    setCode('');
    requestAnimationFrame(() => codeRef.current?.focus());
  }

  async function verify(event) {
    event.preventDefault();
    if (checking) return;
    if (!sent) { send(); return; }
    if (code !== demoCode) { setIssue('演示验证码不正确，请核对这 6 个数字。'); return; }
    if (!cohort || !campus || !school) { setIssue('请选择入学年份、校区和学院。'); return; }
    setChecking(true);
    setIssue('');
    try {
      const result = await store.authenticate({ email: normalized, code, year: Number(cohort), campus, school });
      if (result && result.ok !== false) onComplete();
      else setIssue(result?.message ?? '未能完成认证，请检查邮箱和验证码后重试。');
    } catch {
      setIssue('当前环境无法完成邮箱哈希。请使用 HTTPS 或 localhost 重试。');
    } finally {
      setChecking(false);
    }
  }

  if (mode === 'account') return (
    <div className="access-form">
      <p>启用本地演示账号后，你可以收藏词条并模拟同步入学清单。社区发言需要通过西浦邮箱认证。</p>
      <div className="dialog-actions"><button type="button" className="ui-button" onClick={onCancel}>取消</button><button type="button" className="ui-button ui-button--primary" onClick={() => { store.setIdentity('account'); onComplete(); }}>启用未认证账号<Icon as={ArrowRight} size={15} /></button></div>
    </div>
  );

  return (
    <form className="access-form" onSubmit={verify} noValidate>
      <div className="access-email-row">
        <label className="compose-field">西浦邮箱<input type="email" autoComplete="email" spellCheck={false} maxLength={100} value={email} placeholder="name@student.xjtlu.edu.cn" onChange={event => { setEmail(event.target.value); setIssue(''); }} /></label>
        <button className="ui-button" type="button" onClick={send} disabled={checking}><Icon as={Mail} size={15} />{sent ? '重发验证码' : '发送验证码'}</button>
      </div>
      <p className="access-note">支持 <code>@student.xjtlu.edu.cn</code> 和 <code>@xjtlu.edu.cn</code>。</p>
      {sent && <>
        <p className="access-demo-code" role="status">模拟发送成功。演示验证码 <strong>{demoCode}</strong></p>
        <label className="compose-field">6 位验证码<input ref={codeRef} autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} onChange={event => { setCode(event.target.value.replace(/\D/gu, '')); setIssue(''); }} /></label>
        <div className="access-affiliation composer-fields">
          <label>入学年份<select value={cohort} onChange={event => setCohort(event.target.value)}><option value="">请选择</option>{yearOptions.map(value => <option key={value} value={value}>{value} 级</option>)}</select></label>
          <label>校区<select value={campus} onChange={event => setCampus(event.target.value)}><option value="">请选择</option>{campusOptions.map(value => <option key={value}>{value}</option>)}</select></label>
          <label>学院<select value={school} onChange={event => setSchool(event.target.value)}><option value="">请选择</option>{schoolOptions.map(value => <option key={value}>{value}</option>)}</select></label>
        </div>
      </>}
      <p className="access-privacy"><Icon as={LockKeyhole} size={16} /><span>此演示不实际发送邮件。此浏览器仅保存邮箱的不可逆哈希，公开页面不会显示邮箱。正式部署的服务端也应仅存哈希。</span></p>
      {!sent && <details className="access-staff-demo"><summary>维护员角色演示</summary><p>使用预留的演示地址 <code>{maintainerDemoEmail}</code> 完成同一套认证，即可体验审核建议与更新核验日期。</p></details>}
      {issue && <p className="access-issue" role="alert">{issue}</p>}
      <div className="dialog-actions"><button type="button" className="ui-button" onClick={onCancel}>取消</button><button type="submit" className="ui-button ui-button--primary" disabled={checking}>{checking ? '正在确认…' : '完成认证'}</button></div>
    </form>
  );
}

export function AccessDialog({ request, store, onComplete, onClose }) {
  const heading = useRef(null);
  const isAccount = request?.mode === 'account';
  const isMessage = request?.mode === 'message';
  const title = isAccount ? '启用演示账号' : isMessage ? '本次操作暂未解锁' : '30 秒西浦邮箱认证';

  return (
    <Dialog.Root open={Boolean(request)} onOpenChange={open => { if (!open) onClose(); }}>
      {request && <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay access-overlay" />
        <Dialog.Content className="modal-panel access-dialog" onOpenAutoFocus={event => { event.preventDefault(); heading.current?.focus(); }} onCloseAutoFocus={event => { event.preventDefault(); if (request.origin?.isConnected) request.origin.focus({ preventScroll: true }); }}>
          <header className="modal-heading"><div className="modal-heading-copy"><Dialog.Title ref={heading} tabIndex={-1}>{title}</Dialog.Title><Dialog.Description className="modal-description">{request.message || (isAccount ? '收藏和清单为账号功能。' : '认证后即可回到刚才的操作。')}</Dialog.Description></div><Dialog.Close className="close-button" aria-label="关闭账号提示"><Icon as={X} size={20} /></Dialog.Close></header>
          <div className="modal-body">
            {isMessage ? <div className="dialog-actions"><button className="ui-button ui-button--primary" type="button" onClick={onClose}>知道了</button></div> : <AccessForms key={request.mode} mode={request.mode} store={store} onComplete={onComplete} onCancel={onClose} />}
          </div>
        </Dialog.Content>
      </Dialog.Portal>}
    </Dialog.Root>
  );
}
