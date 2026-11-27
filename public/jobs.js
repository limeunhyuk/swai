// 공고 선택 규칙: 네트워크·화면 없이 입력만으로 결과가 정해지는 작은 순수 함수들.
export const kstToday = (now = Date.now()) => new Date(now + 9 * 3600000).toISOString().slice(0, 10);

// 날짜 단위로 유효하다. 한국 날짜 기준 오늘 이전 마감, 목표일(발표일) 전 마감, 시작 전 공고는 제외한다. 마감일 미기재(null)는 그대로 열린 것으로 본다.
export const isOpen = (job, today, targetDate = '') => (!job.deadline || (job.deadline >= today && job.deadline >= targetDate)) && (!job.startDate || job.startDate <= today);
export const isDirect = job => job.fit !== 'adjacent';

// 로컬(content.json) 공고와 원격 공고를 id로 합친다. 로컬 확인일보다 오래된 원격이나 모르는 직무의 원격은 버리고,
// 같은 id는 확인일이 더 늦은 쪽(동률이면 로컬) 하나만 남긴다. 만료·인접 여부는 이 함수 밖에서 합친 뒤에 거른다.
export function mergeJobs(local, remote, { checkedAt = '', careerIds = [] } = {}) {
  const byId = new Map(local.map(job => [job.id, job]));
  for (const job of remote || []) {
    if (!(job.checkedAt >= checkedAt) || !careerIds.includes(job.careerId)) continue;
    const current = byId.get(job.id);
    if (!current || job.checkedAt > current.checkedAt) byId.set(job.id, job);
  }
  return [...byId.values()];
}

export const directJobs = (careerId, pool) => pool.filter(job => job.careerId === careerId && isDirect(job));

// 아직 후보에 있는 기존 선택(kept)을 먼저 유지하고, 모자라면 남은 후보에서 중복 없이 무작위로 채운다. 후보에서 빠진 선택만 교체된다.
export function pickJobs(candidates, kept = [], random = Math.random, count = 2) {
  const ids = [];
  for (const id of Array.isArray(kept) ? kept : []) if (ids.length < count && typeof id === 'string' && !ids.includes(id) && candidates.some(job => job.id === id)) ids.push(id);
  const rest = candidates.filter(job => !ids.includes(job.id));
  while (ids.length < count && rest.length) ids.push(rest.splice(Math.floor(random() * rest.length), 1)[0].id);
  return ids;
}
