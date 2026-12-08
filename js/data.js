/* =========================================================
   AJ SMILES FOR MILES · product & category data
   categories, occasions and static content (products come from Firebase).
   ========================================================= */

const CATEGORIES = [
  { id: "classic",   name: "Classic Frames",     icon: "image",    tag: "Classic Frames",     image: "https://zoomin-new.s3.amazonaws.com/web-resources/category-banner/photo-frames/frame-size-guide/classic-frames-on-desk.webp",   blurb: "Timeless single-photo frames in wood, matte black and gold." },
  { id: "collage",   name: "Collage Frames",     icon: "sparkles", tag: "Collage Frames",     image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSeopHYhdhuWJTUIyrFWmSn9E_jA7TFUYF6nkLrwFjdjA&s=10",   blurb: "Many memories, one wall — grid, polaroid and story collages." },
  { id: "wedding",   name: "Wedding & Couple",   icon: "heart",    tag: "Wedding & Couple",   image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQmNgtaD8HW12E-bhRFiJdP7CVFEA_pAixYsOfPzJtZTIfnLxTy8YXlKtA&s=10",   blurb: "Names, dates and your favourite shot, made for the two of you." },
  { id: "family",    name: "Family & Memorial",  icon: "teddy",    tag: "Family & Memorial",  image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQFIjMdgLVOUA4buWX9x6L0lzTlAPo99pzYukM2fNOc_w&s=10",    blurb: "Baby milestones, grandparents and tribute frames made with care." }
  
];

const OCCASIONS = [
  { id: "birthday",     name: "Birthday",         icon: "cake",     blurb: "Collage and photo frames for birthday celebrations", subtitle: "Make their day special" },
  { id: "anniversary",  name: "Anniversary",      icon: "heart",    blurb: "Keepsake frames and collages for your special milestones", subtitle: "Celebrate togetherness" },
  { id: "wedding",      name: "Wedding",          icon: "gift",     blurb: "Personalised frames and return gifts for the newlyweds", subtitle: "Wishes for the new couple" },
  { id: "housewarming", name: "Housewarming",     icon: "home",     blurb: "Frames to bring warmth to a new home", subtitle: "New beginnings" },
  { id: "babyshower",   name: "Baby Shower",      icon: "teddy",    blurb: "Soft keepsake frames to welcome the little one", subtitle: "Precious new arrivals" },
  { id: "corporate",    name: "Corporate & Return Gifts", icon: "sparkles", blurb: "Award frames and bulk return gifts for teams and events", subtitle: "Gifts in bulk" },
];

/* Curated Budget & Price Tiers for Gift Shoppers */
const PRICE_TIERS = [
  { id: "u499",  label: "Under Rs 499",   max: 499,  min: 0,    blurb: "Everyday single-photo frames", highlight: "Under Rs 499" },
  { id: "u699",  label: "Under Rs 699",   max: 699,  min: 0,    blurb: "Popular wedding & collage frames", highlight: "Under Rs 699" },
  { id: "u899",  label: "Under Rs 899",   max: 899,  min: 0,    blurb: "Premium collage & memorial frames", highlight: "Under Rs 899" },
  { id: "u1499", label: "Under Rs 1,499", max: 1499, min: 0,    blurb: "Return-gift sets & corporate frames", highlight: "Under Rs 1,499" },
  { id: "prem",  label: "Rs 1,000 & Above", min: 1000, max: 99999, blurb: "Bulk sets & large statement frames", highlight: "Premium Frames" },
];

/* Tiered Volume / Bulk Discount Engine */
const BULK_DISCOUNT_TIERS = [
  { minQty: 25,  discountPercent: 0,  label: "Special Bulk Gift Packaging Included" },
  { minQty: 50,  discountPercent: 5,  label: "5% Bulk Discount Applied" },
  { minQty: 100, discountPercent: 10, label: "10% Super Bulk Discount Applied" },
  { minQty: 250, discountPercent: 15, label: "15% Mega Event Discount + Dedicated Curation" },
];

/* Popular search recommendation tags */
const POPULAR_SEARCH_TAGS = [
  "Wedding Frame",
  "Collage Frame",
  "Baby Frame",
  "Return Gift",
  "Corporate Frame",
  "Memorial Frame",
  "Couple Frame",
  "Under Rs 699",
];

/* =========================================================
   PRODUCTS — loaded live from Firebase (Firestore "products" collection).
   Add / edit / delete products from the admin panel (/admin) and they
   appear here automatically — see js/cloud.js. Starts empty on purpose.
   ========================================================= */
let PRODUCTS = [];

const PRODUCT_ICON_OPTIONS = ["image","flower","sparkles","mail","basketIco","cake","boxIco","heart","shield","gift"];
const PRODUCT_TINT_OPTIONS = ["gold","maroon","rose","wood","green","jute","blush"];

/* =========================================================
   CUSTOMER REVIEWS / TESTIMONIALS
   ========================================================= */
const DEFAULT_CUSTOMER_REVIEWS = [
  { id: "rev1", name: "Priya Raman", location: "Chennai · Wedding Couple Memory Frame", stars: 5, title: "Better than the photo I sent!",
    comment: "They cleaned up the background, added our names in gold and kept us updated on WhatsApp. My in-laws loved it. Packaging was very safe too.", verified: true, date: "September 2026" },
  { id: "rev2", name: "Karthik S.", location: "Bengaluru · 9-Photo Memory Collage Frame", stars: 5, title: "Perfect anniversary gift",
    comment: "Ordered for our 5th anniversary. The layout was lovely and the colours matched across all nine photos. Delivered right on time.", verified: true, date: "September 2026" },
  { id: "rev3", name: "Divya Menon", location: "Kochi · Baby Milestone Keepsake Frame", stars: 5, title: "Soft, pretty and well packed",
    comment: "Our baby's name looks beautiful on the mount. Delivered in six days, wrapped like a proper gift. Grandparents were thrilled.", verified: true, date: "August 2026" },
  { id: "rev4", name: "Rohit Agarwal", location: "Pune · Corporate Appreciation Frame", stars: 5, title: "Same quality on all 30 pieces",
    comment: "We ordered 30 award frames for our annual day. Every piece looked identical and the team helped with the certificate design. Will reorder.", verified: true, date: "August 2026" },
  { id: "rev5", name: "Sana Sheikh", location: "Hyderabad · Mini Return Gift Frame (Set)", stars: 5, title: "Guests kept asking where we got them",
    comment: "The mini return gift frames were a hit at our wedding. Neatly packed and every frame arrived intact. Please plan lead time for big sets.", verified: true, date: "July 2026" }
];

/* =========================================================
   CONSUMER POLICIES (Dedicated Policy Pages)
   ========================================================= */
const DEFAULT_POLICIES = {
  terms: {
    id: "terms",
    title: "Terms & Conditions",
    subtitle: "Important guidelines governing your orders and use of the AJ Smiles For Miles website.",
    lastUpdated: "Updated October 2026",
    content: `Welcome to AJ Smiles For Miles. By browsing or purchasing from our online storefront, you agree to comply with and be bound by the following terms and conditions of use.

### 1. Custom-Made Frames & Photo Quality
Every frame is made to order from the photos and details you provide. Print quality depends on the quality of the photo you supply — we will let you know if an image is too small or blurry to print well and suggest alternatives. Frames are hand-finished, so slight variations in finish are normal and are not considered defects.

### 2. Pricing & Orders
All prices are listed in Indian Rupees (INR). We reserve the right to revise catalog pricing, run seasonal offers, or update product availability without prior notice. A minimum order value of Rs 199 applies to all orders. An order is confirmed once payment has been processed or verified by our team.

### 3. Personalisation & Lead Time
Many of our products can be personalised with names, photos or messages. Please check all names, dates and spellings carefully when you place your order, as frames cannot be changed once production has begun. Please allow extra time for made-to-order pieces, especially around festive and wedding seasons, and for bulk, corporate and return-gift orders.

### 4. Intellectual Property
All brand logos, product photography, copy, illustrations and digital media displayed on this website are the property of AJ Smiles For Miles. Unauthorized commercial reproduction, modification, or distribution is strictly prohibited.

### 5. Governing Law
Any dispute arising in connection with your purchase or use of our services shall be subject to the jurisdiction of the competent courts in India.`
  },
  privacy: {
    id: "privacy",
    title: "Privacy Policy",
    subtitle: "How we protect, manage and respect your personal information.",
    lastUpdated: "Updated October 2026",
    content: `At AJ Smiles For Miles, we value the trust you place in us when sharing your details and personalisation requests.

### 1. Information We Collect
When you browse or place an order on our platform, we collect the details needed to process it — your name, delivery address, pincode, contact number, and any personalisation notes (such as names, dates or messages you'd like on your gift).

### 2. How Your Information is Used
We use your information only to:
- Process, personalise, package and dispatch your order accurately.
- Share order and delivery updates with you.
- Respond to your questions and support requests.

### 3. Payment Security
Online payments are processed through encrypted, bank-grade payment gateways. AJ Smiles For Miles never stores or has access to your card, CVV or net-banking credentials.

### 4. No Third-Party Selling
We do not sell, rent or trade your personal information to third-party marketing agencies.

### 5. Your Rights
You may request an update or deletion of your saved order or contact details at any time by messaging us on WhatsApp at +91 75989 42203.`
  },
  shipping: {
    id: "shipping",
    title: "Delivery & Dispatch Timeline",
    subtitle: "Pan-India delivery estimates and dispatch schedules.",
    lastUpdated: "Updated October 2026",
    content: `Every frame is made to order, so dispatch happens once your order is confirmed (usually 2–3 working days). We deliver across India and worldwide. Bulk and corporate orders may take a little longer — we'll keep you informed of the expected timeline when your order is confirmed.

### Delivery & Dispatch Timeline

- **Metro cities**: Orders are generally delivered within 2–4 days after dispatch.
- **Rest of India**: Orders are generally delivered within 4–7 days after dispatch, depending on the destination and courier service.

### Minimum Order

A minimum order value of Rs 199 applies at checkout.

### Shipping

We currently offer free prepaid shipping on all orders that meet the minimum order value — no separate shipping charge is added.`
  }
};

/* =========================================================
   HELP CENTRE & FAQS DEFAULTS
   ========================================================= */
const DEFAULT_HELP_TOPICS = [
  { id: "topic_1", icon: "package", image: "", key: "track", title: "Track my order", copy: "Find delivery updates and order status." },
  { id: "topic_2", icon: "truck", image: "", key: "delivery", title: "Delivery & Dispatch", copy: "Information about dispatch times and delivery timelines." },
  { id: "topic_3", icon: "checkCircle", image: "", key: "payments", title: "Payments and checkout", copy: "Learn about payment, checkout and order confirmation." },
  { id: "topic_4", icon: "edit", image: "", key: "customisation", title: "Customisation", copy: "Understand how to share photos and add names or dates to your frames." }
];

const DEFAULT_FAQ_QUESTIONS = [
  { id: "faq_1", topic: "order", question: "How do I place an order?", answer: "Browse the frames, open a product, choose your size and quantity and select Add to cart. You can then complete checkout from your cart once you reach the minimum order value of Rs 199." },
  { id: "faq_2", topic: "track", question: "How can I track my order?", answer: "Open My orders from the menu to see your order status and delivery progress." },
  { id: "faq_3", topic: "delivery", question: "Delivery & Dispatch Timeline", answer: "Orders are dispatched based on product availability and personalisation. Metro cities are typically delivered within 2–4 days after dispatch, and the rest of India within 4–7 days after dispatch." },
  { id: "faq_4", topic: "payments", question: "Payments and checkout", answer: "Add your items to the bag, continue to checkout, enter your delivery details and confirm your order. If payment does not complete, check your connection and try again before placing another order." },
  { id: "faq_5", topic: "customisation", question: "Can I customise a gift?", answer: "Yes — every frame is personalised. Add your names, dates or instructions as a customisation note, and send your photos on WhatsApp after ordering." },
  { id: "faq_6", topic: "terms", question: "Terms & Conditions", answer: "Orders are accepted subject to product availability, accurate delivery details, a minimum order value of Rs 199, and confirmation by the AJ Smiles For Miles team." },
  { id: "faq_7", topic: "privacy", question: "Privacy Policy", answer: "AJ Smiles For Miles uses the information you provide to process orders, provide support and improve your shopping experience. We do not intentionally request unnecessary sensitive information." },
  { id: "faq_8", topic: "shipping", question: "Shipping", answer: "Orders are carefully packed and shipped across India with free prepaid shipping above the minimum order value. Delivery timelines can vary by destination and are shared with you when your order is confirmed." },
  { id: "faq_10", topic: "delivery", question: "Do you deliver worldwide?", answer: "Yes. We deliver fast across India and worldwide. For international orders, message us on WhatsApp for a shipping quote based on destination and weight." },
  { id: "faq_9", topic: "contact", question: "How do I contact AJ Smiles For Miles?", answer: "For order-specific help, message our team directly on WhatsApp at +91 75989 42203 using the button below." }
];

const DEFAULT_HELP_PAGE = {
  eyebrow: "AJ SMILES SUPPORT",
  heading: "How can we help?",
  subheading: "Find quick answers about your orders, payments, delivery timelines and custom gifts.",
  topics: DEFAULT_HELP_TOPICS,
  questionsTitle: "Popular questions",
  questionsSubtitle: "Quick answers for common questions.",
  questions: DEFAULT_FAQ_QUESTIONS,
  contactTitle: "Still need help?",
  contactSubtitle: "Our team can help with your order or event requirements.",
  contactBtnText: "Chat with us"
};
