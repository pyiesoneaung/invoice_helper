# AI Invoice Helper (POC)

Mobile-first web app: scan invoice with phone camera, client-side Tesseract.js OCR,
check/edit fields, approve queue, inventory low-stock alerts, dashboard,
QuickBooks Bills CSV export, Burmese/English toggle. Data in browser localStorage.

Limits: printed English OCR best; no real QuickBooks/payment connection (CSV only).

Deploy: static site on Vercel (index.html + app.js + style.css + vercel.json), no build step, no API keys.
