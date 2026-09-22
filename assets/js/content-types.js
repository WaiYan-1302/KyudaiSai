import {
  cloudEnabled, getContentIdentity,
  listenContentCollection, seedContentTypes, voteContentType, addContentComment,
  editContentComment, removeContentComment, addContentProposal,
  editContentType, archiveContentType
} from './cloud.js';
import { validComment, validNickname, validProposal } from './content-types-model.js';

const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
const categories = [
  { id:'traditional', title:'例年の投稿', description:'これまでの広報活動で行われてきた投稿' },
  { id:'new', title:'今年追加したい投稿', description:'2026年の九大祭に向けて試したい投稿' },
  { id:'community', title:'みんなからの提案', description:'広報メンバーが新しく持ち寄った案' }
];
const seedIds = ['festival-announcement','stage-band-introduction','timetable','venue-guide','flyer-and-parka','countdown','staff-introduction','festival-recap','performance-clips','harmoq-acappella-introduction','important-info-teaser','rehearsal-behind-scenes'];
let nickname = localStorage.getItem('festivalNotebookContentNicknameV1') || '';
let nicknamePending = null;
let nicknameResolver = null;
let types = [], votes = [], comments = [];
let seedPreview = [];
let subscriptions = [];
let openComments = new Set();
let commentDrafts = new Map();
let pending = false;
let loaded = { contentTypes:false, contentVotes:false, contentComments:false };

function setMessage(message, error = false) {
  const box = $('#contentConnection');
  box.textContent = message;
  box.classList.toggle('content-error', error);
}
function fail(error) {
  console.error(error);
  const message = error?.code === 'permission-denied'
    ? '共有データの読み込みが許可されていません。Firebaseの新しいFirestoreルールを公開してください。初期案は下にプレビュー表示しています。'
    : (error?.message || '通信に失敗しました。更新してもう一度お試しください。');
  setMessage(message, true);
  render();
}
function renderNickname() {
  $('#contentNicknameStatus').innerHTML = nickname
    ? `ニックネーム：<strong>${escapeHtml(nickname)}</strong> <button type="button" id="contentChangeNickname">変更</button>`
    : '初めて参加するときに、ニックネームだけ入力してください。メールアドレスやパスワードは不要です。';
  $('#contentChangeNickname')?.addEventListener('click', () => { $('#contentMemberPanel').hidden = false; $('#contentNickname').value = nickname; $('#contentNickname').focus(); $('#contentNickname').select(); });
  $('#contentProposalAuthor').textContent = nickname ? `提案者：${nickname}` : '';
  render();
}
function requireNickname() {
  if (nickname) return Promise.resolve(nickname);
  if (!getContentIdentity()) { setMessage('Firebaseに接続できません。後ほどもう一度お試しください。', true); return Promise.resolve(null); }
  if (nicknamePending) return nicknamePending;
  $('#contentMemberPanel').hidden = false;
  $('#contentMemberPanel').scrollIntoView({ behavior:'smooth', block:'center' });
  $('#contentNickname').focus();
  nicknamePending = new Promise(resolve => { nicknameResolver = resolve; });
  return nicknamePending;
}
function finishNickname(value) {
  $('#contentMemberPanel').hidden = true;
  if (value) { nickname = value; localStorage.setItem('festivalNotebookContentNicknameV1', value); renderNickname(); }
  nicknameResolver?.(value || null);
  nicknameResolver = null;
  nicknamePending = null;
}
function startListening() {
  subscriptions.forEach(stop => stop());
  subscriptions = [];
  loaded = { contentTypes:false, contentVotes:false, contentComments:false };
  setMessage('共有データを読み込み中…');
  for (const name of Object.keys(loaded)) {
    subscriptions.push(listenContentCollection(name, records => {
      if (name === 'contentTypes') types = records;
      if (name === 'contentVotes') votes = records;
      if (name === 'contentComments') comments = records;
      loaded[name] = true;
      if (Object.values(loaded).every(Boolean)) setMessage('Firebaseと共有中。みんなの更新が自動で反映されます。');
      render();
    }, fail));
  }
}
function timestamp(value) { return value?.toMillis?.() ?? (value?.seconds ? value.seconds * 1000 : 0); }
function visibleComments(id) { return comments.filter(item => item.contentTypeId === id && !item.deletedAt).sort((a,b) => timestamp(a.createdAt) - timestamp(b.createdAt)); }
function votesFor(id) { return votes.filter(item => item.contentTypeId === id); }
function dateLabel(value) { const time = timestamp(value); return time ? new Intl.DateTimeFormat('ja-JP',{dateStyle:'medium',timeStyle:'short'}).format(time) : 'たった今'; }

function renderCard(item, number) {
  const cardVotes = votesFor(item.id), cardComments = visibleComments(item.id);
  const mine = cardVotes.find(vote => vote.userId === getContentIdentity()?.uid)?.vote;
  const identity = getContentIdentity();
  const canEdit = !item.previewOnly && !!identity && item.category === 'community' && item.createdBy === identity.uid;
  const isOpen = openComments.has(item.id);
  return `<article class="content-card" data-id="${escapeHtml(item.id)}">
    <div class="content-card-top"><span class="content-number">${number ? String(number).padStart(2,'0') : '＋'}</span><span class="content-priority">${escapeHtml(item.priority)}</span></div>
    <h4>${escapeHtml(item.title)}</h4>
    <div class="content-badges">${(item.formats || []).map(format => `<span>${escapeHtml(format)}</span>`).join('')}</div>
    <p class="content-description">${escapeHtml(item.description)}</p>
    ${item.example ? `<p class="content-example">投稿例：「${escapeHtml(item.example)}」</p>` : ''}
    ${item.category === 'community' ? `<p class="content-byline">提案者：${escapeHtml(item.authorName || '広報メンバー')}</p>` : ''}
    ${item.previewOnly ? '<p class="content-preview-note">共有データへの登録待ちです。投票・コメントは登録後に利用できます。</p>' : ''}
    <div class="content-card-actions">
      <button type="button" data-action="vote-up" class="content-vote ${mine === 1 ? 'selected' : ''}" aria-pressed="${mine === 1}" ${item.previewOnly ? 'disabled' : ''}>👍 いいと思う <b>${cardVotes.filter(v => v.vote === 1).length}</b></button>
      <button type="button" data-action="vote-down" class="content-vote ${mine === -1 ? 'selected' : ''}" aria-pressed="${mine === -1}" ${item.previewOnly ? 'disabled' : ''}>👎 微妙かも <b>${cardVotes.filter(v => v.vote === -1).length}</b></button>
      <button type="button" data-action="comments" class="content-comment-toggle" aria-expanded="${isOpen}">💬 コメントを見る (${cardComments.length})</button>
    </div>
    ${canEdit ? `<div class="content-owner-actions"><button type="button" data-action="edit-type">編集</button><button type="button" data-action="archive-type">アーカイブ</button></div>` : ''}
    ${isOpen ? `<div class="content-comments">
      ${cardComments.length ? cardComments.map(comment => `<div class="content-comment" data-comment-id="${escapeHtml(comment.id)}"><div><strong>${escapeHtml(comment.authorName)}</strong><time>${escapeHtml(dateLabel(comment.createdAt))}</time></div><p>${escapeHtml(comment.body).replaceAll('\n','<br>')}</p>${identity?.uid === comment.userId ? '<div class="content-owner-actions"><button type="button" data-action="edit-comment">編集</button><button type="button" data-action="delete-comment">削除</button></div>' : ''}</div>`).join('') : '<p class="content-empty">まだコメントはありません。</p>'}
      ${item.previewOnly ? '' : `<form class="content-comment-form" data-comment-form="${escapeHtml(item.id)}"><label for="comment-${escapeHtml(item.id)}">意見を追加</label><textarea id="comment-${escapeHtml(item.id)}" maxlength="600" placeholder="この案について意見を書いてね！">${escapeHtml(commentDrafts.get(item.id) || '')}</textarea><button class="btn small primary" type="submit">コメントする</button></form>`}
    </div>` : ''}
  </article>`;
}

function render() {
  const seedById = new Map(seedPreview.map(item => [item.id, item]));
  const activeTypes = types.filter(item => !item.deletedAt).map(item => {
    const canonical = seedById.get(item.id);
    return canonical ? { ...item, title:canonical.title, description:canonical.description, category:canonical.category, formats:canonical.formats, priority:canonical.priority, example:canonical.example || '' } : item;
  });
  const databaseIds = new Set(types.map(item => item.id));
  seedPreview.filter(item => !databaseIds.has(item.id)).forEach(item => activeTypes.push({ ...item, previewOnly:true }));
  const visibleIds = new Set(activeTypes.map(item => item.id));
  const uid = getContentIdentity()?.uid;
  const votedCount = uid ? new Set(votes.filter(vote => vote.userId === uid && visibleIds.has(vote.contentTypeId)).map(vote => vote.contentTypeId)).size : 0;
  $('#contentSummary').innerHTML = `<span>投稿案：<b>${activeTypes.length}</b>件</span><span>投票済み：<b>${votedCount}</b>件</span><span>新しい提案：<b>${activeTypes.filter(item => item.category === 'community').length}</b>件</span>`;
  if (!Object.values(loaded).every(Boolean) && !seedPreview.length) { $('#contentSections').innerHTML = '<div class="empty">投稿案を読み込み中…</div>'; return; }
  const filter = $('#contentFilter').value, sort = $('#contentSort').value;
  const sections = categories.filter(category => filter === 'all' || filter === category.id);
  $('#contentSections').innerHTML = sections.map(category => {
    const items = activeTypes.filter(item => item.category === category.id);
    items.sort((a,b) => {
      if (sort === 'upvotes') return votesFor(b.id).filter(v => v.vote === 1).length - votesFor(a.id).filter(v => v.vote === 1).length || defaultOrder(a,b);
      if (sort === 'discussion') return visibleComments(b.id).length - visibleComments(a.id).length || defaultOrder(a,b);
      if (sort === 'newest') return timestamp(b.createdAt) - timestamp(a.createdAt) || defaultOrder(a,b);
      return defaultOrder(a,b);
    });
    return `<section class="content-category"><div class="content-category-heading"><h3>${category.title}</h3><p>${category.description}</p></div><div class="content-grid">${items.length ? items.map(item => renderCard(item, seedIds.indexOf(item.id) + 1)).join('') : '<p class="content-empty">まだ投稿案がありません。</p>'}</div></section>`;
  }).join('');
}
function defaultOrder(a,b) {
  const ai = seedIds.indexOf(a.id), bi = seedIds.indexOf(b.id);
  if (ai >= 0 && bi >= 0) return ai - bi;
  if (ai >= 0) return -1;
  if (bi >= 0) return 1;
  return timestamp(b.createdAt) - timestamp(a.createdAt);
}

async function openProposal(item = null) {
  if (!cloudEnabled() || !getContentIdentity()) { setMessage('Firebaseに接続できません。後ほどもう一度お試しください。', true); return; }
  if (item?.previewOnly) return;
  if (!await requireNickname()) return;
  $('#contentProposalForm').hidden = false;
  $('#contentProposalHeading').textContent = item ? '投稿案を編集' : '新しい投稿案';
  $('#contentProposalSubmit').textContent = item ? '変更を保存する' : 'この案を追加する';
  $('#contentProposalId').value = item?.id || '';
  $('#contentProposalTitle').value = item?.title || '';
  $('#contentProposalDescription').value = item?.description || '';
  $('#contentProposalExample').value = item?.example || '';
  document.querySelectorAll('.content-format-field input').forEach(input => { input.checked = !!item?.formats?.includes(input.value); });
  $('#contentFormError').hidden = true;
  $('#contentProposalForm').scrollIntoView({ behavior:'smooth', block:'start' });
  $('#contentProposalTitle').focus();
}
function closeProposal() { $('#contentProposalForm').hidden = true; $('#contentProposalForm').reset(); }

async function handleCardClick(event) {
  const button = event.target.closest('button[data-action]');
  if (!button || pending) return;
  const card = button.closest('.content-card');
  const item = types.find(type => type.id === card?.dataset.id)
    || (seedPreview.find(type => type.id === card?.dataset.id) ? { ...seedPreview.find(type => type.id === card?.dataset.id), previewOnly:true } : null);
  if (!item) return;
  const action = button.dataset.action;
  if (action === 'comments') { openComments.has(item.id) ? openComments.delete(item.id) : openComments.add(item.id); render(); return; }
  if (item.previewOnly && action !== 'comments') return;
  try {
    pending = true;
    if (!await requireNickname()) return;
    if (action === 'vote-up' || action === 'vote-down') await voteContentType(item.id, action === 'vote-up' ? 1 : -1);
    if (action === 'edit-type') await openProposal(item);
    if (action === 'archive-type' && confirm(`「${item.title}」をアーカイブしますか？投票やコメントは保存され、一覧からは非表示になります。`)) await archiveContentType(item.id);
    if (action === 'edit-comment') {
      const comment = comments.find(entry => entry.id === button.closest('.content-comment')?.dataset.commentId);
      if (comment) { const body = prompt('コメントを編集', comment.body)?.trim(); if (body && body.length <= 600) await editContentComment(comment.id, body); }
    }
    if (action === 'delete-comment' && confirm('このコメントを非表示にしますか？')) await removeContentComment(button.closest('.content-comment').dataset.commentId);
  } catch(error) { fail(error); }
  finally { pending = false; }
}

async function handleCommentSubmit(event) {
  const form = event.target.closest('.content-comment-form');
  if (!form) return;
  event.preventDefault();
  if (pending) return;
  const body = form.querySelector('textarea').value.trim();
  if (!validComment(body)) { setMessage('コメントは1〜600文字で入力してください。', true); return; }
  try { pending = true; if (!await requireNickname()) return; await addContentComment(form.dataset.commentForm, body, nickname); commentDrafts.delete(form.dataset.commentForm); form.reset(); }
  catch(error) { fail(error); }
  finally { pending = false; }
}

async function handleProposalSubmit(event) {
  event.preventDefault();
  if (!getContentIdentity() || pending) return;
  const formats = [...document.querySelectorAll('.content-format-field input:checked')].map(input => input.value);
  const values = { title:$('#contentProposalTitle').value.trim(), description:$('#contentProposalDescription').value.trim(), formats, example:$('#contentProposalExample').value.trim() };
  if (!validProposal(values)) { $('#contentFormError').textContent = 'タイトル・説明・投稿形式を確認してください。'; $('#contentFormError').hidden = false; return; }
  try {
    pending = true;
    const id = $('#contentProposalId').value;
    if (id) await editContentType(id, values);
    else await addContentProposal(values, nickname);
    closeProposal();
    setMessage('投稿案を保存しました。');
  } catch(error) { $('#contentFormError').textContent = error?.code === 'permission-denied' ? '保存できませんでした。Firebaseの新しいFirestoreルールを公開してください。' : (error.message || '保存できませんでした。'); $('#contentFormError').hidden = false; }
  finally { pending = false; }
}

export async function initContentTypes() {
  $('#contentFilter').addEventListener('change', render);
  $('#contentSort').addEventListener('change', render);
  $('#contentRefreshButton').addEventListener('click', startListening);
  $('#contentAddButton').addEventListener('click', () => openProposal());
  $('#contentProposalCancel').addEventListener('click', closeProposal);
  $('#contentProposalForm').addEventListener('submit', handleProposalSubmit);
  $('#contentSections').addEventListener('click', handleCardClick);
  $('#contentSections').addEventListener('submit', handleCommentSubmit);
  $('#contentSections').addEventListener('input', event => {
    const form = event.target.closest('.content-comment-form');
    if (form) commentDrafts.set(form.dataset.commentForm, event.target.value);
  });
  $('#contentNicknameForm').addEventListener('submit', event => {
    event.preventDefault();
    const value = $('#contentNickname').value.trim();
    if (!validNickname(value)) { setMessage('ニックネームは1〜40文字で入力してください。', true); return; }
    finishNickname(value);
  });
  $('#contentNicknameCancel').addEventListener('click', () => finishNickname(null));
  try {
    const response = await fetch('./data/content-types-seed.json', { cache:'no-store' });
    if (response.ok) seedPreview = await response.json();
  } catch(error) { console.error('Could not load starter cards', error); }
  renderNickname();
  if (!cloudEnabled()) { setMessage('Firebaseに接続できません。投稿案は見られますが、共有・保存は利用できません。', true); return; }
  startListening();
  void seedStarterCards();
}

async function seedStarterCards() {
  try {
    const response = await fetch('./data/content-types-seed.json', { cache:'no-store' });
    if (!response.ok) throw new Error('初期投稿案を読み込めませんでした。');
    await seedContentTypes(await response.json());
  } catch(error) { fail(error); }
}
