/* admin Firebase layer — Firestore, Auth, Cloudinary uploads.
   Reuses the project configured in js/firebase-config.js. The SDK is loaded from Google's CDN on demand. */
(function(){
  "use strict";
  var cfg = window.AJ_FIREBASE_CONFIG, base = window.AJ_FIREBASE_SDK, cl = window.AJ_CLOUDINARY;
  var M = null, db = null, auth = null;

  var ready = Promise.all([import(base + "firebase-app.js"), import(base + "firebase-firestore.js"), import(base + "firebase-auth.js")]).then(function(m){
    var app = m[0].initializeApp(cfg);
    M = { fs: m[1], au: m[2] };
    db = m[1].getFirestore(app);
    auth = m[2].getAuth(app);
    return true;
  });

  function conv(d){
    var raw = d.data({ serverTimestamps: "estimate" }), out = { id: d.id };
    Object.keys(raw).forEach(function(k){ var v = raw[k]; out[k] = (v && typeof v.toDate === "function") ? v.toDate().toISOString() : v; });
    return out;
  }
  function clean(obj){
    var o = JSON.parse(JSON.stringify(obj || {}));
    delete o.id; delete o.createdAt; delete o.updatedAt;
    return o;
  }
  function q(name, opts){
    var fs = M.fs, parts = [fs.collection(db, name)];
    if(opts && opts.orderBy) parts.push(fs.orderBy(opts.orderBy[0], opts.orderBy[1] || "asc"));
    if(opts && opts.limit) parts.push(fs.limit(opts.limit));
    return parts.length > 1 ? fs.query.apply(null, parts) : parts[0];
  }

  function col(name){
    return {
      list: function(opts){ return ready.then(function(){ return M.fs.getDocs(q(name, opts)); }).then(function(s){ return s.docs.map(conv); }); },
      get: function(id){ return ready.then(function(){ return M.fs.getDoc(M.fs.doc(db, name, id)); }).then(function(s){ return s.exists() ? conv(s) : null; }); },
      add: function(obj){
        return ready.then(function(){
          var data = clean(obj); data.createdAt = M.fs.serverTimestamp(); data.updatedAt = M.fs.serverTimestamp();
          if(obj && obj.id) return M.fs.setDoc(M.fs.doc(db, name, obj.id), data).then(function(){ return obj.id; });
          return M.fs.addDoc(M.fs.collection(db, name), data).then(function(ref){ return ref.id; });
        });
      },
      update: function(id, patch){
        return ready.then(function(){
          var data = clean(patch); data.updatedAt = M.fs.serverTimestamp();
          return M.fs.updateDoc(M.fs.doc(db, name, id), data);
        });
      },
      remove: function(id){ return ready.then(function(){ return M.fs.deleteDoc(M.fs.doc(db, name, id)); }); },
      /* real-time listener; returns an unsubscribe function */
      watch: function(cb, errCb, opts){
        var unsub = null, dead = false;
        ready.then(function(){
          if(dead) return;
          unsub = M.fs.onSnapshot(q(name, opts), function(s){ cb(s.docs.map(conv)); }, function(e){ if(errCb) errCb(e); else console.warn(name, e); });
        }, function(e){ if(errCb) errCb(e); });
        return function(){ dead = true; if(unsub) unsub(); };
      }
    };
  }

  /* ---- orders ---- */
  var ORDER_FLOW_NO_STOCK = ["Pending", "Cancelled"];   // statuses where stock is NOT held

  /* Public tracking record (status only — no personal data) that customers read on the Track Order page. */
  function statusRecord(o, change){
    var rec = { status: o.status || "Pending", paymentStatus: o.paymentStatus || "Pending", total: Number(o.total) || 0, updatedAt: M.fs.serverTimestamp() };
    if(o.createdAt) rec.createdAt = o.createdAt;
    return Object.assign(rec, change);
  }

  /* Changes an order's status and keeps product stock correct, atomically (Firestore transaction):
     - stock is deducted exactly once, the first time the order leaves Pending/Cancelled
     - stock is returned exactly once if a deducted order is cancelled / moved back to Pending
     - the order's `stockDeducted` flag makes the whole thing idempotent, so repeated clicks or retries can't double-deduct */
  function setOrderStatus(orderId, next, by){
    return ready.then(function(){
      var fs = M.fs;
      return fs.runTransaction(db, function(tx){
        var oref = fs.doc(db, "orders", orderId);
        return tx.get(oref).then(function(osnap){
          if(!osnap.exists()) throw new Error("This order no longer exists.");
          var o = osnap.data(), had = !!o.stockDeducted, want = ORDER_FLOW_NO_STOCK.indexOf(next) === -1;
          var need = {};
          (o.items || []).forEach(function(i){ if(i.productId) need[i.productId] = (need[i.productId] || 0) + (Number(i.qty) || 0); });
          var ids = Object.keys(need);
          var reads = (want !== had) ? ids.map(function(id){ return tx.get(fs.doc(db, "products", id)); }) : [];
          return Promise.all(reads).then(function(psnaps){
            var warnings = [];
            if(want !== had){
              psnaps.forEach(function(ps, idx){
                var id = ids[idx];
                if(!ps.exists()){ warnings.push("A product in this order has been deleted, so its stock could not be adjusted."); return; }
                var p = ps.data(), cur = Number(p.stock) || 0;
                if(want){
                  if(cur < need[id]) throw new Error('Not enough stock for "' + (p.name || id) + '" — ' + cur + " in stock, " + need[id] + " ordered.");
                  tx.update(ps.ref, { stock: cur - need[id], updatedAt: fs.serverTimestamp() });
                } else {
                  tx.update(ps.ref, { stock: cur + need[id], updatedAt: fs.serverTimestamp() });
                }
              });
            }
            var history = (o.history || []).concat([{ kind: "order", value: next, at: new Date().toISOString(), by: by || "admin" }]);
            tx.update(oref, { status: next, stockDeducted: want, history: history, updatedAt: fs.serverTimestamp() });
            tx.set(fs.doc(db, "orderStatus", orderId), statusRecord(o, { status: next }), { merge: true });
            return { deducted: want && !had, restored: !want && had, warnings: warnings };
          });
        });
      });
    });
  }

  function setPaymentStatus(orderId, next, by){
    return ready.then(function(){
      var fs = M.fs, oref = fs.doc(db, "orders", orderId);
      return fs.runTransaction(db, function(tx){
        return tx.get(oref).then(function(s){
          if(!s.exists()) throw new Error("This order no longer exists.");
          var history = (s.data().history || []).concat([{ kind: "payment", value: next, at: new Date().toISOString(), by: by || "admin" }]);
          tx.update(oref, { paymentStatus: next, history: history, updatedAt: fs.serverTimestamp() });
          tx.set(fs.doc(db, "orderStatus", orderId), statusRecord(s.data(), { paymentStatus: next }), { merge: true });
        });
      });
    });
  }

  /* ---- images (Cloudinary, unsigned preset) ---- */
  function uploadImage(file, onProgress){
    return new Promise(function(resolve, reject){
      if(!/^image\//.test(file.type)) return reject(new Error("Only image files can be uploaded."));
      if(file.size > 12 * 1024 * 1024) return reject(new Error("Image is larger than 12 MB."));
      var fd = new FormData(), xhr = new XMLHttpRequest();
      fd.append("file", file);
      fd.append("upload_preset", cl.uploadPreset);
      xhr.open("POST", "https://api.cloudinary.com/v1_1/" + cl.cloudName + "/image/upload");
      xhr.upload.onprogress = function(e){ if(e.lengthComputable && onProgress) onProgress(Math.round(e.loaded / e.total * 100)); };
      xhr.onload = function(){
        var r = {}; try { r = JSON.parse(xhr.responseText); } catch(e){}
        if(xhr.status >= 200 && xhr.status < 300 && r.secure_url) resolve({ url: r.secure_url, publicId: r.public_id, width: r.width, height: r.height, bytes: r.bytes, format: r.format });
        else reject(new Error("Cloudinary: " + ((r.error && r.error.message) || ("upload failed (" + xhr.status + ")"))));
      };
      xhr.onerror = function(){ reject(new Error("Network error while uploading the image.")); };
      xhr.send(fd);
    });
  }

  /* ---- auth + role check ---- */
  function checkAdmin(uid){
    return ready.then(function(){ return M.fs.getDoc(M.fs.doc(db, "admins", uid)); })
      .then(function(s){
        var role = s.exists() ? s.data().role : undefined;
        return { ok: s.exists() && role === "admin", exists: s.exists(), role: role };
      });
  }

  window.FB = {
    ready: ready, col: col, uploadImage: uploadImage, checkAdmin: checkAdmin,
    setOrderStatus: setOrderStatus, setPaymentStatus: setPaymentStatus,
    signIn: function(email, pw){ return ready.then(function(){ return M.au.signInWithEmailAndPassword(auth, email, pw); }); },
    signOut: function(){ return ready.then(function(){ return M.au.signOut(auth); }); },
    onAuth: function(cb){ ready.then(function(){ M.au.onAuthStateChanged(auth, cb); }, function(e){ console.error(e); cb(null, e); }); }
  };
})();
