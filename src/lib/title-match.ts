/**
 * 标题比对工具：只留汉字、字母、数字，判断两条公告讲的是不是同一件事。
 * 与采集侧的 normalizeTitle 口径保持一致。
 */

export function normalizeTitleText(input: string): string {
  return input.replace(/[^\p{Script=Han}\p{L}\p{N}]/gu, '').toLowerCase();
}

/** 两条标题是否存在长度 ≥ minLength 的公共片段 */
export function shareTitleFragment(a: string, b: string, minLength = 12): boolean {
  const left = normalizeTitleText(a);
  const right = normalizeTitleText(b);
  if (!left || !right) {
    return false;
  }
  const [shorter, longer] = left.length <= right.length ? [left, right] : [right, left];
  for (let index = 0; index + minLength <= shorter.length; index += 1) {
    if (longer.includes(shorter.slice(index, index + minLength))) {
      return true;
    }
  }
  return false;
}
