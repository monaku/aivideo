// 词库 + buildJob 函数：把用户输入参数 + variant 序号 → 一条完整 job。
// 所有 variant 共享 7 镜头时间轴和镜头结构，只在字幕/口播/配色上变化。

const NEG = "low quality, watermark, distorted text, extra fingers, fake UI, six fingers, blurry";

export const PALETTES = [
  { accent: "#ff5a36", accent2: "#ffd23f", name: "橙黄经典" },
  { accent: "#1a8c52", accent2: "#3ddc84", name: "翠绿活力" },
  { accent: "#0066cc", accent2: "#00aaff", name: "海洋蓝" },
  { accent: "#e91e63", accent2: "#ff8aa8", name: "玫红高级" },
  { accent: "#6a4f8c", accent2: "#a380ff", name: "紫罗兰" },
];

// 钩子字幕模板（≤16 字，必须命中 audience/pain 关键词 ≥2 个）
const HOOK_TEMPLATES = [
  (p) => `${p.audienceShort}看这里`,
  (p) => `${p.audienceShort}必看`,
  (p) => `${p.audienceShort}停一下`,
  (p) => `${p.audienceShort}必备`,
  (p) => `${p.audienceShort}注意了`,
];

const HOOK_VOICE = [
  (p) => `${p.audience}，停一下，看这里`,
  (p) => `${p.audience}，这条视频对你有用`,
  (p) => `做${p.platform}的，先别划走`,
  (p) => `${p.audience}必看，省下整个美工的钱`,
  (p) => `${p.audience}，三秒带你看一个工具`,
];

// 痛点字幕（≤16 字）
const PAIN_TEMPLATES = [
  (p) => `${p.painSubject}又贵又慢`,
  (p) => `${p.painSubject}做不动了`,
  (p) => `美工费用太高`,
  (p) => `周期长成本高`,
  (p) => `${p.painSubject}卡进度`,
];

const PAIN_VOICE = [
  (p) => `还在花几百块做${p.painSubject}，还要等三天才交付？`,
  (p) => `每次上新都被${p.painSubject}卡进度，美工排期排到下周`,
  (p) => `${p.painSubject}做一套要钱要时间，预算根本不够用`,
  (p) => `产品图慢，详情图贵，美工说太忙，运营被夹在中间`,
  (p) => `${p.painSubject}做一版要几百块，改一次又要再等三天`,
];

// proof - 上传
const PROOF1_VOICE = [
  (p) => `打开工具，把你的产品照片拖进来`,
  (p) => `第一步，上传你的产品图，支持 JPG 和 PNG`,
  (p) => `直接拖照片进来，不用做底图、不用扣图`,
];

// proof - 选风格
const PROOF2_TEMPLATES = [
  (p) => `选 ${p.platformShort} 风格`,
  (p) => `挑 ${p.platformShort} 模板`,
  (p) => `${p.platformShort} 风格一键套`,
];
const PROOF2_VOICE = [
  (p) => `选择 ${p.platform} 风格，点击生成`,
  (p) => `挑一个 ${p.platform} 模板，剩下交给 AI`,
  (p) => `${p.platform} 主图、详情图，模板都有现成的`,
];

// result1 - 多套主图
const RESULT1_TEMPLATES = [
  () => `5 套主图秒出`,
  () => `主图一次出 5 套`,
  () => `几秒钟出一整套`,
  () => `挑哪套都能用`,
];
const RESULT1_VOICE = [
  () => `几秒钟，五套不同风格的主图全部出好，挑一套就能用`,
  () => `白底图、生活场景、对比图，一次性出齐`,
  () => `选完风格几秒钟出图，每套都能直接上传`,
];

// result2 - A+ 详情图
const RESULT2_TEMPLATES = [
  () => `详情图也搞定`,
  () => `A+ 一并做好`,
  () => `详情页同步生成`,
];
const RESULT2_VOICE = [
  () => `连 A+ 详情图都能一起做，省下整个美工成本`,
  () => `详情页排版、卖点、场景图，一条龙生成`,
  () => `A+ 模块直接出好，复制粘贴上架就行`,
];

// cta - 字幕≤16 字，且必须落在最后 10s
const CTA_TEMPLATES = {
  评论: [() => `评论区拿清单`, () => `评论扣 1 私信`, () => `评论区聊聊`],
  收藏: [() => `先收藏再细看`, () => `收藏防止找不到`, () => `点收藏不迷路`],
  私信: [() => `私信我送工具`, () => `私信扣 1 拿链接`],
  点赞: [() => `点赞看后续`, () => `点赞解锁更多`],
  关注: [() => `关注追更新`, () => `点关注不迷路`],
  主页: [() => `主页有更多`, () => `主页看完整版`],
};
const CTA_VOICE = {
  评论: [() => `想要工具清单的，评论区扣 1，我私信发你`],
  收藏: [() => `先点收藏，回头照着做`],
  私信: [() => `私信我，发你完整工具链接`],
  点赞: [() => `这条点赞过两千，明天出后续`],
  关注: [() => `点个关注，下次更新第一时间看到`],
  主页: [() => `主页置顶有完整版教程`],
};

// 产品卡 variation
const CARD_SETS = [
  [
    { corner: "BEST", name: "主图 A · 白底", price: "$19.99" },
    { corner: "NEW", name: "主图 B · 场景", price: "$22.50", cls: "s2" },
    { corner: "", name: "场景图 · 户外", price: "$19.99", cls: "s3" },
    { corner: "PRO", name: "暗调质感版", price: "$25.00", cls: "s4", cornerStyle: "background:#ffd23f;color:#0b0f1a" },
  ],
  [
    { corner: "HOT", name: "电商主图 1", price: "$15.99" },
    { corner: "5★", name: "电商主图 2", price: "$18.50", cls: "s2" },
    { corner: "", name: "生活场景图", price: "$15.99", cls: "s3" },
    { corner: "VIP", name: "高端质感版", price: "$28.00", cls: "s4", cornerStyle: "background:#ffd23f;color:#0b0f1a" },
  ],
];

const APLUS_SETS = [
  [
    { t1: "产品亮点", t2: "核心卖点一行<br/>核心卖点两行" },
    { t1: "使用场景", t2: "办公、户外、旅行<br/>多场景适配", cls: "s2" },
    { t1: "材质工艺", t2: "食品级材质<br/>通过权威认证", cls: "s3" },
  ],
  [
    { t1: "为什么选它", t2: "省时省钱省美工<br/>三秒出图" },
    { t1: "适合谁用", t2: "卖家 / 运营 / 美工<br/>团队协作必备", cls: "s2" },
    { t1: "效果保障", t2: "支持多平台风格<br/>不满意可重生成", cls: "s3" },
  ],
];

// 工具
function shortAudience(s) {
  // 截断到 ≤5 字方便填模板
  return s.length > 5 ? s.slice(0, 5) : s;
}
function shortPlatform(s) {
  // 平台缩短到 ≤6 字
  if (/amazon/i.test(s)) return "Amazon";
  if (/shopee|虾皮/i.test(s)) return "虾皮";
  if (/tiktok|tk/i.test(s)) return "TK";
  if (/temu/i.test(s)) return "Temu";
  return s.slice(0, 6);
}
function pickProductFile(productType) {
  const ascii = productType
    .replace(/[^a-zA-Z0-9_]/g, "")
    .toLowerCase();
  return (ascii || "product") + ".jpg";
}

// 主函数
export function buildJob(params, variantIdx = 0) {
  const audience = (params.audience || "亚马逊卖家").trim();
  const pain = (params.pain || "商品图制作太贵").trim();
  const platform = (params.platform || "Amazon").trim();
  const productType = (params.product_type || "便携榨汁杯").trim();
  const ctaAction = params.cta_action || "评论";

  // 派生
  const ctx = {
    audience,
    audienceShort: shortAudience(audience),
    pain,
    painSubject: params.painSubject || "商品图", // 默认；可被前端覆盖
    platform,
    platformShort: shortPlatform(platform),
    productType,
  };

  const v = variantIdx;
  const pal = PALETTES[v % PALETTES.length];
  const hookSub = HOOK_TEMPLATES[v % HOOK_TEMPLATES.length](ctx);
  const hookVoice = HOOK_VOICE[v % HOOK_VOICE.length](ctx);
  const painSub = PAIN_TEMPLATES[v % PAIN_TEMPLATES.length](ctx);
  const painVoice = PAIN_VOICE[v % PAIN_VOICE.length](ctx);
  const proof1Voice = PROOF1_VOICE[v % PROOF1_VOICE.length](ctx);
  const proof2Sub = PROOF2_TEMPLATES[v % PROOF2_TEMPLATES.length](ctx);
  const proof2Voice = PROOF2_VOICE[v % PROOF2_VOICE.length](ctx);
  const result1Sub = RESULT1_TEMPLATES[v % RESULT1_TEMPLATES.length]();
  const result1Voice = RESULT1_VOICE[v % RESULT1_VOICE.length]();
  const result2Sub = RESULT2_TEMPLATES[v % RESULT2_TEMPLATES.length]();
  const result2Voice = RESULT2_VOICE[v % RESULT2_VOICE.length]();
  const ctaTpls = CTA_TEMPLATES[ctaAction] || CTA_TEMPLATES["评论"];
  const ctaVcs = CTA_VOICE[ctaAction] || CTA_VOICE["评论"];
  const ctaSub = ctaTpls[v % ctaTpls.length]();
  const ctaVoice = ctaVcs[v % ctaVcs.length]();

  const platformChips = [
    { label: "🛒 Amazon", on: /amazon/i.test(platform) },
    { label: "🛍 Shopee", on: /shopee|虾皮/i.test(platform) },
    { label: "🎵 TikTok", on: /tiktok|tk/i.test(platform) },
    { label: "🌐 Temu", on: /temu/i.test(platform) },
  ];
  if (!platformChips.some((c) => c.on)) platformChips[0].on = true;

  const jobId = `${slug(audience)}-${slug(productType)}-v${v + 1}`;

  return {
    job_id: jobId,
    title: `${ctx.audienceShort}：${proof2Sub}三秒搞定`.slice(0, 60),
    audience: audience,
    platform: matchPlatformEnum(platform),
    product_type: productType,
    duration_sec: 45,
    hook: `${audience}，别再花几百块做${ctx.painSubject}`,
    preview_only: true,
    theme: {
      accent: pal.accent,
      accent2: pal.accent2,
      brand_name: `${ctx.platformShort} 商品图生成器`,
      brand_initial: ctx.platformShort.charAt(0),
      product_file: pickProductFile(productType),
      product_size: "1080×1080 · 2.4MB",
      cta_sub: ctaSub,
      platform_chips: platformChips,
      cards: CARD_SETS[v % CARD_SETS.length],
      aplus: APLUS_SETS[v % APLUS_SETS.length],
    },
    shots: [
      shot(0, 0, 3, "talking_head", "hook", false, hookSub, hookVoice,
        `vertical 9:16, Chinese ${audience}, confident face, plain office, sharp focus`,
        "subtle camera push-in, 3 seconds, natural blink"),
      shot(1, 3, 9, "talking_head", "pain", false, painSub, painVoice,
        `vertical 9:16, same operator gesturing toward laptop, slight frown`,
        "hand gesture toward camera, 6 seconds, conversational"),
      shot(2, 9, 15, "screen_record", "proof", false, "上传产品图", proof1Voice,
        "laptop screen recording, AI product image generator dashboard, upload area highlighted",
        `cursor drags a ${productType} photo into the upload zone, 6 seconds`),
      shot(3, 15, 22, "screen_record", "proof", false, proof2Sub, proof2Voice,
        `screen recording, platform style picker with ${platform} highlighted`,
        `click on ${platform} tab, generate button glow, 7 seconds`),
      shot(4, 22, 32, "result_card", "result", true, result1Sub, result1Voice,
        `grid of ${platform} style product images for ${productType}, lifestyle scenes`,
        "cards fly in one by one, 10 seconds"),
      shot(5, 32, 40, "result_card", "result", true, result2Sub, result2Voice,
        `${platform} A+ detail page mockup for ${productType}, multi-section layout`,
        "scroll through detail page sections, 8 seconds"),
      shot(6, 40, 45, "cta_card", "cta", true, ctaSub, ctaVoice,
        "bold CTA card vertical 9:16, large Chinese text, soft gradient background",
        "text scales in, subtle confetti, 5 seconds"),
    ],
    cta: { action: ctaAction, subtitle: ctaSub.slice(0, 30) },
  };
}

function shot(index, start, end, type, purpose, ai, subtitle, voice, imgP, vidP) {
  return {
    index,
    start_sec: start,
    end_sec: end,
    type,
    purpose,
    ai_generated: ai,
    source_required: sourceRequired(type),
    subtitle: subtitle.slice(0, 16),
    voice,
    image_prompt: imgP,
    video_prompt: vidP,
    negative_prompt: NEG,
  };
}

function sourceRequired(type) {
  if (type === "talking_head") return "human_shoot";
  if (type === "screen_record") return "screen_recording";
  if (type === "cta_card") return "ai_card";
  return "ai_broll";
}

function slug(s) {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9一-龥]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 24) || "x"
  );
}

function matchPlatformEnum(s) {
  if (/amazon|亚马逊/i.test(s)) return "Amazon";
  if (/shopee|虾皮/i.test(s)) return "Shopee";
  if (/tiktok|tk/i.test(s)) return "TikTokShop";
  if (/temu/i.test(s)) return "Temu";
  if (/独立站|shopify/i.test(s)) return "独立站";
  return "通用";
}
