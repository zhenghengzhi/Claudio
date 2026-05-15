const fs = require('fs').promises;
const path = require('path');

const USER_DIR = path.join(__dirname, '../user');

async function buildPrompt(userInput = '') {
  // ① System prompt
  const system = await fs.readFile(
    path.join(USER_DIR, 'system-prompt.md'), 'utf-8'
  ).catch(() => '你是 Claudio，我的私人音乐 DJ。');

  // ② User taste
  const taste = JSON.parse(
    await fs.readFile(path.join(USER_DIR, 'taste.json'), 'utf-8').catch(() => '{}')
  );

  // ③ Time context
  const now = new Date();
  const dayNames = ['日', '一', '二', '三', '四', '五', '六'];
  const dayOfWeek = dayNames[now.getDay()];
  const hour = now.getHours();
  const isWeekend = now.getDay() === 0 || now.getDay() === 6;
  const dayType = isWeekend ? 'weekend' : 'weekday';

  let timeOfDay;
  if (hour >= 5 && hour < 9) timeOfDay = '早晨';
  else if (hour >= 9 && hour < 12) timeOfDay = '上午';
  else if (hour >= 12 && hour < 14) timeOfDay = '午后';
  else if (hour >= 14 && hour < 18) timeOfDay = '下午';
  else if (hour >= 18 && hour < 22) timeOfDay = '晚上';
  else timeOfDay = '深夜';

  const routines = JSON.parse(
    await fs.readFile(path.join(USER_DIR, 'routines.json'), 'utf-8').catch(() => '{}')
  );

  const slotKey =
    ['早晨', '上午'].includes(timeOfDay) ? 'morning' :
    ['午后', '下午'].includes(timeOfDay) ? 'afternoon' : 'evening';

  const slotPref = routines[dayType]?.[slotKey] || [];

  // ④ User input
  const inputPart = userInput
    ? `用户说：${userInput}`
    : '无需对用户输入做出回应，请主动根据时段和品味推荐音乐。';

  // ⑤ Output instruction
  const outputInstruction = `
## 输出格式
请只输出以下 JSON，不要包含其他文字：
{
  "say": "你要对我说的话（必填，50字以内）",
  "play": "推荐歌曲的歌名 + 歌手（可选）",
  "reason": "推荐这首的理由（必填）",
  "sequence": ["歌名 歌手", "歌名 歌手"]
}`;

  const topSingers = Object.entries(taste.singers || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([name, weight]) => `${name}(${weight})`);

  const topStyles = Object.entries(taste.styles || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, weight]) => `${name}(${weight})`);

  return `${system}

== 当前时间 ==
星期${dayOfWeek} ${timeOfDay} ${hour}:${String(now.getMinutes()).padStart(2, '0')}

== 用户品味 ==
最爱的歌手：${topSingers.length ? topSingers.join(', ') : '尚无数据'}
偏好的风格：${topStyles.length ? topStyles.join(', ') : '尚无数据'}

== 时段偏好 ==
${slotPref.length ? slotPref.join(', ') : '尚无数据'}

== 输入 ==
${inputPart}

${outputInstruction}`;
}

module.exports = { buildPrompt };
