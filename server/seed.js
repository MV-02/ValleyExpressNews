import "dotenv/config";
import db from "./db.js";
import bcrypt from "bcryptjs";
import slugify from "slugify";

const adminUsername = (process.env.ADMIN_USERNAME || "admin").trim();
const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const adminPassword = process.env.ADMIN_INITIAL_PASSWORD || "";

if (!adminUsername || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
  throw new Error("Set ADMIN_EMAIL and a valid ADMIN_USERNAME in server/.env before seeding.");
}
if (Buffer.byteLength(adminPassword, "utf8") < 12 || Buffer.byteLength(adminPassword, "utf8") > 72) {
  throw new Error("Set ADMIN_INITIAL_PASSWORD to a password between 12 and 72 bytes before seeding.");
}

const categories = ["Local", "Politics", "Business", "Sports", "Weather", "Culture"];

const insertCategory = db.prepare("INSERT OR IGNORE INTO categories (name, slug) VALUES (?, ?)");
categories.forEach((name) => insertCategory.run(name, slugify(name, { lower: true })));

const catRow = db.prepare("SELECT id FROM categories WHERE slug = ?");

const sampleArticles = [
  {
    title: "City Council Approves Funding for New Riverside Park",
    category: "local",
    author: "Asha Mehta",
    summary: "A 12-acre green space along the river will break ground next spring after a unanimous council vote.",
    content: "The city council voted 7-0 on Thursday evening to approve a $4.2 million budget for the long-discussed Riverside Park project.\n\nResidents who packed the public comment session largely welcomed the decision, citing a lack of green space in the eastern wards. Construction is expected to begin in March, with a projected completion date in late 2027.\n\nThe park will include a walking trail, a children's play area, and a small amphitheater for community events. Officials say the project will be funded through a mix of municipal bonds and a state infrastructure grant.",
    is_breaking: 0,
    is_featured: 1,
    image_url: "https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=1200"
  },
  {
    title: "BREAKING: Highway 9 Closed After Multi-Vehicle Collision",
    category: "local",
    author: "Rahul Nair",
    summary: "Emergency crews are on scene near the Elm Street overpass; drivers advised to seek alternate routes.",
    content: "Highway 9 has been closed in both directions near the Elm Street overpass following a multi-vehicle collision reported just after 7 a.m.\n\nPolice say at least three vehicles were involved. Two people have been taken to a nearby hospital with non-life-threatening injuries. The cause of the crash is under investigation.\n\nCommuters are advised to use Route 22 or the Main Street bypass until further notice. Updates will be posted as they become available.",
    is_breaking: 1,
    is_featured: 1,
    image_url: "https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=1200"
  },
  {
    title: "Mayor Unveils Five-Year Plan to Cut Water Costs",
    category: "politics",
    author: "Priya Sharma",
    summary: "The proposal targets aging infrastructure blamed for a 30% rise in water bills over the past three years.",
    content: "Mayor Elena Cruz on Monday unveiled a five-year infrastructure plan aimed at reducing household water bills by replacing aging pipes across the city's older districts.\n\nThe plan, which still requires council approval, would be funded partly through a proposed bond measure on next year's ballot. City engineers estimate that nearly 40% of treated water is currently lost to leaks in pipes over 60 years old.\n\nOpposition council members questioned the timeline, arguing the five-year window is overly optimistic given past delays on similar projects.",
    is_breaking: 0,
    is_featured: 0,
    image_url: "https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=1200"
  },
  {
    title: "Local Bakery Chain Expands to Third Location Downtown",
    category: "business",
    author: "Devika Rao",
    summary: "Sundar's Bakehouse will open its flagship downtown store next month, adding 25 jobs to the area.",
    content: "Sundar's Bakehouse, a family-run chain that started as a single storefront a decade ago, announced plans to open its third and largest location on Main Street next month.\n\nThe new 3,000-square-foot space will include a cafe seating area and an expanded production kitchen. Owner Kiran Sundar said the expansion was driven by steady growth through the pandemic and beyond.\n\nThe opening is expected to create roughly 25 new jobs, according to a company statement.",
    is_breaking: 0,
    is_featured: 0,
    image_url: "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=1200"
  },
  {
    title: "Riverside High Wins Regional Championship in Overtime Thriller",
    category: "sports",
    author: "Karan Singh",
    summary: "A last-second three-pointer sealed a 68-65 win over defending champions Northgate.",
    content: "Riverside High School's boys basketball team claimed its first regional title in a decade on Saturday night, edging out defending champion Northgate 68-65 in overtime.\n\nSenior guard Malik Johnson hit a three-pointer with two seconds remaining to seal the win, capping a 22-point performance. The victory sends Riverside to the state semifinals for the first time since 2016.\n\nCoach Dana Weiss called it 'the best team performance of the season' after the game.",
    is_breaking: 0,
    is_featured: 1,
    image_url: "https://images.unsplash.com/photo-1546519638-68e109498ffc?w=1200"
  },
  {
    title: "Cold Front to Bring First Frost of the Season This Weekend",
    category: "weather",
    author: "Weather Desk",
    summary: "Overnight temperatures could dip to 30°F Saturday into Sunday; gardeners advised to cover plants.",
    content: "A cold front moving in from the north is expected to bring the season's first frost to the region this weekend, with overnight lows dropping into the low 30s Saturday into Sunday.\n\nThe National Weather Service has issued a frost advisory for outlying areas. Residents with outdoor plants or sensitive landscaping are advised to bring them indoors or cover them overnight.\n\nTemperatures are expected to rebound by midweek, with highs returning to the mid-50s.",
    is_breaking: 0,
    is_featured: 0,
    image_url: "https://images.unsplash.com/photo-1547754980-3df97fed72a8?w=1200"
  },
  {
    title: "Annual Lantern Festival Returns to the Old Quarter Next Week",
    category: "culture",
    author: "Meera Iyer",
    summary: "The three-day festival draws thousands to the historic district each year with food, music, and light installations.",
    content: "The Old Quarter's annual Lantern Festival returns next week for its 18th year, transforming the historic district's cobblestone streets with thousands of handmade lanterns.\n\nOrganizers say this year's festival will feature over 40 food vendors, live performances each evening, and a new light installation along the canal designed by local art students.\n\nThe festival runs Friday through Sunday, with the main lantern-lighting ceremony scheduled for Saturday at dusk.",
    is_breaking: 0,
    is_featured: 0,
    image_url: "https://images.unsplash.com/photo-1533230050434-7c1acaf3a3a4?w=1200"
  }
];

const insertArticle = db.prepare(`
  INSERT OR IGNORE INTO articles
  (title, slug, summary, content, category_id, author, image_url, is_breaking, is_featured)
  VALUES (@title, @slug, @summary, @content, @category_id, @author, @image_url, @is_breaking, @is_featured)
`);

if (!process.argv.includes("--no-sample-articles")) {
  sampleArticles.forEach((a) => {
    const cat = catRow.get(a.category);
    insertArticle.run({
      title: a.title,
      slug: slugify(a.title, { lower: true, strict: true }),
      summary: a.summary,
      content: a.content,
      category_id: cat.id,
      author: a.author,
      image_url: a.image_url,
      is_breaking: a.is_breaking,
      is_featured: a.is_featured
    });
  });
}

const insertAdmin = db.prepare("INSERT OR IGNORE INTO admins (username, password_hash) VALUES (?, ?)");
const adminInfo = insertAdmin.run(adminUsername, bcrypt.hashSync(adminPassword, 10));

console.log(adminInfo.changes
  ? `Seed complete. Initial admin created: ${adminUsername}${process.argv.includes("--no-sample-articles") ? "; no sample articles inserted" : ""}.`
  : `Seed complete. Admin already exists; use the password-reset flow to change its password.${process.argv.includes("--no-sample-articles") ? " No sample articles inserted." : ""}`);
