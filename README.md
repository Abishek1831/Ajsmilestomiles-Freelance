# AJ Smiles For Miles

Static storefront and admin dashboard.

## Project structure
- `index.html`, `css/`, `js/` — storefront
- `admin/` — admin dashboard
- `assets/` — logos, banners, product images, posters and store photos

## Connected services
- Firebase project: `ajsmiles-c4cde`
- Firestore and Firebase Authentication are used by the storefront/admin code.
- Cloudinary is used for product image uploads from the admin dashboard.
- EmailJS is configured for shipped-order emails.

The Firebase web configuration, EmailJS public key, and Cloudinary unsigned upload preset are browser-side values. They are not private credentials, but the Firebase security rules, Authentication access, and Cloudinary upload preset restrictions must be configured securely in their respective dashboards. Never add service-account JSON files, private keys, passwords, or `.env` secrets to this repository.

## Run locally
From this folder, run:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

For Firebase-backed features, host the site on an allowed domain and verify the Firebase Authentication and Firestore configuration in the Firebase Console. This ZIP does not include Firestore security rules or Firebase deployment configuration.

## Before deploying
- Verify Firestore rules and admin role checks in the Firebase Console.
- Restrict the Cloudinary unsigned upload preset as much as possible.
- Confirm the EmailJS template and service are configured.
- Test admin sign-in, product updates, checkout/order flow and email notifications.
