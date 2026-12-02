# 基于 AI 辅助复刻 Sort Streak 的全流程开发指南与技术架构文档

> 本文档记录本次按精准玩法需求复刻 **Sort Streak** 的工程架构、数据结构、任意位置连带拖动算法、右侧花盆队列机制与 Best-First 求解器实现，方便你学习并继续借助 AI 二次开发。

---

## 1. 技术栈与解耦原则

* **运行环境**：纯原生 **HTML5 + CSS3 + ES Modules（零第三方运行时依赖）**，本地 `npm start` 启动零配置静态服务，`npm test` 调用 Node.js 内置 `node:test` 运行全量单测。
* **渲染与动效**：高精矢量 SVG（支持经典花盆 / 晶莹糖珠 / 暖心毛线三套主题）+ GPU 加速 CSS 动画（微风错峰轻摆 `ropeBreeze`、右侧滑入 `slideInFromRight`、灰花翻牌 `mysteryFlip`、木屑/花瓣粒子）。
* **音频系统**：Web Audio API 实时程序化合成马林巴琴、拨弦、竖琴盛开琶音与木盒碎裂音效。
* **核心解耦**：`src/engine/` 与 `src/levels/` **完全不依赖浏览器 DOM**，可直接移植至微信小游戏、Cocos Creator 或 Capacitor 移动端打包。

---

## 2. 核心数据结构（v2 精准规则版）

### 2.1 单列槽位（`SlotState`：花盆 + 垂挂绳索强绑定）
```js
{
  uid: 'slot_1',
  potColor: 'red',          // 顶部花盆颜色；null 表示中转空绳（无花盆）
  isExtra: false,           // 是否为“加空绳”道具临时新增
  boxLock: null,            // null | { color: 'red' } — 木盒子封印及所需解锁花盆颜色
  items: [                  // 索引 0 在最上方，items[length-1] 在最底端（最多 5 朵）
    { id: 'fl_1', color: 'red', mystery: true },
    { id: 'fl_2', color: 'yellow', mystery: false }
  ]
}
```

### 2.2 完整对局状态（`GameState`）
```js
{
  levelNumber: 15,
  title: '木盒初现',
  mechanic: 'woodbox',
  capacity: 5,
  moves: 0,
  totalPots: 5,             // 初始彩色花盆数 + 队列中待滑入花盆数
  collectedPots: [],        // 已收走的花盆颜色记录
  slots: [/* SlotState[] — 当前展示在花架上的列 */],
  potQueue: [/* SlotState[] — 右侧排队等待滑入的花盆与挂花 */],
  history: [/* 深拷贝快照栈，支持精准撤销 */],
  status: 'playing'         // 'playing' | 'won' | 'stuck'
}
```

---

## 3. 核心算法与状态机流转

### 3.1 任意位置连带拖动判定（`getMovableSegment` & `canMove`）
1. **起拖合法性**：点击或拖动 `slots[srcIdx].items[pickIdx]` 时，检查 `src` 未被木盒封印，且从 `pickIdx` 到末尾 `len - 1` 之间**不包含未显色的灰色问号花**。满足则取出 `seg = items.slice(pickIdx)`，领头颜色为 `seg[0].color`，数量为 `seg.length`。
2. **落点合法性**：
   * `dst` 未被木盒封印；
   * 剩余容量足够：`capacity - dst.items.length >= seg.length`；
   * `dst.items.length === 0`（空绳放任意花）**或** `dst.items[last].color === seg[0].color`（且非问号花）。

### 3.2 落位后的联锁结算（`resolveBoardEffects`）
```text
循环直到本轮无新变化：
  1. 扫描所有未封盒绳索的最底端花朵：若 mystery === true -> 翻开显色，触发 revealed 事件
  2. 扫描所有带花盆的绳索：若 items.length === 5 且全部已显色且颜色 === slot.potColor：
       a) 记录该花盆收走 (collectedPots.push)
       b) 解除棋盘与队列中所有 boxLock.color === collectedColor 的木盒子封印
       c) 若 potQueue.length > 0：移除当前收走的槽位，从 potQueue 队头弹出新花盆挂花插入右侧！
          否则：将该列 potColor 置为 null、items 清空，转为自由中转空绳
  3. 检查终局：若棋盘与队列中不再有彩色花盆 -> status = 'won'；若全盘无任何合法 (src, pickIdx, dst) -> status = 'stuck'
```

### 3.3 任意位子串 Best-First 求解器（`src/engine/solver.js`）
* **为什么必须有求解器**：支持“任意位置连带拖动 + 右侧队列滑入 + 木盒解锁”后，手工很难肉眼确认高难关卡绝无死锁。
* **关键剪枝优化**：
  * 对绳索状态做排序规范化哈希去重；
  * 当 `pickIdx - 1` 与 `pickIdx` 同色且整体也能放进目标绳时，剪掉无意义的局部拆半；
  * 禁止把已纯同色对盆的栈无故搬到非对应空绳；
  * 启发函数重点奖励**已收走花盆数（`+1600`）**、**花盆顶部同色连续前缀长度平方（`+38 * k²`）**与**解锁木盒目标色**，保证在线提示响应 `< 30ms`，28 关全量可解校验 `< 1s`。

---

## 4. 项目文件索引

* 核心引擎：[constants.js](file:///e:/AIGames/SortSteak_AntiGravity/src/engine/constants.js) · [gameEngine.js](file:///e:/AIGames/SortSteak_AntiGravity/src/engine/gameEngine.js) · [solver.js](file:///e:/AIGames/SortSteak_AntiGravity/src/engine/solver.js)
* 关卡系统：[generator.js](file:///e:/AIGames/SortSteak_AntiGravity/src/levels/generator.js) · [levelCatalog.js](file:///e:/AIGames/SortSteak_AntiGravity/src/levels/levelCatalog.js)
* 视觉与交互：[flowerSvg.js](file:///e:/AIGames/SortSteak_AntiGravity/src/ui/flowerSvg.js) · [particles.js](file:///e:/AIGames/SortSteak_AntiGravity/src/ui/particles.js) · [gameController.js](file:///e:/AIGames/SortSteak_AntiGravity/src/ui/gameController.js) · [main.css](file:///e:/AIGames/SortSteak_AntiGravity/styles/main.css) · [index.html](file:///e:/AIGames/SortSteak_AntiGravity/index.html)
* 音效与测试：[audioEngine.js](file:///e:/AIGames/SortSteak_AntiGravity/src/audio/audioEngine.js) · [engine.test.js](file:///e:/AIGames/SortSteak_AntiGravity/tests/engine.test.js)

---

## 5. 本地运行与验证命令

```bash
npm test    # 运行 8 组单元测试（含 25 个特色关 + 无尽关 100% 可解性验证）
npm start   # 启动本地服务，浏览器访问 http://127.0.0.1:4173
```
