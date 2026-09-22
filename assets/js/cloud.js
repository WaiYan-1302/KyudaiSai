import { APP_CONFIG } from './config.js';
import { voteAction } from './content-types-model.js';

let firebase = null;
let db = null;
let auth = null;
let ready = false;

export async function initCloud() {
  if (!APP_CONFIG.firebase.enabled) return { enabled: false };
  try {
    const appMod = await import('https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js');
    const authMod = await import('https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js');
    const storeMod = await import('https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js');
    const app = appMod.initializeApp({
      apiKey: APP_CONFIG.firebase.apiKey,
      authDomain: APP_CONFIG.firebase.authDomain,
      projectId: APP_CONFIG.firebase.projectId,
      storageBucket: APP_CONFIG.firebase.storageBucket,
      messagingSenderId: APP_CONFIG.firebase.messagingSenderId,
      appId: APP_CONFIG.firebase.appId
    });
    auth = authMod.getAuth(app);
    await auth.authStateReady();
    if (!auth.currentUser) await authMod.signInAnonymously(auth);
    db = storeMod.getFirestore(app);
    firebase = { authMod, storeMod };
    ready = true;
    return { enabled: true };
  } catch (error) {
    console.error('Cloud initialization failed', error);
    return { enabled: false, error };
  }
}

function roomDoc(collection, id) {
  return firebase.storeMod.doc(db, 'rooms', APP_CONFIG.firebase.roomId, collection, id);
}
function roomCollection(collection) {
  return firebase.storeMod.collection(db, 'rooms', APP_CONFIG.firebase.roomId, collection);
}

export async function getIdeas() {
  if (!ready) return null;
  const snap = await firebase.storeMod.getDocs(roomCollection('ideas'));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function addIdea(idea) {
  if (!ready) return null;
  const ref = await firebase.storeMod.addDoc(roomCollection('ideas'), idea);
  return { id: ref.id, ...idea };
}

export async function getDeletedStarterIdeaIds() {
  if (!ready) return [];
  const snap = await firebase.storeMod.getDocs(roomCollection('ideaDeletions'));
  return snap.docs.map(d => d.id);
}

export async function deleteIdea(ideaId, isStarter = false) {
  if (!ready) return false;
  if (isStarter) {
    await firebase.storeMod.setDoc(roomDoc('ideaDeletions', ideaId), {
      deletedAt: new Date().toISOString()
    });
  } else {
    await firebase.storeMod.deleteDoc(roomDoc('ideas', ideaId));
  }
  return true;
}

export async function getMindmap(mapId = 'main') {
  if (!ready) return null;
  const ref = roomDoc('mindmaps', mapId);
  const snap = await firebase.storeMod.getDoc(ref);
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function saveMindmap(map) {
  if (!ready) return false;
  const ref = roomDoc('mindmaps', map.id || 'main');
  const { id, ...payload } = map;
  await firebase.storeMod.setDoc(ref, payload, { merge: true });
  return true;
}

export async function getTimeline(timelineId = 'main') {
  if (!ready) return null;
  const ref = roomDoc('timelines', timelineId);
  const snap = await firebase.storeMod.getDoc(ref);
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function saveTimeline(timeline) {
  if (!ready) return false;
  const ref = roomDoc('timelines', timeline.id || 'main');
  const { id, ...payload } = timeline;
  await firebase.storeMod.setDoc(ref, payload, { merge: true });
  return true;
}

export async function getZoomPoll(pollId = 'main') {
  if (!ready) return null;
  const ref = roomDoc('zoomPolls', pollId);
  const snap = await firebase.storeMod.getDoc(ref);
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function saveZoomPoll(poll) {
  if (!ready) return false;
  const ref = roomDoc('zoomPolls', poll.id || 'main');
  const { id, ...payload } = poll;
  await firebase.storeMod.setDoc(ref, payload, { merge: true });
  return true;
}

export function cloudEnabled() { return ready; }

export function getContentIdentity() {
  return ready && auth.currentUser ? { uid: auth.currentUser.uid, anonymous: auth.currentUser.isAnonymous } : null;
}

export function listenContentCollection(name, onData, onError) {
  if (!ready) return () => {};
  return firebase.storeMod.onSnapshot(roomCollection(name), snap => {
    onData(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
  }, onError);
}

export async function seedContentTypes(items) {
  const uid = requireContentIdentity();
  const store = firebase.storeMod;
  for (const item of items) {
    const ref = roomDoc('contentTypes', item.id);
    await store.runTransaction(db, async transaction => {
      const snap = await transaction.get(ref);
      if (!snap.exists()) transaction.set(ref, {
        title: item.title, description: item.description, category: item.category,
        formats: item.formats, priority: item.priority, example: item.example || '',
        createdBy: uid, authorName: 'HarmoQ広報', createdAt: store.serverTimestamp(),
        updatedAt: store.serverTimestamp(), deletedAt: null
      });
    });
  }
}

export async function voteContentType(contentTypeId, desiredVote) {
  const uid = requireContentIdentity(), store = firebase.storeMod;
  const ref = roomDoc('contentVotes', `${contentTypeId}_${uid}`);
  await store.runTransaction(db, async transaction => {
    const snap = await transaction.get(ref);
    if (snap.exists() && voteAction(snap.data().vote, desiredVote) === 'remove') transaction.delete(ref);
    else if (snap.exists()) transaction.update(ref, { vote: desiredVote, updatedAt: store.serverTimestamp() });
    else transaction.set(ref, { contentTypeId, userId: uid, vote: desiredVote, createdAt: store.serverTimestamp(), updatedAt: store.serverTimestamp() });
  });
}

export async function addContentComment(contentTypeId, body, nickname) {
  const uid = requireContentIdentity();
  const store = firebase.storeMod;
  await store.addDoc(roomCollection('contentComments'), {
    contentTypeId, userId: uid, authorName: nickname, body,
    createdAt: store.serverTimestamp(), updatedAt: store.serverTimestamp(), deletedAt: null
  });
}

export async function editContentComment(id, body) {
  requireContentIdentity();
  await firebase.storeMod.updateDoc(roomDoc('contentComments', id), { body, updatedAt: firebase.storeMod.serverTimestamp() });
}

export async function removeContentComment(id) {
  requireContentIdentity();
  await firebase.storeMod.updateDoc(roomDoc('contentComments', id), { deletedAt: firebase.storeMod.serverTimestamp(), updatedAt: firebase.storeMod.serverTimestamp() });
}

export async function addContentProposal(values, authorName) {
  const uid = requireContentIdentity();
  const store = firebase.storeMod;
  await store.addDoc(roomCollection('contentTypes'), {
    ...values, category: 'community', priority: '提案', createdBy: uid,
    authorName, createdAt: store.serverTimestamp(),
    updatedAt: store.serverTimestamp(), deletedAt: null
  });
}

export async function editContentType(id, values) {
  requireContentIdentity();
  await firebase.storeMod.updateDoc(roomDoc('contentTypes', id), { ...values, updatedAt: firebase.storeMod.serverTimestamp() });
}

export async function archiveContentType(id) {
  requireContentIdentity();
  await firebase.storeMod.updateDoc(roomDoc('contentTypes', id), { deletedAt: firebase.storeMod.serverTimestamp(), updatedAt: firebase.storeMod.serverTimestamp() });
}

function requireContentIdentity() {
  if (!ready || !auth.currentUser) throw new Error('Firebaseに接続できません。');
  return auth.currentUser.uid;
}
