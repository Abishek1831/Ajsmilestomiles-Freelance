/* =========================================================
   AJ SMILES FOR MILES — shared config
   Loaded on the storefront (index.html) before icons.js / data.js / app.js.

   This is a frontend-only demo build: there is no backend, database or
   admin panel wired up. Everything below is plain, editable JavaScript —
   change a value here and the whole site picks it up.
   ========================================================= */

/* Analytics identifiers are left as placeholders. Replace with the
   client's own GA4 / Clarity project IDs when they're ready to track. */
const AJ_GA4_MEASUREMENT_ID = "G-XXXXXXXXXX";
const AJ_CLARITY_PROJECT_ID = "CLARITY_PROJECT_ID";
/* Set these only once the real production domain and Search Console code exist. */
const AJ_PRODUCTION_DOMAIN = "https://www.ajsmilesformiles.example";
const AJ_GOOGLE_VERIFICATION_CODE = "";

/* ---------- default shop contact details ---------- */
const SHOP_WHATSAPP_DEFAULT = "917598942203";   // +91 75989 42203
const SHOP_PHONE_DEFAULT     = "919629242505";  // +91 96292 42505 (second call-only line)
const SHOP_INSTAGRAM_DEFAULT = "https://www.instagram.com/aj_smiles_for_miles/";
const SHOP_FACEBOOK_DEFAULT  = "https://www.facebook.com/search/top?q=Aj%20smiles%20for%20miles";
const SHOP_EMAIL_DEFAULT     = "ajsmilesformiles2019@gmail.com";

/* ---------- store address & map ---------- */
const SHOP_ADDRESS_DEFAULT = "Shop No 4, First Floor, Dr. Senthil Complex, Palakkad - Coimbatore Rd, Kuniyamuthur, Near Sri Krishna Arts & Science College, Coimbatore, Tamil Nadu 641008";
const SHOP_MAP_URL_DEFAULT = "https://maps.app.goo.gl/z7hWVW3mBGvibTJG8";

/* ---------- minimum order value ----------
   Shown as a site-wide info badge and enforced at cart / checkout.
   Change this single number to update the minimum order everywhere. */
const MIN_ORDER_AMOUNT_DEFAULT = 199;

/* ---------- Online payment ----------
   No live payment gateway is wired up in this demo build (per the brief:
   frontend-only, no real payment gateway). Checkout offers Cash on Delivery
   plus a simulated "Online Payment" success flow. Leave this blank. */
const RAZORPAY_KEY_ID = "";

/* ---------- Email receipts (optional, free via emailjs.com) ----------
   Sign up at emailjs.com, create a service + template, then paste your
   3 keys below to send real order-confirmation emails. Leave blank to
   simulate only (the default for this demo). */
const EMAILJS_PUBLIC_KEY  = "";
const EMAILJS_SERVICE_ID  = "";
const EMAILJS_TEMPLATE_ID = "";
const EMAILJS_CONFIRM_TEMPLATE_ID = "";

const DEFAULT_PRODUCT_ASSURANCES = [
  { id: "delivery", icon: "truck", title: "Delivery & Dispatch Timeline", subtitle: "Carefully packed and dispatched within 1-2 business days" },
  { id: "packaging", icon: "shield", title: "Safe, Gift-Ready Packaging", subtitle: "Every frame arrives wrapped and protected" }
];

/* ---------- Store photos (shown on the homepage & About page, next to "Visit Our Store") ----------
   Add/replace entries here — each "image" is a path to a web-sized photo (~1200px, under 200KB) in assets/store/. Keep at least 4 entries;
   the gallery grid lays itself out automatically. */
const DEFAULT_STORE_GALLERY = [
  { id: "store_1", image: "assets/store/store-1.jpg", alt: "AJ Smiles For Miles — our store" },
  { id: "store_2", image: "assets/store/store-2.jpg", alt: "AJ Smiles For Miles — our store" },
  { id: "store_3", image: "assets/store/store-3.jpg", alt: "AJ Smiles For Miles — our store" },
  { id: "store_4", image: "assets/store/store-4.jpg", alt: "AJ Smiles For Miles — our store" }
];

/* ---------- Hero Banner Carousel Defaults ---------- */
const DEFAULT_HERO_BANNERS = [
  // Poster slides: the artwork already carries its own text, so it is shown whole (no overlay text)
  { id: "poster_1", title: "AJ Smiles For Miles — photo frames in just one hour, starting from Rs 150", image: "assets/posters/poster-1.jpg", poster: true, buttonText: "", buttonLink: "#/shop", category: "", order: 1, isActive: true },
  { id: "poster_2", title: "Missing someone in your family photo? Don't worry, we'll add them", image: "assets/posters/poster-2.jpg", poster: true, buttonText: "", buttonLink: "#/shop", category: "", order: 2, isActive: true },
  { id: "poster_3", title: "What if your ideas could become breathtaking works of art?", image: "assets/posters/poster-3.jpg", poster: true, buttonText: "", buttonLink: "#/shop", category: "", order: 3, isActive: true }
];

/* ---------- editable site copy defaults ----------
   Change any value here to update the matching text on the storefront.
   Shared across js/app.js so everything stays in sync. */
const SITE_CONTENT_DEFAULTS = {
  heroBanners: DEFAULT_HERO_BANNERS,
  heroAutoSlideSeconds: 4,
  heroSpotlight: {
    enabled: true,
    eyebrow: "AJ SMILES FOR MILES ❤️",
    heading: "Gifts Made Personal. <em>Memories Made Forever.</em>",
    description: "Personalised Photo Frames | Customised Gifts | Corporate Gifts | Return Gifts",
    primaryBtnText: "SHOP FRAMES",
    primaryBtnLink: "#/shop",
    secondaryBtnText: "WEDDING & COUPLE",
    secondaryBtnLink: "#/shop?category=wedding"
  },
  heroEyebrow: "AJ SMILES FOR MILES ❤️",
  heroHeading: "Gifts Made Personal. <em>Memories Made Forever.</em>",
  heroLead: "Your one-stop custom gifting store. Personalised photo frames, collage frames, wedding and memorial frames, plus corporate and return gifts — designed with you and delivered across India & worldwide.",
  heroCoverImage: "",
  categoryHeading: "Shop by frame style",
  categoryLead: "From a single treasured portrait to a wall of stories.",
  catalogHeading: "Catalog",
  catalogLead: "Custom photo frames for every occasion.",
  bestsellerHeading: "Bestsellers",
  bestsellerLead: "The frames our customers order again and again.",
  handcraftedHeading: "Freshly framed",
  handcraftedLead: "Hand-finished frames, made to order with your photos.",
  checkoutHeading: "Checkout",
  checkoutLead: "Tell us where to send your frames.",
  aboutEyebrow: "OUR STORY",
  aboutHeading: "Frames that hold your smiles",
  aboutIntro: "AJ Smiles For Miles is your one-stop custom gifting store — photo frames, custom gifts, and corporate & return gifts, made personal and delivered across India and worldwide.",
  aboutStoryHeading: "Made for meaningful moments",
  aboutStory: "We turn your favourite photos into frames you can hang, gift and cherish — for weddings, anniversaries, birthdays, new babies and remembrance. We also craft corporate gifts and return gifts in bulk. Message us on WhatsApp and we'll help you pick the perfect frame.",
  aboutPolicies: [
    { title: "Made with love", text: "Every frame is personalised with your photos, names and dates.", icon: "heart" },
    { title: "Fast dispatch", text: "Carefully packed and dispatched quickly across India.", icon: "truck" },
    { title: "Secure payments", text: "A simple, secure checkout for every order.", icon: "shield" },
    { title: "Easy support", text: "Message us on WhatsApp for any gifting question.", icon: "star" },
  ],
  footerAbout: "Your one-stop custom gifting store — personalised photo frames, custom gifts, and corporate & return gifts. Fast delivery across India & worldwide.",
  marqueeMessages: [
    "🖼️ Custom Photo Frames, Made For Your Memories",
    "🚚 Fast Delivery Across India & Worldwide",
    "🎁 Corporate & Return Gifts In Bulk",
    "💬 Chat With Us On WhatsApp For Any Gifting Help",
    "⭐ Your One-Stop Custom Gifting Store",
  ],
  budgetHeading: "Gifts for every budget",
  budgetLead: "Shopping to a budget? Explore frames grouped by price.",
  budgetTiers: [
    { id: "u499",  label: "Under ₹499",   max: 499,  min: 0,    blurb: "Everyday single-photo frames", highlight: "Under ₹499" },
    { id: "u699",  label: "Under ₹699",   max: 699,  min: 0,    blurb: "Popular wedding & collage frames", highlight: "Under ₹699" },
    { id: "u899",  label: "Under ₹899",   max: 899,  min: 0,    blurb: "Premium collage & memorial frames", highlight: "Under ₹899" },
    { id: "u1499", label: "Under ₹1,499", max: 1499, min: 0,    blurb: "Return-gift sets & corporate frames", highlight: "Under ₹1,499" },
    { id: "prem",  label: "₹1,000 & Above", min: 1000, max: 99999, blurb: "Bulk sets & statement frames", highlight: "Premium Frames" },
  ],
  reviewsEyebrow: "LOVED BY OUR CUSTOMERS",
  reviewsHeading: "Smiles delivered, miles away",
  reviewsLead: "Real celebrations, cherished photos & honest words from our customers",
  reviewsScore: "4.9 / 5",
  reviewsCountText: "from happy customers across India",
  reviewsBadgeText: "Made With Love",
  customerReviews: (typeof DEFAULT_CUSTOMER_REVIEWS !== "undefined") ? DEFAULT_CUSTOMER_REVIEWS : [],
  policies: (typeof DEFAULT_POLICIES !== "undefined") ? DEFAULT_POLICIES : {},
  trustFeatures: [
    { id: "free_shipping", icon: "trustSameDay", title: "Fast Delivery", subtitle: "Across India & worldwide" },
    { id: "min_order", icon: "gift", title: "Made To Order", subtitle: "Personalised with your photos" },
    { id: "hand_packed", icon: "trustAuthenticQuality", title: "Packed To Arrive Safe", subtitle: "Rigid gift box with foam protection" },
    { id: "support", icon: "trustSupport", title: "Friendly Support", subtitle: "Message us on WhatsApp", showLinks: true },
  ],
  productAssurances: DEFAULT_PRODUCT_ASSURANCES,
  shippingTimelineTitle: "Dispatch: 2–3 days after your order is confirmed",
  shippingTimelineIcon: "truckOutline",
  shippingTimelineBody: "<p><strong>Pan-India Delivery:</strong> Frames are made to order, packed with care and dispatched via trusted courier partners.</p><p><strong>Metro cities:</strong> Delivered within 2–4 business days.</p><p><strong>Rest of India:</strong> Delivered within 4–7 business days.</p><p><strong>Order Updates:</strong> Tracking details are shared as soon as your order is dispatched.</p>",
  hideShippingTimeline: false,
  frequentlyPairedHeading: "Frequently Paired With",
  frequentlyPairedSub: "More frames to go with it",
  hideFrequentlyPaired: false,
  razorpayKeyId: (typeof RAZORPAY_KEY_ID !== "undefined" ? RAZORPAY_KEY_ID : ""),
  whatsappNumber: SHOP_WHATSAPP_DEFAULT,
  phoneNumber: SHOP_PHONE_DEFAULT,
  instagramUrl: SHOP_INSTAGRAM_DEFAULT,
  facebookUrl: SHOP_FACEBOOK_DEFAULT,
  contactEmail: SHOP_EMAIL_DEFAULT,
  storeAddress: SHOP_ADDRESS_DEFAULT,
  mapUrl: SHOP_MAP_URL_DEFAULT,
  storeGallery: DEFAULT_STORE_GALLERY,
  minOrderAmount: MIN_ORDER_AMOUNT_DEFAULT,
  shippingSettings: {
    metro: 0,          // shipping is free everywhere (set these back to amounts to charge again)
    southIndia: 0,
    northIndia: 0,
    enabled: true,
    courier: "Trusted Courier Partner",
    estimatedDelivery: "2-7 Business Days Approx",
    dispatchHub: "Our Fulfillment Center",
    shippingMode: "Standard Courier Delivery"
  }
};

/* =========================================================
   SHIPPING & TRACKING DEFAULTS HELPER FUNCTIONS
   Used by the storefront (js/app.js)
   ========================================================= */
function getEffectiveTrackingDefaults(shippingSettings){
  const cfg = shippingSettings || {};
  let courier = (cfg.courier || "").trim();
  if(!courier){
    courier = "Trusted Courier Partner";
  }
  let estimatedDelivery = (cfg.estimatedDelivery || "").trim();
  if(!estimatedDelivery){
    estimatedDelivery = "2-7 Business Days Approx";
  }
  let dispatchHub = (cfg.dispatchHub || "").trim();
  if(!dispatchHub){
    dispatchHub = "Our Fulfillment Center";
  }
  let shippingMode = (cfg.shippingMode || "").trim();
  if(!shippingMode){
    shippingMode = "Standard Courier Delivery";
  }
  return { courier, estimatedDelivery, dispatchHub, shippingMode };
}

function getOrderTrackingDetails(order, defaultCfg = {}){
  const def = getEffectiveTrackingDefaults(defaultCfg);
  const o = order || {};
  let courier = (o.courier || "").trim() || def.courier;
  let estimatedDelivery = (o.estimatedDelivery || "").trim() || def.estimatedDelivery;
  let dispatchHub = (o.dispatchHub || "").trim() || def.dispatchHub;
  let shippingMode = (o.shippingMode || "").trim() || def.shippingMode;
  return { courier, estimatedDelivery, dispatchHub, shippingMode };
}

