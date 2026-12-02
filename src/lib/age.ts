/** 誕生日と記録日から「生後◯ヶ月」「◯歳◯ヶ月」を返す */
export function formatAge(birthday: string, date: string): string {
  const b = parseDate(birthday);
  const d = parseDate(date);
  let months = (d.getFullYear() - b.getFullYear()) * 12 + (d.getMonth() - b.getMonth());
  if (d.getDate() < b.getDate()) months -= 1;
  if (months < 0) return "";
  if (months === 0) {
    const days = Math.floor((d.getTime() - b.getTime()) / 86_400_000);
    return `生後${days}日`;
  }
  if (months < 12) return `生後${months}ヶ月`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m === 0 ? `${y}歳` : `${y}歳${m}ヶ月`;
}

export const today = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/** "YYYY-MM-DD" を端末のタイムゾーンの日付として読む（new Date("YYYY-MM-DD") は UTC 扱いになるため） */
export function parseDate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
