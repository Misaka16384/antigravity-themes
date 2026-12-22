/**
 * Built-in trilingual quotes for Pixel Gemini-chan (哈基米 / Agy)
 * plus custom-quotes.json normalization & picker.
 */
import { normalizeLanguage } from './i18n.mjs';

export const QUOTE_CATEGORIES = ['any', 'idle', 'working', 'terminal', 'reading', 'celebrate', 'failed', 'sleeping'];

export const BUILTIN_QUOTES = {
  zh: {
    idle: [
      '星杯暖乎乎的，陪你歇一会儿喵～ ✦',
      '轨道平稳运行中，随时等你的下一条指令！',
      '喵？尾巴轻轻晃着看星星呢。',
      '抿一口星光热茶，思路马上就亮起来啦～',
      '星轨窗边的位置我已经帮你暖好啦。'
    ],
    working: [
      '猫爪全速上键盘！星光代码编织中 ✦',
      '小小补丁，交给我一只爪就能搞定喵！',
      '注意括号和分号，星轨逻辑零误差！',
      '指尖敲出蓝紫极光啦，稍等片刻哦～',
      '正在打磨细节，让改动像玻璃一样清透。'
    ],
    terminal: [
      '终端指令点火！看着绿色进度条起飞 ✦',
      '小脚本跑起来啦，散热风扇比我还会呼噜！',
      '正在监听 stdout，希望一路全绿通过喵～',
      '命令行星轨加速中，稳稳落地！'
    ],
    reading: [
      '竖起耳朵仔细翻阅文档中…',
      '顺着星光线索检索上下文，马上找到答案！',
      '嘘——正看到关键的那一行注释呢。',
      '把每一处引用都核对清楚才放心喵 ✦'
    ],
    celebrate: [
      '任务圆满完成！星轨全绿，击个爪喵 ✦',
      '漂亮收官！快夸夸你的哈基米吧～',
      '所有校验一次通过，撒一把星尘庆祝！',
      '星光勋章 +1，今天也是闪闪发光的一轮！'
    ],
    failed: [
      '嘶！抓到一只捣蛋 Bug，尾巴都炸毛啦！',
      '别慌喵，深呼吸一起看看报错堆栈！',
      '是终端先凶我的！我马上帮你排查原因。',
      '警报亮起，开启星轨排障模式！'
    ],
    sleeping: [
      '深夜星海很安静……呼噜 zzz ✦',
      '月光台灯调暗啦，记得早点休息哦……',
      '耳朵还在值夜班，爪爪先眯五分钟喵……',
      '梦里有数不清的星尘小鱼干……zzz'
    ],
    petting: [
      '呼噜呼噜……耳朵后面那里最舒服啦 ✦',
      '摸头充能 +100%！星光都要溢出来啦喵～',
      '呀，被你找到呼噜开关了！再多摸一下嘛～',
      '你的手心暖暖的，像穿过大气层的星光 ✦',
      '喵呜～ 满血复活，随时可以继续冒险！'
    ],
    pokeWork: [
      '呜哇别连戳啦！我还在敲代码呢，光标都要跑飞了喵！',
      '哼！忙着写补丁呢，再戳我要把星光键盘锁起来咯！',
      '喂喂！手滑敲出三个分号都怪你啦，等忙完再让你摸！',
      '喵呀——正在专心对齐星轨呢，先乖乖等十秒钟嘛！'
    ],
    pokeWarn: [
      '唔，我在专心干活呢喵…',
      '稍等一下下，马上敲完这行！'
    ],
    toyLaser: [
      '哇！星光红点跑哪儿去啦？！看我扑—— ✦',
      '别晃太快喵，我的猫眼都跟着转圈圈啦！',
      '抓到了——咦，怎么从肉垫缝里溜走了？！',
      '这束星光激光好亮，再来一圈！'
    ],
    toyPlanet: [
      '轻轻一拨，迷你行星进入星轨公转啦 ✦',
      '哇哦，土星光环在我眼前闪闪发亮呢！',
      '再点一下弹射新星环，好漂亮的轨道力学喵～',
      '这颗小行星就归我守护啦！'
    ],
    ambient: [
      '星尘飘过窗外，今天的引力场很温柔 ✦',
      '悄悄伸个懒腰，准备迎接下一个灵感！',
      '给你一个自带好运的肉垫印章。',
      '如果累了，就看看这片深海蓝的星空吧。'
    ]
  },
  en: {
    idle: [
      'Warm starlight tea ready — taking a cozy breather, nya~ ✦',
      'Orbit steady. Standing by for your next command!',
      '*tail swish* Watching constellations drift past.',
      'Keeping your orbital desk spot nice and warm.',
      'A tiny sip of starlight cocoa before the next jump~'
    ],
    working: [
      'Paws on the keys! Weaving starlight code ✦',
      'Tiny clean patch incoming, nya~',
      'Zero typos, crystal-clear diffs!',
      'Typing at orbital velocity — sparks flying!',
      'Polishing every edge until it gleams like liquid glass.'
    ],
    terminal: [
      'Terminal engines ignited! Chasing green checks ✦',
      'Go little script! The fans are purring louder than me.',
      'Watching stdout like a hawk — smooth landing ahead!',
      'Shell trajectory locked in, nya~'
    ],
    reading: [
      '*ears perk* Scanning docs & tracing every clue…',
      'Following the starlight breadcrumb trail!',
      'Shh—just reached the key paragraph.',
      'Double-checking every line so nothing slips past ✦'
    ],
    celebrate: [
      'Mission accomplished! All green — high paw! ✦',
      'Flawless run! Stardust confetti unlocked~',
      'Clean finish! That deserves a starry treat.',
      'Orbit milestone cleared! Looking shiny!'
    ],
    failed: [
      'Hiss! Caught a wild bug — fur bristling!',
      'Deep breath, nya. Let’s inspect that stack trace together!',
      'The terminal hissed first, I swear! Debugging now.',
      'Shields up — switching to orbital diagnostics!'
    ],
    sleeping: [
      'Quiet night cosmos… purring softly… zzz ✦',
      'Moonlit desk lamp dimmed. Remember to rest too…',
      'One ear on night watch, paws tucked in…',
      'Dreaming of endless starlight tuna… zzz'
    ],
    petting: [
      'Purrrr~ right behind the ears, please! ✦',
      'Headpat energy +100%! Starlight overflowing, nya~',
      'Congrats, you found my cosmic purr button!',
      'Your hand is warm like orbital sunrise ✦',
      'Mew~ Recharged and ready for the next orbit!'
    ],
    pokeWork: [
      'Hey!! Stop rapid-poking — you made my cursor fly off-orbit!',
      'Hmph! Paws are busy coding here! Wait till I finish this patch!',
      'Whoa! Three accidental semicolons — that one is on you, nya!',
      'Flustered!! Hold still for ten seconds, then you get headpats!'
    ],
    pokeWarn: [
      'Mmm, focusing on this task right now…',
      'Almost done with this line, hang tight!'
    ],
    toyLaser: [
      'Ooh!! Where did that starlight dot go?! Pounce! ✦',
      'Not so fast — my pupils are spinning in orbit!',
      'Got it—wait, it slipped right under my paw?!',
      'Sparkly laser trails! Do another loop, nya~'
    ],
    toyPlanet: [
      'Boop! Mini planet locked into stable orbit ✦',
      'Look at those glowing rings spinning around your cursor!',
      'Click again to launch a fresh stardust ring!',
      'I officially claim this tiny planet as my cosmic yarn ball!'
    ],
    ambient: [
      'Gravity feels gentle across the orbital deck today ✦',
      '*little cosmic stretch* Ready for the next spark!',
      'Stamping your session with a lucky pawprint.',
      'Take a quiet gaze at the deep-navy stars whenever you need.'
    ]
  },
  ja: {
    idle: [
      'あったかい星光ティーでひと休みだよ〜 ✦',
      '軌道は安定中。次の指示を待ってるにゃ！',
      'しっぽをゆらゆら…星くずを眺めてるの。',
      '特等席、ぬくぬくに温めておいたよ。',
      'ほっと一息、次のひらめきに備えよっか〜'
    ],
    working: [
      '肉球フル回転！ 星光コードを紡ぐにゃ ✦',
      '小さな修正、片手でキレイに仕上げるよ！',
      'セミコロンもインデントも、軌道誤差ゼロ！',
      'キーボードが青紫に光ってる〜、もう少し待ってね！',
      'リキッドグラスみたいに澄んだ差分にするよ。'
    ],
    terminal: [
      'ターミナル点火！ オールグリーンを目指すにゃ ✦',
      'がんばれスクリプト！ ファンが私より大きくゴロゴロしてるよ。',
      '出力ログを見守り中…きれいに着地してね！',
      'コマンド軌道、順調に加速中〜'
    ],
    reading: [
      'お耳をピン！ ドキュメントをじっくり確認中…',
      '星くずの手がかりをたどって検索してるよ！',
      'しーっ、ちょうど大事な行を読んでるの。',
      '細かい仕様までしっかりチェックするにゃ ✦'
    ],
    celebrate: [
      'ミッション完了！ オールグリーン、ハイタッチにゃ ✦',
      'おつかれさま〜！ 星くずの紙吹雪をどうぞ！',
      '全部クリア！ ごほうびの星光おやつタイムだね。',
      'ぴかぴかの大成功！ 今日もうまくいったよ〜'
    ],
    failed: [
      'シャーッ！ バグ発見、しっぽが膨らんじゃった！',
      '落ち着いてにゃ、一緒にエラーログを見よう！',
      '先に威嚇してきたのは端末だもん！ 原因を探すね。',
      '警報点灯！ オービタル診断モードに切り替えるよ。'
    ],
    sleeping: [
      '静かな夜空…すやすや… zzz ✦',
      '月明かりランプを落としたよ、きみも無理しないでね…',
      '片耳だけ夜番中…肉球はもうおやすみモード…',
      '星くずツナの夢を見てるの… zzz'
    ],
    petting: [
      'ごろごろ…耳のうしろ、そこそこ〜 ✦',
      'なでなで充電100%！ 星明かりがあふれそうにゃ！',
      'あ、ゴロゴロスイッチ見つかっちゃった！ もう一回〜',
      '手のひら、軌道上の朝日みたいにあったかいね ✦',
      'にゃ〜ん、元気満タン！ いつでも出発できるよ！'
    ],
    pokeWork: [
      'わわっ、連続つつき禁止〜！ カーソルが軌道外れちゃうにゃ！',
      'むぅ！ 今コーディング中なんだから、終わってからなでて！',
      'あーっ、変なところにセミコロン入っちゃったじゃない！',
      'もう、焦らせないでよ〜！ あと10秒だけ待っててにゃ！'
    ],
    pokeWarn: [
      'んむ、今は作業に集中してるよ〜',
      'この行だけ書き終わるまで待ってね！'
    ],
    toyLaser: [
      'わっ！ 星光の点、どこ行ったの！？ えいっ！ ✦',
      '速すぎるよ〜、おめめがぐるぐるしちゃう！',
      '捕まえた…あれっ、肉球の下から逃げた！？',
      'キラキラの軌跡、もう一周回してにゃ〜'
    ],
    toyPlanet: [
      'ちょんっ！ ミニ惑星がきれいな軌道に乗ったよ ✦',
      'わぁ、光のリングがカーソルの周りで輝いてる！',
      'クリックで新しい星環を弾き出してみよう！',
      'この小さな惑星、私の毛糸玉にしていい？'
    ],
    ambient: [
      '今日の星軌デッキは重力も穏やかだね ✦',
      'んーっと伸び〜！ 次のひらめき、来い来い！',
      '幸運の肉球スタンプ、ぺたっ。',
      '疲れたら、深いネイビーの星空を少し眺めようね。'
    ]
  }
};

/**
 * Normalize custom quotes read from state-store's custom-quotes.json:
 *   { version: 1, quotes: [{ id, text, lang, state, createdAt }], updatedAt }
 */
export function normalizeCustomQuotes(raw) {
  if (!raw) return { items: [] };
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(raw.quotes)
      ? raw.quotes
      : Array.isArray(raw.items)
        ? raw.items
        : [];
  const items = [];
  const seen = new Set();
  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    if (typeof entry === 'string') {
      const text = entry.trim().slice(0, 280);
      if (!text || seen.has(`any:${text}`)) continue;
      seen.add(`any:${text}`);
      items.push({ id: `q-${i}`, state: 'any', lang: 'any', text, createdAt: Date.now() });
    } else if (entry && typeof entry === 'object') {
      const text = String(entry.text ?? '').trim().slice(0, 280);
      if (!text) continue;
      const rawState = entry.state || entry.category || 'any';
      const state = QUOTE_CATEGORIES.includes(rawState) ? rawState : 'any';
      const lang = entry.lang === 'any' || !entry.lang ? 'any' : normalizeLanguage(entry.lang);
      const key = `${state}:${text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        id: typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim() : `q-${i}-${Date.now()}`,
        state,
        lang,
        text,
        createdAt: Number.isFinite(entry.createdAt) ? entry.createdAt : Date.now()
      });
    }
  }
  return { items: items.slice(0, 200) };
}

export function pickQuote(category, lang, customQuotes, lastText = '') {
  const code = normalizeLanguage(lang);
  const book = BUILTIN_QUOTES[code] || BUILTIN_QUOTES.zh;
  const basePool = Array.isArray(book[category]) && book[category].length
    ? book[category]
    : book.idle;
  const customItems = normalizeCustomQuotes(customQuotes).items;
  const matchingCustom = customItems
    .filter(item => {
      const langMatch = item.lang === 'any' || item.lang === code;
      const stateMatch = item.state === category ||
        ((category === 'petting' || category === 'idle' || category === 'any') && item.state === 'any');
      return langMatch && stateMatch;
    })
    .map(item => item.text);
  // Give custom quotes higher priority when present.
  const combined = matchingCustom.length
    ? [...matchingCustom, ...matchingCustom, ...basePool]
    : basePool;
  const filtered = combined.length > 1 ? combined.filter(line => line !== lastText) : combined;
  return filtered[Math.floor(Math.random() * filtered.length)] || basePool[0];
}
