/* Firebase web-app config + Cloudinary settings, shared by the storefront and /admin.
   These values are public by design (they only identify the project) — what actually
   protects the data are the Firestore rules in firestore.rules. */
window.AJ_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBqQNdXM-J_t6pHPjz-FBuOsG6gf_bK4x0",
  authDomain: "ajsmiles-c4cde.firebaseapp.com",
  projectId: "ajsmiles-c4cde",
  storageBucket: "ajsmiles-c4cde.firebasestorage.app",
  messagingSenderId: "528763434955",
  appId: "1:528763434955:web:02864c1b741b1afd6b284e"
};
window.AJ_FIREBASE_SDK = "https://www.gstatic.com/firebasejs/10.12.2/";

/* Product photos are uploaded straight from the admin page to Cloudinary using an
   UNSIGNED upload preset (must be set to "Unsigned" in the Cloudinary dashboard). */
window.AJ_CLOUDINARY = { cloudName: "vwvu9zxz", uploadPreset: "ajsmiles" };
