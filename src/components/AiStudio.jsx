// LaunchBuilder v78 — AiStudio.jsx
// A full window for creating with AI: describe it (type or speak), add pictures and documents, then "Create page".
// Opened from: Create new → Create with AI · the AI Consultant's plan · the editor's "Build with AI" button.
import { useEffect, useRef, useState, useMemo } from "react";
import { aiWebsite, aiClone, aiShotClone, capRef, capPages, capPage, capKeep, useKept, exactCopyHtml, relinkPages, capStart, capWait, capResult, capShot, capCompare, capCompareResult, aiRefineClone, aiSection, aiEditPage, callAI, browserAi, serverAiReady, AI_PROVIDERS, pg, aiTts, TTS_VOICES, imgPut, refFetch } from "../lib.js";
import { BRAND } from "../brand.js";
import { WIDGETS_JS } from "./widgets-js.js";
/* the clone's menus, dropdowns, accordions and tabs work in the preview too */
const withWidgets = (h) => { const js = "<script>" + WIDGETS_JS + "</" + "script>"; return /<\/body>/i.test(h) ? h.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => js + "</body>") : h + js; };
import Robot from "./Robot.jsx";

/* v266: prompt library — a short, editable prompt per niche (the system prompt fills in everything else) */
const LP_LIB = [   /* v275: 20 landing prompts — [label, category, title, prompt]; each has its own design style + motion */
  ["Webinar", "Webinars & events", "Free AI webinar — split hero, green", "Landing page for a FREE live webinar \"AI Landing Pages & Funnels — From Click to Customer\" by Ravi Raj (digital business coach) — Sat 21 Dec, 8 PM IST, Zoom, Hindi, 60 min.\nAudience: small business owners, coaches and freelancers in India who want leads without coding.\nSections, in order: 1) slim header with logo + pill button \"Reserve free seat\"; 2) split hero — eyebrow \"LIVE · FREE\", big headline with one highlighted word, one sub-line, 4-cell info strip (DATE · TIME · ZOOM · HINDI), solid button + micro-line \"Seats left: 87\", trainer photo in a tilted rounded frame with a round \"FREE\" sticker; 3) slanted marquee ribbon LEARN ✦ BUILD ✦ LAUNCH ✦ CONVERT; 4) \"In 60 minutes you'll learn\" — 6 numbered cards (01–06); 5) \"Who is this for\" — 4 tick cards; 6) trainer story with 3 stat chips; 7) register card with countdown + form (name, email, WhatsApp); 8) 4 FAQs; 9) sticky bottom button on phones.\nMotion: hero fades up in a stagger, sticker spins slowly, cards rise on scroll, the button gently pulses.\nDesign style: Classic split (webinar). Palette: deep green #0f3d2e, lime #a3e635, mint #ecfdf5, ink #0b1a13. Fonts: Space Grotesk + Inter."],
  ["Masterclass", "Webinars & events", "Instagram masterclass — bold poster", "Landing page for a FREE 90-minute masterclass \"Instagram to Income — Your First 10 Clients\" by Priya Mehta (30,000+ students) — Sunday 11 AM IST, Zoom, Hinglish.\nAudience: women 22–40 — homemakers, students, creators — who want to earn from home.\nSections, in order: 1) top bar with live countdown; 2) poster hero — huge stacked headline \"TURN REELS INTO REVENUE\", date/time printed like a ticket stub with a perforated edge, coach cut-out photo, \"LIVE\" sticker; 3) 3-chip proof strip (30K+ students · 4.9★ · 100% free); 4) 5 module cards, each with a big number and one line; 5) bonus band \"Free reel-script pack for the first 100\"; 6) 3 student results with portrait photos and ₹ earned; 7) register form (name, email, WhatsApp) inside a ticket-shaped card; 8) 3 FAQs; 9) footer.\nMotion: ticket stub slides in from the right, numbers count up, module cards flip-in on scroll.\nDesign style: Event poster & ticket. Palette: royal purple #2e1065, orange #f97316, lavender #c4b5fd, cream #fff7ed. Fonts: Anton + Inter."],
  ["Summit", "Webinars & events", "3-day online summit — dark neon", "Landing page for \"AI Business Summit 2026\" — a 3-day online summit (10–12 Jan, 7–9 PM IST) with 12 speakers, ticket ₹499 (₹1,999 crossed out).\nAudience: founders, marketers and freelancers who want to use AI to grow revenue.\nSections, in order: 1) glass header with \"Get my ticket\"; 2) centred hero — pill \"3 DAYS · 12 SPEAKERS · LIVE\", giant headline with gradient word \"AI\", glowing countdown tiles (days / hours / mins / secs), two buttons; 3) speaker grid of 8 cards with photo, name, role (hover: photo zooms, glow border); 4) agenda in 3 day-tabs with time-slot rows; 5) \"What you get\" bento: recordings, community, templates, certificate; 6) price card with strike price, ticks and a \"Only 200 seats\" bar; 7) 4 FAQs; 8) final CTA band.\nMotion: neon glow breathes behind the headline, countdown ticks every second, speaker cards stagger in, agenda tabs slide.\nDesign style: Dark glass & neon. Palette: night #070712, violet #8b5cf6, cyan #22d3ee, pink #f472b6. Fonts: Sora + Inter."],
  ["Workshop", "Webinars & events", "Offline workshop — ticket & map", "Landing page for a one-day offline workshop \"Grow Your Shop on Google & WhatsApp\" — Sunday 5 Jan, 10 AM–5 PM, Hotel Mountview, Chandigarh. Ticket ₹999, includes lunch + certificate.\nAudience: local shop owners, salons, clinics and coaching centres in Punjab & Himachal.\nSections, in order: 1) header with \"Book ticket\"; 2) hero with venue photo and a ticket card (date, time, venue, price) that has a QR-style corner; 3) \"Your day\" timeline — 6 time slots with icons; 4) \"You'll go home with\" — 4 outcome cards; 5) trainer intro with photo and 3 credentials; 6) photos of past workshops in a 6-photo grid; 7) venue block with Google map embed and directions; 8) booking form (name, phone, business type) + \"Pay on arrival available\"; 9) FAQs; 10) WhatsApp button.\nMotion: timeline draws its line as you scroll, ticket card tilts slightly on hover, photos fade in.\nDesign style: Story zig-zag. Palette: navy #0b1f3a, amber #f59e0b, sky #e0f2fe, white. Fonts: Poppins + Inter."],
  ["Course launch", "Courses & coaching", "Online course — bento sales page", "Sales page for the online course \"Excel to Power BI — Job-Ready in 30 Days\" by Ankit Sharma — ₹2,999 (₹9,999 crossed), 42 lessons, lifetime access, certificate, Hindi + English.\nAudience: graduates and working professionals 21–35 who want a data-analyst job.\nSections, in order: 1) header; 2) hero bento grid — big headline tile, dashboard screenshot tile, \"4,800+ students\" stat tile, rating tile, price tile with button; 3) \"Before vs after\" two-column card; 4) curriculum accordion with 6 modules and lesson counts; 5) projects you'll build — 3 cards with screenshots; 6) instructor card with photo and company logos text row; 7) 6 student reviews in a moving marquee; 8) pricing card with guarantee badge \"7-day refund\"; 9) FAQs; 10) sticky \"Enroll ₹2,999\" bar on phones.\nMotion: bento tiles appear one after another, accordion opens smoothly, review marquee scrolls slowly, price tile glows on hover.\nDesign style: Bento grid. Palette: indigo #312e81, yellow #facc15, soft #eef2ff, ink #111827. Fonts: Plus Jakarta Sans + Inter."],
  ["Coaching call", "Courses & coaching", "Business coach — book a free call", "Landing page for business coach Chirag Chhabra's \"Free 30-min Business Breakthrough Call\".\nAudience: coaches, consultants and service businesses making ₹1–5 lakh/month who feel stuck.\nSections, in order: 1) header with \"Book my call\"; 2) editorial hero — huge serif headline \"Your business has a ceiling. Let's break it.\" with one italic word, coach portrait bleeding off the right edge, one line of proof \"1,200+ business owners coached\"; 3) logos-style row of media mentions (text only); 4) \"3 things we'll do on the call\" — numbered 01/02/03 with thin dividers; 5) a pull-quote testimonial; 6) case studies — 3 cards with before → after numbers; 7) \"Is this for you?\" yes/no two lists; 8) booking form (name, WhatsApp, monthly revenue select, biggest challenge); 9) FAQs; 10) footer.\nMotion: headline words slide up one by one, numbers count up, quote fades in large.\nDesign style: Editorial magazine. Palette: ink #111111, cream #faf6ef, burnt orange #c2410c, sand #e7dcc8. Fonts: Playfair Display + Inter."],
  ["Challenge", "Courses & coaching", "5-day challenge — energetic", "Landing page for a \"5-Day Reels Challenge\" — ₹99 entry, starts Monday, daily live at 8 PM on Zoom, WhatsApp group support.\nAudience: small business owners and creators who are scared of the camera.\nSections, in order: 1) top strip \"Starts in\" countdown; 2) hero with big \"5 DAYS. 5 REELS. ZERO FEAR.\" in chunky type, ₹99 price sticker, button \"Join for ₹99\", phone mock-up with a reel thumbnail; 3) day-by-day plan — 5 cards Day 1…Day 5 with an outcome each; 4) \"What you get\" — 6 icon ticks; 5) host intro with photo; 6) results wall — 6 short testimonials with avatars; 7) price box with \"less than a cup of chai a day\" note and guarantee; 8) FAQs; 9) sticky button.\nMotion: day cards slide in from alternate sides, sticker wobbles, phone mock-up floats.\nDesign style: Bold brutalist. Palette: black #111, hot yellow #fde047, red #ef4444, white. Fonts: Archivo Black + Inter."],
  ["Spiritual", "Courses & coaching", "Numerology / Vastu reading — calm luxury", "Landing page for \"Batra Numerology\" — personal name & date-of-birth reading ₹1,100, plus a free 7-minute video \"Is your name lucky for you?\".\nAudience: people 25–55 facing delays in career, marriage or business who trust numerology and Vastu.\nSections, in order: 1) header with \"Get my reading\"; 2) hero — ivory background, thin gold frame, headline \"Your numbers already know your next step\", expert portrait in an arch frame, button; 3) \"What your reading covers\" — 6 cards with small gold numbers; 4) \"How it works\" — 3 steps (share details → reading in 48 h → WhatsApp call); 5) about the expert — years, readings done, media; 6) 4 testimonials with names and cities; 7) order form (name, DOB, WhatsApp, question) with ₹1,100 and secure-payment note; 8) FAQs; 9) disclaimer line.\nMotion: gold lines draw in, arch photo slowly zooms, cards fade-up softly.\nDesign style: Luxury minimal. Palette: ivory #fbf7f0, gold #b08d57, deep maroon #4a1d1f, soft beige #efe6d8. Fonts: Cormorant Garamond + Inter."],
  ["Clinic", "Health & wellness", "Dental clinic offer — clean & trusted", "Landing page for \"SmileCare Dental Clinic\", Mohali — offer: free check-up + X-ray (worth ₹800) this month; teeth cleaning ₹699; aligners from ₹45,000.\nAudience: families and working adults within 10 km who delay dental visits.\nSections, in order: 1) header with phone + \"Book free check-up\"; 2) split hero with smiling patient photo, offer badge, 3 trust chips (12 years · 15,000 smiles · 4.8★ Google); 3) treatments grid — 6 cards with price \"from ₹\"; 4) before/after smile gallery (3 pairs); 5) doctor profile with qualifications; 6) \"Your visit in 3 steps\"; 7) Google-style reviews (5); 8) booking form (name, phone, treatment, preferred day) + clinic timings + map; 9) FAQs; 10) WhatsApp floating button.\nMotion: trust chips count up, treatment cards lift on hover, before/after slider handle moves.\nDesign style: Centered spotlight. Palette: teal #0f766e, aqua #5eead4, white, slate #0f172a. Fonts: Manrope + Inter."],
  ["Fitness", "Health & wellness", "Weight-loss program — full photo hero", "Landing page for \"FitWithNeha 12-Week Fat-Loss Program\" — online coaching, Indian diet plans, home workouts, weekly check-ins. ₹4,999 for 12 weeks.\nAudience: working women 25–45 who tried dieting and failed.\nSections, in order: 1) full-screen workout photo hero with dark overlay, headline \"Lose 6–10 kg without giving up roti\", button \"Start my transformation\"; 2) proof bar: 3,000+ women · avg 7.4 kg lost; 3) \"Why diets fail\" — 3 pain cards; 4) the method — 4 pillars (food, movement, sleep, mindset); 5) transformation gallery — 6 before/after cards with kg lost; 6) what you get — weekly plan, app, WhatsApp support, recipes; 7) coach story; 8) pricing card with 2 options (12 weeks / 24 weeks); 9) FAQs; 10) sticky CTA.\nMotion: hero photo slow zoom (Ken Burns), kg numbers count up, gallery cards fade in.\nDesign style: Full-screen photo hero. Palette: charcoal #18181b, coral #fb7185, peach #ffe4e6, white. Fonts: Bebas Neue + Inter."],
  ["Yoga retreat", "Health & wellness", "Yoga retreat in the hills — soft pastel", "Landing page for a \"7-Day Himalayan Yoga & Detox Retreat\" in Dharamkot, Himachal — 12–18 March, ₹38,000 all-inclusive (stay, sattvic meals, 2 yoga sessions daily, hike, sound healing).\nAudience: stressed professionals 28–50 from metros.\nSections, in order: 1) header; 2) soft pastel hero with organic blob shapes behind a mountain photo, headline \"Breathe again\", dates + \"Only 14 spots\"; 3) \"A day at the retreat\" — timeline 6 AM to 9 PM; 4) what's included — 8 small icon items; 5) stay gallery — rooms, view, food (6 photos); 6) teachers — 2 profiles; 7) guest stories — 3 quotes; 8) price card + \"Reserve with ₹5,000\" and the booking form; 9) how to reach (Delhi → Dharamshala) ; 10) FAQs.\nMotion: blobs float slowly, timeline dots light up as you scroll, photos softly scale in.\nDesign style: Soft pastel & organic. Palette: sage #84a98c, cream #fefae0, clay #d4a373, forest #2f3e46. Fonts: Fraunces + Inter."],
  ["Product launch", "Products & offers", "D2C product launch — cinematic", "Landing page for \"Pahadi Gold\" — cold-pressed Himalayan apple cider vinegar with mother, 500 ml ₹449, launch offer: buy 2 get 1 free.\nAudience: health-conscious adults 25–50 across India who buy online.\nSections, in order: 1) announcement bar \"Launch offer ends Sunday\"; 2) hero with a big bottle photo on a cream background, floating apple slices, headline \"From Himachal orchards to your morning glass\", price + \"Order now\"; 3) 4 benefit cards with icons; 4) \"How it's made\" — 4-step horizontal process; 5) \"How to use\" — 3 cards (morning shot, salad, detox drink); 6) comparison table vs regular vinegar; 7) reviews with star ratings and photos; 8) offer box with quantity choice (1 / 2+1 / 4+2) and order form (name, phone, address, pincode, COD); 9) FAQs; 10) trust row (FSSAI, COD, free shipping above ₹499).\nMotion: bottle floats up and down, apple slices drift, process line fills on scroll.\nDesign style: Full-screen photo hero. Palette: apple red #b91c1c, leaf green #15803d, cream #fffbeb, brown #422006. Fonts: DM Serif Display + Inter."],
  ["Sale", "Products & offers", "Black Friday / big sale — countdown", "Landing page for the \"SaaS Universe Black Friday Deal\" — lifetime access to 25 tools for ₹4,999 (worth ₹1,20,000), 72 hours only.\nAudience: freelancers, agencies and small teams who pay monthly for many apps.\nSections, in order: 1) top countdown bar; 2) hero — black background, huge \"BLACK FRIDAY\" with a sliced-through effect, \"-96%\" badge, live countdown boxes, button \"Grab the deal\"; 3) tool logos grid as cards with names and what they replace; 4) \"You save\" calculator band: ₹1,20,000 → ₹4,999; 5) 3 bundle cards (Starter / Pro / Agency) with the middle one highlighted; 6) video placeholder section \"See it in 2 minutes\"; 7) testimonials; 8) guarantee \"30-day refund\"; 9) FAQs; 10) final countdown CTA.\nMotion: badge shakes every few seconds, countdown flips, cards rise in a stagger, middle plan glows.\nDesign style: Bold brutalist. Palette: black #0a0a0a, electric lime #bef264, white, red #dc2626. Fonts: Archivo Black + Inter."],
  ["Lead magnet", "Products & offers", "Free e-book download — clean", "Landing page for a free e-book \"21 WhatsApp Messages That Close Sales\" by Pavan Kumar (sales trainer).\nAudience: small business owners and sales teams who chat with customers on WhatsApp.\nSections, in order: 1) minimal header; 2) split hero — left: headline, 3 ticks, email + WhatsApp form with button \"Send me the e-book\"; right: 3D e-book cover mock-up with a \"FREE\" ribbon; 3) \"Inside the e-book\" — 6 chapter cards; 4) sample page preview with a blur on the bottom half and \"Get the full book\"; 5) author card; 6) 3 reader quotes; 7) repeat form; 8) footer with privacy line.\nMotion: book cover tilts with the mouse, ticks appear one by one, chapter cards fade-up.\nDesign style: Chat-style. Palette: WhatsApp green #128c7e, light green #dcf8c6, white, ink #0b141a. Fonts: Outfit + Inter."],
  ["Agency", "Services & local", "Marketing agency — book a strategy call", "Landing page for \"GrowthLab Digital\" — performance marketing agency; offer: free ad-account audit + 30-min strategy call.\nAudience: D2C brands, clinics and coaches spending ₹50k+/month on ads.\nSections, in order: 1) header; 2) centred hero with gradient word, sub-line \"We turn ad spend into booked calls\", two buttons, floating result cards (ROAS 4.2x, CPL ₹86, 1,240 leads); 3) client logo row as text; 4) services — 6 cards; 5) \"How we work\" — 4 steps with arrows; 6) 3 case studies with metric chips; 7) team strip; 8) call booking form (name, website, monthly ad spend, WhatsApp); 9) FAQs; 10) footer.\nMotion: result cards float, logo row scrolls, steps connect with an animated line.\nDesign style: Centered spotlight. Palette: midnight #0b1120, electric blue #3b82f6, mint #34d399, white. Fonts: Sora + Inter."],
  ["Home service", "Services & local", "Home cleaning / repair — quick booking", "Landing page for \"SparkleHome Services\", Chandigarh-Mohali-Panchkula — deep cleaning, sofa cleaning, pest control, AC service. Offer: 20% off first booking.\nAudience: busy families and working couples.\nSections, in order: 1) header with phone button; 2) hero with a happy family photo and a booking card on top (service select, date, phone, \"Get price on WhatsApp\"); 3) service cards with price \"from ₹\"; 4) \"Why us\" — 4 points (verified staff, safe chemicals, on time, re-do guarantee); 5) before/after photo grid; 6) process in 3 steps; 7) reviews; 8) areas we serve as chips; 9) FAQs; 10) floating WhatsApp + call buttons.\nMotion: booking card slides up, service cards lift, chips pop in.\nDesign style: Classic split (webinar). Palette: fresh blue #0284c7, sunny yellow #fbbf24, white, slate #1e293b. Fonts: Nunito + Inter."],
  ["Restaurant", "Services & local", "Restaurant party booking — warm", "Landing page for \"Tandoor Tales\" — party & group dining offer: unlimited dinner buffet ₹799 per person for groups of 10+, birthday decor free.\nAudience: families, offices and college groups in Chandigarh planning a party.\nSections, in order: 1) header; 2) full-bleed food photo hero with warm overlay, headline \"Your party, our tandoor\", price chip, button \"Book my party\"; 3) buffet menu in 3 columns (starters, mains, desserts); 4) party packages — 3 cards (birthday, office, kitty); 5) gallery of the hall and dishes; 6) reviews; 7) booking form (name, phone, date, guests, occasion); 8) location + timings + map; 9) WhatsApp button.\nMotion: steam-like soft glow over the hero, menu items fade in a stagger, gallery photos zoom on hover.\nDesign style: Story zig-zag. Palette: maroon #4c0519, saffron #f59e0b, cream #fff7ed, charcoal #1c1917. Fonts: Playfair Display + Inter."],
  ["Real estate", "Real estate & finance", "Real-estate project — luxury", "Landing page for \"Skyline Residences\", Zirakpur — 3 & 4 BHK luxury apartments from ₹1.25 Cr, RERA approved, possession Dec 2027. Offer: site visit with free cab pick-up.\nAudience: families and NRIs looking for a premium home near Chandigarh.\nSections, in order: 1) transparent header over the hero; 2) full-screen tower photo hero with headline \"Live above the ordinary\", price + \"Book site visit\"; 3) highlight strip (RERA no., 4 towers, 32 amenities, 5 min to airport road); 4) floor plans in tabs (3 BHK / 4 BHK) with area and price; 5) amenities grid with photos; 6) location advantages with distance chips; 7) payment plan table; 8) builder trust section; 9) enquiry form (name, phone, budget, BHK) + brochure download; 10) RERA disclaimer.\nMotion: hero slow zoom, highlight numbers count up, floor-plan tabs slide, amenity photos reveal on scroll.\nDesign style: Luxury minimal. Palette: black #0c0a09, champagne #d6b77c, ivory #faf7f2, stone #57534e. Fonts: Cormorant Garamond + Inter."],
  ["Loan / insurance", "Real estate & finance", "Home loan / insurance — trust & calculator", "Landing page for \"EasyHome Loans\" (DSA partner of 12 banks) — home loan from 8.35%, balance transfer, free eligibility check in 2 minutes.\nAudience: salaried and self-employed people 25–50 buying their first home.\nSections, in order: 1) header with \"Check eligibility\"; 2) split hero — headline \"Lowest home-loan rate from 12 banks\", 3 ticks, and a live EMI calculator card (amount, rate, years → EMI); 3) bank partners row as text chips; 4) \"How it works\" — 4 steps; 5) loan types — 4 cards; 6) documents checklist; 7) testimonials; 8) eligibility form (name, phone, city, income, loan amount); 9) FAQs; 10) disclaimer.\nMotion: EMI number animates when values change, steps reveal one by one, chips scroll.\nDesign style: Bento grid. Palette: navy #0b1736, emerald #10b981, light #f8fafc, gold #f5b301. Fonts: Plus Jakarta Sans + Inter."],
  ["App / SaaS", "Real estate & finance", "SaaS free trial — product UI hero", "Landing page for \"BillKaro\" — GST billing & inventory app for Indian shops; 14-day free trial, then ₹299/month.\nAudience: kirana, pharmacy, hardware and clothing shop owners.\nSections, in order: 1) header with \"Start free trial\"; 2) centred hero with headline \"Bill in 5 seconds. GST done.\", app dashboard screenshot in a floating browser frame with 3 small floating stat cards; 3) \"Made for\" chips (kirana, pharmacy, garments…); 4) features — 6 cards (GST invoice, WhatsApp bill, stock alerts, barcode, reports, multi-shop); 5) \"Switch in 1 day\" 3-step strip; 6) pricing — 3 plans with toggle monthly / yearly; 7) testimonials from shop owners with shop photos; 8) trial form (name, shop name, phone); 9) FAQs.\nMotion: screenshot rises with a soft shadow, stat cards float, pricing toggle slides.\nDesign style: Centered spotlight. Palette: blue #2563eb, orange #fb923c, white, slate #0f172a. Fonts: Manrope + Inter."],
];
const WS_LIB = [   /* v275: 20 website prompts */
  ["Restaurant", "Local business", "Restaurant & café website", "Website for \"Tandoor Tales\", a North Indian family restaurant in Chandigarh — dine-in, takeaway, catering, private parties.\nPages/sections: home hero with dish photo and buttons \"Book a table\" + \"Order on WhatsApp\"; our story with chef portrait; menu in tabs (Starters, Main course, Breads, Desserts, Drinks) with prices; signature dishes gallery; party & catering packages; reviews; timings, address with map; table reservation form; footer with social links.\nMotion: hero text fades up, menu tabs slide, dish photos zoom on hover, gallery reveals on scroll.\nDesign style: Story zig-zag. Palette: maroon #3b0d0c, saffron #f59e0b, cream #fff7ed, charcoal #1c1917. Fonts: Playfair Display + Inter."],
  ["Gym", "Local business", "Gym & fitness studio website", "Website for \"IronPulse Fitness\", Chandigarh — gym, personal training, CrossFit, yoga, diet plans.\nPages/sections: full-bleed gym photo hero \"Train hard. Live strong.\" with \"Book a free trial\"; programs (6 cards); trainers with photos and specialities; class timetable as a weekly grid; membership plans (monthly / quarterly / yearly) with the middle one highlighted; transformations gallery; BMI calculator; reviews; contact + map + trial form.\nMotion: hero slow zoom, numbers count up, timetable rows fade in, plan cards lift.\nDesign style: Bold brutalist. Palette: black #0a0a0a, red #ef4444, white, grey #27272a. Fonts: Bebas Neue + Inter."],
  ["Salon", "Local business", "Beauty salon & spa website", "Website for \"Glow Studio Unisex Salon\", Shimla — hair, skin, bridal makeup, nails, spa.\nPages/sections: soft hero with salon photo and \"Book an appointment\"; services with price list in tabs (Hair, Skin, Makeup, Nails, Spa); bridal packages (3 cards); our artists; before/after gallery; offers of the month; reviews; booking form (name, phone, service, date, time); address, timings, map; Instagram-style photo grid.\nMotion: blobs float softly, price lists fade in, gallery photos scale in.\nDesign style: Soft pastel & organic. Palette: blush #fbcfe8, rose #be185d, cream #fff1f2, mocha #4a3333. Fonts: Fraunces + Inter."],
  ["Shop", "Local business", "Local store with WhatsApp ordering", "Website for \"Himalayan Organics Store\", Palampur — organic honey, ghee, pahadi rajma, spices, herbal teas; delivery across India.\nPages/sections: hero with product flat-lay photo and \"Order on WhatsApp\"; categories as round photo tiles; best sellers (8 product cards with price, weight, \"Add\" → WhatsApp message with the product name); our farmers story; why organic (4 points); combo offers; reviews; shipping & COD info; contact + FAQs.\nMotion: product cards rise in a stagger, category tiles pop, honey-gold glow on buttons.\nDesign style: Bento grid. Palette: forest #14532d, honey #eab308, cream #fefce8, bark #3f2a14. Fonts: DM Serif Display + Inter."],
  ["Dental", "Health & clinics", "Dental clinic website", "Website for \"SmileCare Dental Clinic\", Mohali — check-ups, cleaning, root canal, implants, aligners, kids dentistry.\nPages/sections: hero with smiling patient photo, \"Book appointment\" + phone; treatments (8 cards with \"from ₹\"); meet the doctors; technology & hygiene; before/after smile gallery; patient reviews; insurance & payment options; FAQs; appointment form + timings + map.\nMotion: trust numbers count up, treatment cards lift, before/after slider.\nDesign style: Centered spotlight. Palette: teal #0f766e, aqua #99f6e4, white, slate #0f172a. Fonts: Manrope + Inter."],
  ["Hospital", "Health & clinics", "Multi-speciality hospital website", "Website for \"Sanjeevani Hospital\", Mandi — 120 beds, 24×7 emergency, cardiology, orthopaedics, gynaecology, paediatrics, ICU.\nPages/sections: hero with emergency number strip and \"Book OPD\"; departments grid (8); find a doctor with filter chips by department and doctor cards; health packages (3 with price); facilities; patient stories; insurance / TPA partners as chips; blog/health tips (3 cards); contact, ambulance number, map.\nMotion: emergency strip pulses gently, department cards fade-up, filter chips animate the doctor list.\nDesign style: Classic split (webinar). Palette: medical blue #1d4ed8, red #dc2626, white, light #f1f5f9. Fonts: Plus Jakarta Sans + Inter."],
  ["Therapist", "Health & clinics", "Psychologist / therapist website", "Website for Dr. Ananya Rao, counselling psychologist — online & in-person sessions for anxiety, relationships, career stress; ₹1,500 per session.\nPages/sections: calm hero \"A safe space to talk\" with portrait and \"Book a session\"; how I can help (6 topics); my approach in 3 steps; about me with credentials; session options (online / in-person / couples) with prices; client words (anonymous); free resources (3 articles); FAQs; booking form; privacy note.\nMotion: very soft fades, slow floating shapes, no jumping.\nDesign style: Soft pastel & organic. Palette: sage #a3b18a, cream #fefae0, lavender #e9d8fd, deep teal #344e41. Fonts: Fraunces + Inter."],
  ["Travel agency", "Travel & hotels", "Tour packages website", "Website for \"Paradise Kashmir Tours\", Srinagar — packages (Kashmir 5N/6D from ₹14,999, Gulmarg–Pahalgam, honeymoon, family, Ladakh add-on), houseboats, taxis, custom trips.\nPages/sections: full-screen Dal Lake hero with a \"Plan my trip\" bar (dates, people, budget) linked to the enquiry form; package cards with photo, days, \"from ₹\" and \"View itinerary\"; day-by-day itinerary accordion for the top package; destinations gallery; why travel with us (4 points); traveller reviews with photos; FAQs; enquiry form + WhatsApp.\nMotion: hero slow zoom, package cards rise, accordion opens smoothly, gallery photos zoom on hover.\nDesign style: Full-screen photo hero. Palette: lake blue #0c4a6e, snow #f8fafc, saffron #f59e0b, pine #14532d. Fonts: Playfair Display + Inter."],
  ["Homestay", "Travel & hotels", "Hotel / homestay website", "Website for \"Cedar Nest Homestay\", Manali — 8 rooms with mountain views, café, bonfire, trekking help.\nPages/sections: hero with room-view photo and a booking bar (check-in, check-out, guests → WhatsApp); rooms (3 types with photos, price per night, amenities); experiences (bonfire, treks, apple orchard visit); café menu highlights; gallery; how to reach; guest reviews; house rules & FAQs; contact + map.\nMotion: parallax mountain photo, room cards slide in, gallery lightbox.\nDesign style: Luxury minimal. Palette: pine #1f3d2b, walnut #7c4a2d, cream #f7f3ea, mist #e2e8f0. Fonts: Cormorant Garamond + Inter."],
  ["Wedding venue", "Travel & hotels", "Wedding venue & banquet website", "Website for \"Royal Orchid Banquets\", Ludhiana — 2 halls (300 & 800 guests), lawn, rooms, catering, decor.\nPages/sections: cinematic hero with a decorated venue photo and \"Check dates\"; halls & lawn with capacity and photos; packages (Silver / Gold / Royal) with per-plate price; catering menu highlights; decor themes gallery; real weddings (3 stories with photos); reviews; date-check form (name, phone, date, guests, event); location + map.\nMotion: golden shimmer on headings, gallery reveals, package cards lift.\nDesign style: Luxury minimal. Palette: deep wine #4a0e1f, gold #c9a227, ivory #fffaf0, blush #f3d9d9. Fonts: Cinzel + Inter."],
  ["Coaching institute", "Education", "Coaching institute website", "Website for \"Vidya Academy\", Hamirpur — JEE, NEET and Class 11–12 coaching, offline + online, hostel help.\nPages/sections: hero with toppers photo strip and \"Book a free demo class\"; courses (4 cards with duration, fee, batch start); results wall with ranks and photos; faculty profiles; why choose us (6 points); batch timetable; scholarship test banner; parent & student reviews; FAQs; admission enquiry form + map.\nMotion: rank numbers count up, results wall scrolls as a marquee, cards fade-up.\nDesign style: Bento grid. Palette: royal blue #1e3a8a, yellow #facc15, white, light #eff6ff. Fonts: Poppins + Inter."],
  ["School", "Education", "School website", "Website for \"Little Pines Public School\", Solan — playgroup to Class 8, CBSE, smart classes, transport, activities.\nPages/sections: bright hero with kids photo and \"Admissions open 2026–27\"; about & principal message; academics by level; activities (sports, music, art, robotics) as colourful cards; facilities gallery; events & news (3 cards); fee & admission process steps; parent reviews; enquiry form; contact + map.\nMotion: playful bounce on cards, soft floating shapes, gallery fades.\nDesign style: Soft pastel & organic. Palette: sky #38bdf8, sunshine #fde047, grass #4ade80, navy #1e3a8a. Fonts: Nunito + Inter."],
  ["Online academy", "Education", "Online course academy website", "Website for \"LearnWithPavan Academy\" — online courses in sales, WhatsApp marketing, and public speaking, in Hindi.\nPages/sections: hero with instructor photo and \"Explore courses\"; course catalogue (6 cards with price, lessons, rating, \"Add to cart\"); learning path (beginner → pro); student results; free masterclass banner; instructor story; certificates; FAQs; newsletter signup; footer.\nMotion: course cards rise in a stagger, ratings fill, banner slides in.\nDesign style: Centered spotlight. Palette: indigo #4338ca, orange #f97316, white, ink #111827. Fonts: Plus Jakarta Sans + Inter."],
  ["Agency", "Agencies & services", "Digital marketing agency website", "Website for \"GrowthLab Digital\", Delhi — Meta & Google ads, SEO, websites, WhatsApp automation, content.\nPages/sections: hero \"We turn ad spend into booked calls\" with floating result cards; services (6 cards linking to detail blocks); our process (4 steps); case studies (3 with metrics); industries we serve as chips; team; pricing starting points; testimonials; FAQs; contact form + call booking.\nMotion: result cards float, process line draws, case-study numbers count up.\nDesign style: Dark glass & neon. Palette: night #0b1120, blue #3b82f6, mint #34d399, white. Fonts: Sora + Inter."],
  ["CA firm", "Agencies & services", "CA / tax consultant website", "Website for \"Verma & Associates, Chartered Accountants\", Ludhiana — GST, income tax, company registration, audit, accounting for small businesses and NRIs.\nPages/sections: clean hero with \"Talk to a CA\" + WhatsApp; services grid (8); due-date calendar strip (GST, TDS, ITR); packages for startups / shops / NRIs; why us (experience, clients, 24 h reply); team; client reviews; resources (3 guides); FAQs; consultation form + office map.\nMotion: subtle fades, due-date chips slide, cards lift.\nDesign style: Editorial magazine. Palette: navy #0f172a, gold #ca8a04, white, paper #f8fafc. Fonts: Libre Baskerville + Inter."],
  ["Photographer", "Agencies & services", "Photographer portfolio website", "Website for \"Lens & Light by Arjun\" — wedding, pre-wedding and product photography across North India.\nPages/sections: full-screen photo slideshow hero with name and \"Check my dates\"; portfolio in a masonry grid with category filters (Weddings, Pre-wedding, Products, Portraits); featured wedding story; packages (3); about me; client love; Instagram feed grid; enquiry form (date, city, type, budget).\nMotion: slideshow crossfades, masonry items fade in as you scroll, filter changes animate.\nDesign style: Full-screen photo hero. Palette: black #0a0a0a, warm white #fafaf9, gold #d4a373, grey #57534e. Fonts: Cormorant Garamond + Inter."],
  ["Interior", "Agencies & services", "Interior designer website", "Website for \"Nest Interiors\", Chandigarh — modular kitchens, wardrobes, full-home interiors, 45-day delivery.\nPages/sections: hero with a living-room photo and \"Get a free 3D design\"; services (kitchen, wardrobe, living, bedroom, office); projects gallery with before/after; how it works (5 steps from visit to handover); price estimator (BHK + package → rough cost); materials & warranty; reviews; FAQs; consultation form.\nMotion: before/after slider, steps reveal, gallery zoom.\nDesign style: Story zig-zag. Palette: walnut #78350f, sand #e7d8c9, cream #fdfbf7, charcoal #262626. Fonts: DM Serif Display + Inter."],
  ["Clothing brand", "Shops & brands", "Clothing brand website", "Website for \"Pahadi Threads\" — handwoven Kullu shawls, jackets and caps.\nPages/sections: editorial hero with model photo and \"Shop the collection\"; collections (shawls, jackets, caps, gifts) as large tiles; best sellers (8 product cards with price and \"Buy on WhatsApp\"); the weaving story with artisan photos; lookbook gallery; reviews; shipping, returns and COD; newsletter; footer.\nMotion: tiles zoom on hover, lookbook horizontal scroll, product cards fade-up.\nDesign style: Editorial magazine. Palette: wool red #9f1239, cream #fdf6ec, charcoal #1f2937, mustard #ca8a04. Fonts: Playfair Display + Inter."],
  ["Jewellery", "Shops & brands", "Jewellery store website", "Website for \"Shree Gems & Jewellers\", Jalandhar — gold, diamond and bridal jewellery, daily gold rate, custom designs.\nPages/sections: luxury hero with jewellery photo and \"Book a store visit\"; today's gold rate card (22K / 24K); collections (bridal, daily wear, diamond, men) as tiles; featured pieces; custom design process; certifications (BIS hallmark); store gallery; reviews; visit / video-call booking form; address + map.\nMotion: gold shimmer on headings, slow photo zoom, tiles reveal.\nDesign style: Luxury minimal. Palette: black #0c0a09, gold #c9a227, ivory #fffaf0, maroon #5b1220. Fonts: Cinzel + Inter."],
  ["Startup / SaaS", "Shops & brands", "Startup / SaaS product website", "Website for \"BillKaro\" — GST billing & inventory app for Indian shops.\nPages/sections: hero with app screenshot in a floating frame and \"Start free trial\"; logos / \"trusted by 12,000 shops\" strip; features (6) with small screenshots; how it works (3 steps); integrations as chips; pricing (3 plans, monthly / yearly toggle); customer stories; security & support; FAQs; trial signup form; footer with links.\nMotion: screenshot floats, feature cards stagger in, pricing toggle slides.\nDesign style: Bento grid. Palette: blue #2563eb, orange #fb923c, white, slate #0f172a. Fonts: Manrope + Inter."],
];
const IDEAS_LP = LP_LIB.map((x) => x[3]);
/* v274: design styles — each page gets a different look (picked at random unless you choose one) */
const DESIGNS = [
  ["editorial", "Editorial magazine", "magazine feel: huge serif headline with one italic word, asymmetric 12-column grid, thin divider rules, big section numbers (01, 02), a pull-quote, the photo bleeding off one edge, generous type — no marquee, no stickers"],
  ["bento", "Bento grid", "the hero and value section are a bento grid of rounded tiles of different sizes (photo tile, big stat tile, countdown tile, quote tile, icon list tile) with tinted backgrounds and hover lift; tiles fade in one after another"],
  ["spotlight", "Centered spotlight", "centred hero: small pill label, very big centred headline with a gradient word, sub-line and two buttons, a soft radial spotlight glow behind; below it a wide product / person photo in a floating frame with 3 small floating stat cards around it; logo / trust strip under it"],
  ["glass", "Dark glass & neon", "dark background with blurred colour orbs moving slowly, glassmorphism cards (backdrop-filter blur, 1px light border), neon gradient borders and glowing buttons, small grid pattern overlay"],
  ["brutal", "Bold brutalist", "thick 3px black borders, hard offset shadows (6px 6px 0 #000), chunky ALL-CAPS display font, flat bright colour blocks, tilted sticker labels, buttons that press down on hover — playful and loud"],
  ["pastel", "Soft pastel & organic", "light, friendly: organic blob shapes, pastel tiles (lilac, peach, mint), rounded 28px cards, a hand-drawn underline / arrow (inline SVG) under a key word, gentle floating animation on decorations"],
  ["cinema", "Full-screen photo hero", "a full-bleed photo hero with a dark gradient overlay, text bottom-left, a ‘watch / see inside’ pill with a pulsing ring, then clean light sections; image-led, premium"],
  ["zigzag", "Story zig-zag", "the page tells a story: alternating image-left / image-right rows with big numbers and a vertical progress line connecting them, each row sliding in from its side"],
  ["luxury", "Luxury minimal", "black / ivory with thin gold lines, elegant serif, small caps labels, lots of calm space but compact sections, slow fade animations, framed photos with thin borders"],
  ["ticket", "Event poster & ticket", "poster-like hero with a giant date, the register card shaped like a ticket (perforated edge with circles cut out, a stub with seat / date), bold stripes; great for events and webinars"],
  ["chatui", "Chat-style", "the hero shows a WhatsApp / chat mock-up with message bubbles appearing one by one (CSS animation-delay), benefits as chat bubbles, the form styled like a message composer"],
  ["split", "Classic split (webinar)", "split hero: text left, expert photo right in a tilted frame with a round FREE sticker and a name-tag card; info strip; optional marquee ribbon"],
];
/* v271: colour themes for AI pages — [key, name, colours (dark/hero, button, accent, light bg)] */
const PALS = [
  ["plum", "Plum & yellow", ["#120a1c", "#facc15", "#c084fc", "#f3ead8"]], ["forest", "Forest & lime", ["#0b1f17", "#bef264", "#34d399", "#f0fdf4"]],
  ["royal", "Royal purple & orange", ["#2e1065", "#f97316", "#a78bfa", "#faf5ff"]], ["navy", "Navy & gold", ["#0b1736", "#f5b301", "#38bdf8", "#f8fafc"]],
  ["ocean", "Ocean teal & coral", ["#083344", "#fb7185", "#22d3ee", "#ecfeff"]], ["sunset", "Sunset red & peach", ["#3b0a0a", "#ef4444", "#fdba74", "#fff7ed"]],
  ["mint", "Mint & black", ["#0a0a0a", "#34d399", "#a7f3d0", "#f6fffb"]], ["rose", "Rose & wine", ["#4a0d2e", "#ec4899", "#f9a8d4", "#fff1f6"]],
  ["sky", "Sky blue & navy", ["#0c4a6e", "#0ea5e9", "#fde047", "#f0f9ff"]], ["earth", "Cocoa & caramel", ["#2b1d14", "#d97706", "#f5c28b", "#fbf6ef"]],
  ["electric", "Electric violet & cyan", ["#0b1029", "#7c3aed", "#22d3ee", "#f5f3ff"]], ["emerald", "Emerald & gold", ["#052e2b", "#10b981", "#fbbf24", "#f0fdf9"]],
  ["brutal", "Bold yellow & black", ["#111111", "#facc15", "#ffffff", "#fffbe6"]], ["saffron", "Saffron & maroon", ["#4a0d0d", "#f59e0b", "#fde68a", "#fffaf0"]],
];
const IDEAS_WS = ["Website for my dental clinic in Mohali — services, doctors, timings, gallery and appointment booking", "Digital marketing agency website — services, case studies, pricing, team and contact", "School website — academics, admissions, facilities, gallery, events and contact", "Yoga studio website — classes, batch timings, teachers, pricing and trial booking"];
const IDEAS = [
  "A landing page for my ₹499 astrology workshop on Sunday, with booking form and WhatsApp button",
  "A website for my dental clinic in Mohali — services, doctors, reviews, appointment form",
  "A webinar sign-up page for an AI course — countdown, trainer bio, FAQ",
];
const MAX_FILES0 = 6, MAX_SHOTS = 10;   /* v176: "clone from images" takes up to 10 screenshots of one page */
const SHOT_STEPS = ["Reading your screenshot", "Measuring layout, sizes & colours", "Matching fonts & icons", "Writing HTML & CSS", "Drawing the copy in a real browser", "Comparing with your screenshot", "Fixing the differences", "Finalizing page"];
/* all screenshots of one page → one tall picture, 1440 px wide (what the visual check compares) */
const stackShots = (list) => new Promise((ok) => {
  const ims = list.map((f) => { const im = new Image(); im.src = f.ref || f.thumb; return im; }); let left = ims.length;
  const draw = () => { const W = 1440, hs = ims.map((im) => (im.naturalWidth ? Math.round(im.naturalHeight * (W / im.naturalWidth)) : 0)), H = Math.min(16000, hs.reduce((a, b) => a + b, 0)); if (!H) return ok("");
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); let y = 0; ims.forEach((im, k) => { if (hs[k]) x.drawImage(im, 0, y, W, hs[k]); y += hs[k]; }); ok(c.toDataURL("image/jpeg", 0.85)); };
  ims.forEach((im) => { const d = () => { if (--left === 0) draw(); }; if (im.complete) d(); else { im.onload = d; im.onerror = d; } });
});
const CAP_STEPS = ["Connecting to website", "Capturing full page", "Inspecting design system", "Extracting assets", "Generating design.md", "Reconstructing website", "Comparing screenshots", "Finalizing website"];
/* speaking languages (Chrome / Edge understand all of these) */
export const LANGS = [["en-IN", "EN", "English"], ["hi-IN", "हिं", "हिन्दी · Hindi"], ["pa-IN", "ਪੰ", "ਪੰਜਾਬੀ · Punjabi"], ["bn-IN", "বা", "বাংলা · Bengali"], ["mr-IN", "मरा", "मराठी · Marathi"],
  ["gu-IN", "ગુ", "ગુજરાતી · Gujarati"], ["ta-IN", "த", "தமிழ் · Tamil"], ["te-IN", "తె", "తెలుగు · Telugu"], ["kn-IN", "ಕ", "ಕನ್ನಡ · Kannada"], ["ml-IN", "മ", "മലയാളം · Malayalam"],
  ["ur-IN", "اُر", "اردو · Urdu"], ["or-IN", "ଓ", "ଓଡ଼ିଆ · Odia"], ["as-IN", "অ", "অসমীয়া · Assamese"]];
const langName = (l) => ((LANGS.find((x) => x[0] === l) || LANGS[0])[2].split("·").pop() || "English").trim();
/* uploaded pictures are huge data: links — hide them from the AI while it edits, put them back after */
const slimPics = (h) => { const imgs = []; const t = h.replace(/data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/g, (m) => { imgs.push(m); return `lb-pic:${imgs.length - 1}`; }); return [t, (o) => imgs.reduce((x, m, i) => x.split(`lb-pic:${i}`).join(m), o)]; };

/* ---------- reading the files people attach ---------- */
const readBuf = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error("Couldn't read " + f.name)); r.readAsArrayBuffer(f); });
const toB64 = (buf) => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
/* a picture → a smaller copy for the AI to look at (1024 px) + one for the page itself (1600 px) */
function shrink(file) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const make = (max, q) => { const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k)); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); const png = /png|svg|gif|webp/.test(file.type) && c.width * c.height < 700000; return c.toDataURL(png ? "image/png" : "image/jpeg", q); };
      const forAi = make(1024, 0.82), forPage = make(1600, 0.85);
      /* v165: a sharp copy for "clone this screenshot" — up to 1440 px wide (the width the visual check compares at) */
      const kw = Math.min(1, 1440 / img.naturalWidth, 7000 / img.naturalHeight), cr = document.createElement("canvas"); cr.width = Math.max(1, Math.round(img.naturalWidth * kw)); cr.height = Math.max(1, Math.round(img.naturalHeight * kw));
      const cx = cr.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cr.width, cr.height); cx.drawImage(img, 0, 0, cr.width, cr.height); const forRef = cr.toDataURL("image/jpeg", 0.86);
      URL.revokeObjectURL(url); ok({ forAi, forPage, forRef });
    };
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error(file.name + " can't be opened as a picture.")); };
    img.src = url;
  });
}
/* the text inside a Word (.docx) file — it's a zip; read word/document.xml with the browser's own unzip */
async function docxText(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf); let e = u8.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("This Word file looks damaged.");
  let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true);
  for (let i = 0; i < n; i++) {
    const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (name !== "word/document.xml") continue;
    const st = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), data = u8.subarray(st, st + size);
    const xml = method === 0 ? new TextDecoder().decode(data) : await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    return xml.replace(/<\/w:p>/g, "\n").replace(/<w:tab\/>/g, " ").replace(/<w:br\/>/g, "\n").replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/\n{3,}/g, "\n\n").trim();
  }
  throw new Error("No text found in this Word file.");
}
async function readDoc(f) {
  const ext = (f.name.split(".").pop() || "").toLowerCase();
  if (ext === "pdf" || f.type === "application/pdf") {
    if (f.size > 10 * 1024 * 1024) throw new Error(f.name + " is bigger than 10 MB.");
    return { kind: "pdf", name: f.name, mime: "application/pdf", b64: toB64(await readBuf(f)) };
  }
  if (ext === "docx") return { kind: "doc", name: f.name, text: (await docxText(await readBuf(f))).slice(0, 30000) };
  if (/^(txt|md|csv|tsv|json|rtf)$/.test(ext) || /^text\//.test(f.type)) return { kind: "doc", name: f.name, text: (await f.text()).slice(0, 30000) };
  if (ext === "doc") throw new Error("Old .doc files can't be read — save it as .docx or PDF first.");
  throw new Error(f.name + ": use PDF, Word (.docx) or a text file.");
}

const Ico = ({ d, s = 18 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const I_IMG = <><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="9" cy="9" r="1.8" /><path d="M21 15l-5-5L5 21" /><path d="M17 3v4M15 5h4" /></>;
const I_DOC = <path d="M21 12.5l-8.2 8.2a5.3 5.3 0 01-7.5-7.5l8.6-8.6a3.5 3.5 0 015 5l-8.6 8.6a1.8 1.8 0 01-2.5-2.5l7.9-7.9" />;
const I_MIC = <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v3" /></>;
const I_ARROW = <path d="M5 12h14M13 6l6 6-6 6" />;
const I_TALK = <><path d="M4 12a8 8 0 0114.9-4" /><path d="M20 12a8 8 0 01-14.9 4" /><path d="M9 10v4M12 8v8M15 10v4" /></>;
const I_SPK = <><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11" /></>;
const I_MUTE = <><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M17 9l5 6M22 9l-5 6" /></>;
const I_SEND = <path d="M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z" />;
const I_STOP = <rect x="7" y="7" width="10" height="10" rx="2" />;

/* mode "new"    → creates a new landing page / website (onCreate)
   mode "editor" → builds into the page that's open: replace the page, or add a section (onApply) */

/* ================= v170: Clone studio — the live "agent" view while a clone is being made ================= */
const RUN_STEPS = { url: ["Capture the live page", "Match theme & typography", "Rebuild sections", "Assemble editable page", "Visual check"], image: ["Read your screenshot", "Match theme & typography", "Rebuild sections", "Assemble editable page", "Visual check"] };
function CloneRun({ run, busy }) {
  const steps = RUN_STEPS[run.kind] || RUN_STEPS.url, N = Math.max(1, run.secs || 8);
  const [sec, setSec] = useState(0);
  useEffect(() => {
    if (run.step > 2) { setSec(N); return undefined; }
    if (run.step < 2) { setSec(0); return undefined; }
    const t = setInterval(() => setSec((x) => Math.min(N - 1, x + 1)), run.fast ? 140 : 3200);
    return () => clearInterval(t);
  }, [run.step, run.fast, N]);
  const pct = Math.round(Math.min(99, (run.step / steps.length) * 100 + (run.step === 2 ? (sec / N) * 20 : 0)));
  let host = run.url || ""; try { host = new URL(run.url).host; } catch { /* keep */ }
  return (
    <div className="cr">
      <div className="cr-canvas">
        <div className="cr-chrome"><i /><i /><i /><span>{run.kind === "url" ? host : "Your screenshot"}</span><em>{run.step >= 3 ? "Assembling…" : run.step >= 2 ? "Rebuilding…" : "Reading…"}</em></div>
        <div className={"cr-view" + (run.shot ? " has" : "")}>
          {run.shot ? <div className="cr-shot"><img src={run.shot} alt="" /></div> : <div className="cr-skel"><b /><i /><i className="s" /><div><i /><i /><i /></div><i /><i className="s" /></div>}
          <div className="cr-scan" />
          {run.step >= 2 && <div className="cr-blocks">{Array.from({ length: Math.min(N, 14) }, (_, k) => <i key={k} className={k < Math.round((sec / N) * Math.min(N, 14)) || run.step > 2 ? "on" : ""} />)}</div>}
        </div>
      </div>
      <aside className="cr-agent">
        <div className="cr-h"><span className="cr-logo">✦</span><b>Clone agent</b><em>{pct}%</em></div>
        <div className="cr-bar"><i style={{ width: pct + "%" }} /></div>
        <ol className="cr-steps">{steps.map((l, k) => { const st = k < run.step ? "done" : k === run.step ? "on" : ""; return (
          <li key={l} className={st}><span className="cr-dot">{st === "done" ? "✓" : st === "on" ? <i /> : ""}</span>
            <div><b>{l}{k === 2 && run.step >= 2 ? <small> {Math.min(sec, N)}/{N}</small> : null}{k === 4 && run.score != null ? <small> {run.score}%</small> : null}</b>
              {k === 0 && <div className="cr-card">{run.shot ? <img src={run.shot} alt="" /> : <div className="cr-load">{run.kind === "url" ? "Loading the page in a real browser…" : "Reading…"}</div>}<span>{run.kind === "url" ? run.url : "Screenshot · " + (run.names || "pasted")}</span></div>}
              {k === 1 && run.step >= 1 && <div className="cr-theme">{(run.colors || []).map((c) => <i key={c} style={{ background: c }} title={c} />)}{(run.fonts || []).map((f) => <em key={f}>{f}</em>)}{!(run.colors || []).length && !(run.fonts || []).length && <small>{run.kind === "url" ? "Measured from the page" : "Measured from the picture's pixels"}</small>}</div>}
              {k === 2 && run.step === 2 && <div className="cr-prog"><i style={{ width: (sec / N) * 100 + "%" }} /></div>}
              {k === 3 && run.step >= 3 && run.note && <small className="cr-note">{run.note}</small>}
            </div></li>); })}</ol>
        <div className="cr-foot"><span className="cr-spin" />{busy}</div>
      </aside>
    </div>
  );
}

/* ================= v170: Design / Code — see and copy the HTML of each page ================= */
const escH = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/* one pass over the HTML: comments, tags (name · attribute · value) and text — every piece escaped */
const hiTag = (m) => { const mm = m.match(/^(<\/?)([a-zA-Z][\w-]*)([\s\S]*?)(\/?>)$/); if (!mm) return escH(m);
  const at = mm[3].replace(/([^\s=/>]+)(?:(\s*=\s*)("[^"]*"|'[^']*'|[^\s>]+))?|([\s\S])/g, (x, n, eq, v, o) => (o != null ? escH(o) : `<b class="a">${escH(n)}</b>${eq ? escH(eq) : ""}${v ? `<em class="v">${escH(v)}</em>` : ""}`));
  return `${escH(mm[1])}<b class="t">${mm[2]}</b>${at}${escH(mm[4])}`; };
const hiHtml = (src) => (src.length > 400000 ? escH(src) : src.replace(/<!--[\s\S]*?-->|<\/?[a-zA-Z][^>]*>|[^<]+|</g, (m) => (m.startsWith("<!--") ? `<i class="c">${escH(m)}</i>` : m[0] === "<" && m.length > 1 ? hiTag(m) : escH(m))));
/* long one-line HTML is shown with a line break between tags (only on screen — Copy / Download give the exact file) */
const showable = (src) => src.split("\n").map((l) => (l.length > 240 ? l.replace(/>\s*</g, ">\n<") : l)).join("\n");
/* v271: prompt library — by topic, each with a bold title and the full prompt */
function PromptLib({ onPick, onClose, kind: kind0 = "landing" }) {   /* v275: compact cards, categories in one row, heading + short line + "Use this prompt" */
  const [kind, setKind] = useState(kind0), [t, setT] = useState("All"), [q, setQ] = useState(""); const LIB = kind === "website" ? WS_LIB : LP_LIB;
  const tops = [...new Set(LIB.map((x) => x[1]))];
  const list = LIB.filter((x) => (t === "All" || x[1] === t) && (!q || (x[2] + " " + x[3]).toLowerCase().includes(q.toLowerCase())));
  const first = (x) => { const a = (x.match(/^Audience:\s*(.+)$/m) || [])[1]; return a ? "For " + a.replace(/\.$/, "") : x.split("\n")[0].replace(/^(Landing page|Sales page|Website) for /i, ""); };
  const style = (x) => ((x.match(/Design style:\s*([^.\n]+)/) || [])[1] || "").trim();
  return <div className="plib-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div className="plib plib2">
    <div className="plib-h"><div><b>Prompt library</b><small>Pick one, then change the names, dates and prices to yours.</small></div>
      <div className="plib-k"><button className={kind === "landing" ? "on" : ""} onClick={() => { setKind("landing"); setT("All"); }}>Landing pages</button><button className={kind === "website" ? "on" : ""} onClick={() => { setKind("website"); setT("All"); }}>Websites</button></div>
      <button className="plib-x" onClick={onClose} aria-label="Close">✕</button></div>
    <div className="plib-bar"><div className="plib-t">{["All", ...tops].map((x) => <button key={x} className={t === x ? "on" : ""} onClick={() => setT(x)}>{x}<small>{x === "All" ? LIB.length : LIB.filter((y) => y[1] === x).length}</small></button>)}</div>
      <input className="plib-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" /></div>
    <div className="plib-g">{list.map(([, tp, tt, x]) => <div key={tt} className="plib-c">
      <em>{tp}</em><b>{tt}</b><p>{first(x)}</p>{style(x) && <small>Style: {style(x)}</small>}
      <button onClick={() => onPick(x)}>Use this prompt</button></div>)}
      {!list.length && <p className="plib-none">No prompts match.</p>}</div>
  </div></div>;
}
function CodeView({ pages, i, setI }) {
  const [copied, setCopied] = useState(false), page = pages[Math.min(i, pages.length - 1)], raw = page.html || "", src = useMemo(() => showable(raw), [raw]);
  const lines = useMemo(() => Array.from({ length: src.split("\n").length }, (_, k) => k + 1).join("\n"), [src]);
  const html = useMemo(() => hiHtml(src), [src]);
  const copy = () => { navigator.clipboard.writeText(raw).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }).catch(() => {}); };
  const dl = (pg) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([pg.html], { type: "text/html" })); a.download = pg.file || "index.html"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  return (
    <div className="cv">
      <div className="cv-top">
        <div className="cv-files">{pages.map((x, k) => <button key={k} className={k === i ? "on" : ""} onClick={() => setI(k)}><span>&lt;/&gt;</span>{x.file || "index.html"}</button>)}</div>
        <div className="grow" />
        <span className="cv-size">{(raw.length / 1024).toFixed(0)} KB</span>
        <button onClick={copy}>{copied ? "✓ Copied" : "Copy"}</button>
        <button onClick={() => dl(page)}>⬇ Download</button>
        {pages.length > 1 && <button onClick={() => pages.forEach((x, k) => setTimeout(() => dl(x), k * 400))}>⬇ All {pages.length}</button>}
      </div>
      <div className="cv-body"><pre className="cv-n">{lines}</pre><pre className="cv-code" dangerouslySetInnerHTML={{ __html: html }} /></div>
    </div>
  );
}

/* ================= v173: live build view for "Prompt to page" — canvas builds up on the left, steps + % on the right ================= */
const useElapsed = (on) => { const [t, setT] = useState(0); useEffect(() => { if (!on) return undefined; const t0 = Date.now(); const i = setInterval(() => setT((Date.now() - t0) / 1000), 250); return () => clearInterval(i); }, [on]); return t; };
const B_STEPS = [["Reading your brief", 0], ["Planning sections & content", 6], ["Choosing colours & fonts", 14], ["Writing the page (HTML + CSS)", 22], ["Adding photos & animations", 78], ["Final check", 90]];
const SEC_PLAN = { landing: ["Top bar + countdown", "Hero + main button", "What they get", "Host / proof", "Bonuses / offer", "Registration form", "FAQ", "Final call-to-action"], site1: ["Header", "Hero", "About", "Services", "Why us", "Testimonials", "Pricing", "FAQ", "Contact", "Footer"], multi: ["Sitemap", "Home", "About", "Services", "Work / proof", "Contact"] };
function BuildRun({ run, busy }) {
  const t = useElapsed(true), pct = run.done ? 100 : Math.min(97, Math.round(99 * (1 - Math.exp(-t / 38))));
  const step = run.done ? B_STEPS.length : B_STEPS.reduce((k, [, at], i) => (pct >= at ? i : k), 0);
  const plan = SEC_PLAN[run.type] || SEC_PLAN.landing, shown = Math.round((Math.max(0, pct - 22) / 70) * plan.length);
  return (
    <div className="cr br">
      <div className="cr-canvas">
        <div className="cr-chrome"><i /><i /><i /><span>{run.name || "your-new-page"}.html</span><em>{run.done ? "Ready ✓" : step >= 3 ? "Building…" : "Planning…"}</em></div>
        <div className="cr-view br-view">
          <div className="br-page" style={{ transform: `translateY(-${Math.max(0, Math.min(shown, plan.length) - 5) * 84}px)` }}>{plan.map((sx, k) => <div key={sx} className={"br-sec s" + (k % 4) + (k < shown || run.done ? " on" : "")}><span>{sx}</span><i /><i className="s" />{k % 4 === 1 && <div><i /><i /><i /></div>}</div>)}</div>
          {!run.done && <div className="cr-scan" />}
        </div>
      </div>
      <aside className="cr-agent">
        <div className="cr-h"><span className="cr-logo">✦</span><b>AI builder</b><em>{pct}%</em></div>
        <div className="cr-bar"><i style={{ width: pct + "%" }} /></div>
        <ol className="cr-steps">{B_STEPS.map(([l], k) => { const st = k < step ? "done" : k === step ? "on" : ""; return (
          <li key={l} className={st}><span className="cr-dot">{st === "done" ? "✓" : st === "on" ? <i /> : ""}</span>
            <div><b>{l}{k === 3 && step >= 3 ? <small> {Math.min(plan.length, shown)}/{plan.length} {run.type === "multi" ? "pages" : "sections"}</small> : null}</b>
              {k === 0 && <div className="br-brief">“{(run.brief || "").slice(0, 150)}{(run.brief || "").length > 150 ? "…" : ""}”</div>}
              {k === 1 && step >= 1 && <div className="br-chips">{plan.map((x) => <em key={x}>{x}</em>)}</div>}
              {k === 2 && step >= 2 && <div className="cr-theme">{(run.pal || ["#121852", "#f5b301", "#ffffff", "#22c55e"]).map((c) => <i key={c} style={{ background: c }} />)}<em>{run.pal ? "Your colour theme" : "From your brief"}</em></div>}
              {k === 3 && step === 3 && <div className="cr-prog"><i style={{ width: Math.min(100, (shown / plan.length) * 100) + "%" }} /></div>}
            </div></li>); })}</ol>
        <div className="cr-foot">{run.done ? <span className="br-ok">✓</span> : <span className="cr-spin" />}{run.done ? "Your page is ready — opening it…" : busy}</div>
      </aside>
    </div>
  );
}
const E_STEPS = ["Reading your request", "Finding the part to change", "Rewriting design & content", "Updating the preview"];
function EditRun() {
  const t = useElapsed(true), pct = Math.min(97, Math.round(99 * (1 - Math.exp(-t / 22)))), step = pct < 8 ? 0 : pct < 20 ? 1 : pct < 85 ? 2 : 3;
  return (<div className="aps-msg ai"><span className="aps-av">✦</span><div className="aps-run"><div className="aps-run-h"><b>Working on it</b><em>{pct}%</em></div><div className="cr-bar"><i style={{ width: pct + "%" }} /></div>
    <ol>{E_STEPS.map((l, k) => <li key={l} className={k < step ? "done" : k === step ? "on" : ""}><span>{k < step ? "✓" : k === step ? <i /> : ""}</span>{l}</li>)}</ol></div></div>);
}

export default function AiStudio({ mode = "new", studio: studio0 = "", type: type0 = "landing", name: name0 = "", prompt: prompt0 = "", integ = {}, onClose, onCreate, onApply, onSetupAI, onCanvas }) {
  /* v180: "Create with AI" opens a hub page first — pick Landing Page · Website · Clone, then that studio opens */
  const [studio, setStudioS] = useState(studio0 === "clone" ? "landing" : studio0), fromHub = useRef(!studio0 && !prompt0 && mode === "new");
  const [adv, setAdv] = useState(false), [pageLang, setPageLang] = useState("English");
  const [lib, setLib] = useState(false);
  const [dsg, setDsg] = useState(() => { try { return localStorage.getItem("lb_ai_dsg") || "random"; } catch { return "random"; } });
  const [pal, setPal] = useState(() => { try { return localStorage.getItem("lb_ai_pal") || "auto"; } catch { return "auto"; } });
  const [type, setType] = useState(type0), [name, setName] = useState(name0), [prompt, setPrompt] = useState(prompt0), [how, setHow] = useState("section");
  const [files, setFiles] = useState([]), [busy, setBusy] = useState(""), [err, setErr] = useState(""), [step, setStep] = useState(0), [capStage, setCapStage] = useState(null), [capList, setCapList] = useState(null), [pick, setPick] = useState(null);
  /* v170: three ways to start — describe it, clone a website link, or rebuild a screenshot */
  const [wPages, setWPages] = useState("multi");
  const [tab, setTab] = useState(studio === "clone" ? "url" : "prompt"), [cUrl, setCUrl] = useState(""), [cHow, setCHow] = useState("exact"), [cNote, setCNote] = useState(""), [run, setRun] = useState(null);
  const MAX_FILES = tab === "image" || studio ? MAX_SHOTS : MAX_FILES0;
  /* v178: studios have no option tabs — Clone switches by itself: screenshots added → clone from images, otherwise the link */
  const hasShots = files.some((f) => f.kind === "image");
  useEffect(() => { if (studio === "clone") setTab(hasShots ? "image" : "url"); else if (studio && tab !== "prompt") setTab("prompt"); }, [studio, hasShots]); // eslint-disable-line react-hooks/exhaustive-deps
  const [listen, setListen] = useState(""), [lang, setLang0] = useState(() => { try { return localStorage.getItem("lb_ai_lang") || "en-IN"; } catch { return "en-IN"; } }), [srv, setSrv] = useState(null);
  const setLang = (v) => { setLang0(v); try { localStorage.setItem("lb_ai_lang", v); } catch { /* ignore */ } };
  /* after AI builds: a preview you can keep changing by asking, then Save / Open in editor */
  const [res, setRes] = useState(null), [talk, setTalk] = useState(false);
  const [voiceOn, setVoice0] = useState(() => { try { return localStorage.getItem("lb_ai_voice") !== "0"; } catch { return true; } });
  const setVoice = (v) => { setVoice0(v); try { localStorage.setItem("lb_ai_voice", v ? "1" : "0"); } catch { /* ignore */ } };
  const firstImg = files.find((f) => f.kind === "image");
  const prompt0Ref = useRef(prompt0);
  const ai = browserAi(integ), taRef = useRef(null), rec = useRef(null), imgIn = useRef(null), docIn = useRef(null);
  useEffect(() => { if (!ai) serverAiReady().then(setSrv).catch(() => setSrv(false)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  prompt0Ref.current = prompt;
  /* v165: "clone / same design / like this" typed after pasting a picture → that picture becomes the design to copy */
  useEffect(() => { if (/\b(clone|cloning|screenshot|exact(ly)?|same (design|look|ui|layout|page)|like this|replicate|reference)\b/i.test(prompt) && files.some((f) => f.kind === "image" && !f.touched && f.use !== "copy")) setFiles((l) => l.map((f) => (f.kind === "image" && !f.touched ? { ...f, use: "copy" } : f))); }, [prompt, files]);
  useEffect(() => { const t = taRef.current; if (!t) return; t.style.height = "auto"; t.style.height = Math.min(Math.max(t.scrollHeight, 120), 320) + "px"; t.scrollTop = t.scrollHeight; }, [prompt]);
  useEffect(() => { if (res) setRun(null); }, [res]);
  /* v170: on the "Image to page" tab, Ctrl+V anywhere adds the screenshot */
  useEffect(() => {
    if ((tab !== "image" && studio !== "clone") || busy || res) return undefined;
    const h = (e) => { if (e.target && /^(TEXTAREA|INPUT)$/.test(e.target.tagName) && !(e.clipboardData && [...e.clipboardData.files].length)) return; onPaste(e); };
    window.addEventListener("paste", h); return () => window.removeEventListener("paste", h);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const goTab = () => {
    if (mode !== "new" || tab === "prompt") return go();
    if (tab === "photos") {
      if (!files.some((f) => f.kind === "image")) return setErr("Add your photos first — logo, your own photo, product or event pictures (button below, drag & drop, or Ctrl+V).");
      files.forEach((f) => { if (f.kind === "image") { f.use = "use"; f.touched = true; } });
      return go();
    }
    if (tab === "url") {
      let u = cUrl.trim(); if (!u) return setErr("Paste the website link first, e.g. https://example.com"); if (!/^https?:\/\//i.test(u)) u = "https://" + u;
      const extra = cNote.trim();
      return go(cHow === "exact" && !extra ? `clone this website ${u}` : `clone this website ${u} — rebuild it with clean, editable code and keep the same design${extra ? `. Changes: ${extra}` : ""}.`);
    }
    if (!files.some((f) => f.kind === "image")) return setErr("Paste (Ctrl+V), drop or add a screenshot of the design first.");
    files.forEach((f) => { if (f.kind === "image") { f.use = "copy"; f.touched = true; } });
    return go(`clone this screenshot exactly${cNote.trim() ? `. ${cNote.trim()}` : ""}`);
  };
  useEffect(() => { const k = (e) => { if (e.key === "Escape" && !busy && !res && !talk) onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [busy, onClose, res, talk]);
  useEffect(() => () => { try { rec.current && rec.current.stop(); } catch { /* ignore */ } }, []);
  const provName = ai ? (AI_PROVIDERS.find((p) => p.id === ai.provider) || {}).name : srv ? BRAND.product + " AI" : "";
  const ready = !!ai || srv === true;

  /* ---- attachments ---- */
  const addImages = async (list) => {
    setErr("");
    for (const f of [...list]) {
      if (files.length >= MAX_FILES) { setErr(`Up to ${MAX_FILES} files.`); break; }
      try { const r = await shrink(f); setFiles((x) => (x.length >= MAX_FILES ? x : [...x, { kind: "image", name: f.name, mime: r.forAi.slice(5, r.forAi.indexOf(";")), b64: r.forAi.split(",")[1], page: r.forPage, ref: r.forRef, thumb: r.forAi, use: /design|replicate|copy|clone|screenshot|exact|same as|like this|reference/i.test(prompt0Ref.current || "") ? "copy" : "use" }])); }
      catch (e) { setErr(e.message); }
    }
  };
  const addDocs = async (list) => {
    setErr("");
    for (const f of [...list]) {
      if (files.length >= MAX_FILES) { setErr(`Up to ${MAX_FILES} files.`); break; }
      try { const d = await readDoc(f); setFiles((x) => (x.length >= MAX_FILES ? x : [...x, d])); } catch (e) { setErr(e.message); }
    }
  };
  /* v165: Ctrl+V a screenshot straight into the box */
  const onPaste = (e) => { const fl = [...((e.clipboardData && e.clipboardData.files) || [])].filter((f) => /^image\//.test(f.type)); if (!fl.length) return; e.preventDefault(); addImages(fl.map((f, k) => (f.name && !/^image\.\w+$/i.test(f.name) ? f : new File([f], `screenshot-${files.length + k + 1}.png`, { type: f.type })))); };
  const onDrop = (e) => { e.preventDefault(); const l = [...e.dataTransfer.files]; addImages(l.filter((f) => /^image\//.test(f.type))); addDocs(l.filter((f) => !/^image\//.test(f.type))); };

  /* ---- speak instead of typing ---- */
  /* where = "brief" (the big box) or "edit" (the change box on the preview) */
  const mic = (where = "brief", cur = prompt, set = setPrompt) => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return setErr("Speaking isn't supported in this browser — use Chrome or Edge.");
    if (listen) { try { rec.current.stop(); } catch { /* ignore */ } return; }
    const r = new SR(); r.lang = lang; r.interimResults = true; r.continuous = true; rec.current = r;
    const base = cur ? cur.replace(/\s*$/, " ") : ""; let fin = "";
    r.onresult = (e) => { let inter = ""; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t + " "; else inter += t; } set(base + fin + inter); };
    r.onerror = (e) => { if (e.error !== "no-speech" && e.error !== "aborted") setErr(e.error === "not-allowed" ? "Allow the microphone for this site (lock icon in the address bar)." : "Mic: " + e.error); };
    r.onend = () => setListen("");
    try { r.start(); setListen(where); setErr(""); } catch { setListen(""); }
  };
  const stopMic = () => { try { rec.current && rec.current.stop(); } catch { /* ignore */ } };

  /* ---- create ---- */
  const STEPS = ["Reading your brief and files…", "Planning the sections…", "Writing the words…", "Designing the layout…", "Making it mobile-friendly…", "Almost there…"];
  useEffect(() => { if (!busy) return; setStep(0); const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 9000); return () => clearInterval(t); }, [busy]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = async (said) => {
    const prompt = typeof said === "string" ? said : prompt0Ref.current;
    if (listen) stopMic();
    if (prompt.trim().length < 12 && !files.some((f) => f.kind !== "image") && !(files.length && /\b(clone|copy|same|exact)/i.test(prompt))) return setErr("Describe what you want in a sentence or two — or attach a document about your business.");
    if (!ready) return setErr("Connect an AI first.");
    const R = (o) => setRun((x) => (x ? { ...x, ...o } : x));
    setErr(""); setBusy(mode === "editor" && how === "section" ? "Building your section…" : "Building your " + (type === "website" ? "website" : "page") + "…");
    try {
      /* v122: pictures you didn't set by hand follow your words — "reference / same design / like this" → copy the design; "add / use these photos" → put them in */
      const wantCopy = /\b(clone|cloning|screenshot|exact(ly)?|pixel|reference|refrence|same (design|look|ui|layout|style)|similar|like this|look like|replicate|copy (the |this )?(design|ui|layout)|inspired)/i.test(prompt), wantUse = /\b(add|use|put|include|insert)\b[^.]{0,30}\b(images?|photos?|pictures?|pics?|logo)\b/i.test(prompt);
      if (wantCopy !== wantUse) files.forEach((f) => { if (f.kind === "image" && !f.touched) f.use = wantCopy ? "copy" : "use"; });
      /* v118: each picture is either "use" (put this photo in the page) or "copy" (recreate this design) */
      const refs = files.filter((f) => f.kind === "image" && f.use === "copy"), imgs = files.filter((f) => f.kind === "image" && f.use !== "copy"), docs = files.filter((f) => f.kind === "doc");
      /* your photos are saved as files on your server first, so the new page only keeps their links (small, never fills the browser) */
      for (const f of imgs) if (/^data:/.test(f.page)) { try { const u = await imgPut(f.page); if (u) f.page = u; } catch { /* keep it inside the page */ } }
      const send = [...refs, ...imgs, ...files.filter((f) => f.kind === "pdf")].map((f) => ({ kind: f.kind, mime: f.mime, b64: f.b64, name: f.name }));
      const bn = (prompt.match(/Business name:\s*([^\n.]{2,50})/i) || [])[1];
      const hostIn = (prompt.match(/\b(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)/i) || [])[1];
      const n = name.trim() || (bn && bn.trim()) || (/^clone this screenshot/i.test(prompt) ? "Page from screenshot" : "") || (hostIn && /^\s*(\S+\s+){0,4}(https?:\/\/|www\.)/i.test(prompt) && /^\s*(https?:\/\/|www\.|clone|copy)/i.test(prompt) ? "Copy of " + hostIn : "") || prompt.trim().split(/[,.:\n]/)[0].slice(0, 40) || (docs[0] && docs[0].name.replace(/\.\w+$/, "")) || "AI page";
      let brief = (mode === "new" ? `Business / page name: ${n}\n` : "") + `Brief: ${prompt.trim() || "Use the attached information."}`;
      /* v271: colour theme — the one you picked, or a random one (unless your brief already names colours) */
      let palUse = null;
      if (studio !== "clone" && !(mode === "editor" && how === "section")) {
        const hexes = [...new Set((prompt.match(/#[0-9a-f]{6}\b/gi) || []).map((x) => x.toLowerCase()))];
        palUse = pal === "random" || (pal === "auto" && hexes.length < 2) ? PALS[Math.floor(Math.random() * PALS.length)] : PALS.find((x) => x[0] === pal) || null;
        if (!palUse && hexes.length >= 2) palUse = ["mine", "From your prompt", hexes.slice(0, 4)];   /* v272: show the colours your prompt asks for */
        else if (palUse) brief += `\n\nCOLOUR THEME (${pal === "auto" ? "use this palette unless the brief above clearly names its own colours" : "use exactly this palette, ignore other colours above"}): ${palUse[1]} — ${palUse[2].join(", ")}. Use the first colour for the hero / dark bands, the second for ALL buttons and highlights (with readable text on it), the others for tinted cards and backgrounds.`;
      }
      if (studio !== "clone" && !(mode === "editor" && how === "section") && dsg !== "none") {
        const ds = dsg === "random" ? DESIGNS[Math.floor(Math.random() * DESIGNS.length)] : DESIGNS.find((x) => x[0] === dsg);
        const named = DESIGNS.find((x) => new RegExp("design style\\s*:\\s*" + x[1].replace(/[()]/g, "\\$&"), "i").test(prompt));   /* v275: a prompt names a style → give the AI that style's full recipe */
        if (named) brief += `\n\nDESIGN STYLE "${named[1]}" means: ${named[2]}.`;
        else if (ds && !/design style\s*:/i.test(prompt)) brief += `\n\nDESIGN STYLE (make the whole page in this style, unless the brief above clearly asks for another look): ${ds[1]} — ${ds[2]}. Make it feel unique — not the usual split hero + marquee template.`;
      }
      if (pageLang && pageLang !== "English") brief += `\n\nLANGUAGE: write ALL visible text on the page (headings, buttons, form labels, FAQ, footer) in ${pageLang}. Keep brand names, prices and numbers as they are.`;
      /* v122: website links in the request → read them, and give their HTML / CSS to the AI */
      const urls = [...new Set((prompt.match(/\bhttps?:\/\/[^\s"'<>)]+|\bwww\.[^\s"'<>)]+/gi) || []).map((u) => u.replace(/[.,;]+$/, "")))].slice(0, 2);
      /* v154: CLONE mode — "clone / copy this website / exact replica", or just a link → a faithful copy of that site */
      const rest = prompt.replace(/\bhttps?:\/\/[^\s"'<>)]+|\bwww\.[^\s"'<>)]+/gi, "").trim();
      const clone = false;   /* v220: copying (cloning) other websites was removed — a link is only used as inspiration */
      let thin = false, cloneRef = null;
      /* v155: just "clone this" (no other wishes) → an EXACT copy from the site's real code; with extra wishes → the AI rebuilds it */
      const wishes = rest.replace(/\b(clone|cloning|clon|this|that|the|website|web|site|page|landing|exactly|exact|copy|of|it|please|plz|same|pixel|perfect|replica|replicate|duplicate|make|create|a|an|for|me|my|1:1|100|percent|%|and|with|everything|all|design|ui|animations?)\b/gi, "").replace(/[^a-z0-9]/gi, "");
      const exact = clone && wishes.length < 12;
      /* v165: a screenshot of a design + no website link → rebuild THAT design exactly, then check it in a real browser */
      const shot = mode === "new" && !urls.length && refs.length > 0;
      /* v157: a real browser on your server studies the site first (screenshots, design system, the page after its JavaScript ran) */
      let cap = null, capErr = "";
      if (clone) {
        setBusy("Studying " + urls[0].replace(/^https?:\/\//, "").slice(0, 40) + "…"); setCapStage(0); setRun({ kind: "url", url: urls[0], step: 0 });
        try {
          const { job } = await capStart(urls[0]);
          await capWait(job, (st) => { if (st.stage >= 0) setCapStage(Math.min(st.stage, 4)); });
          const r = await capResult(job, true); let top = "", mob = "";
          try { [top, mob] = await Promise.all([capShot(job, "desktop.jpg"), capShot(job, "mobile.jpg")]); } catch { /* the report loads them later */ }
          cap = { job, r, top, mob }; setCapStage(5);
          const tk = r.tokens || {}, col = tk.color || {}, fo = tk.font || {};
          R({ step: 1, shot: top, colors: [...new Set([col.primary, col.accent, col.text, col.background, col.surface].filter((c) => /^#[0-9a-f]{3,8}$/i.test(c || "")))].slice(0, 5), fonts: [...new Set([fo.heading, fo.body].filter(Boolean).map((f) => String(f).split(",")[0].replace(/["']/g, "").trim()))].slice(0, 2), secs: ((r.extraction && r.extraction.structure) || []).length || 8 });
          await new Promise((ok) => setTimeout(ok, 1100));
        } catch (e) { setCapStage(null); if (e.code !== "CAPTURE_OFF") capErr = e.message; R({ step: 1 }); }
      }
      for (const u of urls) {
        if (cap && u === urls[0]) {
          const r = cap.r, body = (String(r.html || "").match(/<body[\s\S]*<\/body>/i) || [r.html || ""])[0];
          cloneRef = { url: r.url, title: r.title, html: body, css: r.css || "", fonts: r.fonts || [], pages: (r.extraction && r.extraction.pages) || [], thin: !!r.thin, htmlFull: true }; thin = cloneRef.thin;
          brief += `\n\nCLONE THIS WEBSITE: ${r.url}${r.title ? ` ("${r.title}")` : ""}. It was opened in a real browser and measured — the DESIGN.md, the design tokens, the screenshots and the rendered HTML/CSS below are the SOURCE OF TRUTH. Reproduce it as exactly as possible — same sections in the same order, layout, colours, fonts, sizes, spacing, images, icons, texts, animations and mobile behaviour; never invent a generic design.${rest.length > 0 ? ` The user's own words (apply them, keep everything else the same): ${rest}` : ""}`
            + (cloneRef.fonts.length ? `\nFONT LINKS used by the site (put these <link>s in <head>): ${cloneRef.fonts.join(" , ")}` : "")
            + (type === "website" && cloneRef.pages.length ? `\nTHE SITE'S OTHER PAGES (from its menu): ${cloneRef.pages.slice(0, 6).map((x) => x.text).join(", ")}` : "")
            + (cap.top ? `\nATTACHED SCREENSHOTS: the LAST ${cap.mob ? "two" : ""} attached images are the original website${cap.mob ? " at 1440px (full page) and on a 390px phone" : " at 1440px"} — match them.` : "")
            + `\n--- DESIGN.md (measured) ---\n${String(r.designMd || "").slice(0, 16000)}\n--- DESIGN TOKENS (JSON) ---\n${JSON.stringify(r.tokens || {}).slice(0, 8000)}`
            + `\n--- REFERENCE CSS (rendered page, only rules in use) ---\n${cloneRef.css.slice(0, 60000)}\n--- REFERENCE HTML (rendered body) ---\n${cloneRef.html.slice(0, 80000)}\n--- END REFERENCE ---`;
          if (cap.top) send.push({ kind: "image", mime: "image/jpeg", b64: cap.top.split(",")[1], name: "original-desktop.jpg" });
          if (cap.mob) send.push({ kind: "image", mime: "image/jpeg", b64: cap.mob.split(",")[1], name: "original-mobile.jpg" });
          continue;
        }
        setBusy((clone ? "Copying " : "Reading ") + u.replace(/^https?:\/\//, "").slice(0, 40) + "…");
        try {
          const r = await refFetch(u, clone, exact && !cloneRef);
          if (clone) {
            thin = thin || r.thin; if (!cloneRef) cloneRef = r;
            brief += `\n\nCLONE THIS WEBSITE: ${r.url}${r.title ? ` ("${r.title}")` : ""}. Reproduce it as exactly as possible — same sections in the same order, same layout, colours, fonts, sizes, spacing, images, icons, texts, animations and mobile behaviour.${rest.length > 0 ? ` The user's own words (apply them, keep everything else the same): ${rest}` : ""}`
              + (r.fonts && r.fonts.length ? `\nFONT LINKS used by the site (put these <link>s in <head>): ${r.fonts.join(" , ")}` : "")
              + (type === "website" && r.pages && r.pages.length ? `\nTHE SITE'S OTHER PAGES (from its menu): ${r.pages.slice(0, 6).map((x) => x.text).join(", ")}` : "")
              + (r.thin ? "\nNOTE: this site builds most of its content with JavaScript, so the HTML below is incomplete — rely on the attached screenshots (if any) for the missing parts." : "")
              + (r.htmlFull === false ? "\nNOTE: the reference HTML below was cut because the page is very long — continue the remaining sections in the same style, matching the CSS." : "")
              + `\n--- REFERENCE CSS (only the rules this page uses; image and font addresses are absolute) ---\n${(r.css || "(none)").slice(0, 70000)}\n--- REFERENCE HTML (body; image addresses are absolute) ---\n${(r.html || "").slice(0, 90000)}\n--- END REFERENCE ---`;
            continue;
          }
          brief += `\n\nREFERENCE WEBSITE ${r.url}${r.title ? ` ("${r.title}")` : ""} — its real HTML and CSS are below.\n${wantUse && !wantCopy ? "The user wants to USE ITS CONTENT/DETAILS: take the facts, texts, offers and details from it, but make your own premium design." : "Unless the user says otherwise, REPLICATE ITS DESIGN as exactly as possible: same section order and layout, same colour palette (exact hex values from the CSS), same fonts, sizes, spacing, corner rounding, shadows, buttons, cards, header and footer style. Keep it fully responsive. Put the user's own business details and words in it; keep the reference's texts only where the user gave none."}\n--- REFERENCE CSS ---\n${r.css || "(none)"}\n--- REFERENCE HTML ---\n${r.html}\n--- END REFERENCE ---`;
        } catch (e) { brief += `\n\n(The user mentioned ${u}, but it could not be opened: ${e.message}. Follow the description instead.)`; }
      }
      /* v157: visual QA — the copy is drawn in the same browser and compared with the original screenshots; an AI copy gets one fix-up pass */
      const qa = async (pagesQ, allowFix) => {
        if (!cap) return null;
        setCapStage(6); setBusy("Comparing with the original…"); R({ step: 4 });
        try {
          const cmpOnce = async (html) => { await capCompare(cap.job, html); await capWait(cap.job, () => {}); return capCompareResult(cap.job); };
          let cmp = await cmpOnce(pagesQ[0].html);
          if (allowFix && cmp.score != null && cmp.score < 88 && cap.top) {
            setBusy(`Fixing the differences (${cmp.score}% match)…`);
            const copyShot = await capShot(cap.job, "copy-desktop.jpg");
            const report = (cmp.worst || []).map((w) => `${w.viewport} y ${w.from}-${w.to}px: ${w.score}% similar`).join("\n") + `\nDesktop page height: original ${cmp.viewports.desktop ? cmp.viewports.desktop.heightOriginal : "?"}px, copy ${cmp.viewports.desktop ? cmp.viewports.desktop.heightCopy : "?"}px`;
            const fixed = await aiRefineClone(ai, pagesQ[0].html, [{ kind: "image", mime: "image/jpeg", b64: cap.top.split(",")[1], name: "original.jpg" }, { kind: "image", mime: "image/jpeg", b64: copyShot.split(",")[1], name: "copy.jpg" }], report);
            const cmp2 = await cmpOnce(fixed);
            if ((cmp2.score || 0) >= (cmp.score || 0)) { pagesQ[0] = { ...pagesQ[0], html: fixed }; cmp = { ...cmp2, before: cmp.score }; }
          }
          setCapStage(7); return cmp;
        } catch (e) { return { error: e.message }; }
      };
      /* v169: the site's fonts + pictures → copies on your server (the clone keeps the real fonts and never breaks if the site changes) */
      const keepAssets = async () => { if (!cap) return {}; try { setBusy("Saving the site's fonts & pictures…"); return await capKeep(cap.job); } catch { return {}; } };
      /* v165: the copy is drawn in your server's real browser and compared with the screenshot; below 88% the AI gets one fix-up pass with both pictures */
      const shotQa = async (pagesQ, refsQ) => {
        try {
          setCapStage(4); setBusy("Checking the copy against your screenshot…"); R({ step: 4 });
          const orig = await stackShots(refsQ); if (!orig) return null;
          const job = await capRef(orig);
          const cmpOnce = async (html) => { await capCompare(job, html); await capWait(job, () => {}); return capCompareResult(job); };
          setCapStage(5); let cmp = await cmpOnce(pagesQ[0].html);
          if (cmp.score != null && cmp.score < 88) {
            setCapStage(6); setBusy(`Fixing the differences (${cmp.score}% match)…`);
            const copyShot = await capShot(job, "copy-desktop.jpg");
            const report = (cmp.worst || []).map((w) => `y ${w.from}-${w.to}px: ${w.score}% similar`).join("\n") + `\nPage height: screenshot ${cmp.viewports.desktop ? cmp.viewports.desktop.heightOriginal : "?"}px, copy ${cmp.viewports.desktop ? cmp.viewports.desktop.heightCopy : "?"}px`;
            const fixed = await aiRefineClone(ai, pagesQ[0].html, [{ kind: "image", mime: "image/jpeg", b64: orig.split(",")[1], name: "screenshot.jpg" }, { kind: "image", mime: "image/jpeg", b64: copyShot.split(",")[1], name: "copy.jpg" }], report);
            const cmp2 = await cmpOnce(fixed);
            if ((cmp2.score || 0) >= (cmp.score || 0)) { pagesQ[0] = { ...pagesQ[0], html: fixed }; cmp = { ...cmp2, before: cmp.score }; }
          }
          setCapStage(7); return cmp;
        } catch (e) { return /CAPTURE_OFF/.test(e.code || e.message) ? null : { error: e.message }; }
      };
      const shotLine = (cmp) => "Rebuilt from your screenshot." + (cmp && cmp.score != null ? ` Visual check in a real browser: ${cmp.score}% match${cmp.before != null ? ` (was ${cmp.before}% before the AI fix-up)` : ""}.` : cmp && cmp.error ? ` (The visual check didn't finish: ${cmp.error})` : "") + " Tell me any change — or paste another screenshot here to fix a part.";
      const capInfo = (cmp) => cap ? { job: cap.job, url: cap.r.url, title: cap.r.title, tokens: cap.r.tokens, designMd: cap.r.designMd, ex: cap.r.extraction, shots: cap.r.shots, cmp } : null;
      const qaLine = (cmp) => !cmp ? "" : cmp.error ? ` (The visual check didn't finish: ${cmp.error})` : cmp.score != null ? ` Visual check in a real browser: ${cmp.score}% match with the original${cmp.before != null ? ` (was ${cmp.before}% before the AI fix-up)` : ""} — see the Clone report.${(cmp.fontErrors || []).length ? ` Fonts that didn't load: ${cmp.fontErrors.join(", ")}.` : ""}` : "";
      if (exact && cloneRef && !cloneRef.thin) {
        /* the exact copy: home page + (for a website) up to 4 pages from its menu, linked to each other */
        R({ step: 2, fast: true }); await new Promise((ok) => setTimeout(ok, 1500));
        const list = [{ name: "Home", file: "index.html", r: cloneRef }];
        const slugOf = (t, k) => (String(t).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "page" + k) + ".html";
        /* v169: you choose the pages (up to 10) — each is opened in the real browser too, then they're linked to each other */
        if (type === "website" && cap && (cloneRef.pages || []).length) {
          /* Clone Studio: no questions — every page in the site's menu (up to 10) is copied automatically */
          const picked = studio === "clone" ? cloneRef.pages.slice(0, 10) : await new Promise((done) => setPick({ list: cloneRef.pages.slice(0, 24), sel: cloneRef.pages.slice(0, 4).map((x) => x.url), done }));
          if (picked.length) {
            try {
              setBusy(`Copying ${picked.length} more page${picked.length > 1 ? "s" : ""}…`);
              await capPages(cap.job, picked.map((x) => x.url));
              await capWait(cap.job, (st) => { if (st.label) setBusy(st.label + "…"); }, 60000 + picked.length * 45000);
              const rows = (await capPage(cap.job)).pages || [];
              for (let k = 0; k < rows.length; k++) {
                if (rows[k].error) continue;
                try { const r2 = await capPage(cap.job, k); const body = (String(r2.html || "").match(/<body[\s\S]*<\/body>/i) || [r2.html || ""])[0];
                  const used = new Set(list.map((x) => x.file)); let f = slugOf(picked[k].text, k + 1); if (used.has(f)) f = f.replace(/\.html$/, "-" + (k + 1) + ".html");
                  list.push({ name: picked[k].text, file: f, url: picked[k].url, url2: rows[k].final, r: { url: rows[k].final || picked[k].url, title: rows[k].title, html: body, css: r2.css || "", fonts: cloneRef.fonts } }); } catch { /* skip that page */ }
              }
            } catch (e) { setErr("Some pages couldn't be copied: " + e.message); }
          }
        } else if (type === "website") for (const pgx of (cloneRef.pages || []).slice(0, 4)) {
          setBusy("Copying " + pgx.text + "…");
          try { const r2 = await refFetch(pgx.url, true, true); if (!r2.thin) list.push({ name: pgx.text, file: (pgx.text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "page" + list.length) + ".html", r: r2, url: pgx.url }); } catch { /* skip that page */ }
        }
        const urlOf = (x) => String(x || "").replace(/[?#].*$/, "").replace(/\/$/, "");
        R({ step: 3, note: `${list.length} page${list.length > 1 ? "s" : ""} · fonts & pictures saved on your server` });
        const map = list.flatMap((x, k) => [[urlOf(k ? x.url : cloneRef.url), x.file], ...(x.url2 ? [[urlOf(x.url2), x.file]] : [])]);
        const kept = cap ? await keepAssets() : {};
        const pagesX = list.map((x) => { let h = useKept(exactCopyHtml(x.r), kept); map.forEach(([from, to]) => { if (from) h = h.split(`href="${from}/"`).join(`href="${to}"`).split(`href="${from}"`).join(`href="${to}"`); }); h = relinkPages(h, map, x.file); return pg(x.name, x.file, h); });
        const cmp = await qa(pagesX, false);
        setRes({ name: n, type, pages: pagesX, hist: [], cap: capInfo(cmp), note: `Exact copy made from the website's own code${cap ? " as your browser sees it (after its JavaScript ran)" : ""} — HTML + CSS${list.length > 1 ? `, ${list.length} pages linked to each other` : ""}${Object.keys(kept).length ? `, ${Object.keys(kept).length} fonts & pictures saved on your server` : ""}. Its scripts are removed; scroll animations now run on Crecapo.${qaLine(cmp)} Tell me any change you want.` });
        setBusy(""); setCapStage(null); return;
      }
      setBusy(mode === "editor" && how === "section" ? "Building your section…" : "Building your " + (type === "website" ? "website" : "page") + "…");
      docs.forEach((d) => { brief += `\n\nInformation from the user's document "${d.name}" (use it for real content — names, prices, dates, services):\n${d.text}`; });
      if (files.some((f) => f.kind === "pdf")) brief += `\n\nThe attached PDF is the user's own material — use its real details.`;
      if (refs.length) brief += `\n\nDESIGN TO COPY: the first ${refs.length} attached picture(s) (${refs.map((f) => f.name).join(", ")}) are screenshots of a design the user wants. REPLICATE THAT DESIGN AS EXACTLY AS POSSIBLE: the same sections in the same order, the same layout and columns, the same colours (read the exact hex colours from the picture), the same background style and gradients, the same font style and sizes, spacing, corner rounding, shadows, button shapes and colours, card styles, icons, badges, header and footer. Recreate it with real HTML/CSS (fully responsive) — never put these screenshots into the page as images. Keep the visible text from the screenshot unless the brief gives other content; if the brief describes a different business, keep the design and change only the words.${imgs.length ? "" : " For photos inside the design use fitting stock photos."}`;
      if (imgs.length) brief += `\n\nThe user attached ${imgs.length} photo(s) to use in the page${refs.length ? ` (the attached pictures after the design screenshot${refs.length > 1 ? "s" : ""})` : ""}, in this order: ${imgs.map((f, i) => `${i + 1}) ${f.name}`).join(", ")}. Look at them for content and colours. These are the user's REAL pictures — you MUST use every one of them in the page instead of stock photos: put each where it fits best (logo in the header, the main photo in the hero, products/services cards, gallery, team, about). Write exactly <img src="lb-img:1">, <img src="lb-img:2"> … (or background-image:url('lb-img:1') in CSS). Do not use any other image URLs for those spots.`;
      /* put YOUR pictures into the page: where the AI placed them (lb-img:N) — and any it forgot replace its stock / placeholder
         pictures in order, or (if there are none) go into a gallery before the footer. So every uploaded picture is used. */
      /* v179: an <img> with a made-up address (host.jpg, /images/…, lb-img:9 that doesn't exist) gets a real stock photo for its alt text */
      const fixSrc = (h) => h.replace(/<img\b[^>]*>/gi, (tag) => {
        const m = tag.match(/\ssrc\s*=\s*(["'])(.*?)\1/i), src = m ? m[2].trim() : "";
        if (/^(https?:|data:|blob:)/i.test(src) || src.indexOf("/sites/") === 0) return tag;
        const alt = ((tag.match(/\salt\s*=\s*(["'])(.*?)\1/i) || [])[2] || "").toLowerCase();
        const kw = (alt.match(/[a-z]{4,}/g) || ["business"]).filter((w) => !/^(photo|image|picture|with|from|your|this|that)$/.test(w)).slice(0, 2).join(",") || "business";
        const url = `https://loremflickr.com/1000/700/${kw}?lock=${(alt.length * 37 + src.length * 11) % 997 + 1}`;
        return m ? tag.replace(m[0], ` src="${url}"`) : tag.replace(/<img\b/i, `<img src="${url}"`);
      });
      const put = (h) => fixSrc(imgs.reduce((x, f, i) => x.split(`lb-img:${i + 1}`).join(f.page), h));
      const useAll = (htmls, sectionOnly = false) => {
        const left = imgs.filter((f, i) => !htmls.some((h) => h.includes(`lb-img:${i + 1}`)));
        let out = htmls.map(put); if (!left.length) return out;
        const d = new DOMParser().parseFromString(sectionOnly ? `<!DOCTYPE html><html><body>${out[0]}</body></html>` : out[0], "text/html");
        const stock = [...d.querySelectorAll("img")].filter((im) => { const src = im.getAttribute("src") || ""; return !/^data:image|\/sites\/_u\//.test(src) && !/logo|icon|avatar/i.test((im.getAttribute("alt") || "") + " " + (im.className || "")); });
        const rest = [];
        left.forEach((f, k) => { if (stock[k]) { stock[k].setAttribute("src", f.page); stock[k].removeAttribute("srcset"); if (!stock[k].getAttribute("alt")) stock[k].setAttribute("alt", f.name.replace(/\.\w+$/, "")); stock[k].style.objectFit = stock[k].style.objectFit || "cover"; } else rest.push(f); });
        /* background placeholders: url(https://…unsplash/placehold…) */
        if (rest.length) [...d.querySelectorAll("[style*='url(']")].forEach((el) => { if (rest.length && /url\((['"]?)https?:\/\/[^)]*(unsplash|placehold|picsum|pexels|via\.placeholder|dummyimage)/i.test(el.getAttribute("style"))) el.setAttribute("style", el.getAttribute("style").replace(/url\((['"]?)https?:\/\/[^)]*\)/i, `url('${rest.shift().page}')`)); });
        if (rest.length) {
          const g = d.createElement("section"); g.setAttribute("data-lb-name", "Gallery"); g.setAttribute("style", "padding:56px 24px");
          g.innerHTML = `<div style="max-width:1140px;margin:0 auto"><h2 style="text-align:center;margin:0 0 24px">Gallery</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px">${rest.map((f) => `<img src="${f.page}" alt="${f.name.replace(/\.\w+$/, "").replace(/"/g, "")}" style="width:100%;height:240px;object-fit:cover;border-radius:16px" loading="lazy">`).join("")}</div></div>`;
          const foot = [...d.body.children].reverse().find((x) => x.tagName === "FOOTER"); foot ? foot.before(g) : d.body.appendChild(g);
        }
        out[0] = sectionOnly ? d.body.innerHTML : "<!DOCTYPE html>\n" + d.documentElement.outerHTML;
        return out;
      };
      if (mode === "editor") {
        if (how === "section") { const h = await aiSection(ai || {}, brief, send); onApply({ how: "section", html: useAll([h], true)[0] }); }
        else { const pages = await aiWebsite(ai || {}, brief, false, send, type === "website" ? "site1" : "landing"); onApply({ how: "page", html: useAll([pages[0].html])[0] }); }
      } else {
        if (cap) setCapStage(5);
        if (shot) { setCapList(SHOT_STEPS); setCapStage(0); setTimeout(() => setCapStage((x) => (x === 0 ? 1 : x)), 4000); setTimeout(() => setCapStage((x) => (x === 1 ? 2 : x)), 12000); setTimeout(() => setCapStage((x) => (x === 2 ? 3 : x)), 22000); }
        if (shot) setRun({ kind: "image", shot: refs[0].ref || refs[0].thumb, names: refs.map((f) => f.name).join(", "), step: 1, secs: 10 });
        if (shot || clone) setTimeout(() => R({ step: 2, fast: false }), shot ? 2500 : 0);
        const plainNew = !shot && !clone;
        /* v175: each studio has its own generator — landing = one short campaign page · website = AI-planned pages (or one long page) */
        const siteMulti = type === "website" && !(studio === "website" && wPages === "single"), genKind = type === "landing" ? "landing" : siteMulti ? "multi" : "site1";
        if (plainNew) setRun({ kind: "build", pal: palUse ? palUse[2] : null, type: genKind, name: (n || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40), brief: prompt.trim() || brief.slice(0, 200) });
        const sendShot = shot ? [...refs.map((f) => ({ kind: "image", mime: "image/jpeg", b64: (f.ref || f.thumb).split(",")[1], name: f.name })), ...send.slice(refs.length)] : send;
        const pages = shot ? await aiShotClone(ai || {}, brief + `\n\nSCREENSHOT CLONE: rebuild the design in the first ${refs.length} attached screenshot(s) exactly (they are one page, top to bottom).`, sendShot) : clone ? await aiClone(ai || {}, brief, type === "website", send) : await aiWebsite(ai || {}, brief, siteMulti, send, genKind);
        if (plainNew) { R({ done: true }); await new Promise((ok) => setTimeout(ok, 900)); }
        R({ step: 3 });
        const keptAI = clone && cap ? await keepAssets() : {};
        const done = useAll(pages.map((p) => useKept(p.html, keptAI))), pagesY = pages.map((p, i) => pg(p.name, p.file, done[i]));
        const cmp = clone ? await qa(pagesY, true) : shot ? await shotQa(pagesY, refs) : null;
        if (shot) { setRes({ name: n, type, pages: pagesY, hist: [], note: shotLine(cmp) }); setBusy(""); setCapStage(null); setCapList(null); return; }
        setRes({ name: n, type, pages: pagesY, hist: [], ...(cap ? { cap: capInfo(cmp), note: `Rebuilt by AI from the measured design (DESIGN.md + screenshots).${qaLine(cmp)} Tell me any change you want.` } : capErr ? { note: `The browser couldn't study this site (${capErr}), so the quicker method was used. Tell me any change you want.` } : {}) }); setBusy(""); setCapStage(null);
        if (clone && thin && !refs.length) setErr("This website builds most of its content with JavaScript, so only part of it could be read. For a closer copy, add full-page screenshots of it (as “Copy design”) and create again.");
      }
    } catch (e) { setErr(e.message === "NO_AI_KEY" ? "Connect an AI first." : e.message); setBusy(""); setCapStage(null); setCapList(null); setRun(null); }
  };

  if (res) return <StudioPreview onCanvas={onCanvas ? (r) => onCanvas(r) : null} res={res} setRes={setRes} ai={ai} lang={lang} mic={mic} listen={listen} stopMic={stopMic} err={err} setErr={setErr}
    onBack={() => { setRes(null); setErr(""); }} onDone={(how) => onCreate(res.name, res.pages, res.type, how)} />;

  const pickBox = pick && <div className="pk-ov"><div className="pk-box">
          <div className="pk-h"><b>Which pages should be copied?</b><small>Found {pick.list.length} pages on this website · choose up to 10 · they'll be linked to each other</small></div>
          <div className="pk-list">{pick.list.map((x) => { const on = pick.sel.includes(x.url); let pth = x.url; try { pth = new URL(x.url).pathname; } catch { /* */ } return (
            <label key={x.url} className={"pk-row" + (on ? " on" : "")}><input type="checkbox" checked={on} disabled={!on && pick.sel.length >= 10} onChange={() => setPick((p) => ({ ...p, sel: on ? p.sel.filter((u) => u !== x.url) : [...p.sel, x.url] }))} /><span><b>{x.text}</b><small>{pth}</small></span></label>); })}</div>
          <div className="pk-f"><span>{pick.sel.length} of 10 selected · plus the home page</span><div className="grow" />
            <button className="pk-g" onClick={() => { pick.done([]); setPick(null); }}>Only the home page</button>
            <button className="pk-p" onClick={() => { pick.done(pick.list.filter((x) => pick.sel.includes(x.url))); setPick(null); }}>Copy {pick.sel.length + 1} pages →</button></div>
        </div></div>;
  const boxInner = (<>
            {mode === "new" && tab === "url" ? <div className="ais-url">
              <label className="ais-uin"><span>🔗</span><input value={cUrl} onChange={(e) => setCUrl(e.target.value)} placeholder="https://website-to-copy.com" disabled={!!busy} autoFocus onKeyDown={(e) => { if (e.key === "Enter") goTab(); }} /></label>
              <div className="ais-how">{[["exact", "Exact copy", "The site's own code, as your browser sees it — closest match"], ["ai", "Rebuild with AI", "Clean, easy-to-edit code with the same design"]].map(([k, l, d]) => <button key={k} className={cHow === k ? "on" : ""} onClick={() => setCHow(k)} disabled={!!busy}><i />{l}<small>{d}</small></button>)}</div>
              <input className="ais-note" value={cNote} onChange={(e) => setCNote(e.target.value)} placeholder="Changes (optional) — e.g. use my business name “Komal Studio” and a blue colour" disabled={!!busy} />
              {studio === "clone" && <button type="button" className="ais-orshot" onClick={() => !busy && imgIn.current.click()} disabled={!!busy}><Ico d={I_IMG} s={18} /><span><b>No link? Clone from screenshots instead</b><small>Click, drop or paste (Ctrl+V) up to {MAX_SHOTS} screenshots of one page</small></span></button>}
              <p className="ais-legal">{studio === "clone" ? "Whole website = every page in its menu (up to 10) is copied automatically, with its fonts, pictures and mobile layout." : "Website type above = choose more pages to copy."} Only clone websites you own or have permission to copy.</p>
            </div> : mode === "new" && tab === "image" ? <div className="ais-img">
              <div role="button" tabIndex={0} className={"ais-shotz" + (files.some((f) => f.kind === "image") ? " has" : "")} onClick={() => !busy && imgIn.current.click()} onKeyDown={(e) => { if (e.key === "Enter" && !busy) imgIn.current.click(); }}>
                {files.some((f) => f.kind === "image") ? <span className="ais-shots">{files.map((f, k) => f.kind === "image" && <span key={k}><img src={f.thumb} alt="" />{!busy && <i role="button" aria-label="Remove" onClick={(e) => { e.stopPropagation(); setFiles((x) => x.filter((_, j) => j !== k)); }}>✕</i>}</span>)}</span> : <Ico d={I_IMG} s={34} />}
                <b>{files.some((f) => f.kind === "image") ? "Add another screenshot (same page, next part)" : "Paste a screenshot (Ctrl+V), drop it here, or click to choose"}</b>
                <small>Desktop screenshots, ~1440 px wide work best · up to {MAX_SHOTS} screenshots = one page, top to bottom (in order){studio === "clone" ? " · remove them all to clone a link instead" : ""}</small></div>
              <input className="ais-note" value={cNote} onChange={(e) => setCNote(e.target.value)} placeholder="Notes (optional) — e.g. change the brand name to “Komal Studio”" disabled={!!busy} />
            </div> : <div className="ais-in">

              <div className="ais-txt"><span className="ais-sp">✦</span>
                <textarea ref={taRef} value={prompt} onChange={(e) => setPrompt(e.target.value)} onPaste={onPaste} disabled={!!busy} autoFocus
                  placeholder={listen ? "Listening… speak now" : mode === "editor" ? "e.g. A pricing section with 3 plans: ₹499 basic, ₹999 pro, ₹1,999 premium — with a Book now button" : tab === "photos" ? "Describe your offer and add your photos (your picture, logo, product, event) with the 🖼 button or Ctrl+V — AI designs the page around them…" : studio === "landing" ? "e.g. Free live webinar on AI automation for business owners in India, 14 Dec 8 PM, register with WhatsApp, host Komal Pathania…" : studio === "website" ? "e.g. Website for my dental clinic in Mohali — services, doctors, timings, gallery, book appointment…" : "Describe your page — what is it, who is it for, what should visitors do (register, call, buy)? Price, city, colours…"}
                  onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) go(); }} /></div>
            </div>}
            {files.length > 0 && tab !== "url" && <div className="ais-files">{files.map((f, i) => (
              <span key={i} className={"ais-file " + f.kind + (f.kind === "image" ? " " + (f.use === "copy" ? "copy" : "use") : "")}>{f.kind === "image" ? <img src={f.thumb} alt="" /> : <b>{f.kind === "pdf" ? "PDF" : "DOC"}</b>}
                {f.kind === "image" ? <span className="ais-fr"><small>{f.name}</small><span className="ais-role">{[["use", "📷 Use in page", "Put this photo into the page"], ["copy", "🎨 Copy design", "Recreate this design (layout, colours, fonts) — the picture itself is not added"]].map(([k, l, t]) => <button key={k} type="button" title={t} className={(f.use === "copy" ? "copy" : "use") === k ? "on" : ""} disabled={!!busy} onClick={() => setFiles((x) => x.map((y, j) => (j === i ? { ...y, use: k, touched: true } : y)))}>{l}</button>)}</span></span> : <small>{f.name}</small>}
                {!busy && <button onClick={() => setFiles((x) => x.filter((_, k) => k !== i))} aria-label="Remove">✕</button>}</span>))}</div>}
            {tab !== "url" && <div className="ais-bar">
              <span className="ais-hint"><i />{files.length ? `${files.length}/${MAX_FILES} files added` : "Drop or paste (Ctrl+V) pictures here"}<i /></span>
              <div className="grow" />
              <button className="ais-ic" title="Add pictures (logo, products, photos)" onClick={() => imgIn.current.click()} disabled={!!busy}><Ico d={I_IMG} /></button>
              <button className="ais-ic" title="Add a document (PDF, Word, text) about your business" onClick={() => docIn.current.click()} disabled={!!busy}><Ico d={I_DOC} /></button>
              <button className={"ais-ic mic" + (listen === "brief" ? " on" : "")} title={listen ? "Stop" : "Speak"} onClick={() => mic("brief")} disabled={!!busy}><Ico d={listen === "brief" ? I_STOP : I_MIC} /></button>
              <label className="ais-langw" title="Speaking language"><span className="ais-flag">{(LANGS.find((x) => x[0] === lang) || LANGS[0])[1]}</span>
                <select className="ais-lang" value={lang} onChange={(e) => setLang(e.target.value)} disabled={!!listen || !!busy}>{LANGS.map(([v, , full]) => <option key={v} value={v}>{full.split("·").reverse().map((x) => x.trim()).join(" · ")}</option>)}</select></label>
              {studio && mode === "new" && <button className="sv-go sv-go-in" onClick={goTab} disabled={!!busy || !ready}>{studio === "clone" ? "Clone" : "Create " + (type === "website" ? "Website" : "Page")}<Ico d={I_ARROW} s={18} /></button>}
              {mode === "new" && !studio && <button className="ais-ic talk" title="Talk with AI — it asks you a few questions by voice, then builds" onClick={() => { stopMic(); setTalk(true); }} disabled={!!busy || !ready}><Ico d={I_TALK} /></button>}
            </div>}
            {listen === "brief" && <div className="ais-listen" onClick={stopMic}><span className="ais-wave"><i /><i /><i /><i /><i /></span><b>Listening… speak in {langName(lang)}</b><small>Tap to stop</small></div>}
            {busy && capStage === null && <div className="ais-busy"><div className="ais-spark">✦</div><b>{busy}</b><span>{STEPS[step]}</span><div className="ais-prog"><i style={{ width: Math.min(95, 12 + step * 16) + "%" }} /></div><small>Usually 20–90 seconds. Keep this window open.</small></div>}
            {busy && capStage !== null && <div className="ais-busy cap"><b>{busy}</b>
              <ol className="cap-steps">{(capList || CAP_STEPS).map((l, k) => <li key={l} className={k < capStage ? "done" : k === capStage ? "on" : ""}><i>{k < capStage ? "✓" : k + 1}</i>{l}</li>)}</ol>
              <div className="ais-prog"><i style={{ width: Math.min(97, 6 + capStage * 13) + "%" }} /></div><small>{capList ? "AI is rebuilding your screenshot as a real page, then a browser checks it. Usually 40–150 seconds — keep this window open." : "A real browser on your server is studying the website. Usually 30–120 seconds — keep this window open."}</small></div>}
  </>);
  const segNew = (<div className="ais-seg">{studio === "landing" ? <span className="ais-fixed"><span>✦</span>Landing page · always one page</span>
              : studio === "website" ? [["multi", "🗂️", "Multi-page"], ["single", "📄", "Single-page"]].map(([k, ic, l]) => <button key={k} className={wPages === k ? "on" : ""} onClick={() => setWPages(k)} disabled={!!busy}><span>{ic}</span>{l}</button>)
              : studio === "clone" ? (tab !== "url" ? <span className="ais-fixed"><span>🖼️</span>Screenshots → one editable page</span> : [["website", "🌐", "Whole website"], ["landing", "📄", "Only this page"]].map(([k, ic, l]) => <button key={k} className={type === k ? "on" : ""} onClick={() => setType(k)} disabled={!!busy}><span>{ic}</span>{l}</button>))
              : [["landing", "✦", "Landing page"], ["website", "🌐", "Website"]].map(([k, ic, l]) => <button key={k} className={type === k ? "on" : ""} onClick={() => setType(k)} disabled={!!busy}><span>{ic}</span>{l}</button>)}
              <label className="ais-name"><span>👤</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (optional)" disabled={!!busy} /></label></div>);
  const SNAME = { landing: "Landing Page", website: "Website", clone: "Clone" }[studio] || "";
  const goLabel = mode === "editor" ? (how === "section" ? "Add section" : "Rebuild page") : tab === "url" ? "Clone " + (type === "website" ? "website" : "page") : tab === "image" ? "Build from screenshot" : "Create " + (type === "website" ? "website" : "page");
  const me = (() => { try { const o = JSON.parse(localStorage.getItem("lb_session") || "{}"); return (o.name || o.email || "").trim(); } catch { return ""; } })();
  const qaOn = (t) => prompt.toLowerCase().includes(t.toLowerCase());
  const qaToggle = (t) => setPrompt((p) => (qaOn(t) ? p.split("\n").filter((l) => l.replace(/^[•\-\s]+/, "").trim().toLowerCase() !== t.toLowerCase()).join("\n").trim() : (p.trim() ? p.trim() + "\n• " + t : "• " + t)));
  const QA = [["🎨", "Brighter colours", "Make your page vibrant", "Use bright, vibrant colours"], [WA_ICON, "WhatsApp button", "Add WhatsApp contact", "Add a floating WhatsApp chat button"], ["⭐", "Customer reviews", "Show happy customers", "Add a customer reviews section"], [<b key="q" className="sv-q">?</b>, "FAQ section", "Answer common questions", "Add an FAQ section"]];
  const CL_STEPS = [["🔗", "Paste the link", "Or add screenshots of one page"], ["🌐", "A real browser opens it", "On your own server, like a visitor"], ["🎨", "Design is copied", "Fonts, images, animations, mobile layout"], ["✏️", "Opens in your editor", "Change text, colours and photos"]];
  const pickStudio = (k) => { if (k === "clone") k = "landing"; /* v220: the Clone studio was removed */ setStudioS(k); setType(k === "landing" ? "landing" : "website"); setTab(k === "clone" ? "url" : "prompt"); setErr(""); };
  const shell = (crumb, body, cls = "") => (
    <div className={"ais sv" + cls} onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
      <i className="sv-wave w1" /><i className="sv-wave w2" /><i className="sv-wave w3" />
      <header className="sv-top">
        <span className="sv-logo">{BRAND.logo ? <img src={BRAND.logo} alt="" /> : <svg width="34" height="34" viewBox="0 0 24 24" fill="none" style={{ stroke: "var(--lb-y)" }} strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M12 2l9 5v10l-9 5-9-5V7z" /><path d="M3 7l9 5 9-5M12 12v10" /></svg>}<span><b>{BRAND.product || "LaunchBuilder"}</b><small>Studio</small></span></span>
        <nav className="sv-crumb"><button onClick={() => (busy ? null : studio && fromHub.current ? pickStudio("") : onClose())} title={studio && fromHub.current ? "All studios" : "Back"} disabled={!!busy}><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z" /></svg></button><i>›</i>{crumb}</nav>
        <div className="grow" />
        <span className={"sv-ai " + (ready ? "on" : "off")}>{ready ? <><i />{provName}</> : srv === null ? "Checking AI…" : <button onClick={onSetupAI}>Connect an AI</button>}</span>
        {me && <span className="sv-me" title={me}>{me[0].toUpperCase()}</span>}
      </header>
      {body}
      <input ref={imgIn} type="file" hidden multiple accept="image/*" onChange={(e) => { addImages(e.target.files); e.target.value = ""; }} />
      <input ref={docIn} type="file" hidden multiple accept=".pdf,.docx,.txt,.md,.csv,application/pdf,text/plain" onChange={(e) => { addDocs(e.target.files); e.target.value = ""; }} />
      {pickBox}
      {talk && <VoiceChat ai={ai} integ={integ} lang={lang} onLang={setLang} voiceOn={voiceOn} setVoice={setVoice} onClose={() => setTalk(false)} onBrief={(b) => { setTalk(false); setPrompt(b); go(b); }} />}
    </div>);

  /* ---- the hub: three studios ---- */
  /* v187: light, airy chooser (reference design) — robot on the left with room to breathe, 4 cards with a coloured arrow each */
  if (mode === "new" && !studio && fromHub.current) return shell(<span>AI Studio</span>, (
    <main className="sv-main sv-hub">
      <section className="sh-hero">
        <div className="sh-bot"><span className="sh-spark s1" /><span className="sh-spark s2" /><Robot mood="happy" /></div>
        <div className="sh-tt"><h1>What do you want to<br /><em>create?<Swoosh /></em></h1><p>Choose an option and let AI bring your idea to life <span>✨</span></p></div>
        <div className="sh-deco" aria-hidden="true"><i className="sh-orbit" /><div className="sh-win"><i className="ha-bar"><b /><b /><b /></i><img src="/templates/thumbs/kashmir-journeys.webp" alt="" /></div><span className="sh-chip c1">🖼️</span><span className="sh-chip c2">Aa</span></div>
      </section>
      <div className="sh-cards">{[["landing", "🚀", "Landing Page", "Create high-converting landing pages"], ["website", "🌐", "Website", "Build a complete website"], ["canvas", "🎨", "Landing Page Canvas", "Drag & drop a mobile landing page"]].map(([k, ic, t, d], n) => (
        <button key={k} className={"sh-card h-" + k} style={{ "--i": n }} onClick={() => (k === "canvas" ? (onCanvas ? onCanvas({ name: name.trim() || "Mobile landing page", pages: [{ name: "Home", file: "index.html", html: "" }], type: "landing" }) : null) : pickStudio(k))}>
          <div className="sh-art"><HubArt k={k} /><span className="sh-badge">{ic}</span></div>
          <div className="sh-foot"><span className="sh-ic">{ic}</span><span className="sh-txt"><b>{t}</b><small>{d}</small></span><span className="sh-go"><Ico d={I_ARROW} s={18} /></span></div>
        </button>))}</div>
      <p className="sh-tip"><span>💡</span>Tip: the 🏠 button inside a studio brings you back here <Ico d={I_ARROW} s={14} /></p>
      {!ready && srv === false && <div className="ais-err soft">Connect an AI first — paste a free Gemini key in Integrations → AI builders. <button onClick={onSetupAI}>Connect an AI</button></div>}
    </main>), " sv-light");

  /* ---- a studio (Landing Page · Website · Clone) ---- */
  if (mode === "new" && studio) return shell(<span>{SNAME} Studio</span>, (
    <main className="sv-main">
      <section className="sv-hero"><div className="sv-robot"><Robot mood={busy ? "alert" : "happy"} /></div>
        <div><h1>{SNAME} <em>Studio<Swoosh /></em></h1><p>{studio === "landing" ? "Create stunning, high-converting landing pages with the power of AI" : studio === "website" ? "A complete website for your business — pages, content and design by AI" : "Copy any website you own — from its link or from screenshots"}</p></div>
        <span className={"sv-stat" + (ready ? "" : " off")}><i />{busy ? "Working…" : ready ? "Ready · " + (studio === "clone" ? "paste a link" : "describe your " + (type === "website" ? "website" : "page")) : "No AI connected"}</span></section>
      {run && busy ? <div className="sv-run">{run.kind === "build" ? <BuildRun run={run} busy={busy} /> : <CloneRun run={run} busy={busy} />}</div> : <div className="sv-body">
        <div className="sv-card">
          <div className="sv-ch"><span className="sv-spark">✦</span><b>{studio === "clone" ? (tab === "image" ? "Clone from screenshots" : "Paste the website link") : studio === "website" ? "Describe your website" : "Describe your landing page"}</b><div className="grow" /><span className="sv-pow">✦ Powered by AI</span></div>
          <div className={"ais-box v87 sv-box" + (listen ? " rec" : "") + (busy ? " busy" : "") + " tab-" + tab}>{boxInner}</div>
          {err && <div className="ais-err">{err}{!ready && <button onClick={onSetupAI}>Connect an AI</button>}</div>}
          {!ready && srv === false && !err && <div className="ais-err soft">Connect an AI first — paste a free Gemini key in Integrations → AI builders. <button onClick={onSetupAI}>Connect an AI</button></div>}
        </div>
        <aside className="sv-side">
          <div className="sv-sh"><b><span>⚡</span>{studio === "clone" ? "How it works" : "Quick Actions"}</b><small>{studio === "clone" ? "Four steps, fully automatic" : "Tap to add to your page — tap again to remove"}</small></div>
          <div className="sv-qas">{studio === "clone" ? CL_STEPS.map(([ic, t, d], k) => <div key={t} className="sv-qa st"><span className="sv-qi">{ic}</span><span><b>{t}</b><small>{d}</small></span><em>{k + 1}</em></div>)
            : QA.map(([ic, t, d, line]) => <button key={t} className={"sv-qa" + (qaOn(line) ? " on" : "")} onClick={() => qaToggle(line)} disabled={!!busy}><span className="sv-qi">{ic}</span><span><b>{t}</b><small>{d}</small></span><em>{qaOn(line) ? "✓" : <Ico d={I_ARROW} s={15} />}</em></button>)}</div>
          {studio !== "clone" && <button className="sv-cta" onClick={() => setLib(true)} disabled={!!busy}><span className="sv-rk">🚀</span><span><b>Need an idea?</b><small>Open the prompt library</small></span><em><Ico d={I_ARROW} s={15} /></em></button>}
        </aside>
      </div>}
      {lib && <PromptLib kind={studio === "website" ? "website" : "landing"} onClose={() => setLib(false)} onPick={(x) => { setPrompt(x); setLib(false); }} />}
      {!(run && busy) && <footer className="sv-foot">
        <div className="sv-pill">
          <div className="sv-advw"><button className={"sv-adv" + (adv ? " on" : "")} onClick={() => setAdv(!adv)} disabled={!!busy}><span className="sv-spark">✦</span>Advanced options<svg className="sv-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></button>
            {adv && <div className="sv-advp" onMouseLeave={() => setAdv(false)}><small>{studio === "website" ? "Pages & name" : studio === "clone" ? "What to copy & name" : "Name"}</small>{segNew}</div>}</div>
          {studio !== "clone" && <><span className="sv-sep" /><label className="sv-plang" title="The language the page is written in"><span>🌐 Page language</span><select value={pageLang} onChange={(e) => setPageLang(e.target.value)} disabled={!!busy}>{PAGE_LANGS.map((x) => <option key={x}>{x}</option>)}</select></label>
            <span className="sv-sep" /><label className="sv-plang" title="The look of the page"><span>🧩 Design</span><select value={dsg} onChange={(e) => { setDsg(e.target.value); try { localStorage.setItem("lb_ai_dsg", e.target.value); } catch { /* */ } }} disabled={!!busy}><option value="random">🎲 Different every time</option><option value="none">AI decides</option>{DESIGNS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <span className="sv-sep" /><label className="sv-plang" title="Colours of the page"><span>🎨 Colours</span><select value={pal} onChange={(e) => { setPal(e.target.value); try { localStorage.setItem("lb_ai_pal", e.target.value); } catch { /* */ } }} disabled={!!busy}><option value="auto">Auto (prompt or random)</option><option value="random">🎲 Surprise me (random)</option>{PALS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label></>}
        </div>
        {studio === "clone" && tab === "url" && <><div className="grow" /><button className="sv-go" onClick={goTab} disabled={!!busy || !ready}>{goLabel}<Ico d={I_ARROW} s={20} /></button></>}
      </footer>}
    </main>));

  return (
    <div className="ais" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
      <i className="ais-blob b1" /><i className="ais-blob b2" /><i className="ais-blob b3" /><i className="ais-dots d1" /><i className="ais-dots d2" />
      <i className="ais-star s1">✦</i><i className="ais-star s2">✦</i><i className="ais-star s3">✦</i><i className="ais-star s4">✦</i>
      {/* floating cards on the right: picture · document · code */}
      <div className="ais-deco" aria-hidden="true"><i className="ais-ring" /><span className="ais-cd c1"><Ico d={I_IMG} s={34} /></span><span className="ais-cd c2"><b /><b /><b /><b /></span><span className="ais-cd c3">&lt;/&gt;</span></div>
      <header className="ais-top">
        <button className="ais-back" onClick={onClose} disabled={!!busy}>← Back</button>
        <span className="ais-brand">{BRAND.logo ? <img src={BRAND.logo} alt="" /> : <i className="ais-hex">⬡</i>}{BRAND.product} AI Studio</span>
        <span className={"ais-ai " + (ready ? "on" : srv === null && !ai ? "" : "off")}>{ready ? <><i />{provName}</> : srv === null ? "Checking AI…" : "No AI connected"}</span>
      </header>

      <main className="ais-main">
        <h1>{mode === "editor" ? <>What should AI <em>build</em> here?</> : studio === "landing" ? <>Landing Page <em>Studio</em></> : studio === "website" ? <>Website <em>Studio</em></> : studio === "clone" ? <>Clone <em>Studio</em></> : <>What do you want to <em>create</em>?</>}</h1>
        <p className="ais-sub">{studio === "landing" ? "One focused, high-converting page — webinar, masterclass, workshop, course, launch or lead form. Just describe your offer; AI picks the layout, images, countdown and animations." : studio === "website" ? "A complete website for your business — AI plans the pages, writes the content and designs everything. Choose multi-page or single-page." : studio === "clone" ? "Paste a website link — no prompt needed. Crecapo opens it in a real browser, copies every page's design, fonts, images and mobile layout, then opens it in your editor." : "Describe it, add pictures or documents about your business, or just speak — AI builds it and you can edit everything after."}</p>

        <div className={"ais-grid" + (mode === "new" && !studio ? " has-tabs" : studio ? " st-one" : "")}>
        {mode === "new" && !studio && !(run && busy) && <div className="ais-tabs" role="tablist">{(studio === "clone" ? [["url", "🔗", "Clone from a URL", "Paste a link — no prompt needed"], ["image", "🖼️", "Clone from images", "Up to 10 screenshots of one page"]] : studio ? [["prompt", "✦", studio === "website" ? "Prompt to website" : "Prompt to page", "Describe it — AI does the rest"], ["photos", "📸", "Prompt + my images", "Your photos go into the page"], ["image", "🪄", "Recreate from image", "Copy a design from a screenshot"]] : [["prompt", "✦", "Prompt to page", "Describe it — AI designs it"], ["url", "🔗", "Clone a URL", "Copy a website from its link"], ["image", "🖼️", "Image to page", "Rebuild a screenshot as a page"]]).map(([k, ic, l, d]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => { setTab(k); setErr(""); }} disabled={!!busy}><span className="ais-ti">{ic}</span><span><b>{l}</b><small>{d}</small></span></button>))}</div>}
        <div className="ais-col">
        <div className="ais-opts">
          {mode === "new" ? <>
            {segNew}
          </> : <div className="ais-seg">{[["section", "Add a new section"], ["page", "Replace the whole page"]].map(([k, l]) => <button key={k} className={how === k ? "on" : ""} onClick={() => setHow(k)} disabled={!!busy}>{l}</button>)}</div>}
        </div>

        {run && busy ? (run.kind === "build" ? <BuildRun run={run} busy={busy} /> : <CloneRun run={run} busy={busy} />) : <div className="ais-wrap">
          <div className="ais-walk"><div className="ais-bot2"><Robot mood={busy ? "alert" : "happy"} /></div></div>
          <div className={"ais-box v87" + (listen ? " rec" : "") + (busy ? " busy" : "") + (mode === "new" ? " tab-" + tab : "")}>
            {boxInner}
            <input ref={imgIn} type="file" hidden multiple accept="image/*" onChange={(e) => { addImages(e.target.files); e.target.value = ""; }} />
            <input ref={docIn} type="file" hidden multiple accept=".pdf,.docx,.txt,.md,.csv,application/pdf,text/plain" onChange={(e) => { addDocs(e.target.files); e.target.value = ""; }} />
          </div>
          <div className="ais-under">
            {mode === "new" && <button className={"ais-voice" + (voiceOn ? " on" : "")} onClick={() => setVoice(!voiceOn)} title="The AI's voice in voice chat"><Ico d={voiceOn ? I_SPK : I_MUTE} s={20} />Voice {voiceOn ? "on" : "off"}<i /></button>}
            <div className="grow" />
            <button className="ais-go big" onClick={goTab} disabled={!!busy || !ready}><span className="ais-gsp">✦</span>{mode === "editor" ? (how === "section" ? "Add section" : "Rebuild page") : tab === "url" ? "Clone " + (type === "website" ? "website" : "page") : tab === "image" ? "Build from screenshot" : "Create " + (type === "website" ? "website" : "page")} <Ico d={I_ARROW} s={18} /></button>
          </div>
        </div>}

        {err && <div className="ais-err">{err}{!ready && <button onClick={onSetupAI}>Connect an AI</button>}</div>}
        {!ready && srv === false && !err && <div className="ais-err soft">Connect an AI first — paste a free Gemini key in Integrations → AI builders. <button onClick={onSetupAI}>Connect an AI</button></div>}

        {mode === "new" && !busy && tab === "prompt" && <div className="ais-ideas">{studio === "landing" ? <>{LP_LIB.slice(0, 8).map(([l, , tt, x]) => <button key={l} className="ais-lib" title={tt} onClick={() => setPrompt(x)}>{l}</button>)}<button className="ais-lib more" onClick={() => setLib(true)}>📚 All prompts</button><small className="ais-tip">Tip: write <b>what</b> · <b>for whom</b> · <b>offer</b> · <b>date / price</b> · <b>style</b> — even one line works, the AI fills in the rest.</small></> : (studio === "website" ? IDEAS_WS : IDEAS).map((x) => <button key={x} onClick={() => setPrompt(x)}><span>✦</span>{!studio && x.length > 50 ? x.slice(0, 48) + "…" : x}</button>)}</div>}
        </div></div>
        {pickBox}
        {talk && <VoiceChat ai={ai} integ={integ} lang={lang} onLang={setLang} voiceOn={voiceOn} setVoice={setVoice} onClose={() => setTalk(false)} onBrief={(b) => { setTalk(false); setPrompt(b); go(b); }} />}
        <p className="ais-foot"><i>⬡</i>Paste a screenshot (Ctrl+V) + “clone this” to copy a design exactly · pictures go into your page · documents give AI your real details (prices, services, dates) · Ctrl+Enter to create</p>
      </main>
    </div>
  );
}

/* ---------- the finished page: preview it, keep asking for changes, then Save / Open in editor ---------- */
/* v181: hand-drawn swoosh under the yellow word, and small drawings for the three studio cards */
export const Swoosh = () => <svg className="sv-sw" viewBox="0 0 200 18" preserveAspectRatio="none" aria-hidden="true"><path d="M3 13C50 4 120 3 197 9" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /></svg>;
export function HubArt({ k }) {
  const T = (n) => "/templates/thumbs/" + n + ".webp";
  const Win = ({ c = "", src }) => <div className={"ha-win " + c}><i className="ha-bar"><b /><b /><b /></i><img src={src} alt="" loading="lazy" /></div>;
  if (k === "landing") return <div className="ha ha-l"><Win c="tall" src={T("scaleflow-ai-masterclass")} /></div>;
  if (k === "website") return <div className="ha ha-w"><Win c="p3" src={T("brew-and-co")} /><Win c="p2" src={T("aurum-estates")} /><Win c="p1" src={T("vitacare-clinic")} /></div>;
  if (k === "canvas") return <div className="ha ha-cv"><div className="ha-ph"><img src="/lb-assets/studio/canvas-phone.webp" alt="" loading="lazy" /><i className="ha-sel"><b /><b /><b /><b /></i></div><span className="ha-chip c1">T</span><span className="ha-chip c2">■</span><span className="ha-chip c3">★</span></div>;
  return <div className="ha ha-c"><Win c="src" src={T("prana-flow-yoga")} /><span className="ha-arrow">→</span><Win c="dst" src={T("prana-flow-yoga")} /></div>;
}
const PAGE_LANGS = ["English", "Hindi", "Hinglish (Hindi in English letters)", "Punjabi", "Marathi", "Gujarati", "Bengali", "Tamil", "Telugu", "Kannada", "Malayalam", "Urdu", "Arabic", "Spanish", "French", "German", "Portuguese"];
const WA_ICON = <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#25d366" /><path d="M7.2 17.6l.8-2.8a5.6 5.6 0 112.1 2.1zM10 8.6c-.3 0-.6.1-.8.4-.5.6-.5 1.5.2 2.6.8 1.2 2 2.2 3.3 2.6.8.2 1.5 0 1.8-.6l.1-.6-1.3-.6-.6.7c-.8-.3-1.5-1-1.9-1.8l.6-.6-.6-1.3z" fill="#fff" /></svg>;
const QUICK = [["🎨", "Make the colours brighter"], [<svg key="w" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#25d366" /><path d="M7.2 17.6l.8-2.8a5.6 5.6 0 112.1 2.1zM10 8.6c-.3 0-.6.1-.8.4-.5.6-.5 1.5.2 2.6.8 1.2 2 2.2 3.3 2.6.8.2 1.5 0 1.8-.6l.1-.6-1.3-.6-.6.7c-.8-.3-1.5-1-1.9-1.8l.6-.6-.6-1.3z" fill="#fff" /></svg>, "Add a WhatsApp button"], ["⭐", "Add customer reviews"], [<b key="q" className="aip-Q">?</b>, "Add an FAQ section"]];
const DEV = { desktop: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>, tablet: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M11 18h2" /></>, mobile: <><rect x="7" y="2.5" width="10" height="19" rx="2.2" /><path d="M11 18.5h2" /></> };
const I_UNDO = <path d="M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3" />;
const QSHORT = { "Make the colours brighter": "Brighter colours", "Add a WhatsApp button": "WhatsApp button", "Add customer reviews": "Customer reviews", "Add an FAQ section": "FAQ section" };
const SHORT = { "Save to projects": "Save project", "Open in editor": "Open editor", "Keep as draft": "Save draft", "Save changes": "Save changes", "Save as a new copy": "Save copy" };
const I_CLOSE = <path d="M6 6l12 12M18 6L6 18" />;
const ACT_IC = { save: <><path d="M5 3h11l3 3v15H5z" /><path d="M8 3v5h7V3M8 21v-7h8v7" /></>, editor: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>, draft: <><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 13h7M9 17h5" /></>, copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3" /></>, use: <><path d="M5 12l5 5 9-10" /></>, open: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v6H4V6h6" /></> };
/* v157: Clone report — what the browser measured: screenshots (original vs copy), design tokens, DESIGN.md, assets, structure, match score */
const dl = (name, text, type = "text/markdown") => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
function CloneReport({ cap, onClose }) {
  const [tab, setTab] = useState("overview"), [shots, setShots] = useState({}), [vp, setVp] = useState("desktop"), [err, setErr] = useState("");
  const t = cap.tokens || {}, ex = cap.ex || {}, cmp = cap.cmp || {};
  const want = tab === "shots" ? [vp + ".jpg", cmp.viewports && cmp.viewports[vp] ? "copy-" + vp + ".jpg" : null].filter(Boolean) : [];
  useEffect(() => { want.forEach((nm) => { if (shots[nm] === undefined) { setShots((m) => ({ ...m, [nm]: "" })); capShot(cap.job, nm).then((d) => setShots((m) => ({ ...m, [nm]: d }))).catch((e) => setErr(e.message)); } }); }, [tab, vp]); // eslint-disable-line react-hooks/exhaustive-deps
  const sw = (c) => <span key={c} className="cr-sw" title={c}><i style={{ background: c }} /><code>{c}</code></span>;
  const TABS = [["overview", "Overview"], ["shots", "Screenshots"], ["tokens", "Design tokens"], ["md", "DESIGN.md"], ["assets", "Assets"], ["structure", "Structure"]];
  return (
    <div className="cr-ov" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div className="cr-box" role="dialog" aria-label="Clone report">
      <div className="cr-h"><div><small>Clone report</small><b>{cap.title || cap.url}</b><a href={cap.url} target="_blank" rel="noopener noreferrer">{cap.url}</a></div>
        <div className="cr-dl"><button onClick={() => dl("design.md", cap.designMd || "")}>⬇ design.md</button><button onClick={() => dl("design-tokens.json", JSON.stringify(t, null, 2), "application/json")}>⬇ design-tokens.json</button></div>
        <button className="cr-x" onClick={onClose} aria-label="Close">✕</button></div>
      <div className="cr-tabs">{TABS.map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
      <div className="cr-body">
        {err && <div className="aps-err">{err}</div>}
        {tab === "overview" && <div className="cr-ovw">
          <div className="cr-score"><b className={cmp.score >= 90 ? "g" : cmp.score >= 75 ? "o" : "r"}>{cmp.score != null ? cmp.score + "%" : "—"}</b><span>visual match{cmp.before != null ? ` (${cmp.before}% before the AI fix-up)` : ""}</span>
            {cmp.viewports && <small>{Object.entries(cmp.viewports).map(([k, v]) => `${k} ${v.score}%`).join(" · ")}</small>}{cmp.error && <small>{cmp.error}</small>}</div>
          <p className="mut sm">Measured by drawing the copy in the same browser and comparing it with the original, band by band. It checks how it looks, not the code.</p>
          {cmp.worst && cmp.worst.length > 0 && <><b className="cr-sh">Biggest differences</b><ul className="cr-list">{cmp.worst.map((w, k) => <li key={k}>{w.viewport} · {w.from}–{w.to}px from the top — {w.score}% similar</li>)}</ul></>}
          <b className="cr-sh">Found on the page</b>
          <ul className="cr-list">
            <li>{(ex.structure || []).length} main blocks · {((ex.assets || {}).images || []).length} images · {(ex.assets || {}).svgs || 0} icons (SVG)</li>
            <li>Fonts: {[t.font && t.font.heading, t.font && t.font.body].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(" + ") || "—"}</li>
            <li>Motion: {((ex.motion || {}).libraries || []).join(", ") || "CSS only"} · {((ex.motion || {}).keyframes || []).length} keyframe animations</li>
            <li>Breakpoints: {(t.breakpoints || []).join(", ") || "none"}</li>
            {(ex.notes || []).map((n, k) => <li key={k} className="cr-note">{n}</li>)}
          </ul></div>}
        {tab === "shots" && <div>
          <div className="cr-vps">{["desktop", "tablet", "mobile"].map((k) => <button key={k} className={vp === k ? "on" : ""} onClick={() => setVp(k)}>{k}</button>)}</div>
          <div className={"cr-shots" + (want.length > 1 ? " two" : "")}>{want.map((nm) => <figure key={nm}><figcaption>{nm.startsWith("copy") ? "Your copy" : "Original"}</figcaption>{shots[nm] ? <img src={shots[nm]} alt={nm} /> : <div className="cr-load">Loading…</div>}</figure>)}</div></div>}
        {tab === "tokens" && t.color && <div className="cr-tok">
          <b className="cr-sh">Colours</b><div className="cr-sws">{["primary", "accent", "background", "surface", "text", "mutedText", "border"].filter((k) => t.color[k]).map((k) => <span key={k} className="cr-sw big" title={k}><i style={{ background: t.color[k] }} /><small>{k}</small><code>{t.color[k]}</code></span>)}</div>
          <div className="cr-sws">{(t.color.palette || []).map(sw)}</div>
          {(t.color.gradients || []).length > 0 && <><b className="cr-sh">Gradients</b><div className="cr-grads">{t.color.gradients.map((g) => <i key={g} style={{ background: g }} title={g} />)}</div></>}
          <b className="cr-sh">Typography</b>
          <table className="cr-tbl"><tbody>{Object.entries(t.type || {}).map(([k, v]) => <tr key={k}><td>{k}</td><td>{v.size}</td><td>{v.weight}</td><td>{v.lineHeight}</td><td><i className="cr-dot" style={{ background: v.color }} />{v.color}</td></tr>)}</tbody></table>
          <b className="cr-sh">Corners · shadows · spacing</b>
          <div className="cr-chips">{(t.radius || []).map((r) => <span key={r} style={{ borderRadius: r }}>{r}</span>)}</div>
          <div className="cr-chips">{(t.shadow || []).slice(0, 4).map((x) => <span key={x} style={{ boxShadow: x }} title={x}>shadow</span>)}</div>
          <p className="mut sm">Spacing: {(t.spacing || []).join(", ")} · Containers: {(t.container || []).join(", ") || "full width"}</p></div>}
        {tab === "md" && <pre className="cr-md">{cap.designMd}</pre>}
        {tab === "assets" && <div className="cr-assets">{((ex.assets || {}).images || []).slice(0, 40).map((im, k) => <a key={k} href={im.src} target="_blank" rel="noopener noreferrer" title={im.src}><img src={im.src} alt={im.alt} loading="lazy" /><small>{im.shown}</small></a>)}
          {!((ex.assets || {}).images || []).length && <p className="mut">No images found.</p>}</div>}
        {tab === "structure" && <table className="cr-tbl"><thead><tr><th>#</th><th>Block</th><th>Height</th><th>Layout</th><th>Heading</th></tr></thead><tbody>{(ex.structure || []).map((b, k) => <tr key={k}><td>{k + 1}</td><td>{b.tag}{b.id ? "#" + b.id : ""}</td><td>{b.height}px</td><td>{b.layout}</td><td>{b.heading}</td></tr>)}</tbody></table>}
      </div>
    </div></div>
  );
}
/* acts: [[how, icon, label, cls]] — the buttons at the bottom · badge: the green line at the top */
function StudioPreview({ res, setRes, ai, lang, mic, listen, stopMic, err, setErr, onBack, onDone, acts, badge, backTitle = "Back to the brief", onCanvas }) {
  const [view, setView] = useState("design");
  /* v171: the page full size in a new browser tab — links between your pages work there too */
  const tabWin = useRef(null);
  const openTab = (k) => {
    const pg = res.pages[k]; if (!pg) return;
    const nav = '<script>document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a)return;var h=a.getAttribute("href");if(/^[\\w.-]+\\.html$/.test(h)&&window.opener){e.preventDefault();window.opener.postMessage({lbGo:h},"*")}});<\/script>';
    const html = withWidgets(/<\/body>/i.test(pg.html) ? pg.html.replace(/<\/body>/i, nav + "</body>") : pg.html + nav);
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    if (tabWin.current && !tabWin.current.closed) { tabWin.current.location = url; tabWin.current.focus(); } else tabWin.current = window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  useEffect(() => { const h = (e) => { if (e.data && e.data.lbGo && tabWin.current && e.source === tabWin.current) { const k = res.pages.findIndex((x) => x.file === e.data.lbGo); if (k >= 0) openTab(k); } }; window.addEventListener("message", h); return () => window.removeEventListener("message", h); });
  const [i, setI] = useState(0), [dev, setDev] = useState("desktop"), [ask, setAsk] = useState(""), [busy, setBusy] = useState(false);
  const [log, setLog] = useState([]), chatRef = useRef(null), [rep, setRep] = useState(false), [pics, setPics] = useState([]), picIn = useRef(null);
  /* v165: paste (Ctrl+V) or attach a screenshot — "make this part look like this" */
  const addPics = async (list) => { for (const f of [...list].filter((x) => /^image\//.test(x.type)).slice(0, 6)) { try { const r = await shrink(f); setPics((x) => [...x, { thumb: r.forAi, page: r.forPage, b64: r.forRef.split(",")[1], name: f.name || "screenshot.png" }].slice(-6)); } catch (e) { setErr(e.message); } } };
  const onPaste = (e) => { const fl = [...((e.clipboardData && e.clipboardData.files) || [])]; if (fl.some((f) => /^image\//.test(f.type))) { e.preventDefault(); addPics(fl); } };
  useEffect(() => { const c = chatRef.current; if (c) c.scrollTop = c.scrollHeight; }, [log, busy, err]);
  const page = res.pages[Math.min(i, res.pages.length - 1)];
  const apply = async (txt) => {
    const t = (typeof txt === "string" ? txt : ask).trim() || (pics.length ? "Make the page look exactly like the attached screenshot." : ""); if (!t || busy) return;
    const pf = typeof txt === "string" ? [] : pics.map((x) => ({ kind: "image", mime: "image/jpeg", b64: x.b64, name: x.name }));
    if (listen) stopMic();
    setErr(""); setBusy(true);
    try {
      let out;
      /* v269: attached pictures are saved on the server first, so the AI can PUT THEM IN the page (not only look at them) */
      let tx = t;
      if (pf.length) { const urls = []; for (const x of pics) { try { urls.push(await imgPut(x.page || x.thumb)); } catch { urls.push(""); } }
        const ok = urls.filter(Boolean);
        if (ok.length) tx += `\n\nATTACHED PICTURES (${ok.length}) — they are also saved online at these exact links:\n${ok.map((u, k) => `picture ${k + 1}: ${u}`).join("\n")}\nDecide from the user's words: if they want these pictures used IN the page (photos, logo, gallery, "use these images", "add this") → put them in with <img src="…exact link…"> (object-fit:cover, rounded, good size) where they fit best, replacing placeholders or stock photos. If a picture is a screenshot of a design they like → copy that look instead. Never leave a letter / initials / empty box where a picture should be.`; }
      /* v155: a big page (an exact copy with the site's whole CSS) → the AI edits the body only; the site's CSS stays as it is */
      const hm = page.html.match(/^([\s\S]*?<style[^>]*>)([\s\S]*?)(<\/style>[\s\S]*?<\/head>)\s*(<body[^>]*>)([\s\S]*)<\/body>\s*<\/html>\s*$/i);
      if (page.html.length > 100000 && hm) {
        if (hm[5].length > 110000) throw new Error("This page is too long for AI changes in one go — open it in the editor and change that part there (or select a section and use AI on it).");
        const [slim, back] = slimPics(`<!DOCTYPE html><html><head><style>/* the site's own CSS is kept separately */</style></head>${hm[4]}${hm[5]}</body></html>`);
        const o2 = back(await aiEditPage(ai || {}, slim, tx + "\n(Keep every image link written like lb-pic:N exactly as it is. The page's main CSS is not shown but stays — put any NEW CSS you need in the <style>.)", pf));
        const st = [...o2.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1].replace("/* the site's own CSS is kept separately */", "").trim()).filter(Boolean).join("\n");
        const bm = o2.match(/(<body[^>]*>)([\s\S]*)<\/body>/i); if (!bm) throw new Error("The AI didn't return the page — try again.");
        out = hm[1] + hm[2] + (st ? "\n/* AI change */\n" + st : "") + hm[3] + bm[1] + bm[2] + "</body></html>";
      } else {
        const [slim, back] = slimPics(page.html);
        out = back(await aiEditPage(ai || {}, slim, tx + "\n(Keep every image link written like lb-pic:N exactly as it is.)", pf));
      }
      setRes((r) => ({ ...r, hist: [...r.hist, r.pages].slice(-10), pages: r.pages.map((x, k) => (k === Math.min(i, r.pages.length - 1) ? { ...x, html: out } : x)) }));
      setAsk(""); if (pf.length) setPics([]); setLog((l) => [...l, { who: "me", t, pics: pf.length ? pics.map((x) => x.thumb) : null }, { who: "ai", t: "Done — the preview is updated." }].slice(-30));
    } catch (e) { setLog((l) => [...l, { who: "me", t }].slice(-30)); setErr(e.message === "NO_AI_KEY" ? "Connect an AI first." : e.message); }
    setBusy(false);
  };
  const undo = () => { setRes((r) => (r.hist.length ? { ...r, pages: r.hist[r.hist.length - 1], hist: r.hist.slice(0, -1) } : r)); setLog((l) => [...l, { who: "ai", t: "Undone — back to the previous version." }].slice(-30)); };
  return (
    <div className="aip">
      <div className="aip-stage">
        <div className="aip-tb"><div className="aip-vt" role="tablist"><button className={view === "design" ? "on" : ""} onClick={() => setView("design")}>🎨 Design</button><button className={view === "code" ? "on" : ""} onClick={() => setView("code")}>&lt;/&gt; Code</button></div>
          {/* v186: everything for the page sits in this one top bar — page, device, save / editor / draft */}
          {res.pages.length > 1 && <select className="aps-pg aip-pg" value={i} onChange={(e) => setI(+e.target.value)} aria-label="Page" title="Which page">{res.pages.map((x, k) => <option key={k} value={k}>{x.name}</option>)}</select>}
          <div className="aps-dev aip-dev">{[["desktop", "Desktop"], ["tablet", "Tablet"], ["mobile", "Mobile"]].map(([d, l]) => <button key={d} className={dev === d ? "on" : ""} onClick={() => setDev(d)} title={l} aria-label={l}><Ico d={DEV[d]} s={17} /></button>)}</div>
          <div className="grow" />
          <button className="aip-open" onClick={() => openTab(Math.min(i, res.pages.length - 1))} title="See it full size in a new browser tab">↗ Preview</button>
          <div className="aps-acts aip-acts">
            {(acts || [["save", "💾", "Save to projects", "aip-save"], ["editor", "✏️", "Open in editor", "aip-edit"], ...(res.type !== "website" && onCanvas ? [["canvas", "🎨", "Open in canvas", "aip-canvas"]] : []), ["draft", "📝", "Keep as draft", "aip-draft"]]).map(([how, , l, cls], k) => (
              <button key={how} className={"aps-act" + (k === 0 ? " pri" : "") + " " + cls} onClick={() => (how === "canvas" ? onCanvas(res) : onDone(how, res))} disabled={busy} title={l}>{how === "canvas" ? <span aria-hidden="true">🎨</span> : <Ico d={ACT_IC[how] || ACT_IC.save} s={15} />}<span>{SHORT[l] || l}</span></button>))}
          </div></div>
        {view === "code" ? <CodeView pages={res.pages} i={Math.min(i, res.pages.length - 1)} setI={setI} /> : <div className={"aip-frame " + dev}>
        <iframe title="Preview" srcDoc={withWidgets(page.html)} sandbox="allow-scripts allow-forms" />
        {busy && <div className="aip-busy"><div className="ais-spark">✦</div><b>Updating your {res.type === "website" ? "page" : "page"}…</b><small>Usually 20–60 seconds</small></div>}
      </div>}</div>
      {/* v154: a calm, professional workspace panel — actions on top, changes as a short conversation, a clean composer */}
      <aside className="aps">
        <div className="aps-head">
          <div className="aps-title">
            <span className="aps-logo">✦</span>
            <div className="aps-tt"><small>AI Studio</small>
              <input className="aps-name" value={res.name} onChange={(e) => setRes((r) => ({ ...r, name: e.target.value }))} title="Name — click to change" aria-label="Name" /></div>
            <button className="aps-x" onClick={onBack} disabled={busy} title={backTitle} aria-label={backTitle}><Ico d={I_CLOSE} s={16} /></button>
          </div>
          <div className="aps-srow">{busy && <span className="aps-status saving"><i />Updating…</span>}
            {res.cap && <button className="aps-rep" onClick={() => setRep(true)} title="What the browser measured: screenshots, design tokens, DESIGN.md">📐 Clone report{res.cap.cmp && res.cap.cmp.score != null ? <em>{res.cap.cmp.score}%</em> : null}</button>}</div>
        </div>
        <div className="aps-chat" ref={chatRef}>
          <div className="aps-msg ai first"><span className="aps-av bot"><Robot mood="happy" /></span><p>{res.note || <>Your {res.type === "website" ? "website" : "page"} is ready. Tell me what to change — colours, text, prices, sections — and I'll update it.</>}</p></div>
          {log.map((m, k) => <div key={k} className={"aps-msg " + m.who}>{m.who === "ai" && <span className="aps-av">✦</span>}<p>{m.pics && <span className="aps-mpics">{m.pics.map((u, j) => <img key={j} src={u} alt="" />)}</span>}{m.t}</p></div>)}
          {busy && <EditRun />}
          {err && <div className="aps-err">{err}</div>}
        </div>
        <div className={"aps-comp" + (listen === "edit" ? " rec" : "")}>
          {pics.length > 0 && <div className="aps-pics">{pics.map((x, k) => <span key={k}><img src={x.thumb} alt="" /><button onClick={() => setPics((l) => l.filter((_, j) => j !== k))} aria-label="Remove">✕</button></span>)}<small>Screenshot added — say which part should look like it, or just send.</small></div>}
          <textarea value={ask} onChange={(e) => setAsk(e.target.value)} onPaste={onPaste} disabled={busy} rows={2} placeholder={listen === "edit" ? "Listening… speak now" : "Describe a change… or paste a screenshot (Ctrl+V)"}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); apply(); } }} />
          <div className="aps-cbar">
            <button className={"aps-ib" + (listen === "edit" ? " on" : "")} onClick={() => mic("edit", ask, setAsk)} disabled={busy} title={listen ? "Stop" : "Speak (" + langName(lang) + ")"}><Ico d={listen === "edit" ? I_STOP : I_MIC} s={17} /></button>
            <button className="aps-ib" onClick={() => picIn.current.click()} disabled={busy} title="Add a screenshot — or paste one with Ctrl+V"><Ico d={I_IMG} s={17} /></button>
            <input ref={picIn} type="file" hidden accept="image/*" multiple onChange={(e) => { addPics(e.target.files); e.target.value = ""; }} />
            {res.hist.length > 0 && <button className="aps-ib" onClick={undo} disabled={busy} title="Undo the last change"><Ico d={I_UNDO} s={17} /></button>}
            {listen === "edit" && <span className="aps-live"><span className="ais-wave"><i /><i /><i /><i /><i /></span>Listening…</span>}
            <span className="grow" />
            <small className="aps-hint">Enter to send</small>
            <button className="aps-send" onClick={apply} disabled={busy || (!ask.trim() && !pics.length)} title="Apply change" aria-label="Apply change"><Ico d={I_ARROW} s={17} /></button>
          </div>
        </div>
        <div className="aps-qh"><span>⚡</span>Quick actions<i /></div>
        <div className="aps-quick">{QUICK.map(([ic, q]) => <button key={q} onClick={() => apply(q)} disabled={busy} title={q}><span className="aps-qi">{ic}</span><span>{QSHORT[q] || q}</span><b className="aps-chev">›</b></button>)}</div>
      </aside>
      {rep && res.cap && <CloneReport cap={res.cap} onClose={() => setRep(false)} />}
    </div>
  );
}

/* ---------- voice conversation, like ChatGPT voice: hands-free, a natural human voice, and an AI that thinks and advises ---------- */
const GREET = {
  en: "Hi! I'm your website consultant. Tell me about your business — what you do and who your customers are — and we'll plan the perfect page together.",
  hi: "नमस्ते! मैं आपका वेबसाइट कंसल्टेंट हूँ। अपने बिज़नेस के बारे में बताइए — आप क्या करते हैं और आपके ग्राहक कौन हैं — फिर हम साथ मिलकर बढ़िया पेज प्लान करेंगे।",
};
const VSYS = (ln) => `You are a warm, smart, experienced website and marketing consultant having a natural VOICE conversation with a small-business owner in India — like a real expert on a phone call, not a form.
How to talk: speak ${ln} (if they mix English words, mix naturally too). Sound human: short natural sentences, contractions, a little warmth ("Got it", "That's a great idea", "Hmm, I'd suggest…"). No lists, no markdown, no emojis, no headings — it is read aloud. Usually 2 to 4 sentences; never more than 6.
How to think: actually THINK about what they said before answering. React to it, give your expert view — what will work for their customers, ideas they haven't thought of (offers, trust proof, the best main button, WhatsApp vs form, pricing display, sections), and gently point out problems. Answer any question they ask fully, then, only if needed, ask ONE useful follow-up question. Don't fire a checklist of questions; let the conversation flow.
Understand over the conversation: the business and what the page is for, audience and city, the offer / price / dates, what visitors should do, and the style. Fill gaps with smart suggestions instead of asking everything.
After your spoken reply, on a NEW line, write NOTES: followed by a one-line summary of everything you know so far (this is shown, not spoken).
Build: when the owner says to build / create / start / "bana do" / ho gaya — or after you have suggested a full plan and they agree — reply with ONE short sentence in ${ln} saying you're building it now, then the word READY: and after it a complete, detailed brief in English for a web designer, starting with "Business name: <name>." (purpose, audience, sections in order, offer, prices, main button / contact, colours and style, language for the page text, and your best ideas from the talk). Never write READY: before that.`;
const THINK = ["Thinking…", "Understanding your business…", "Thinking about ideas…", "Planning the best answer…"];
/* the most natural voice this computer has (Edge "Natural", Google, Apple "Enhanced"…) */
const bestVoice = (lang) => {
  const vs = (window.speechSynthesis && window.speechSynthesis.getVoices()) || [], base = lang.split("-")[0];
  const ok = vs.filter((v) => v.lang.replace("_", "-").toLowerCase().startsWith(base));
  const score = (v) => (/natural|neural/i.test(v.name) ? 40 : 0) + (/online/i.test(v.name) ? 15 : 0) + (/google/i.test(v.name) ? 20 : 0) + (/enhanced|premium/i.test(v.name) ? 25 : 0) + (v.lang.replace("_", "-") === lang ? 10 : 0) + (/female|aria|jenny|neerja|swara|kore/i.test(v.name) ? 3 : 0);
  return ok.sort((a, b) => score(b) - score(a))[0] || null;
};
/* ask(hist) → the reply text (used by the AI Consultant) · greet = first line · onClose(hist) gets the conversation */
/* inline = shown inside the page (no pop-up) · onLang(v) = the language was changed in the chat */
export function VoiceChat({ ai, integ = {}, lang: lang0, voiceOn = true, setVoice = () => {}, onBrief, onClose, ask, greet, inline = false, onLang }) {
  const [lang, setLg] = useState(lang0), lref = useRef(lang0), askRef = useRef(ask); lref.current = lang; askRef.current = ask;
  const [msgs, setMsgs] = useState([]), [st, setSt] = useState("thinking"), [live, setLive] = useState(""), [err, setErr] = useState(""), [notes, setNotes] = useState(""), [tk, setTk] = useState(0);
  const [vname, setVname0] = useState(() => { try { return localStorage.getItem("lb_ai_vname") || "Kore"; } catch { return "Kore"; } }), [natural, setNatural] = useState(true);
  const setVname = (v) => { setVname0(v); try { localStorage.setItem("lb_ai_vname", v); } catch { /* ignore */ } };
  const mute = !voiceOn;
  const rec = useRef(null), alive = useRef(true), hist = useRef([]), muteRef = useRef(false), endRef = useRef(null), audio = useRef(null), orb = useRef(null), raf = useRef(0), misses = useRef(0), vref = useRef(vname);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, ln = langName(lang);
  const curLang = () => lref.current, curLn = () => langName(lref.current);
  muteRef.current = mute; vref.current = vname;
  useEffect(() => { endRef.current && endRef.current.scrollIntoView({ block: "end" }); }, [msgs, live]);
  useEffect(() => { if (st !== "thinking") return; const t = setInterval(() => setTk((k) => k + 1), 1800); return () => clearInterval(t); }, [st]);
  /* made right after your click, so the browser lets it play sound */
  const actx = useRef(null);
  useEffect(() => { if (window.speechSynthesis) window.speechSynthesis.getVoices(); try { const C = window.AudioContext || window.webkitAudioContext; if (C) { actx.current = new C(); actx.current.resume().catch(() => {}); } } catch { /* ignore */ } return () => { try { actx.current && actx.current.close(); } catch { /* ignore */ } }; }, []);
  const push = (who, t) => { hist.current = [...hist.current, { who, t }]; setMsgs(hist.current); };
  /* the orb moves with the voice */
  const pulse = (el) => {
    cancelAnimationFrame(raf.current);
    let an = null; try { const cx = actx.current; if (el && cx && cx.state === "running") { const src = cx.createMediaElementSource(el); an = cx.createAnalyser(); an.fftSize = 256; src.connect(an); an.connect(cx.destination); } } catch { an = null; }
    const d = new Uint8Array(128);
    const tick = () => { let lv = 0.35 + Math.sin(Date.now() / 160) * 0.15; if (an) { an.getByteFrequencyData(d); lv = Math.min(1, d.reduce((a, b) => a + b, 0) / d.length / 90); } if (orb.current) orb.current.style.setProperty("--lv", lv.toFixed(2)); raf.current = requestAnimationFrame(tick); };
    tick();
  };
  const calm = () => { cancelAnimationFrame(raf.current); if (orb.current) orb.current.style.setProperty("--lv", "0"); };
  const stopTalk = () => { try { audio.current && audio.current.pause(); } catch { /* ignore */ } audio.current = null; try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch { /* ignore */ } calm(); };
  const say = async (t) => {
    if (muteRef.current || !alive.current || !t) return;
    setSt("speaking");
    /* 1) natural AI voice */
    const url = await aiTts(integ, t, vref.current, "Say this in a warm, natural, friendly conversational voice" + (curLang().startsWith("en") ? " with an Indian English accent" : " in " + curLn()));
    if (!alive.current) return;
    if (url) {
      setNatural(true);
      await new Promise((ok) => { const a = new Audio(url); audio.current = a; a.onended = ok; a.onerror = ok; a.onpause = ok; pulse(a); a.play().catch(ok); });
      calm(); URL.revokeObjectURL(url); return;
    }
    /* 2) the best voice this browser has */
    setNatural(false);
    await new Promise((ok) => {
      const S = window.speechSynthesis; if (!S) return ok();
      S.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = curLang(); u.rate = 1.02; u.pitch = 1;
      const v = bestVoice(curLang()); if (v) u.voice = v; u.onend = ok; u.onerror = ok; pulse(null); S.speak(u);
      setTimeout(ok, 3000 + t.length * 150);   /* some browsers never fire "end" */
    });
    calm();
  };
  const listen = () => {
    if (!alive.current) return;
    if (!SR) { setErr("Voice needs Chrome or Edge. You can still type below."); setSt("idle"); return; }
    stopTalk();
    const r = new SR(); r.lang = curLang(); r.interimResults = true; r.continuous = true; rec.current = r; let fin = "", it = "", gap = 0;
    /* keeps listening while you talk; sends after you stop for about 1.6 seconds (not at the first small pause) */
    r.onresult = (e) => { it = ""; fin = ""; for (let i = 0; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t + " "; else it += t; } setLive(fin + it); clearTimeout(gap); gap = setTimeout(() => { try { r.stop(); } catch { /* ignore */ } }, 1600); };
    r.onerror = (e) => { if (e.error === "not-allowed") { setErr("Allow the microphone for this site (lock icon in the address bar)."); misses.current = 9; } };
    r.onend = () => {
      clearTimeout(gap); if (rec.current !== r) return; rec.current = null; setLive(""); if (!alive.current) return;
      fin = (fin + " " + it).trim();
      if (fin) { misses.current = 0; send(fin.trim()); }
      else if (++misses.current <= 2) setTimeout(listen, 250);   /* hands-free: keep listening a little longer */
      else setSt("idle");
    };
    try { r.start(); setSt("listening"); setErr(""); } catch { setSt("idle"); }
  };
  const halt = () => { const r = rec.current; rec.current = null; setLive(""); try { r && r.abort(); } catch { /* ignore */ } };
  const split = (out) => { const k = out.search(/\n?\s*NOTES:/i); return k >= 0 ? [out.slice(0, k).trim(), out.slice(k).replace(/^\s*NOTES:\s*/i, "").trim()] : [out.trim(), ""]; };
  const send = async (text, first = false) => {
    if (!first) push("me", text);
    setSt("thinking"); setTk(0);
    try {
      if (askRef.current) { const a = String(await askRef.current(hist.current, curLang())).replace(/[*#_`]/g, "").replace(/\n{2,}/g, "\n").trim(); if (!alive.current) return; push("ai", a); await say(a); listen(); return; }
      const tr = hist.current.map((x) => (x.who === "ai" ? "Consultant: " : "Owner: ") + x.t).join("\n");
      const out = (await callAI(ai || {}, VSYS(curLn()), (first ? "(Start the conversation: greet warmly in one or two lines and invite them to tell you about their business.)" : tr) + "\nConsultant:", 2500)).replace(/^\s*Consultant:\s*/i, "").replace(/[*#_`]/g, "").trim();
      if (!alive.current) return;
      const k = out.search(/READY:/i);
      if (k >= 0 && onBrief) { const bye = split(out.slice(0, k))[0], brief = out.slice(k + 6).trim(); if (bye) { push("ai", bye); await say(bye); } if (alive.current) onBrief(brief + (notes ? "\n\nSummary: " + notes : "") + "\n\nConversation:\n" + hist.current.filter((x) => x.who === "me").map((x) => "- " + x.t).join("\n")); return; }
      const [spoken, n] = split(out); if (n) setNotes(n);
      push("ai", spoken); await say(spoken); listen();
    } catch (e) { if (alive.current) { setErr(e.message === "NO_AI_KEY" ? "Connect an AI first." : e.message); setSt("idle"); } }
  };
  useEffect(() => {
    const g = greet || GREET[lang.split("-")[0]];
    if (g) { push("ai", g); say(g).then(listen); } else send("", true);
    return () => { alive.current = false; halt(); stopTalk(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [typed, setTyped] = useState("");
  const changeLang = (v) => { setLg(v); lref.current = v; onLang && onLang(v); try { localStorage.setItem("lb_ai_lang", v); } catch { /* ignore */ } if (st === "listening") { halt(); misses.current = 0; setTimeout(listen, 150); } };
  const LBL = { speaking: "AI is speaking… tap to interrupt", listening: "Listening — just talk", thinking: THINK[tk % THINK.length], idle: "Tap the circle to talk" };
  const tapOrb = () => { if (st === "listening") { rec.current && rec.current.stop(); } else if (st === "speaking") { stopTalk(); misses.current = 0; listen(); } else if (st === "idle") { misses.current = 0; listen(); } };
  const ROBO = <svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M16 4v4M16 3.5h.01" /><rect x="5" y="9" width="22" height="17" rx="7" /><path d="M11 16.5c1-1.4 2.6-1.4 3.4 0M17.6 16.5c1-1.4 2.6-1.4 3.4 0M12 21c2.4 1.8 5.6 1.8 8 0" /><path d="M3 15v5M29 15v5" /></svg>;
  const USER = <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4.2" /><path d="M3.5 21c.8-4.6 4.3-7 8.5-7s7.7 2.4 8.5 7z" /></svg>;
  return (
    <div className={inline ? "vc-inline" : "vc-ov"} onClick={(e) => !inline && e.target === e.currentTarget && onClose(hist.current)}>
      <div className={"vc-box v87 v93" + (inline ? " inl" : "")}>
        <i className="vc-wave w1" /><i className="vc-wave w2" /><i className="vc-wave w3" />
        <button className="vc-x" onClick={() => onClose(hist.current)} title="End">✕</button>
        <div className="vc-top">
          <div className="vc-bot"><Robot mood={st === "thinking" ? "alert" : "happy"} /></div>
          <div ref={orb} className={"vc-orb " + st} onClick={tapOrb} title={LBL[st]}>
            <i /><i /><span>{st === "listening" ? <Ico d={I_MIC} s={34} /> : st === "thinking" ? <b className="vc-think"><em /><em /><em /></b> : <b className="vc-bars">{[0, 1, 2, 3, 4, 5, 6].map((k) => <em key={k} style={{ "--k": k }} />)}</b>}</span></div>
          <b className="vc-st">{LBL[st]}</b>
          <label className="vc-lsel" title="Talk in any language — change it any time"><span>🌐</span><select value={lang} onChange={(e) => changeLang(e.target.value)}>{LANGS.map(([v, , full]) => <option key={v} value={v}>{full.split("·").reverse().map((x) => x.trim()).join(" · ")}</option>)}</select></label>
          <div className="vc-dots">{["speaking", "listening", "thinking"].map((x) => <i key={x} className={st === x ? "on" : ""} />)}</div>
        </div>
        <div className="vc-log">{msgs.map((m, k) => <div key={k} className={"vc-m " + m.who}><span className="vc-av">{m.who === "ai" ? ROBO : USER}</span><p>{m.t}</p></div>)}
          {live && <div className="vc-m me live"><span className="vc-av">{USER}</span><p>{live}</p></div>}<i ref={endRef} /></div>
        {err && <div className="aip-err">{err}</div>}
        <form className="vc-type" onSubmit={(e) => { e.preventDefault(); if (typed.trim() && st !== "thinking") { halt(); stopTalk(); send(typed.trim()); setTyped(""); } }}>
          <label><span>✦</span><input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="…or type your answer" /></label>
          <button disabled={!typed.trim() || st === "thinking"}><Ico d={I_SEND} s={18} />Send</button></form>
        <div className="vc-acts">
          <button className={"vc-voice" + (voiceOn ? " on" : "")} onClick={() => { if (voiceOn) stopTalk(); setVoice(!voiceOn); }}><Ico d={voiceOn ? I_SPK : I_MUTE} s={20} />Voice {voiceOn ? "on" : "off"}<i /></button>
          {voiceOn && <select className="vc-vsel" value={vname} onChange={(e) => setVname(e.target.value)} title="AI voice">{TTS_VOICES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
          {onBrief && <button className="vc-go" disabled={st === "thinking" || hist.current.filter((x) => x.who === "me").length < 1} onClick={() => { halt(); stopTalk(); send("That's enough — please build it now."); }}><span>✦</span>Build it now <Ico d={I_ARROW} s={18} /></button>}</div>
      </div>
    </div>
  );
}

/* ---------- "Edit with AI" for an existing project or a template: preview + ask for changes ---------- */
export function AiEditor({ integ = {}, item, onClose, onDone, acts, badge }) {
  const [res, setRes] = useState(() => ({ name: item.name, type: item.type || "landing", pages: item.pages, hist: [] }));
  const [listen, setListen] = useState(""), [err, setErr] = useState(""), rec = useRef(null);
  const lang = (() => { try { return localStorage.getItem("lb_ai_lang") || "en-IN"; } catch { return "en-IN"; } })();
  const ai = browserAi(integ);
  useEffect(() => () => { try { rec.current && rec.current.stop(); } catch { /* ignore */ } }, []);
  useEffect(() => { const k = (e) => { if (e.key === "Escape" && !listen) onClose(res); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [listen, res, onClose]);
  const stopMic = () => { try { rec.current && rec.current.stop(); } catch { /* ignore */ } };
  const mic = (where, cur, set) => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return setErr("Speaking isn't supported in this browser — use Chrome or Edge.");
    if (listen) return stopMic();
    const r = new SR(); r.lang = lang; r.interimResults = true; r.continuous = true; rec.current = r;
    const base = cur ? cur.replace(/\s*$/, " ") : ""; let fin = "";
    r.onresult = (e) => { let inter = ""; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t + " "; else inter += t; } set(base + fin + inter); };
    r.onerror = (e) => { if (e.error !== "no-speech" && e.error !== "aborted") setErr(e.error === "not-allowed" ? "Allow the microphone for this site (lock icon in the address bar)." : "Mic: " + e.error); };
    r.onend = () => setListen("");
    try { r.start(); setListen(where); setErr(""); } catch { setListen(""); }
  };
  return <StudioPreview res={res} setRes={setRes} ai={ai} lang={lang} mic={mic} listen={listen} stopMic={stopMic} err={err} setErr={setErr}
    onBack={() => onClose(res)} backTitle="Close" onDone={onDone} acts={acts} badge={badge} />;
}
