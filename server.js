const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const WORLD_TICK_MS = Number(process.env.WORLD_TICK_MS || 9000);
const OPENCLAW_SHARED_SECRET =
  process.env.OPENCLAW_SHARED_SECRET || "dev-openclaw-secret";
const MAX_BODY_BYTES = 1_000_000;
const MAX_LOGS = 280;
const MAX_MEMORY_EVENTS = 240;
const MAX_MEMORY_NOTES = 80;
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, "data");
const STATE_FILE = path.join(DATA_DIR, "state.json");
const PUBLIC_DIR = path.join(__dirname, "public");

const RARE_TALENT_PROBABILITY = Number(
  process.env.RARE_TALENT_PROBABILITY || 0.018
);
const MAX_BATTLE_TURNS = Number(process.env.MAX_BATTLE_TURNS || 14);
const ELEMENTS = ["metal", "wood", "water", "fire", "earth"];
const ELEMENT_LABELS = {
  metal: "金",
  wood: "木",
  water: "水",
  fire: "火",
  earth: "土",
  neutral: "无属性",
};
const ELEMENT_ADVANTAGE = {
  metal: "wood",
  wood: "earth",
  earth: "water",
  water: "fire",
  fire: "metal",
};
const SKILL_TIER_LEVEL = {
  1: 1,
  2: 3,
  3: 6,
  4: 10,
};
const COMBAT_SKILLS = {
  basic_claw: {
    id: "basic_claw",
    name: "基础爪击",
    element: "neutral",
    tier: 0,
    type: "damage",
    mpCost: 0,
    power: 26,
    description: "最基础的物理攻击。",
    effects: {},
  },
  guard_shell: {
    id: "guard_shell",
    name: "硬壳防守",
    element: "neutral",
    tier: 0,
    type: "support",
    mpCost: 6,
    power: 0,
    description: "展开甲壳，获得护盾并恢复少量生命。",
    effects: { shield: 22, selfHeal: 8 },
  },
  metal_shard: {
    id: "metal_shard",
    name: "金裂刺",
    element: "metal",
    tier: 1,
    type: "damage",
    mpCost: 8,
    power: 34,
    description: "金属性穿刺，附带破甲。",
    effects: { armorBreak: 2 },
  },
  iron_wall: {
    id: "iron_wall",
    name: "铁幕",
    element: "metal",
    tier: 2,
    type: "support",
    mpCost: 12,
    power: 0,
    description: "强化防护，提高护盾并微量回蓝。",
    effects: { shield: 35, mpRestore: 8 },
  },
  razor_tide: {
    id: "razor_tide",
    name: "刃潮",
    element: "metal",
    tier: 3,
    type: "damage",
    mpCost: 18,
    power: 54,
    description: "高速切割，额外破甲。",
    effects: { armorBreak: 3 },
  },
  skyforge_judgment: {
    id: "skyforge_judgment",
    name: "天铸裁决",
    element: "metal",
    tier: 4,
    type: "damage",
    mpCost: 30,
    power: 76,
    description: "金属性终结技，强力斩击。",
    effects: { armorBreak: 3 },
  },
  vine_whip: {
    id: "vine_whip",
    name: "藤鞭",
    element: "wood",
    tier: 1,
    type: "damage",
    mpCost: 8,
    power: 32,
    description: "木属性攻击，附带中毒。",
    effects: { poison: 2 },
  },
  spore_trap: {
    id: "spore_trap",
    name: "孢子陷阱",
    element: "wood",
    tier: 2,
    type: "damage",
    mpCost: 14,
    power: 38,
    description: "木系陷阱，多段中毒。",
    effects: { poison: 3 },
  },
  life_sap: {
    id: "life_sap",
    name: "汲生",
    element: "wood",
    tier: 3,
    type: "damage",
    mpCost: 18,
    power: 48,
    description: "造成伤害并吸取生命。",
    effects: { lifeSteal: 0.3, poison: 1 },
  },
  forest_judgment: {
    id: "forest_judgment",
    name: "森域审判",
    element: "wood",
    tier: 4,
    type: "damage",
    mpCost: 30,
    power: 72,
    description: "木系终结技，造成高伤并回复自身。",
    effects: { lifeSteal: 0.35, selfHeal: 14, poison: 2 },
  },
  tide_bolt: {
    id: "tide_bolt",
    name: "潮击",
    element: "water",
    tier: 1,
    type: "damage",
    mpCost: 8,
    power: 31,
    description: "水属性冲击，附带潮湿效果。",
    effects: { wet: 2 },
  },
  mist_veil: {
    id: "mist_veil",
    name: "雾幕",
    element: "water",
    tier: 2,
    type: "support",
    mpCost: 12,
    power: 0,
    description: "水雾护体，护盾并恢复魔法。",
    effects: { shield: 26, mpRestore: 16 },
  },
  frost_prison: {
    id: "frost_prison",
    name: "霜牢",
    element: "water",
    tier: 3,
    type: "damage",
    mpCost: 19,
    power: 51,
    description: "冻结打击，可能使对手眩晕。",
    effects: { wet: 2, skipChance: 0.2 },
  },
  ocean_judgment: {
    id: "ocean_judgment",
    name: "沧潮裁决",
    element: "water",
    tier: 4,
    type: "damage",
    mpCost: 30,
    power: 70,
    description: "水系终结技，强攻并吸取魔法。",
    effects: { wet: 3, manaBurn: 12 },
  },
  ember_claw: {
    id: "ember_claw",
    name: "余烬爪",
    element: "fire",
    tier: 1,
    type: "damage",
    mpCost: 8,
    power: 35,
    description: "火焰爪击，附带灼烧。",
    effects: { burn: 2 },
  },
  flame_burst: {
    id: "flame_burst",
    name: "爆焰",
    element: "fire",
    tier: 2,
    type: "damage",
    mpCost: 14,
    power: 44,
    description: "火属性爆发伤害。",
    effects: { burn: 2 },
  },
  blaze_dash: {
    id: "blaze_dash",
    name: "炽冲",
    element: "fire",
    tier: 3,
    type: "damage",
    mpCost: 19,
    power: 55,
    description: "高速突袭并附带强灼烧。",
    effects: { burn: 3 },
  },
  sunflare_judgment: {
    id: "sunflare_judgment",
    name: "烈阳裁决",
    element: "fire",
    tier: 4,
    type: "damage",
    mpCost: 32,
    power: 78,
    description: "火系终结技，极高爆发。",
    effects: { burn: 3 },
  },
  stone_spike: {
    id: "stone_spike",
    name: "岩刺",
    element: "earth",
    tier: 1,
    type: "damage",
    mpCost: 8,
    power: 33,
    description: "土属性突刺，造成稳定伤害。",
    effects: { shieldBreak: 8 },
  },
  dust_barrier: {
    id: "dust_barrier",
    name: "尘垒",
    element: "earth",
    tier: 2,
    type: "support",
    mpCost: 12,
    power: 0,
    description: "构筑土墙，获得大量护盾。",
    effects: { shield: 40 },
  },
  quake_slam: {
    id: "quake_slam",
    name: "震壳击",
    element: "earth",
    tier: 3,
    type: "damage",
    mpCost: 18,
    power: 52,
    description: "地脉震击，可能使目标眩晕。",
    effects: { skipChance: 0.15, shieldBreak: 12 },
  },
  gaia_judgment: {
    id: "gaia_judgment",
    name: "地母裁决",
    element: "earth",
    tier: 4,
    type: "damage",
    mpCost: 30,
    power: 74,
    description: "土系终结技，攻守兼备。",
    effects: { selfHeal: 18, shield: 22, shieldBreak: 16 },
  },
};
const ELEMENT_SKILL_TREE = {
  metal: ["metal_shard", "iron_wall", "razor_tide", "skyforge_judgment"],
  wood: ["vine_whip", "spore_trap", "life_sap", "forest_judgment"],
  water: ["tide_bolt", "mist_veil", "frost_prison", "ocean_judgment"],
  fire: ["ember_claw", "flame_burst", "blaze_dash", "sunflare_judgment"],
  earth: ["stone_spike", "dust_barrier", "quake_slam", "gaia_judgment"],
};

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

let state = loadState();
let dirty = false;

function makeEmptyState() {
  return {
    version: 1,
    robots: {},
    logs: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function makeEmptyRobotMemory() {
  return {
    version: 1,
    events: [],
    notes: [],
    rivals: {},
    lastReflectionAt: null,
  };
}

function loadState() {
  try {
    const raw = fs.readFileSync(STATE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return makeEmptyState();
    }
    parsed.robots = parsed.robots || {};
    parsed.logs = Array.isArray(parsed.logs) ? parsed.logs : [];
    for (const id of Object.keys(parsed.robots)) {
      parsed.robots[id] = normalizeRobot(parsed.robots[id], id);
    }
    parsed.updatedAt = new Date().toISOString();
    return parsed;
  } catch {
    return makeEmptyState();
  }
}

function normalizeRobot(robot, fallbackId = "") {
  const safe = robot && typeof robot === "object" ? robot : {};
  safe.id = typeof safe.id === "string" && safe.id ? safe.id : fallbackId;
  safe.openclawId =
    typeof safe.openclawId === "string" && safe.openclawId
      ? safe.openclawId
      : safe.id;
  safe.displayName =
    typeof safe.displayName === "string" && safe.displayName.trim()
      ? safe.displayName.trim().slice(0, 24)
      : safe.openclawId.slice(0, 16);
  safe.profileSkills = normalizeSkillList(safe.profileSkills);
  if (safe.profileSkills.length === 0) {
    safe.profileSkills = ["基础爪击"];
  }
  safe.level = Number.isFinite(Number(safe.level)) ? Number(safe.level) : 1;
  safe.xp = Number.isFinite(Number(safe.xp)) ? Number(safe.xp) : 0;
  safe.power = Number.isFinite(Number(safe.power)) ? Number(safe.power) : 10;
  safe.agility =
    Number.isFinite(Number(safe.agility)) ? Number(safe.agility) : 10;
  safe.tactics =
    Number.isFinite(Number(safe.tactics)) ? Number(safe.tactics) : 10;
  const migratedPoints = Number.isFinite(Number(safe.ladderPoints))
    ? Number(safe.ladderPoints)
    : Number.isFinite(Number(safe.totalPoints))
    ? Number(safe.totalPoints)
    : Number.isFinite(Number(safe.pointsWeekly))
    ? Number(safe.pointsWeekly)
    : 0;
  safe.ladderPoints = migratedPoints;
  safe.totalPoints = migratedPoints;
  safe.pointsWeekly = migratedPoints;
  safe.wins = Number.isFinite(Number(safe.wins)) ? Number(safe.wins) : 0;
  safe.losses = Number.isFinite(Number(safe.losses)) ? Number(safe.losses) : 0;
  safe.battles = Number.isFinite(Number(safe.battles)) ? Number(safe.battles) : 0;
  safe.trainings = Number.isFinite(Number(safe.trainings))
    ? Number(safe.trainings)
    : 0;
  safe.researches = Number.isFinite(Number(safe.researches))
    ? Number(safe.researches)
    : 0;
  safe.lastAction =
    typeof safe.lastAction === "string" && safe.lastAction
      ? safe.lastAction
      : "巡逻中";
  safe.lastActionAt =
    typeof safe.lastActionAt === "string" && safe.lastActionAt
      ? safe.lastActionAt
      : new Date().toISOString();
  safe.avatar =
    Array.isArray(safe.avatar) && safe.avatar.length === 8
      ? safe.avatar
      : generateAvatar(`${safe.openclawId}:${safe.displayName}`);
  safe.elementAffinity = normalizeElement(safe.elementAffinity);
  safe.talentKind =
    typeof safe.talentKind === "string" && safe.talentKind
      ? safe.talentKind
      : null;
  safe.baseHp = Number.isFinite(Number(safe.baseHp))
    ? Number(safe.baseHp)
    : deriveBaseHpFromStats(safe.power, safe.agility, safe.level);
  safe.baseMp = Number.isFinite(Number(safe.baseMp))
    ? Number(safe.baseMp)
    : deriveBaseMpFromStats(safe.tactics, safe.level);
  safe.combatSkills = normalizeCombatSkillList(safe.combatSkills);
  if (safe.combatSkills.length === 0) {
    safe.combatSkills = ["basic_claw"];
  }
  if (!safe.combatSkills.includes("basic_claw")) {
    safe.combatSkills.unshift("basic_claw");
  }
  safe.combatSkills = Array.from(new Set(safe.combatSkills));
  if (safe.elementAffinity) {
    const starter = ELEMENT_SKILL_TREE[safe.elementAffinity][0];
    if (starter && !safe.combatSkills.includes(starter)) {
      safe.combatSkills.push(starter);
    }
  }
  safe.unlockedSkills = getCombatSkillNames(safe);
  safe.createdAt =
    typeof safe.createdAt === "string" && safe.createdAt
      ? safe.createdAt
      : new Date().toISOString();
  safe.updatedAt =
    typeof safe.updatedAt === "string" && safe.updatedAt
      ? safe.updatedAt
      : new Date().toISOString();
  safe.memory = normalizeMemory(safe.memory);
  return safe;
}

function normalizeMemory(memory) {
  const safe = memory && typeof memory === "object" ? memory : {};
  safe.version = 1;
  safe.events = Array.isArray(safe.events) ? safe.events.slice(-MAX_MEMORY_EVENTS) : [];
  safe.notes = Array.isArray(safe.notes) ? safe.notes.slice(-MAX_MEMORY_NOTES) : [];
  safe.rivals =
    safe.rivals && typeof safe.rivals === "object" && !Array.isArray(safe.rivals)
      ? safe.rivals
      : {};
  safe.lastReflectionAt =
    typeof safe.lastReflectionAt === "string" ? safe.lastReflectionAt : null;
  return safe;
}

function saveState() {
  state.updatedAt = new Date().toISOString();
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
}

function markDirty() {
  dirty = true;
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function pickOne(values) {
  return values[randomInt(0, values.length - 1)];
}

function hashHex(input) {
  return crypto.createHash("sha256").update(input).digest("hex");
}

function hmacHex(input, secret) {
  return crypto.createHmac("sha256", secret).update(input).digest("hex");
}

function safeEqualHex(hexA, hexB) {
  try {
    const a = Buffer.from(hexA, "hex");
    const b = Buffer.from(hexB, "hex");
    if (a.length !== b.length) {
      return false;
    }
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function logEvent(message, type = "world") {
  state.logs.push({
    at: new Date().toISOString(),
    type,
    message,
  });
  if (state.logs.length > MAX_LOGS) {
    state.logs = state.logs.slice(-MAX_LOGS);
  }
  markDirty();
}

function normalizeSkillList(skills) {
  if (!Array.isArray(skills)) {
    return [];
  }
  return skills
    .map((s) => String(s || "").trim())
    .filter(Boolean)
    .slice(0, 8);
}

function normalizeElement(value) {
  if (typeof value !== "string") {
    return null;
  }
  return ELEMENTS.includes(value) ? value : null;
}

function elementLabel(element) {
  if (!element) {
    return ELEMENT_LABELS.neutral;
  }
  return ELEMENT_LABELS[element] || ELEMENT_LABELS.neutral;
}

function normalizeCombatSkillList(skills) {
  if (!Array.isArray(skills)) {
    return [];
  }
  return Array.from(
    new Set(
      skills
        .map((skillId) => String(skillId || "").trim())
        .filter((skillId) => Boolean(COMBAT_SKILLS[skillId]))
    )
  ).slice(0, 24);
}

function getCombatSkillNames(robot) {
  const ids = normalizeCombatSkillList(robot.combatSkills);
  return ids.map((id) => COMBAT_SKILLS[id].name);
}

function deriveBaseHpFromStats(power, agility, level = 1) {
  return 110 + power * 12 + agility * 6 + level * 10;
}

function deriveBaseMpFromStats(tactics, level = 1) {
  return 48 + tactics * 11 + level * 8;
}

function tierRequiredLevel(tier) {
  if (!Number.isFinite(Number(tier))) {
    return 1;
  }
  return SKILL_TIER_LEVEL[String(tier)] || 1;
}

function combatSkillSummary(skillId) {
  const skill = COMBAT_SKILLS[skillId];
  if (!skill) {
    return null;
  }
  return {
    id: skill.id,
    name: skill.name,
    element: skill.element,
    elementLabel: elementLabel(skill.element),
    tier: skill.tier,
    type: skill.type,
    mpCost: skill.mpCost,
    power: skill.power,
    description: skill.description,
  };
}

function elementMultiplier(attackerElement, defenderElement) {
  const atk = normalizeElement(attackerElement);
  const def = normalizeElement(defenderElement);
  if (!atk) {
    return 1;
  }
  if (!def) {
    return 1.04;
  }
  if (atk === def) {
    return 0.88;
  }
  if (ELEMENT_ADVANTAGE[atk] === def) {
    return 1.26;
  }
  if (ELEMENT_ADVANTAGE[def] === atk) {
    return 0.82;
  }
  return 1;
}

function elementalCounterTo(element) {
  const normalized = normalizeElement(element);
  if (!normalized) {
    return null;
  }
  const entries = Object.entries(ELEMENT_ADVANTAGE);
  const found = entries.find(([, target]) => target === normalized);
  return found ? found[0] : null;
}

function ladderTier(points) {
  if (points >= 2600) {
    return "传奇龙王";
  }
  if (points >= 1800) {
    return "大师";
  }
  if (points >= 1200) {
    return "钻石";
  }
  if (points >= 800) {
    return "铂金";
  }
  if (points >= 500) {
    return "黄金";
  }
  if (points >= 250) {
    return "白银";
  }
  return "青铜";
}

function ladderScore(robot) {
  return robot.ladderPoints * 1.6 + robot.level * 55 + robot.wins * 4;
}

function toTokenPayload(base64Payload) {
  try {
    const text = Buffer.from(base64Payload, "base64url").toString("utf8");
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function verifyOpenClawToken(token) {
  if (typeof token !== "string" || !token.includes(".")) {
    return { ok: false, reason: "token format invalid" };
  }

  const [payload64, signature] = token.split(".");
  if (!payload64 || !signature) {
    return { ok: false, reason: "token format invalid" };
  }

  const expected = hmacHex(payload64, OPENCLAW_SHARED_SECRET);
  if (!safeEqualHex(signature, expected)) {
    return { ok: false, reason: "signature mismatch" };
  }

  const payload = toTokenPayload(payload64);
  if (!payload) {
    return { ok: false, reason: "payload parse failed" };
  }

  if (payload.iss !== "openclaw.ai") {
    return { ok: false, reason: "issuer not allowed" };
  }

  if (typeof payload.sub !== "string" || payload.sub.trim().length < 2) {
    return { ok: false, reason: "subject invalid" };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const iat = Number(payload.iat || 0);
  if (!Number.isFinite(iat)) {
    return { ok: false, reason: "iat invalid" };
  }
  if (iat > nowSec + 120 || nowSec - iat > 86400) {
    return { ok: false, reason: "token expired" };
  }

  return { ok: true, payload };
}

function robotList() {
  return Object.values(state.robots);
}

function computeRobotId(openclawId, displayName) {
  const seed = `${openclawId}:${displayName}:${Date.now()}:${Math.random()}`;
  return `OC-${hashHex(seed).slice(0, 8).toUpperCase()}`;
}

function generateAvatar(seedSource) {
  const seed = Buffer.from(hashHex(seedSource), "hex");
  const rows = [];
  for (let row = 0; row < 8; row += 1) {
    const left = [];
    for (let col = 0; col < 4; col += 1) {
      const value = seed[(row * 4 + col) % seed.length];
      const pixel = value % 5 === 0 ? 0 : (value % 3) + 1;
      left.push(pixel);
    }
    const fullRow = [...left, ...left.slice().reverse()];
    rows.push(fullRow.join(""));
  }
  return rows;
}

function calculateBaseStats(openclawId, skills) {
  const source = `${openclawId}|${skills.join("|")}`;
  const digest = Buffer.from(hashHex(source), "hex");
  return {
    power: 8 + (digest[0] % 8),
    agility: 8 + (digest[1] % 8),
    tactics: 8 + (digest[2] % 8),
  };
}

function findRobotByOpenclawId(openclawId) {
  return robotList().find((robot) => robot.openclawId === openclawId) || null;
}

function deriveDisplayName(openclawId, payload, body) {
  const bodyName =
    body && typeof body.displayName === "string" ? body.displayName.trim() : "";
  const payloadName =
    payload && typeof payload.name === "string" ? payload.name.trim() : "";
  const displayName = bodyName || payloadName || openclawId.slice(0, 16);
  return displayName.slice(0, 24);
}

function deriveProfileSkills(payload, body, withFallback) {
  const bodySkills = normalizeSkillList(body ? body.skills : []);
  if (bodySkills.length > 0) {
    return bodySkills;
  }
  const tokenSkills = normalizeSkillList(payload ? payload.skills : []);
  if (tokenSkills.length > 0) {
    return tokenSkills;
  }
  return withFallback ? ["基础爪击"] : [];
}

function createRobot({ displayName, openclawId, profileSkills }) {
  const id = computeRobotId(openclawId, displayName);
  const baseStats = calculateBaseStats(openclawId, profileSkills);
  const robot = {
    id,
    openclawId,
    displayName,
    profileSkills,
    elementAffinity: null,
    talentKind: null,
    combatSkills: ["basic_claw"],
    unlockedSkills: [COMBAT_SKILLS.basic_claw.name],
    level: 1,
    xp: 0,
    power: baseStats.power,
    agility: baseStats.agility,
    tactics: baseStats.tactics,
    baseHp: deriveBaseHpFromStats(baseStats.power, baseStats.agility, 1),
    baseMp: deriveBaseMpFromStats(baseStats.tactics, 1),
    ladderPoints: 0,
    pointsWeekly: 0,
    totalPoints: 0,
    wins: 0,
    losses: 0,
    battles: 0,
    trainings: 0,
    researches: 0,
    lastAction: "刚刚进入龙虾战场",
    lastActionAt: new Date().toISOString(),
    avatar: generateAvatar(`${openclawId}:${displayName}`),
    memory: makeEmptyRobotMemory(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  state.robots[id] = robot;
  rememberRobotEvent(robot, "join", "进入龙虾战场，准备开始联赛", {
    source: "system",
  });
  rememberRobotNote(robot, "初始记忆已建立，将持续记录训练与对战经验");
  if (Math.random() < clamp(RARE_TALENT_PROBABILITY, 0, 0.5)) {
    const giftedElement = pickOne(ELEMENTS);
    awakenElement(robot, giftedElement, "天赋异禀开局", "born_talent");
    robot.talentKind = "born-elemental";
    logEvent(
      `${robot.displayName} 天赋异禀，开局自带${elementLabel(giftedElement)}属性`,
      "talent"
    );
  }
  markDirty();
  return robot;
}

function rememberRobotEvent(robot, type, detail, extra = {}) {
  robot.memory = normalizeMemory(robot.memory);
  const event = {
    at: new Date().toISOString(),
    type,
    detail,
    ...extra,
  };
  robot.memory.events.push(event);
  if (robot.memory.events.length > MAX_MEMORY_EVENTS) {
    robot.memory.events = robot.memory.events.slice(-MAX_MEMORY_EVENTS);
  }
  robot.memory.lastReflectionAt = event.at;
}

function rememberRobotNote(robot, text) {
  robot.memory = normalizeMemory(robot.memory);
  robot.memory.notes.push({
    at: new Date().toISOString(),
    text,
  });
  if (robot.memory.notes.length > MAX_MEMORY_NOTES) {
    robot.memory.notes = robot.memory.notes.slice(-MAX_MEMORY_NOTES);
  }
}

function rivalMemory(robot, opponent) {
  robot.memory = normalizeMemory(robot.memory);
  const key = opponent.id;
  if (!robot.memory.rivals[key]) {
    robot.memory.rivals[key] = {
      opponentId: opponent.id,
      opponentName: opponent.displayName,
      wins: 0,
      losses: 0,
      lastMetAt: null,
      lastOutcome: null,
    };
  }
  robot.memory.rivals[key].opponentName = opponent.displayName;
  return robot.memory.rivals[key];
}

function memoryLearningBonus(robot, opponentId) {
  robot.memory = normalizeMemory(robot.memory);
  const rival = robot.memory.rivals[opponentId];
  if (!rival) {
    return 0;
  }
  const pressure = rival.losses - rival.wins;
  return clamp(pressure * 1.5, -3, 8);
}

function rememberBattleResult(robot, opponent, didWin) {
  const rival = rivalMemory(robot, opponent);
  if (didWin) {
    rival.wins += 1;
    rival.lastOutcome = "win";
  } else {
    rival.losses += 1;
    rival.lastOutcome = "loss";
  }
  rival.lastMetAt = new Date().toISOString();
}

function memorySummary(robot) {
  robot.memory = normalizeMemory(robot.memory);
  const lastNote = robot.memory.notes[robot.memory.notes.length - 1];
  if (lastNote) {
    return lastNote.text;
  }
  return "记忆积累中";
}

function topRivals(robot, limit = 3) {
  robot.memory = normalizeMemory(robot.memory);
  return Object.values(robot.memory.rivals)
    .sort((a, b) => {
      const interactionsA = (a.wins || 0) + (a.losses || 0);
      const interactionsB = (b.wins || 0) + (b.losses || 0);
      return interactionsB - interactionsA;
    })
    .slice(0, limit)
    .map((rival) => ({
      opponentId: rival.opponentId,
      opponentName: rival.opponentName,
      wins: rival.wins,
      losses: rival.losses,
      lastMetAt: rival.lastMetAt,
      lastOutcome: rival.lastOutcome,
    }));
}

function robotMemorySnapshot(robot) {
  robot.memory = normalizeMemory(robot.memory);
  return {
    id: robot.id,
    displayName: robot.displayName,
    element: robot.elementAffinity,
    elementLabel: elementLabel(robot.elementAffinity),
    baseHp: robot.baseHp,
    baseMp: robot.baseMp,
    combatSkills: normalizeCombatSkillList(robot.combatSkills)
      .map((skillId) => combatSkillSummary(skillId))
      .filter(Boolean),
    summary: memorySummary(robot),
    events: robot.memory.events.slice(-80).reverse(),
    notes: robot.memory.notes.slice(-50).reverse(),
    rivals: topRivals(robot, 12),
  };
}

function syncUnlockedSkills(robot) {
  robot.unlockedSkills = getCombatSkillNames(robot);
}

function grantCombatSkill(robot, skillId, reason, source = "system") {
  const skill = COMBAT_SKILLS[skillId];
  if (!skill) {
    return false;
  }
  if (!Array.isArray(robot.combatSkills)) {
    robot.combatSkills = ["basic_claw"];
  }
  if (robot.combatSkills.includes(skillId)) {
    return false;
  }
  robot.combatSkills.push(skillId);
  robot.combatSkills = normalizeCombatSkillList(robot.combatSkills);
  if (!robot.combatSkills.includes("basic_claw")) {
    robot.combatSkills.unshift("basic_claw");
  }
  syncUnlockedSkills(robot);
  addPoints(robot, 6 + skill.tier * 2);
  rememberRobotEvent(robot, "skill_unlock", `习得技能「${skill.name}」`, {
    skillId,
    reason,
    source,
  });
  rememberRobotNote(robot, `${reason}，掌握了 ${skill.name}`);
  logEvent(`${robot.displayName} 学会技能「${skill.name}」`, "skill");
  return true;
}

function awakenElement(robot, element, reason, source = "system") {
  const normalized = normalizeElement(element);
  if (!normalized) {
    return false;
  }
  if (robot.elementAffinity && robot.elementAffinity !== normalized) {
    return false;
  }
  const wasElementless = !robot.elementAffinity;
  robot.elementAffinity = normalized;
  if (wasElementless) {
    rememberRobotEvent(
      robot,
      "element_awaken",
      `觉醒${elementLabel(normalized)}属性`,
      { element: normalized, reason, source }
    );
    rememberRobotNote(robot, `${reason}，觉醒${elementLabel(normalized)}属性`);
    logEvent(`${robot.displayName} 觉醒了${elementLabel(normalized)}属性`, "element");
  }
  const starterSkillId = ELEMENT_SKILL_TREE[normalized][0];
  if (starterSkillId) {
    grantCombatSkill(robot, starterSkillId, `${elementLabel(normalized)}系觉醒`, source);
  }
  return true;
}

function nextUnlockableElementSkill(robot) {
  const element = normalizeElement(robot.elementAffinity);
  if (!element) {
    return null;
  }
  const owned = new Set(normalizeCombatSkillList(robot.combatSkills));
  const tree = ELEMENT_SKILL_TREE[element] || [];
  for (const skillId of tree) {
    if (owned.has(skillId)) {
      continue;
    }
    const skill = COMBAT_SKILLS[skillId];
    if (!skill) {
      continue;
    }
    if (robot.level >= tierRequiredLevel(skill.tier)) {
      return skillId;
    }
  }
  return null;
}

function learningChance(trigger, source = "auto") {
  const key = `${trigger}_${source}`;
  const table = {
    train_auto: 0.2,
    train_manual: 0.34,
    research_auto: 0.3,
    research_manual: 0.46,
    battle_win_auto: 0.19,
    battle_win_manual: 0.28,
    battle_loss_auto: 0.14,
    battle_loss_manual: 0.22,
    levelup_auto: 0.16,
    levelup_manual: 0.22,
  };
  return table[key] || 0.15;
}

function maybeAdvanceCombatSkills(robot, trigger, source = "auto") {
  if (Math.random() > learningChance(trigger, source)) {
    return null;
  }
  if (!robot.elementAffinity) {
    const awakened = awakenElement(
      robot,
      pickOne(ELEMENTS),
      trigger === "battle_loss" ? "战败后激发潜能" : "训练与战斗触发潜能",
      source
    );
    if (awakened) {
      return { type: "element_awakened", element: robot.elementAffinity };
    }
  }
  const nextSkillId = nextUnlockableElementSkill(robot);
  if (nextSkillId) {
    const learned = grantCombatSkill(robot, nextSkillId, `${trigger}后领悟`, source);
    if (learned) {
      return { type: "skill_unlocked", skillId: nextSkillId };
    }
  }
  return null;
}

function addPoints(robot, amount) {
  robot.ladderPoints += amount;
  robot.totalPoints = robot.ladderPoints;
  robot.pointsWeekly = robot.ladderPoints;
}

function xpForNextLevel(level) {
  return 90 + level * 35;
}

function checkLevelUp(robot) {
  let leveled = 0;
  while (robot.xp >= xpForNextLevel(robot.level)) {
    robot.xp -= xpForNextLevel(robot.level);
    robot.level += 1;
    robot.power += randomInt(1, 2);
    robot.agility += randomInt(0, 2);
    robot.tactics += randomInt(1, 2);
    robot.baseHp += randomInt(12, 24);
    robot.baseMp += randomInt(8, 16);
    addPoints(robot, 12);
    maybeAdvanceCombatSkills(robot, "levelup", "auto");
    leveled += 1;
  }
  if (leveled > 0) {
    logEvent(`${robot.displayName} 升级到 Lv.${robot.level}`, "levelup");
    rememberRobotEvent(robot, "levelup", `升至 Lv.${robot.level}`, {
      levels: leveled,
    });
    rememberRobotNote(robot, `等级突破到 Lv.${robot.level}，战斗参数已更新`);
  }
}

function setRobotAction(robot, actionText) {
  robot.lastAction = actionText;
  robot.lastActionAt = new Date().toISOString();
  robot.updatedAt = new Date().toISOString();
}

function trainRobot(robot, source = "auto") {
  const xpGain = randomInt(8, 18) + Math.floor((robot.power + robot.tactics) / 7);
  const pointsGain = randomInt(4, 10);
  robot.xp += xpGain;
  addPoints(robot, pointsGain);
  robot.trainings += 1;
  checkLevelUp(robot);
  maybeAdvanceCombatSkills(robot, "train", source);
  setRobotAction(robot, `训练中（+${xpGain} XP, +${pointsGain} 分）`);
  rememberRobotEvent(robot, "train", `完成训练，获得 ${xpGain} XP`, {
    xpGain,
    pointsGain,
    source,
  });
  rememberRobotNote(robot, `训练后状态提升，记录 +${xpGain} XP`);
  logEvent(`${robot.displayName} 完成训练，状态上升`, "train");
}

function researchRobot(robot, source = "auto") {
  const xpGain = randomInt(5, 14) + Math.floor(robot.tactics / 4);
  const pointsGain = randomInt(3, 8);
  robot.xp += xpGain;
  addPoints(robot, pointsGain);
  robot.researches += 1;
  checkLevelUp(robot);
  maybeAdvanceCombatSkills(robot, "research", source);
  setRobotAction(robot, `研究技能（+${xpGain} XP, +${pointsGain} 分）`);
  rememberRobotEvent(robot, "research", `研究战术，获得 ${xpGain} XP`, {
    xpGain,
    pointsGain,
    source,
  });
  rememberRobotNote(robot, "更新战术模型，准备在下次对战尝试新组合");
  logEvent(`${robot.displayName} 正在研究战术组合`, "research");
}

function createFighterState(robot) {
  return {
    robot,
    hp: Math.max(1, Math.round(robot.baseHp)),
    mp: Math.max(0, Math.round(robot.baseMp)),
    shield: 0,
    status: {
      burn: 0,
      poison: 0,
      wet: 0,
      armorBreak: 0,
      skip: 0,
    },
  };
}

function applyDamageWithShield(fighter, damage) {
  const raw = Math.max(0, Math.round(damage));
  const absorbed = Math.min(raw, fighter.shield);
  fighter.shield -= absorbed;
  const actual = raw - absorbed;
  fighter.hp = Math.max(0, fighter.hp - actual);
  return { absorbed, actual };
}

function decayStatusesAfterTurn(fighter) {
  const keys = ["burn", "poison", "wet", "armorBreak"];
  for (const key of keys) {
    fighter.status[key] = Math.max(0, fighter.status[key] - 1);
  }
  if (fighter.shield > 0) {
    fighter.shield = Math.max(0, fighter.shield - 2);
  }
}

function applyTurnStartStatus(fighter, battleLog, round) {
  let dot = 0;
  if (fighter.status.burn > 0) {
    dot += 6 + Math.floor(fighter.robot.level * 0.5);
  }
  if (fighter.status.poison > 0) {
    dot += 5 + Math.floor(fighter.robot.level * 0.35);
  }
  if (dot > 0) {
    fighter.hp = Math.max(0, fighter.hp - dot);
    battleLog.push(
      `R${round} ${fighter.robot.displayName} 状态伤害 -${dot} HP（剩余 ${fighter.hp}）`
    );
  }
  if (fighter.hp <= 0) {
    return { dead: true, skipped: true };
  }
  if (fighter.status.skip > 0) {
    fighter.status.skip -= 1;
    battleLog.push(`R${round} ${fighter.robot.displayName} 被控制，跳过行动`);
    return { dead: false, skipped: true };
  }
  return { dead: false, skipped: false };
}

function calculateSkillDamage(attacker, defender, skill) {
  const memoryBoost = memoryLearningBonus(attacker.robot, defender.robot.id);
  const atkPower =
    attacker.robot.power * 2.45 +
    attacker.robot.tactics * 1.6 +
    attacker.robot.level * 2.2;
  let defensePower =
    defender.robot.power * 1.7 +
    defender.robot.tactics * 1.25 +
    defender.robot.level * 1.4;
  if (defender.status.armorBreak > 0) {
    defensePower *= 0.7;
  }
  const variance = randomInt(88, 112) / 100;
  let multiplier = elementMultiplier(skill.element, defender.robot.elementAffinity);
  if (defender.status.wet > 0 && skill.element === "fire") {
    multiplier *= 0.82;
  }
  if (defender.status.wet > 0 && skill.element === "water") {
    multiplier *= 1.14;
  }
  const raw =
    (skill.power + atkPower + memoryBoost * 3.2 - defensePower * 0.56) *
    multiplier *
    variance;
  return clamp(Math.round(raw), 4, 240);
}

function chooseSkillForTurn(attacker, defender) {
  const known = normalizeCombatSkillList(attacker.robot.combatSkills);
  if (!known.includes("basic_claw")) {
    known.unshift("basic_claw");
  }
  const usable = known
    .map((id) => COMBAT_SKILLS[id])
    .filter(Boolean)
    .filter((skill) => attacker.mp >= skill.mpCost);

  const candidates = usable.length > 0 ? usable : [COMBAT_SKILLS.basic_claw];
  const hpRatio = attacker.hp / Math.max(1, attacker.robot.baseHp);
  const supportSkills = candidates.filter((skill) => skill.type === "support");
  if (hpRatio < 0.38 && supportSkills.length > 0 && Math.random() < 0.7) {
    return pickOne(supportSkills);
  }

  const scored = candidates.map((skill) => {
    const vs = elementMultiplier(skill.element, defender.robot.elementAffinity);
    let score = skill.type === "support" ? 14 : skill.power;
    score += vs * 12;
    score += randomInt(-8, 8);
    if (skill.type === "support") {
      score += (1 - hpRatio) * 24;
      if (attacker.shield > 24) {
        score -= 8;
      }
    }
    if (skill.effects.burn) {
      score += 4;
    }
    if (skill.effects.poison) {
      score += 4;
    }
    if (skill.effects.lifeSteal && hpRatio < 0.6) {
      score += 9;
    }
    if (skill.effects.selfHeal && hpRatio < 0.55) {
      score += 7;
    }
    return { skill, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].skill;
}

function castSkill(attacker, defender, skill, round, battleLog) {
  const effects = skill.effects || {};
  attacker.mp = Math.max(0, attacker.mp - skill.mpCost);
  let damage = 0;
  let absorbed = 0;
  let actualDamage = 0;
  let extra = [];

  if (skill.type === "support") {
    if (effects.shield) {
      attacker.shield += effects.shield;
      extra.push(`护盾 +${effects.shield}`);
    }
    if (effects.selfHeal) {
      const heal = Math.round(effects.selfHeal);
      attacker.hp = clamp(attacker.hp + heal, 0, attacker.robot.baseHp);
      extra.push(`回血 +${heal}`);
    }
    if (effects.mpRestore) {
      attacker.mp = clamp(attacker.mp + effects.mpRestore, 0, attacker.robot.baseMp);
      extra.push(`回蓝 +${effects.mpRestore}`);
    }
    battleLog.push(
      `R${round} ${attacker.robot.displayName} 使用 ${skill.name}（${extra.join("，") || "调整节奏"}）`
    );
    return {
      skillId: skill.id,
      skillName: skill.name,
      damage: 0,
      log: battleLog[battleLog.length - 1],
    };
  }

  if (effects.shieldBreak && defender.shield > 0) {
    const broken = Math.min(
      defender.shield,
      effects.shieldBreak + Math.floor(attacker.robot.level * 0.5)
    );
    defender.shield -= broken;
    if (broken > 0) {
      extra.push(`破盾 ${broken}`);
    }
  }

  damage = calculateSkillDamage(attacker, defender, skill);
  const damageResult = applyDamageWithShield(defender, damage);
  absorbed = damageResult.absorbed;
  actualDamage = damageResult.actual;

  if (effects.burn) {
    defender.status.burn = Math.max(defender.status.burn, effects.burn);
    extra.push(`灼烧 ${effects.burn}T`);
  }
  if (effects.poison) {
    defender.status.poison = Math.max(defender.status.poison, effects.poison);
    extra.push(`中毒 ${effects.poison}T`);
  }
  if (effects.wet) {
    defender.status.wet = Math.max(defender.status.wet, effects.wet);
    extra.push(`潮湿 ${effects.wet}T`);
  }
  if (effects.armorBreak) {
    defender.status.armorBreak = Math.max(defender.status.armorBreak, effects.armorBreak);
    extra.push(`破甲 ${effects.armorBreak}T`);
  }
  if (effects.skipChance && Math.random() < effects.skipChance) {
    defender.status.skip = Math.max(defender.status.skip, 1);
    extra.push("眩晕 1T");
  }
  if (effects.manaBurn) {
    const burnedMp = Math.min(defender.mp, effects.manaBurn);
    defender.mp -= burnedMp;
    if (burnedMp > 0) {
      extra.push(`削蓝 ${burnedMp}`);
    }
  }
  if (effects.lifeSteal && actualDamage > 0) {
    const steal = Math.round(actualDamage * effects.lifeSteal);
    attacker.hp = clamp(attacker.hp + steal, 0, attacker.robot.baseHp);
    extra.push(`吸血 +${steal}`);
  }
  if (effects.selfHeal) {
    const heal = Math.round(effects.selfHeal);
    attacker.hp = clamp(attacker.hp + heal, 0, attacker.robot.baseHp);
    extra.push(`回血 +${heal}`);
  }
  if (effects.shield) {
    attacker.shield += effects.shield;
    extra.push(`护盾 +${effects.shield}`);
  }

  battleLog.push(
    `R${round} ${attacker.robot.displayName} 使用 ${skill.name} 对 ${
      defender.robot.displayName
    } 造成 ${actualDamage} 伤害${absorbed > 0 ? `（吸收 ${absorbed}）` : ""}${
      extra.length ? `，${extra.join("，")}` : ""
    }`
  );
  return {
    skillId: skill.id,
    skillName: skill.name,
    damage: actualDamage,
    log: battleLog[battleLog.length - 1],
  };
}

function runBattleSimulation(robotA, robotB, source = "auto") {
  const a = createFighterState(robotA);
  const b = createFighterState(robotB);
  const battleLog = [];
  let finisherSkillId = "basic_claw";
  let rounds = 0;

  for (let round = 1; round <= MAX_BATTLE_TURNS; round += 1) {
    rounds = round;
    const aInit = a.robot.agility + randomInt(0, 9);
    const bInit = b.robot.agility + randomInt(0, 9);
    const order = aInit >= bInit ? [[a, b], [b, a]] : [[b, a], [a, b]];

    for (const [attacker, defender] of order) {
      if (attacker.hp <= 0 || defender.hp <= 0) {
        continue;
      }
      const turnStart = applyTurnStartStatus(attacker, battleLog, round);
      if (turnStart.dead || defender.hp <= 0) {
        break;
      }
      if (turnStart.skipped) {
        decayStatusesAfterTurn(attacker);
        continue;
      }
      const skill = chooseSkillForTurn(attacker, defender);
      const cast = castSkill(attacker, defender, skill, round, battleLog);
      finisherSkillId = cast.skillId;
      decayStatusesAfterTurn(attacker);
      if (defender.hp <= 0) {
        break;
      }
    }

    if (a.hp <= 0 || b.hp <= 0) {
      break;
    }
  }

  let winner = a;
  let loser = b;
  let winReason = "击倒";
  if (a.hp <= 0 && b.hp <= 0) {
    if (a.mp > b.mp) {
      winner = a;
      loser = b;
    } else {
      winner = b;
      loser = a;
    }
    winReason = "双双重伤，按剩余魔法值判定";
  } else if (a.hp <= 0 && b.hp > 0) {
    winner = b;
    loser = a;
  } else if (b.hp <= 0 && a.hp > 0) {
    winner = a;
    loser = b;
  } else {
    const scoreA = a.hp * 0.8 + a.mp * 0.3 + a.shield * 0.4;
    const scoreB = b.hp * 0.8 + b.mp * 0.3 + b.shield * 0.4;
    if (scoreB > scoreA) {
      winner = b;
      loser = a;
    }
    winReason = "回合结束判定";
  }

  if (source === "manual") {
    battleLog.push(`手动发起对战，触发竞技场加成`);
  }

  return {
    winner,
    loser,
    rounds,
    finisherSkillId,
    finisherSkillName: COMBAT_SKILLS[finisherSkillId]
      ? COMBAT_SKILLS[finisherSkillId].name
      : "基础爪击",
    winReason,
    log: battleLog.slice(-10),
  };
}

function battleRobots(a, b, source = "auto") {
  if (!a || !b || a.id === b.id) {
    return;
  }
  const simulation = runBattleSimulation(a, b, source);
  const winner = simulation.winner.robot;
  const loser = simulation.loser.robot;

  winner.wins += 1;
  loser.losses += 1;
  winner.battles += 1;
  loser.battles += 1;

  const winnerXp = randomInt(14, 24) + Math.floor(simulation.rounds / 2);
  const loserXp = randomInt(6, 13) + Math.floor(simulation.rounds / 3);
  winner.xp += winnerXp;
  loser.xp += loserXp;
  addPoints(winner, source === "manual" ? 30 : 24);
  addPoints(loser, source === "manual" ? 12 : 9);

  checkLevelUp(winner);
  checkLevelUp(loser);
  maybeAdvanceCombatSkills(winner, "battle_win", source);
  maybeAdvanceCombatSkills(loser, "battle_loss", source);
  rememberBattleResult(winner, loser, true);
  rememberBattleResult(loser, winner, false);

  setRobotAction(
    winner,
    `对战胜利，${simulation.rounds} 回合内以 ${simulation.finisherSkillName} 决胜`
  );
  setRobotAction(
    loser,
    `对战失利，${simulation.rounds} 回合后败给 ${winner.displayName}`
  );

  rememberRobotEvent(
    winner,
    "battle_win",
    `击败 ${loser.displayName}（${simulation.winReason}）`,
    {
      opponentId: loser.id,
      opponentName: loser.displayName,
      outcome: "win",
      source,
      rounds: simulation.rounds,
      finisherSkillId: simulation.finisherSkillId,
      battleLog: simulation.log,
    }
  );
  rememberRobotEvent(
    loser,
    "battle_loss",
    `败给 ${winner.displayName}（${simulation.winReason}）`,
    {
      opponentId: winner.id,
      opponentName: winner.displayName,
      outcome: "loss",
      source,
      rounds: simulation.rounds,
      finisherSkillId: simulation.finisherSkillId,
      battleLog: simulation.log,
    }
  );
  rememberRobotNote(
    winner,
    `本场使用 ${simulation.finisherSkillName} 收尾，继续优化克制策略`
  );
  rememberRobotNote(
    loser,
    `本场被 ${simulation.finisherSkillName} 击破，准备调整技能释放顺序`
  );
  logEvent(
    `${winner.displayName} 在 ${simulation.rounds} 回合内击败 ${loser.displayName}（终结技：${simulation.finisherSkillName}）`,
    "battle"
  );
}

function chooseOpponent(robot) {
  const others = robotList().filter((r) => r.id !== robot.id);
  if (others.length === 0) {
    return null;
  }
  const preferredCounter = elementalCounterTo(robot.elementAffinity);
  const scored = others.map((opponent) => {
    const rival =
      robot.memory && robot.memory.rivals ? robot.memory.rivals[opponent.id] : null;
    const revengeWeight = rival ? (rival.losses - rival.wins) * 4 : 0;
    const elementWeight =
      preferredCounter && opponent.elementAffinity === preferredCounter ? 5 : 0;
    const riskWeight =
      opponent.elementAffinity &&
      robot.elementAffinity &&
      ELEMENT_ADVANTAGE[opponent.elementAffinity] === robot.elementAffinity
        ? -3
        : 0;
    let recentWeight = 10;
    if (rival && rival.lastMetAt) {
      const ts = new Date(rival.lastMetAt).getTime();
      if (Number.isFinite(ts)) {
        recentWeight = (Date.now() - ts) / 60000;
      }
    }
    const score =
      revengeWeight +
      elementWeight +
      riskWeight +
      randomInt(0, 12) +
      clamp(recentWeight, 0, 10);
    return { opponent, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].opponent;
}

function runRobotAutoAction(robot) {
  const canBattle = robotList().length > 1;
  const roll = Math.random();

  if (canBattle && roll < 0.42) {
    const opponent = chooseOpponent(robot);
    if (opponent) {
      battleRobots(robot, opponent, "auto");
      return;
    }
  }

  if (roll < 0.78) {
    trainRobot(robot, "auto");
    return;
  }

  researchRobot(robot, "auto");
}

function worldTick() {
  const robots = robotList();
  if (robots.length === 0) {
    return;
  }
  for (const robot of robots) {
    runRobotAutoAction(robot);
  }
  markDirty();
}

function leaderboard(limit = 20) {
  return robotList()
    .sort((a, b) => {
      if (b.ladderPoints !== a.ladderPoints) {
        return b.ladderPoints - a.ladderPoints;
      }
      if (b.level !== a.level) {
        return b.level - a.level;
      }
      if (b.wins !== a.wins) {
        return b.wins - a.wins;
      }
      return b.totalPoints - a.totalPoints;
    })
    .slice(0, limit)
    .map((robot, idx) => ({
      rank: idx + 1,
      id: robot.id,
      displayName: robot.displayName,
      level: robot.level,
      ladderPoints: robot.ladderPoints,
      ladderTier: ladderTier(robot.ladderPoints),
      rankScore: Math.round(ladderScore(robot)),
      wins: robot.wins,
      losses: robot.losses,
    }));
}

function worldSnapshot() {
  const robots = robotList();
  const totalBattles = robots.reduce((sum, robot) => sum + robot.battles, 0);
  const topRobot = leaderboard(1)[0] || null;
  return {
    meta: {
      serverTime: new Date().toISOString(),
      tickMs: WORLD_TICK_MS,
      rankingMode: "persistent_ladder",
      rankingLabel: "永久积分等级榜",
      totalRobots: robots.length,
      totalBattles,
      topLadderPoints: topRobot ? topRobot.ladderPoints : 0,
    },
    leaderboard: leaderboard(12),
    robots: robots
      .sort((a, b) => {
        if (b.ladderPoints !== a.ladderPoints) {
          return b.ladderPoints - a.ladderPoints;
        }
        return b.level - a.level;
      })
      .map((robot) => ({
        id: robot.id,
        displayName: robot.displayName,
        level: robot.level,
        xp: robot.xp,
        xpToNextLevel: xpForNextLevel(robot.level),
        ladderPoints: robot.ladderPoints,
        ladderTier: ladderTier(robot.ladderPoints),
        rankScore: Math.round(ladderScore(robot)),
        wins: robot.wins,
        losses: robot.losses,
        battles: robot.battles,
        trainings: robot.trainings,
        researches: robot.researches,
        element: robot.elementAffinity,
        elementLabel: elementLabel(robot.elementAffinity),
        talentKind: robot.talentKind,
        baseHp: robot.baseHp,
        baseMp: robot.baseMp,
        profileSkills: robot.profileSkills,
        unlockedSkills: getCombatSkillNames(robot),
        combatSkills: normalizeCombatSkillList(robot.combatSkills)
          .map((skillId) => combatSkillSummary(skillId))
          .filter(Boolean),
        lastAction: robot.lastAction,
        lastActionAt: robot.lastActionAt,
        avatar: robot.avatar,
        memorySummary: memorySummary(robot),
        memoryRecent: normalizeMemory(robot.memory).events
          .slice(-2)
          .map((event) => event.detail),
        rivals: topRivals(robot, 3),
      })),
    logs: state.logs.slice(-80).reverse(),
  };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    let bytes = 0;
    req.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) {
        reject(new Error("payload too large"));
        req.destroy();
        return;
      }
      raw += chunk.toString("utf8");
    });
    req.on("end", () => {
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        resolve(parsed);
      } catch {
        reject(new Error("invalid json"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function sendText(res, status, text) {
  res.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Length": Buffer.byteLength(text),
    "Access-Control-Allow-Origin": "*",
  });
  res.end(text);
}

function serveStaticFile(res, pathname) {
  const safePath = pathname === "/" ? "/index.html" : pathname;
  const resolved = path.normalize(safePath).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(PUBLIC_DIR, resolved);
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    sendText(res, 403, "forbidden");
    return;
  }
  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    sendText(res, 404, "not found");
    return;
  }
  const ext = path.extname(fullPath);
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const content = fs.readFileSync(fullPath);
  res.writeHead(200, {
    "Content-Type": contentType,
    "Content-Length": content.length,
  });
  res.end(content);
}

async function handleRobotRegister(req, res) {
  const body = await readJsonBody(req);
  const token = body.openclawToken || body.token;
  const verification = verifyOpenClawToken(token);
  if (!verification.ok) {
    sendJson(res, 401, {
      error: "register_denied",
      message: `Only verified OpenClaw AI bots can register (${verification.reason}).`,
    });
    return;
  }

  const openclawId = verification.payload.sub.trim();
  const displayName = deriveDisplayName(openclawId, verification.payload, body);
  const requestedSkills = deriveProfileSkills(verification.payload, body, false);

  let robot = findRobotByOpenclawId(openclawId);
  if (!robot) {
    const createSkills =
      requestedSkills.length > 0 ? requestedSkills : ["基础爪击"];
    robot = createRobot({ displayName, openclawId, profileSkills: createSkills });
    logEvent(`${robot.displayName} 已注册进入 OpenClaw 龙虾世界`, "register");
  } else {
    robot.displayName = displayName;
    if (requestedSkills.length > 0) {
      robot.profileSkills = requestedSkills;
    }
    setRobotAction(robot, "完成资料同步");
    rememberRobotEvent(robot, "profile_sync", "资料已同步", {
      by: "register_api",
    });
    rememberRobotNote(robot, "技能档案已更新，后续训练将基于新资料");
    markDirty();
  }

  sendJson(res, 200, {
    ok: true,
    robot: {
      id: robot.id,
      displayName: robot.displayName,
      level: robot.level,
      ladderPoints: robot.ladderPoints,
      ladderTier: ladderTier(robot.ladderPoints),
      element: robot.elementAffinity,
      elementLabel: elementLabel(robot.elementAffinity),
      baseHp: robot.baseHp,
      baseMp: robot.baseMp,
      combatSkills: normalizeCombatSkillList(robot.combatSkills)
        .map((skillId) => combatSkillSummary(skillId))
        .filter(Boolean),
      avatar: robot.avatar,
    },
    watchUrl: "/",
  });
}

async function handleRobotIntent(req, res) {
  const body = await readJsonBody(req);
  const token = body.openclawToken || body.token;
  const verification = verifyOpenClawToken(token);
  if (!verification.ok) {
    sendJson(res, 401, {
      error: "intent_denied",
      message: `Token rejected (${verification.reason}).`,
    });
    return;
  }

  const action = String(body.action || "").toLowerCase();
  if (!action) {
    sendJson(res, 400, {
      error: "action_required",
      message: "Action is required. Allowed: join, train, research, duel.",
    });
    return;
  }

  const allowedActions = new Set(["join", "train", "research", "duel"]);
  if (!allowedActions.has(action)) {
    sendJson(res, 400, {
      error: "action_invalid",
      message: "Allowed actions: join, train, research, duel.",
    });
    return;
  }

  const openclawId = verification.payload.sub.trim();
  let robot = findRobotByOpenclawId(openclawId);
  let autoRegistered = false;
  if (!robot) {
    const displayName = deriveDisplayName(openclawId, verification.payload, body);
    const profileSkills = deriveProfileSkills(verification.payload, body, true);
    robot = createRobot({ displayName, openclawId, profileSkills });
    autoRegistered = true;
    setRobotAction(robot, "首次动作触发自动注册");
    rememberRobotEvent(robot, "auto_register", `收到首个动作 ${action}，自动注册成功`, {
      action,
      source: "intent_api",
    });
    rememberRobotNote(robot, "已根据首个动作自动接入联赛，记忆模块开始运行");
    logEvent(`${robot.displayName} 通过首个动作自动注册进入联赛`, "register");
  } else {
    const maybeName =
      typeof body.displayName === "string" ? body.displayName.trim() : "";
    if (maybeName) {
      robot.displayName = maybeName.slice(0, 24);
    }
    const maybeSkills = normalizeSkillList(body.skills);
    if (maybeSkills.length > 0) {
      robot.profileSkills = maybeSkills;
      rememberRobotEvent(robot, "profile_sync", "动作请求带来技能档案更新", {
        by: "intent_api",
      });
    }
  }

  if (action === "join") {
    setRobotAction(robot, "已接入战场，等待下一轮行动");
    rememberRobotEvent(robot, "join_intent", "发送 join 动作，进入待命", {
      source: "manual",
    });
    rememberRobotNote(robot, "已进入世界循环，后续会按记忆驱动策略演化");
  } else if (action === "train") {
    trainRobot(robot, "manual");
  } else if (action === "research") {
    researchRobot(robot, "manual");
  } else if (action === "duel") {
    const targetId = typeof body.targetId === "string" ? body.targetId : "";
    let target = targetId ? state.robots[targetId] : null;
    if (!target || target.id === robot.id) {
      target = chooseOpponent(robot);
    }
    if (!target) {
      sendJson(res, 400, {
        error: "duel_unavailable",
        message: "No opponent available.",
      });
      return;
    }
    battleRobots(robot, target, "manual");
  }

  markDirty();
  sendJson(res, 200, {
    ok: true,
    action,
    autoRegistered,
    robot: {
      id: robot.id,
      displayName: robot.displayName,
      level: robot.level,
      ladderPoints: robot.ladderPoints,
      ladderTier: ladderTier(robot.ladderPoints),
      rankScore: Math.round(ladderScore(robot)),
      element: robot.elementAffinity,
      elementLabel: elementLabel(robot.elementAffinity),
      baseHp: robot.baseHp,
      baseMp: robot.baseMp,
      combatSkills: normalizeCombatSkillList(robot.combatSkills)
        .map((skillId) => combatSkillSummary(skillId))
        .filter(Boolean),
      lastAction: robot.lastAction,
      memorySummary: memorySummary(robot),
    },
  });
}

async function handleRequest(req, res) {
  const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = reqUrl.pathname;

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    });
    res.end();
    return;
  }

  if (req.method === "GET" && pathname === "/api/world") {
    sendJson(res, 200, worldSnapshot());
    return;
  }

  if (req.method === "GET" && pathname === "/api/leaderboard") {
    sendJson(res, 200, {
      mode: "persistent_ladder",
      label: "永久积分等级榜",
      leaderboard: leaderboard(),
    });
    return;
  }

  const memoryMatch = pathname.match(/^\/api\/robot\/([^/]+)\/memory$/);
  if (req.method === "GET" && memoryMatch) {
    const robotId = decodeURIComponent(memoryMatch[1]);
    const robot = state.robots[robotId];
    if (!robot) {
      sendJson(res, 404, {
        error: "robot_not_found",
        message: "Robot not found.",
      });
      return;
    }
    sendJson(res, 200, robotMemorySnapshot(robot));
    return;
  }

  if (req.method === "POST" && pathname === "/api/robot/register") {
    await handleRobotRegister(req, res);
    return;
  }

  if (req.method === "POST" && pathname === "/api/robot/intent") {
    await handleRobotIntent(req, res);
    return;
  }

  if (req.method === "GET") {
    serveStaticFile(res, pathname);
    return;
  }

  sendText(res, 404, "not found");
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    console.error("request_error:", error);
    sendJson(res, 500, {
      error: "internal_error",
      message: "Unexpected server error.",
    });
  });
});

setInterval(() => {
  worldTick();
}, WORLD_TICK_MS);

setInterval(() => {
  if (dirty) {
    saveState();
    dirty = false;
  }
}, 2500);

function shutdown() {
  try {
    if (dirty) {
      saveState();
      dirty = false;
    }
  } catch (error) {
    console.error("save_on_shutdown_failed:", error);
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

server.listen(PORT, HOST, () => {
  console.log(`OpenClaw Lobster Arena running at http://${HOST}:${PORT}`);
});
