/**
 * Downloads anime key art + character portraits from the AniList GraphQL API.
 *
 * Originals land in .cache/images-src/ and a manifest is written so
 * scripts/optimize-images.mjs can produce the WebP files served by the site.
 * site/data.json references the final WebP paths.
 *
 * Run: npm run images     (fetch + optimize)
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC_DIR = path.join(ROOT, ".cache", "images-src");
const MANIFEST = path.join(ROOT, ".cache", "manifest.json");
const SITE_DATA = path.join(ROOT, "site", "data.json");

const SERIES = [
  {
    slug: "bleach",
    anilistId: 269,
    title: "Bleach",
    jp: "ブリーチ",
    accent: "#38bdf8",
    tagline: "Soul Reapers, Hollows and the price of power",
    blurb:
      "Ichigo Kurosaki is an ordinary teenager until a chance encounter with a Soul Reaper forces him to take up her sword. What follows is a decade-long war across the World of the Living, the Soul Society and Hueco Mundo — a story about duty, identity and the monsters people become to protect what they love.",
    characters: [
      {
        match: "ichigo",
        name: "Ichigo Kurosaki",
        role: "Substitute Soul Reaper",
        description:
          "A short-tempered high schooler with orange hair who can see spirits. After Rukia lends him her powers, Ichigo becomes a Substitute Soul Reaper and grows into one of the strongest fighters in the series, wielding Zangetsu in both shikai and bankai form. His drive to protect his friends pushes him to impossible lengths — including risking his own humanity.",
      },
      {
        match: "rukia",
        name: "Rukia Kuchiki",
        role: "Soul Reaper · Kuchiki Clan",
        description:
          "A disciplined Soul Reaper of the 13th Division who introduces Ichigo to the world of spirits. Small in stature but formidable with her ice-type zanpakuto Sode no Shirayuki, Rukia carries the guilt of her adopted noble family and the weight of a law she once obeyed against her own heart.",
      },
      {
        match: "orihime",
        name: "Orihime Inoue",
        role: "Healer · Human",
        description:
          "Ichigo's warm, daydreaming classmate whose hairpins channel the Shun Shun Rikka — six fairies that can reject and undo injury itself. Orihime's power is one of the most extraordinary in the series, and her arc is about refusing to be a burden while everyone around her fights.",
      },
      {
        match: "ishida",
        name: "Uryū Ishida",
        role: "Quincy",
        description:
          "The last proud Quincy in Karakura Town, Uryū is a meticulous, bespectacled rival who fights with a bow of reishi rather than a sword. His rivalry with Soul Reapers is inherited history, and his arc is about choosing principle over the vengeance his bloodline was raised on.",
      },
      {
        match: "sado",
        name: "Yasutora 'Chad' Sado",
        role: "Fullbringer · Ichigo's ally",
        description:
          "Ichigo's towering, soft-spoken friend who fights to repay a debt of honour. Chad's Fullbring hardens his arms into armour-plated weapons, and though he is often outmatched, he never once abandons the people he decided to protect.",
      },
      {
        match: "renji",
        name: "Renji Abarai",
        role: "Lieutenant · 6th Division",
        description:
          "Loud, tattooed and fiercely loyal, Renji grew up with Rukia in the slums of the Soul Society. His bankai Hihio Zabimaru and his relentless training exist for one reason: to be strong enough to stand beside the people he loves instead of watching from a distance.",
      },
      {
        match: "byakuya",
        name: "Byakuya Kuchiki",
        role: "Captain · 6th Division",
        description:
          "The aristocratic head of the Kuchiki clan and Rukia's adoptive brother, bound by a promise to uphold the law even when it condemns his own family. Byakuya's Senbonzakura scatters into a storm of blade petals, and his slow thaw from unbending duty to genuine grief is one of Bleach's best arcs.",
      },
      {
        match: "kenpachi",
        name: "Kenpachi Zaraki",
        role: "Captain · 11th Division",
        description:
          "The 11th Division captain who fights purely for the joy of it. With an eyepatch that seals his own reiatsu and a sword that is little more than a chipped blade, Kenpachi is a walking force of nature — the series' purest expression of battle as a language.",
      },
      {
        match: "hitsugaya",
        name: "Tōshirō Hitsugaya",
        role: "Captain · 10th Division",
        description:
          "The youngest captain in Soul Society history, and the most serious person in any room. Hitsugaya commands Hyōrinmaru, the strongest ice-type zanpakuto, and carries the weight of a genius reputation — while quietly resenting being treated like a child.",
      },
      {
        match: "yoruichi",
        name: "Yoruichi Shihōin",
        role: "Former Captain · 2nd Division",
        description:
          "The legendary 'Flash Goddess', a shunpo master and hand-to-hand fighter who abandoned her noble title and her captaincy to stand against the Soul Society's corruption. Yoruichi trains Ichigo, teases everyone relentlessly, and turns into a cat whenever it suits her.",
      },
      {
        match: "urahara",
        name: "Kisuke Urahara",
        role: "Shopkeeper · Former Captain",
        description:
          "A candy-shop owner and genius inventor who always seems five moves ahead. Founder of the Shinigami Research Institute and creator of the Hōgyoku, Urahara trained Ichigo and orchestrated much of the war from behind his fan — brilliant, secretive and never quite telling the whole truth.",
      },
      {
        match: "grimmjow",
        name: "Grimmjow Jaegerjaquez",
        role: "Sexta Espada · Arrancar",
        description:
          "The 6th Espada, a panther-like Arrancar who cares about nothing except proving he is the strongest. Grimmjow's fights with Ichigo are the series' most visceral rivalries — a predator's code of honour that makes him an enemy you end up rooting for.",
      },
      {
        match: "ichimaru",
        name: "Gin Ichimaru",
        role: "Captain · 3rd Division",
        description:
          "A smiling, soft-spoken captain whose serpentine zanpakuto Shinso extends in a blink. Gin's loyalty is the series' longest-running question mark — a man who plays the villain for so long that only the very end reveals who he was protecting.",
      },
      {
        match: "ulquiorra",
        name: "Ulquiorra Cifer",
        role: "Cuatro Espada · Arrancar",
        description:
          "The 4th Espada, a pale, emotionless Hollow who cannot understand the human heart and keeps asking what it is. Ulquiorra's second release, Murciélago, and his final moments with Orihime make him the most quietly devastating antagonist in Bleach.",
      },
      {
        match: "aizen",
        name: "Sōsuke Aizen",
        role: "Antagonist · Former 5th Captain",
        description:
          "A brilliant, softly spoken captain whose glasses and smile hide a plan decades in the making. Aizen's mastery of illusions through Kyoka Suigetsu lets him control what everyone sees, making him the Big Three's most iconic strategist-villain and the architect of the Arrancar war.",
      },
    ],
  },
  {
    slug: "naruto",
    anilistId: 20,
    title: "Naruto",
    jp: "ナルト",
    accent: "#fb923c",
    tagline: "The knucklehead who refused to give up",
    blurb:
      "An orphan shunned by his village carries a nine-tailed demon inside him and a dream of becoming Hokage. Naruto's story is a generational saga about loneliness, bonds and the cycle of hatred — told through ninja who fight with chakra, strategy and the stubborn belief that people can change.",
    characters: [
      {
        match: "naruto",
        name: "Naruto Uzumaki",
        role: "Jinchūriki · Team 7",
        description:
          "Loud, hungry for ramen and impossible to discourage, Naruto is the host of the Nine-Tails fox sealed inside him at birth. His shadow clones, Rasengan and later sage and tailed-beast power grow alongside his ability to make enemies into allies — the core of the series' optimism.",
      },
      {
        match: "sasuke",
        name: "Sasuke Uchiha",
        role: "Sharingan wielder · Team 7",
        description:
          "The last surviving Uchiha of his branch, Sasuke is defined by the massacre of his clan and the brother he believes responsible. Cold, gifted and self-destructive, his journey through revenge, power and eventual reckoning forms the emotional counterweight to Naruto's hope.",
      },
      {
        match: "sakura",
        name: "Sakura Haruno",
        role: "Medical ninja · Team 7",
        description:
          "Starts as the book-smart teammate who feels left behind, and becomes one of the best medical ninja alive under Tsunade. Sakura's chakra-enhanced strength and healing make her indispensable, and her arc is one of the series' clearest statements about growth on your own terms.",
      },
      {
        match: "kakashi",
        name: "Kakashi Hatake",
        role: "Jonin · Team 7 leader",
        description:
          "The masked Copy Ninja who teaches Team 7 that teamwork beats talent. A former prodigy hardened by loss, Kakashi's Sharingan, Chidori and lazy demeanour hide a mentor who understands exactly what his students are going through — because he lived it first.",
      },
      {
        match: "itachi",
        name: "Itachi Uchiha",
        role: "Akatsuki · Sasuke's brother",
        description:
          "The clan-killer whose true motives reframe the entire story. An unparalleled genjutsu user who chose infamy to prevent a civil war, Itachi is the series' most tragic figure: a pacifist forced to become a monster, then a villain who never stopped protecting his little brother.",
      },
      {
        match: "jiraiya",
        name: "Jiraiya",
        role: "Sannin · Naruto's master",
        description:
          "A pervy novelist and legendary Sannin who becomes the father figure Naruto never had. Jiraiya's belief in his student, and in a peace he never lived to see, gives Naruto its most quietly devastating arc and its central idea of inherited will.",
      },
      {
        match: "tsunade",
        name: "Tsunade",
        role: "Fifth Hokage · Sannin",
        description:
          "The world's greatest medical ninja and the Fifth Hokage, gambling-addicted and terrifying in equal measure. Tsunade's Strength of a Hundred Seal and Creation Rebirth make her nearly unkillable, and her arc is about stepping back into the responsibility she spent years running from.",
      },
      {
        match: "orochimaru",
        name: "Orochimaru",
        role: "Sannin · Antagonist",
        description:
          "A snake sage obsessed with learning every jutsu in existence, and with living long enough to do it. Orochimaru's experiments, defection and promise of power to Sasuke make him the series' defining tempter — a scientist with no limit he won't cross.",
      },
      {
        match: "minato",
        name: "Minato Namikaze",
        role: "Fourth Hokage · Naruto's father",
        description:
          "The Yellow Flash, fastest shinobi of his era, who sealed the Nine-Tails into his newborn son at the cost of his own life. Minato's Flying Raijin and quiet, absolute competence make him the standard every Hokage is measured against — and the parent Naruto never got to know.",
      },
      {
        match: "gaara",
        name: "Gaara",
        role: "Fifth Kazekage · Sand village",
        description:
          "Introduced as a remorseless killer carrying the One-Tail, Gaara becomes the Kazekage and one of Naruto's closest allies. His journey from a boy who could not sleep or feel pain to a leader who protects his village is the series' most complete redemption story.",
      },
      {
        match: "hinata",
        name: "Hinata Hyūga",
        role: "Byakugan wielder · Team 8",
        description:
          "Heir to the Hyūga clan's strict branch system, Hinata fights with the Gentle Fist and the all-seeing Byakugan. Painfully shy and quietly relentless, she trains in secret for years because of her admiration for Naruto — one of the most beloved supporting arcs in shōnen.",
      },
      {
        match: "shikamaru",
        name: "Shikamaru Nara",
        role: "Strategist · Team 10",
        description:
          "A lazy genius who would rather watch clouds than take a mission, and the sharpest tactical mind of his generation. Shikamaru's Shadow Possession jutsu and his role in avenging his mentor Asuma turn 'troublesome' into the series' best depiction of grief becoming resolve.",
      },
      {
        match: "hashirama",
        name: "Hashirama Senju",
        role: "First Hokage · God of Shinobi",
        description:
          "The First Hokage who founded the Hidden Leaf with his rival Madara, and the only person who could hold the nine tailed beasts in check. Hashirama's wood release and healing made him the 'God of Shinobi', and his friendship with Madara is the origin of the whole world's tragedy.",
      },
      {
        match: "madara",
        name: "Madara Uchiha",
        role: "Antagonist · Uchiha co-founder",
        description:
          "The legendary Uchiha who helped build the Leaf and then spent a lifetime trying to burn it down. With the Eternal Mangekyo Sharingan, the Rinnegan and an ego to match, Madara is the final boss-tier ghost that Naruto's entire generation has to measure itself against.",
      },
      {
        match: "rock lee",
        name: "Rock Lee",
        role: "Taijutsu specialist · Team Guy",
        description:
          "A ninja with no talent for ninjutsu or genjutsu who proves that pure training can beat genius. Lee's weights, Gates and unbreakable politeness make him the emotional heart of the Chunin Exams — hard work as a philosophy, not a slogan.",
      },
    ],
  },
  {
    slug: "one-piece",
    anilistId: 21,
    title: "One Piece",
    jp: "ワンピース",
    accent: "#f43f5e",
    tagline: "One crew, one ocean, one impossible dream",
    blurb:
      "Monkey D. Luffy sets sail to find the legendary treasure One Piece and become King of the Pirates. Along the way he gathers a crew of misfits, topples tyrants and uncovers the buried history of the world — an adventure about freedom, found family and the cost of both.",
    characters: [
      {
        match: "luffy",
        name: "Monkey D. Luffy",
        role: "Captain · Straw Hat Pirates",
        description:
          "A rubber-bodied optimist with a bottomless appetite and a simple code: he decides who his friends are, and then nothing moves him. Luffy's Devil Fruit, Haki and later Gear forms make him terrifying in a fight, but his real power is the loyalty he inspires in everyone he frees.",
      },
      {
        match: "zoro",
        name: "Roronoa Zoro",
        role: "Swordsman · First mate",
        description:
          "A three-sword-style swordsman chasing the title of World's Greatest Swordsman, carrying a promise to a childhood rival. Zoro's monstrous willpower, his loyalty to Luffy and his habit of taking the crew's pain onto himself define the Straw Hats' spine.",
      },
      {
        match: "nami",
        name: "Nami",
        role: "Navigator · Cartographer",
        description:
          "A brilliant navigator who can read weather like a language and a former thief who bought her village's freedom with stolen money. Nami charts the crew's course through impossible seas and keeps a crew of idiots solvent — sharp, warm and far braver than she lets on.",
      },
      {
        match: "sanji",
        name: "Sanji",
        role: "Cook · Black Leg",
        description:
          "A chain-smoking chef whose kicks can shatter stone and whose code forbids him from ever letting a person go hungry. Raised in a floating restaurant and hunted by his own bloodline, Sanji's arc is about kindness as a form of strength.",
      },
      {
        match: "usopp",
        name: "Usopp",
        role: "Sniper · Straw Hat Pirates",
        description:
          "A coward who tells tall tales to hide his fear, and the crew's most human member because of it. Usopp's slingshot, dials and later Observation Haki turn him into a genuinely lethal sniper, and his slow climb toward real bravery is One Piece's quietest character study.",
      },
      {
        match: "chopper",
        name: "Tony Tony Chopper",
        role: "Doctor · Straw Hat Pirates",
        description:
          "A reindeer who ate the Human-Human Fruit and became a doctor at nine. Chopper's Rumble Ball transformations and Monster Point give the crew a healer who can also hold a line, and his dream of curing every disease carries the series' gentlest theme.",
      },
      {
        match: "robin",
        name: "Nico Robin",
        role: "Archaeologist · Devil Child",
        description:
          "The only person alive who can read the Poneglyphs, Robin spent twenty years as a fugitive hunted for knowing too much. Her Devil Fruit sprouts extra limbs at will, but her real role is carrying the series' hidden history — and learning, slowly, that she is allowed to live.",
      },
      {
        match: "franky",
        name: "Franky",
        role: "Shipwright · Cyborg",
        description:
          "A cola-powered cyborg shipwright who built the Thousand Sunny from the dreams of his mentor. Franky is loud, sentimental about ships, and armed with a body of homemade weapons — proof that One Piece's craftsmanship is as romantic as its swordplay.",
      },
      {
        match: "brook",
        name: "Brook",
        role: "Musician · Living Skeleton",
        description:
          "A gentleman skeleton revived by the Revive-Revive Fruit after fifty years alone on a ghost ship. Brook's swordplay is ice-cold and his violin is worse, but his promise to a whale he left behind makes him the crew's most heartbreaking optimist.",
      },
      {
        match: "ace",
        name: "Portgas D. Ace",
        role: "Captain · Spade Pirates",
        description:
          "Luffy's sworn brother and the son of the Pirate King, Ace wields the Flame-Flame Fruit and commands the loyalty of the Whitebeard Pirates' second division. His fate at Marineford is the moment One Piece's adventure story becomes a tragedy about inherited blood and chosen family.",
      },
      {
        match: "law",
        name: "Trafalgar D. Water Law",
        role: "Captain · Heart Pirates",
        description:
          "The 'Surgeon of Death' and one of the Worst Generation, Law wields the Op-Op Fruit's Room to cut, swap and rearrange anything inside it. A cold strategist with a grudge against the World Government, he becomes one of Luffy's most important alliances.",
      },
      {
        match: "doflamingo",
        name: "Donquixote Doflamingo",
        role: "Warlord · Dressrosa's king",
        description:
          "The 'Heavenly Yaksha', a string-manipulating Warlord who ran an underworld empire from a throne he stole. Doflamingo's Ito Ito no Mi, his Haki and his genuinely chilling philosophy make him One Piece's most charismatic villain and the arc that revealed the world's rot.",
      },
      {
        match: "newgate",
        name: "Edward Newgate (Whitebeard)",
        role: "Emperor · Whitebeard Pirates",
        description:
          "The strongest man in the world and the only one who could stand equal to the Pirate King. Whitebeard's Quake-Quake Fruit can tilt the sea itself, but what defines him is his insistence that his crew are his sons — and the war he fought to save one of them.",
      },
      {
        match: "shanks",
        name: "Shanks",
        role: "Emperor · Red Hair Pirates",
        description:
          "The Red-Haired Emperor who bet his arm — and his hat — on a boy from a small village. Shanks' Haki alone can stop a war, and his presence anchors the whole series: the summit Luffy is sailing toward, and the reason the straw hat matters.",
      },
      {
        match: "marshall",
        name: "Marshall D. Teach",
        role: "Emperor · Blackbeard Pirates",
        description:
          "Blackbeard, the only man in the series to hold two Devil Fruits: darkness that swallows everything and a quake that cracks the sea. Patient, ruthless and completely unashamed of his ambition, he is the dark mirror of Luffy's dream — the same hunger, no code at all.",
      },
    ],
  },
];

const QUERY = `
query ($id: Int) {
  Media(id: $id, type: ANIME) {
    id
    title { english romaji }
    description(asHtml: false)
    startDate { year }
    endDate { year }
    episodes
    status
    averageScore
    genres
    duration
    bannerImage
    coverImage { extraLarge large }
    characters(sort: [ROLE, FAVOURITES_DESC], perPage: 50) {
      edges {
        role
        node {
          id
          name { full }
          image { large }
        }
      }
    }
  }
}
`;

const HEADERS = {
  "User-Agent": "Big3AnimeSite/1.1 (static gallery build script)",
  Accept: "application/json",
};

async function graphql(variables) {
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { ...HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ query: QUERY, variables }),
  });
  if (!res.ok) throw new Error(`AniList HTTP ${res.status}`);
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data.Media;
}

/** Direct character lookup for people missing from the anime's cast list. */
async function lookupCharacter(name) {
  const query = `query ($q: String) { Character(search: $q) { id name { full } image { large } } }`;
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { ...HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables: { q: name } }),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.data?.Character ?? null;
}

async function download(url, dest) {
  const res = await fetch(url, { headers: { "User-Agent": HEADERS["User-Agent"] } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(dest, buf);
  return buf.length;
}

async function main() {
  await mkdir(SRC_DIR, { recursive: true });
  const out = [];
  const manifest = [];
  let missing = 0;

  for (const series of SERIES) {
    const media = await graphql({ id: series.anilistId });
    const bannerName = `${series.slug}-banner`;
    const coverName = `${series.slug}-cover`;

    console.log(`\n== ${series.title} ==`);
    await download(media.bannerImage || media.coverImage.extraLarge, path.join(SRC_DIR, `${bannerName}.jpg`));
    manifest.push({ src: `${bannerName}.jpg`, out: `${bannerName}.webp`, width: 1600 });
    await download(media.coverImage.extraLarge, path.join(SRC_DIR, `${coverName}.jpg`));
    manifest.push({ src: `${coverName}.jpg`, out: `${coverName}.webp`, width: 640 });

    const edges = media.characters.edges;
    console.log(`  candidates: ${edges.length}`);

    const used = new Set();
    const characters = [];
    for (const want of series.characters) {
      const needle = want.match.toLowerCase();
      const available = edges.filter((e) => !used.has(e.node.id));

      let node = available.find((e) => e.node.name.full.toLowerCase().includes(needle))?.node;
      let source = "cast";

      if (!node) {
        const found = await lookupCharacter(want.name);
        if (found?.image?.large) {
          node = found;
          source = "lookup";
        }
      }

      if (!node) {
        node = available[0].node;
        source = "FALLBACK";
        missing += 1;
      }
      used.add(node.id);

      const file = `char-${series.slug}-${want.match}`;
      await download(node.image.large, path.join(SRC_DIR, `${file}.jpg`));
      manifest.push({ src: `${file}.jpg`, out: `${file}.webp`, width: 480 });
      console.log(`  ${source.padEnd(9)} ${want.name}  <- ${node.name.full}`);

      characters.push({
        name: want.name,
        role: want.role,
        image: `images/${file}.webp`,
        description: want.description,
      });
    }

    out.push({
      slug: series.slug,
      title: series.title,
      jp: series.jp,
      accent: series.accent,
      tagline: series.tagline,
      banner: `images/${bannerName}.webp`,
      cover: `images/${coverName}.webp`,
      description: series.blurb,
      meta: {
        year: media.startDate?.year ?? null,
        episodes: media.episodes ?? null,
        score: media.averageScore ?? null,
        status: media.status ?? null,
        genres: (media.genres || []).slice(0, 4),
      },
      characters,
    });
  }

  await mkdir(path.dirname(MANIFEST), { recursive: true });
  await writeFile(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
  await writeFile(SITE_DATA, JSON.stringify({ series: out }, null, 2) + "\n");

  const total = out.reduce((n, s) => n + s.characters.length, 0);
  console.log(`\n${out.length} series · ${total} characters · ${manifest.length} images`);
  console.log(`Manifest: ${MANIFEST}`);
  console.log(`Data:     ${SITE_DATA}`);
  if (missing) {
    console.warn(`\nWARNING: ${missing} character(s) fell back to another entry — check the match keys.`);
    process.exitCode = 2;
  }
}

main().catch((err) => {
  console.error("FAILED:", err.message);
  process.exit(1);
});
