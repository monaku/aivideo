export const SHOT_TYPES = [
  "talking_head",
  "screen_record",
  "product_broll",
  "result_card",
  "transition",
  "cta_card",
];

export const AI_ALLOWED_TYPES = new Set(["product_broll", "result_card", "transition", "cta_card"]);
export const CTA_ACTIONS = ["评论", "收藏", "私信", "点赞", "关注", "主页"];
export const FORBIDDEN_PHRASES = ["完全替代", "100%", "保证", "永久免费", "官方合作"];
export const NEGATIVE_PROMPT_REQUIRED = ["low quality", "watermark", "distorted text", "extra fingers", "fake UI"];

export function validateJob(job) {
  const errors = [];
  if (!job || typeof job !== "object") return ["job must be an object"];

  requireString(errors, job, "job_id", 3, 80);
  if (/\s|[\\/]/.test(job.job_id || "")) errors.push("job_id must not contain whitespace or path separators");
  requireString(errors, job, "title", 6, 60);
  requireString(errors, job, "audience", 2, 30);
  requireString(errors, job, "hook", 8, 60);
  if (!Number.isInteger(job.duration_sec) || job.duration_sec < 25 || job.duration_sec > 90) {
    errors.push("duration_sec must be an integer between 25 and 90");
  }
  checkForbidden(errors, "hook", job.hook);

  if (!Array.isArray(job.shots) || job.shots.length < 5 || job.shots.length > 12) {
    errors.push("shots must contain 5-12 items");
  } else {
    job.shots.forEach((shot, i) => validateShot(errors, shot, i));
    for (let i = 0; i < job.shots.length - 1; i++) {
      if (Math.abs(job.shots[i].end_sec - job.shots[i + 1].start_sec) > 0.01) {
        errors.push(`shots[${i}].end_sec must equal shots[${i + 1}].start_sec`);
      }
    }
    const last = job.shots[job.shots.length - 1];
    if (last?.purpose !== "cta" || last.end_sec < job.duration_sec - 10) {
      errors.push("cta shot must appear in the final 10 seconds");
    }
  }

  if (!job.cta || typeof job.cta !== "object") {
    errors.push("cta is required");
  } else {
    if (!CTA_ACTIONS.includes(job.cta.action)) errors.push(`cta.action must be one of ${CTA_ACTIONS.join(", ")}`);
    requireString(errors, job.cta, "subtitle", 4, 30, "cta.");
    checkForbidden(errors, "cta.subtitle", job.cta.subtitle);
  }

  return errors;
}

export function assertValidJob(job, context = "job") {
  const errors = validateJob(job);
  if (errors.length) {
    throw new Error(`${context} failed validation:\n- ${errors.join("\n- ")}`);
  }
}

function validateShot(errors, shot, i) {
  const prefix = `shots[${i}]`;
  if (!shot || typeof shot !== "object") {
    errors.push(`${prefix} must be an object`);
    return;
  }
  if (shot.index !== i) errors.push(`${prefix}.index must be ${i}`);
  if (!numberGte(shot.start_sec, 0)) errors.push(`${prefix}.start_sec must be a number >= 0`);
  if (!numberGte(shot.end_sec, 0)) errors.push(`${prefix}.end_sec must be a number >= 0`);
  if (numberGte(shot.start_sec, 0) && numberGte(shot.end_sec, 0) && shot.end_sec <= shot.start_sec) {
    errors.push(`${prefix}.end_sec must be greater than start_sec`);
  }
  if (!SHOT_TYPES.includes(shot.type)) errors.push(`${prefix}.type is not allowed`);
  if (typeof shot.ai_generated !== "boolean") errors.push(`${prefix}.ai_generated must be boolean`);
  if ((shot.type === "talking_head" || shot.type === "screen_record") && shot.ai_generated) {
    errors.push(`${prefix}.${shot.type} must not be ai_generated`);
  }
  if (shot.ai_generated && !AI_ALLOWED_TYPES.has(shot.type)) {
    errors.push(`${prefix}.ai_generated=true is only allowed for B-roll/result/transition/CTA shots`);
  }
  requireString(errors, shot, "subtitle", 0, 16, `${prefix}.`);
  requireString(errors, shot, "image_prompt", 10, 2000, `${prefix}.`);
  requireString(errors, shot, "video_prompt", 10, 2000, `${prefix}.`);
  requireString(errors, shot, "negative_prompt", 5, 1000, `${prefix}.`);
  for (const term of NEGATIVE_PROMPT_REQUIRED) {
    if (!String(shot.negative_prompt || "").includes(term)) errors.push(`${prefix}.negative_prompt missing "${term}"`);
  }
  if (shot.voice != null) requireString(errors, shot, "voice", 0, 180, `${prefix}.`);
  checkForbidden(errors, `${prefix}.subtitle`, shot.subtitle);
  checkForbidden(errors, `${prefix}.voice`, shot.voice);
}

function requireString(errors, obj, key, min, max, prefix = "") {
  const value = obj?.[key];
  if (typeof value !== "string") {
    errors.push(`${prefix}${key} must be a string`);
    return;
  }
  if (value.length < min || value.length > max) {
    errors.push(`${prefix}${key} length must be ${min}-${max}`);
  }
}

function checkForbidden(errors, field, value) {
  const text = String(value || "");
  for (const phrase of FORBIDDEN_PHRASES) {
    if (text.includes(phrase)) errors.push(`${field} contains forbidden phrase "${phrase}"`);
  }
}

function numberGte(value, min) {
  return typeof value === "number" && Number.isFinite(value) && value >= min;
}
