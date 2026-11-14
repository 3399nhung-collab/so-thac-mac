// Kết nối kho đồng bộ Firebase (chỉ chạy khi firebase-config.js đã được điền).
const V = "10.12.2";
const base = `https://www.gstatic.com/firebasejs/${V}/`;

export async function startCloud(config, { onUser, onNotes, onError }) {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(base + "firebase-app.js"),
    import(base + "firebase-auth.js"),
    import(base + "firebase-firestore.js"),
  ]);
  const app = initializeApp(config);
  const auth = A.getAuth(app);
  let db;
  try {
    db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  } catch { db = F.getFirestore(app); }

  let unsub = null, uid = null;
  A.getRedirectResult(auth).catch(() => {});
  A.onAuthStateChanged(auth, user => {
    unsub?.(); unsub = null; uid = user?.uid || null;
    onUser(user ? { name: user.displayName || "", email: user.email || "" } : null);
    if (!user) return;
    const col = F.collection(db, "users", user.uid, "notes");
    unsub = F.onSnapshot(col, { includeMetadataChanges: true }, snap => {
      onNotes(snap.docs.map(d => ({ ...d.data(), id: d.id })), { fromCache: snap.metadata.fromCache });
    }, err => onError(err));
  });

  return {
    async signIn() {
      const p = new A.GoogleAuthProvider();
      p.setCustomParameters({ prompt: "select_account" });
      try { await A.signInWithPopup(auth, p); }
      catch (e) {
        if (e?.code === "auth/popup-blocked" || e?.code === "auth/operation-not-supported-in-this-environment") await A.signInWithRedirect(auth, p);
        else if (e?.code !== "auth/popup-closed-by-user" && e?.code !== "auth/cancelled-popup-request") throw e;
      }
    },
    signOut: () => A.signOut(auth),
    signedIn: () => !!uid,
    async put(n) { const { id, ...body } = n; await F.setDoc(F.doc(db, "users", uid, "notes", id), body); },
    async del(id) { await F.deleteDoc(F.doc(db, "users", uid, "notes", id)); },
  };
}
