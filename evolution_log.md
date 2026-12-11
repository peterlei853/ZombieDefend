# ZombieDefend — 3 輪自動試玩與進化紀錄 (`evolution_log.md`)

> 角色：資深遊戲設計師 × 挑剔的 15 歲青少年玩家

---

## Round 1（實測 65 秒・Console 報錯：0）

### 😤 15 歲玩家吐槽：目前最無聊的 2 個地方
1. **蓄力等太耐、雜物太厚卡子彈**：用 Space 蓄力到 L3 要等成 4 秒，而且圓形蓄力條擺喺右下角 `SWAP` 掣上，鍵盤玩家根本唔會望嗰邊；再加上普通雜物血偏厚，L1 水彈打幾槍先爆一個箱，節奏唔夠爽脆。
2. **FEVER 大木框擋住正中央戰場＋金幣飛返嚟太慢**：好不容易儲滿觸發 `FEVER TIME!`，竟然彈出一個大木框遮住正中間跑道，連 8 秒 FEVER 完咗都未收走；地上爆出嚟嘅金幣寶石又要呆等差唔多 1 秒先開始吸，搞到以為執唔到。

### 🔥 最值得強化的 2 個亮點
1. **L3 蓄力巨浪轟殺感**：滿氣放出貫穿全場嘅光束超有氣勢！如果喺主角身邊直接顯示發光蓄力環、蓄力節奏提速 35%、發射時加多震屏＋衝擊波光環，爽感直接拉滿。
2. **油桶拋物線爆破＋FEVER 狂刷連殺**：打爆紅閃油桶炸飛成排喪屍超解壓！改做唔擋視線嘅頂部霓虹 FEVER 提示、打爆任何雜物都加 FEVER 能量、金幣極速磁吸飛向主角，成場節奏會即刻燃起嚟。

### 🛠️ Round 1 修改清單
- [ComboFeverHud.js](src/systems/ComboFeverHud.js)：移除擋畫面嘅中央大木框，改為頂部唔遮視線嘅霓虹 `FEVER TIME!!` 彈跳閃字（1.25 秒自動淡出）。
- [WeaponSystem.js](src/systems/WeaponSystem.js)：基礎蓄力速度提升 `+35%`（L2 約 1.3s、L3 約 2.9s）、L2/L3 發射加入強震屏與衝擊波光圈，並喺主角槍口身邊即時繪製動態蓄力光環（青藍 → 金紅脈動）。
- [LootDropManager.js](src/systems/LootDropManager.js)：金幣／寶石／戰場補給磁吸延遲縮短至 `0.45s`、飛行速度提升至 `920px/s`。
- [BreakableProp.js](src/entities/BreakableProp.js) & [BreakablePropManager.js](src/systems/BreakablePropManager.js)：下調非爆炸雜物血量 ~35% 令打爆更爽脆、打破雜物額外送 `+6 FEVER`、受擊閃光改為乾淨嘅亮金黃色高亮（解決實心白方塊破圖感）。

---

## Round 2（第 3 關實測 35.8 秒・Console 報錯：0）

### ✅ Round 1 回歸結果
- Console / Network 報錯：0
- 主角槍口動態蓄力環（藍 → 黃 → 粉紅 L3）＋蓄力提速：**PASS**
- 頂部霓虹 FEVER 提示唔再遮擋中央戰場：**PASS**
- 金幣磁吸與雜物金黃閃光：**PASS**

### 😤 15 歲玩家吐槽：目前最無聊／礙眼的 2 個地方
1. **Boss 戰頂部 UI 打架**：`WARNING BOSS APPROACHING` 同 `MID-BOSS: STEEL BALAM` 直接疊字，而且鋼鐵巴蘭血條壓住頂部 `WATER CANNON / WALL` 文字。
2. **藍色水晶（EXP Orbs）死喺馬路左邊執唔到＋Boss 受擊變全白紙板＋右下角按鈕寫 `SWAP` 令人混淆**：無寵物時 15+ 粒藍色水晶一直攤喺左邊馬路，Boss 被打仲成隻變純白剪影，右下角其實係射擊／蓄力掣卻寫住 `SWAP`。

### 🔥 最值得強化的 2 個亮點
1. **L2/L3 巨浪 → 油桶連環爆 → FEVER 無雙循環**：將無人執嘅藍色水晶自動磁吸飛向主角並轉化為 **`+3 FEVER` 能量**，唔止清走滿地執唔到嘅水晶，仲令無雙循環更爽更連貫！
2. **第 3 關地鐵月台＋鋼鐵巴蘭 Boss 氣勢**：清走疊字、下移 Boss 血條避開 HUD、改用保留像素細節嘅亮金受擊閃光，再加 Boss 登場全屏紅光警報脈動！

### 🛠️ Round 2 修改清單
- [ExpOrbManager.js](src/systems/ExpOrbManager.js) & [StageScene.js](src/scenes/StageScene.js)：無場上寵物時，藍色水晶 `0.85s` 後自動高速磁吸飛向主角並轉化為 `+3 FEVER` 能量。
- [ComboFeverHud.js](src/systems/ComboFeverHud.js)：Boss 血條下移至 `y = 120` 徹底避開頂部 HUD，並新增 Boss 登場全屏紅光警報脈動 `triggerBossAlarm()`。
- [StageScene.js](src/scenes/StageScene.js)：鋼鐵巴蘭登場前先清走舊橫幅（`this._clearBanner()`），杜絕疊字並觸發紅光警報。
- [Zombie.js](src/entities/Zombie.js)：怪物／Boss 受擊由實心純白剪影 `setTintFill(0xffffff)` 改為保留像素立體感嘅亮金高亮 `setTint(0xfff59d)`。
- [VirtualControls.js](src/ui/VirtualControls.js)：右下角射擊／蓄力按鈕文字由 `SWAP` 改為更直覺嘅 `FIRE`。

---

## Round 3（無盡模式兩局實測 67s + 72s・Console 報錯：0）

### ✅ Round 2 回歸結果
- Console / Page / HTTP 報錯：0
- 右下角按鈕顯示 `FIRE`：**PASS**
- 藍色水晶自動磁吸飛向主角（零殘留）：**PASS**
- 怪物／Boss 亮金高亮受擊（保留像素細節）：**PASS**
- Boss 血條下移避開頂部 HUD：**PASS**

### 😤 15 歲玩家吐槽：最後 2 個小無聊／小瑕疵
1. **無盡模式（Endless）打足 70 秒都仲係得 1 支水炮**：身上賺成 1,100+ 金幣但 2–6 格全部 `LOCK`，打到第 4 波鋼鐵巴蘭開始覺得單調。
2. **「牆撐不住了！」提示同 Boss 血條撞位＋主畫面仲寫 `HOLD SPACE OR SWAP`**：低城牆警告彈喺 Boss 血條正中間，而且 Boss 血量數字缺少黑邊描邊；主畫面底部提示未同步改成 `FIRE`。

### 🔥 令人想「再玩一局」的 2 大亮點
1. **紅閃油桶／加油機連鎖爆破 → 滿屏水晶磁吸 → 霓虹 `FEVER TIME!!` 無雙循環**：視覺同爽感已經達到街機等級！
2. **多樣化像素怪物軍團＋鋼鐵巴蘭重裝壓迫感**：從垃圾桶怪、巨型針筒護士、外賣員、小丑到帶護盾嘅鋼鐵巴蘭，每一波都好有記憶點。

### 🛠️ Round 3 修改清單
- [StageScene.js](src/scenes/StageScene.js)：**無盡模式空投增援系統** — 每存活 **25 秒**自動空投解鎖下一支副武器（彈弓 → 泡泡 → 寒冰 → 雷電 → 烈焰），即時加入戰鬥並刷新武器欄！同時下調低城牆警告提示高度避開 Boss 血條。
- [ComboFeverHud.js](src/systems/ComboFeverHud.js)：Boss 血量數字加上 3px 黑色描邊，喺光亮背景上依然一清二楚。
- [TitleScene.js](src/scenes/TitleScene.js)：主畫面操作提示同步更新為 `HOLD SPACE OR FIRE`。

---

# 🐾 友方寵物專項 3 輪試玩與進化紀錄

## Pet Round 1（實測 87 秒・Console 報錯：0）

### 😤 15 歲玩家吐槽：目前寵物最無聊的 2 個地方
1. **4 隻神獸全是純平 A 小近戰，零主動技能與元素特效**：火鳳凰唔識射火羽、青龍唔識吐龍息、冰熊貓唔識凍怪護牆、雷獅子唔識劈閃電，只係得一閃即逝嘅細白弧線，存在感超低。
2. **升星但完全唔進化＋右上角只顯示 1 隻寵物**：就算青龍打到 `★★★`，外觀仲係縮喺蛋殼入面嘅幼龍，完全感受唔到變強同養成成就感；另外 3 隻寵物連血條同經驗進度都喺 HUD 睇唔到。

### 🔥 最值得強化的 2 個亮點
1. **4 隻神獸先天定位超鮮明**：火（穿透彈幕）、冰（範圍控場＋修牆護盾）、雷（多體連鎖暴擊）、龍（大範圍擊飛龍息），各自配上專屬主動技與大招特效就會超罩！
2. **隱藏 Z 秘技＋商店買寵自動出戰已經非常順暢**：0 報錯、開局即自動衝鋒，只要技能同進化做好，成隊神獸帶飛全場會超級過癮。

### 🛠️ Pet Round 1 修改清單
- 新增 [PetActiveSkills.js](src/systems/PetActiveSkills.js) 並接入 [PetCombat.js](src/systems/PetCombat.js)：為 4 隻神獸實作獨立冷卻、自動施放且帶華麗視覺特效與戰術價值嘅主動技能：
  - 🔥 **火鳳凰・烈焰羽幕**（CD `5.2s`）：扇形連射 3 / 5 / 7 根穿透火羽＋持續灼燒。
  - ❄ **冰熊貓・寒霜震波**（CD `6.2s`）：大範圍冰霜震地衝擊波，冰封定身周圍怪物並為城牆恢復 `+50 / +85 / +130` 護盾血量！
  - ⚡ **雷獅子・雷霆連環斬**（CD `4.8s`）：鋸齒閃電鏈連續彈射 4 / 6 / 8 隻喪屍，必中暴擊＋麻痺！
  - 🐉 **青龍・青龍吐息波**（CD `5.6s`）：青綠龍息扇形衝擊波，大範圍高傷＋將非巨型怪物以拋物線炸飛後退！

---

## Pet Round 2（第 2–5 關實測 81 秒＋・Console 報錯：0）

### ✅ Pet Round 1 回歸結果
- Console / Page / Network 報錯：0
- ⚡ 雷獅子「雷霆連環斬」閃電鏈暴擊：**PASS**（超搶眼！）
- 🐉 青龍「青龍吐息波」綠光衝擊波：**PASS**
- 🔥 火鳳凰「烈焰羽幕」＆ ❄ 冰熊貓「寒霜震波」：已觸發但特效偏細，且城牆滿血時熊貓護盾缺乏明顯回饋。

### 😤 15 歲玩家吐槽：經驗與進化最無聊的 2 個地方
1. **青龍打到 `★★★` 都仲縮喺蛋殼入面，進化零儀式感**：升星冇光柱、冇衝擊波、冇外觀變身同氣場，唔細數頭頂黃星根本唔知佢進化咗。
2. **右上角只有火鳳凰 1 張卡＋經驗球俾鳳凰搶晒**：完全睇唔到熊貓、雷獅、青龍嘅血條同經驗條，而且鳳凰 10 秒就滿星，其他三隻仲卡喺 1 星。

### 🔥 最值得強化的 2 個亮點
1. **真正的 3 階進化變身＋神獸氣場**：40 EXP 破殼進化為 `★★ 覺醒形態`（切換 `youngIdle` 貼圖＋體型成長 `1.22×`＋腳底元素光環＋全屬性 `+35%` 回滿血），120 EXP 蛻變為 `★★★ 古神獸完全體`（切換 `ancientIdle` 霸氣貼圖＋體型 `1.35×`＋雙重神獸光環＋全屬性 `+75%`＋即刻免費轟出一發 3 階終極技能！）。
2. **4 隻寵物全隊狀態 HUD＋經驗共享**：右上角直列顯示全部已出戰寵物嘅頭像、星階形態、血條同青藍經驗條，並開啟 50% 全隊經驗共享，令成隊神獸一齊爽快進化！

### 🛠️ Pet Round 2 修改清單
- [PetCombat.js](src/systems/PetCombat.js)：實作 `_visualIdleKey` / `_syncEvolutionStage` / `_triggerEvolutionSpectacle` — 進化瞬間觸發金色光柱、雙重衝擊波、全屏微震、進化公告、真正切換 `young`/`ancient` 形態貼圖＋體型放大＋腳底動態元素光環，並即時刷新主動技冷卻大秀新形態威力！
- [ExpOrbManager.js](src/systems/ExpOrbManager.js)：拾取經驗球飄出 `+EXP` 提示並開啟全隊 50% 經驗共享，避免單一寵物獨吞經驗。
- [PetDeployButton.js](src/ui/PetDeployButton.js) & [StageScene.js](src/scenes/StageScene.js)：升級為「全隊寵物狀態列（最多 4 張緊湊卡片）」，每張卡即時顯示星階（`幼 / 覺醒 / 完全體`）、血量條同經驗條！
- [PetActiveSkills.js](src/systems/PetActiveSkills.js)：放大火鳳凰扇形火羽彈幕特效；冰熊貓寒霜震波改為雙重冰霜光環＋允許護盾超額加血（上限 `+250`）令護牆回饋永遠超有感！

---

## Pet Round 3（第 3 關實測 36 秒＋・Console 報錯：0）

### ✅ Pet Round 2 回歸結果
- Console / Page / Network 報錯：0
- 右上角 4 隻寵物全隊狀態卡（火鳳凰／冰熊貓／雷獅子／青龍）即時顯示 `★ 幼 → ★★ 覺醒 → ★★★ 完全體`、血條與經驗條：**PASS**
- 冰熊貓雙重冰霜光環：**PASS**
- **捉到 2 個關鍵問題**：
  1. 寵物升到 `★★`/`★★★` 後，普攻同收招仍呼叫舊幼年動畫（`pet-*-baby-attack`／`_babyIdleKey`），導致古神獸青龍間唔中縮返入蛋殼。
  2. 4 隻寵物容易一齊聚堆喺最左邊（雷獅甚至半身貼邊出界），漏咗中／下路衝向城牆嘅喪屍；且 `COMBO!` 徽章稍微貼到熊貓卡左邊框。

### 🛠️ Pet Round 3 最終進化清單（AI 聰明度＋永久鎖定進化外觀＋終極爽感）
- [PetCombat.js](src/systems/PetCombat.js)：
  - 徹底修復進化閃回幼年 Bug：2/3 階後停用幼年普攻蛋殼動畫（保留大招前撲與元素斬擊特效），並將全部場上待機切換統一改用 `_evolvedIdleKey(actor)` — 青龍一旦破殼進化即 **100% 永久保持青年／古神獸霸氣外觀**！
  - 加入頂部非遮擋進化橫幅（`✨ 【青龍】進化為 ★★★ 古神獸完全體！`）＋嚴格左邊界保護（`x >= WORLD_SHIFT_X + 112px`），徹底杜絕寵物半身貼邊出界。
- [petTarget.js](src/systems/petTarget.js)：升級 **角色分工＋防聚堆＋漏怪攔截 AI** — 任何穿過中場嘅漏怪即時獲得最高攔截優先權；**冰熊貓** 專職護牆攔截最接近城牆嘅敵人；**雷獅子** 優先獵殺 Boss／高血量精英／護士；**火鳳凰與青龍** 依跑道分散站位清場。
- [PetActiveSkills.js](src/systems/PetActiveSkills.js)：冰熊貓施放寒霜震波時直接喺 **城牆防線畫出青色發光護盾光幕＋`🛡 城牆護盾` 浮字**；火鳳凰烈焰羽幕強化為搶眼嘅 **赤金多羽扇形火彈＋火星尾跡**，同主角藍色水彈徹底區分。
- [ComboFeverHud.js](src/systems/ComboFeverHud.js)：`COMBO!` 徽章再向左微調 `54px`，同右上角 4 寵卡片徹底零重疊。

---

# 🌙 無人值守連續優化模式紀錄

## Overnight Cycle 1（2026-12-08 23:25｜主題 1：對戰手感、站位自然度與打擊感）
- **實測時間**：~275 秒（Stage 2 → Stage 3 → Stage 4 全通關＋商店購買）｜**Console 報錯：0**
- **挑出 #1 問題**：3 星完全體寵物放大後仍用固定窄距離站位，會同鋼鐵巴蘭及普通喪屍身體重疊（重疊達 80%），頂路 3 星火鳳凰羽冠擦到左上 HUD，且滿血 3 星青龍偶爾卡喺圍欄後方發呆。
- **單點穩定修改（[PetCombat.js](src/systems/PetCombat.js)）**：
  1. `meleeStandPoint` 支援動態體寬參數 `(targetHalf, petHalf)`，依實際體寬拉開乾淨面對面站位距離，令爪擊弧線與火花清晰落在雙方之間。
  2. 作戰中（非回棚回血）寵物加入頂部 HUD 安全下限（3 星下移 `28px`）及圍欄前側防卡邊界，徹底防止撞 HUD 或滯留圍欄後面。

## Overnight Cycle 2（2026-12-08 23:34｜主題 2：寵物技能特效、進化回饋與養成爽快度）
- **實測時間**：~270 秒實戰（Stage 3 → 4 → 5）｜**Console 報錯：0**｜**Cycle 1 回歸：PASS**
- **挑出 #1 問題**：寵物主動技幾何形狀過於單薄（青龍吐息波似平淡綠橢圓、冰霜環過細偏淡、閃電鏈缺少外層發光輝光與命中火花）。
- **單點穩定修改（[PetActiveSkills.js](src/systems/PetActiveSkills.js)）**：
  1. `🐉 青龍吐息波` 升級為雙層弧形發光彎月氣刃（外層翠綠輝光＋內芯白青氣刃＋飛濺龍息火星）。
  2. `⚡ 雷霆連環斬` 升級為雙層電光（外層青藍發光粗電弧＋內芯金白鋸齒閃電＋逐體命中電環火花）。
  3. `❄ 寒霜震波` 升級為加粗發光雙冰環＋10 枚放射冰晶碎鑽粒子爆發。
  4. `🔥 烈焰羽幕` 升級為雙層赤金發光尖羽箭幕＋命中火球爆點。

## Overnight Cycle 3（2026-12-08 23:44｜主題 3：關卡節奏、數值平衡與視覺介面細節）
- **實測時間**：~198 秒實戰（Stage 5 → 6 → 7 通關，擊敗雙 Boss）｜**Console 報錯：0**｜**Cycle 2 技能特效回歸：PASS**
- **挑出 #1 問題**：高階霓虹關卡中，頂部狀態列缺乏深色底條對比度偏低；且 Boss 戰期間 `Boss 血條`、`FEVER!!`、`神獸進化宣告` 同飄升 `CRIT!` 數字互相重疊。
- **單點穩定修改**：
  1. [StageScene.js](src/scenes/StageScene.js)：頂部加上全寬深色半透明 HUD 狀態底條（`60px` 高＋青藍底邊線），令全場數據一目了然。
  2. [ComboFeverHud.js](src/systems/ComboFeverHud.js) & [PetCombat.js](src/systems/PetCombat.js)：劃分頂部非重疊泳道（Boss 血條固定 `y=104`、FEVER 與進化宣告自動偵測 Boss 狀態向下避讓至 `y=168 / 196`）。
  3. [damageText.js](src/ui/damageText.js)：浮動傷害與 `CRIT!` 座標夾緊於 `y >= 76`，杜絕飛入頂部 HUD 區。

## Overnight Cycle 4（2026-12-08 23:54｜主題 1：對戰手感、站位自然度與打擊感）
- **實測時間**：~190 秒（Stage 8 → Stage 9 → Stage 10 雙 Boss 通關）｜**Console 報錯：0**｜**Cycle 3 HUD 回歸：PASS**
- **挑出 #1 問題**：高階關卡大混戰受連擊時，寵物 `_paintHit` 用 `paintSolid`（`setTintFill`）把整隻 3 星古神獸塗成純紅／純白色塊，完全遮走像素線條同動作；且回棚回血中寵物外觀與作戰中幾乎一樣。
- **單點穩定修改（[PetCombat.js](src/systems/PetCombat.js)）**：
  1. `_paintHit` 改用保留像素立體細節嘅 `setTint(0xfff59d / 0xff8a80)` 閃光＋輕微後仰受擊回彈（`angle: 8° → 0°`），受擊超有感又唔再變純紅色塊。
  2. 回棚回血中（`retreatHeal`）寵物自動轉為 `alpha = 0.58` 半透明休息態，一眼分辨邊隻作戰中、邊隻回血中。

## Overnight Cycle 5（2026-12-09 00:02｜主題 2：寵物技能特效、進化回饋與養成爽快度）
- **實測時間**：~180.4 秒無盡模式實戰（352 COMBO GODLIKE!!、連破多隻 Boss）｜**Console 報錯：0**｜**Cycle 4 受擊與回血回歸：PASS**
- **挑出 #1 問題**：寵物 23 秒升滿 `★★★ 完全體` 後，HUD 卡片底部黃色經驗條永遠卡死 100%，既睇唔到主動技冷卻進度，無盡模式後期亦缺少持續養成回饋。
- **單點穩定修改（[PetActiveSkills.js](src/systems/PetActiveSkills.js) / [PetCombat.js](src/systems/PetCombat.js) / [PetDeployButton.js](src/ui/PetDeployButton.js)）**：
  1. `★★★ 完全體` 寵物卡底部進度條自動切換為 **即時技能充能條（0%→100% 即時填滿、快將開大時亮金脈動）**。
  2. 新增 3 階 **無盡超載成長（`超載 +N`）**：每釋放 3 次完全體大招即升級一次超載，每級技能傷害 `+12%` 並於卡片實時顯示 `★★★ 超載+N`。

## Overnight Cycle 6（2026-12-09 00:11｜主題 3：關卡節奏、數值平衡與視覺介面細節）
- **實測時間**：~254 秒（無盡模式 68s ＋ 全新零金幣 Stage 1 → 商店 → Stage 2 共 186s）｜**Console 報錯：0**｜**Cycle 5 技能條與超載回歸：PASS**
- **挑出 #1 問題**：新局第 1 關 0 寵單槍過關時，三選一天賦仍會抽出 `PET VAMPIRISM`、`FIELD REPAIR`、`SUB OVERDRIVE`、`ELEMENTAL AMP` 等當下完全唔生效嘅廢卡；且商店內買唔起嘅項目按鈕無變暗／價錢無標紅，唔夠直覺。
- **單點穩定修改（[roguelikePerks.js](src/data/roguelikePerks.js) / [ShopScene.js](src/scenes/ShopScene.js)）**：
  1. `rollPerkChoices` 新增裝備與寵物情境過濾（0 寵過濾純寵物天賦、單水炮過濾純副武／連攜天賦），確保新玩家每一張過關天賦卡都即拎即爽！
  2. 商店三欄全面加上「金幣不足自動標紅價錢＋按鈕變暗（`alpha: 0.48`）」即時視覺回饋。


---

### Overnight Cycle 7 — Theme 1（友方寵物與怪物的對戰手感、站位自然度與打擊感）
- **時間**：2026-12-09 00:21
- **實測環境**：`http://localhost:5173/`（全新 `RESET` 檔，從 Stage 1 實戰打到 Stage 3，實測約 317 秒，Console 0 報錯，Cycle 6 回歸驗證 PASS：Stage 1 零廢卡 Perk、商店缺錢紅字暗按鈕正常運作）。
- **本輪最影響爽感的小問題（15 歲玩家視角）**：
  - 遠程火屬砲台「鳳凰（`火・遠程穿透`）」居然跟坦克熊貓一樣衝到最左邊生怪邊界（`x ≈ 125`）去跟殭屍貼臉互毆，甚至常常衝得比熊貓還前面而被小怪咬到殘血退場；而且近戰寵物全擠在畫面最左邊堵生怪口，導致戰鬥遠離場中隨機生成的紅色爆炸油桶與雜物，少了在中場引爆油桶炸飛怪群的戰術爽感！
- **具體改動**：
  1. `src/systems/PetCombat.js`：實作「角色定位分層站位」與「鳳凰真正遠程普攻」——
     - 為 `phoenix` 加入 `_isRangedPet()` 與 `_basicReach()`（遠程普攻射程 `235px`），普攻命中時發射帶加減光暈的紅金火羽飛彈與爆裂火星（`_spawnRangedFireStreak`），後座力也改為俐落點射而非近戰衝撞。
     - `_aimPoint` 與 `_place` 在有相機視窗時區分前排與後排：近戰前排（熊貓／雷獅／青龍）守住中場防線（`minWorldX = camLeft + 185px`），讓肉搏戰自然發生在爆炸油桶與雜物周圍；遠程鳳凰則穩守後排輸出位（`minWorldX = camLeft + 310px`，與目標保持約 `155px` 安全射擊距離），不再衝進怪堆送頭！


---

### Overnight Cycle 8 — Theme 2（寵物技能特效、進化回饋與養成爽快度）
- **時間**：2026-12-09 00:30
- **實測環境**：`http://localhost:5173/`（開啟「Z」彩蛋全 4 隻神獸，從 Stage 1 實戰打到 Stage 3 Wave 4 鋼鐵巴蘭，實測約 220 秒，Console 0 報錯）。
- **Cycle 7 回歸驗證結果**：
  - 近戰神獸（`★★★` 雷獅／青龍／熊貓）成功守在中場防線（`x ≈ 21–26%`），完全不再貼最左邊牆；完全體鳳凰也穩守在後排（`x ≈ 44–50%`）並發射遠程光束。惟初期 `★ 幼` 剛走出圍欄時，因前排較慢抵達而短暫落在後排後方（已記為後續微調參考）。
- **本輪最影響爽感的小問題（15 歲玩家視角）**：
  - 4 隻神獸在 Stage 1 末段就已經進化成 `★★★ 完全體`，接下來 Stage 2、Stage 3 大多時間都在累積紫色「`超載+1` → `超載+4`」層數，但目前每次超載升級只在角色頭上飄一行普通黃字，**戰場上沒有專屬爆氣特效、腳底光環不會隨層數變強、右上角寵物卡片也沒有升級閃光回饋**，少了一種「神獸越戰越狂暴」的爽快爆發感！
- **具體改動**：
  1. `src/systems/PetActiveSkills.js`：加入 `_spawnOverdriveBurst()`，每當 `★★★` 神獸累積到新的一層 `超載 +N` 時，在角色周圍爆出雙層紫金加減光環衝擊波、上升電光柱、12 顆紫金火星與醒目傷害加成飄字（`⚡ 超載 +N! (+XX% DMG)`），同時永久強化該神獸腳底 `evoAura` 的紫金光圈亮度與描邊層次（上限 6 層防遮擋）。
  2. `src/ui/PetDeployButton.js`：為右上角神獸卡片追蹤 `lastOd` 與 `cardRoot`，每次神獸進化（`★→★★→★★★`）或超載升級（`超載+N`）瞬間觸發卡片彈性縮放跳動（`1.11×`）與紫金閃光疊層，養成回饋一眼爆爽！


---

### Overnight Cycle 9 — Theme 3（關卡節奏、數值平衡與視覺介面細節）
- **時間**：2026-12-09 00:42
- **實測環境**：`http://localhost:5173/`（開啟「Z」彩蛋全 4 隻神獸，從 Stage 1 一路打完 Stage 4 進入 Stage 4 Clear 商店，實測約 365 秒，Console 0 報錯，Cycle 8 回歸驗證 PASS：超載紫金爆環、腳底光環進階、右上角神獸卡閃爍均實測生效）。
- **本輪最影響爽感的小問題（15 歲玩家視角）**：
  - 每次切換波數（`WAVE X`）或中段 Boss（`MID-BOSS: STEEL BALAM`）出場時，畫面正中央會彈出一塊超大不透明捲軸框直接擋住場中神獸與怪群，還會和 `STEEL BALAM` 血條及旁白重疊；更慘的是 `MID-BOSS` 與 `ENDLESS BOSS` 呼叫 `_showBanner` 時誤寫了 `holdMs` 而非 `hold`，導致警告框卡在畫面中央不會自動消失！同時右側 `COMBO!` 字樣也會稍微貼近右上角寵物狀態卡。
- **具體改動**：
  1. `src/scenes/StageScene.js`：修復 `_showBanner` 同時相容 `hold` 與 `holdMs`（徹底根除 Mid-Boss / Endless Boss 橫幅卡死不消失的 Bug），並新增輕量化 `ribbon: true` 霓虹半透明頂部橫條樣式（`440×46px`，依是否有 Boss 動態排在 `y=156/148`），套用於 `WAVE X`、`MID-BOSS`、`FINAL STAND` 與 `ENDLESS BOSS`，1.5 秒自動淡出、完全不遮擋戰場與神獸！
  2. `src/systems/ComboFeverHud.js`：將 `COMBO!` 徽章與連擊文字略微左移（`GAME_WIDTH - 368 / -294`），與右上角 4 隻神獸卡片及中央橫條徹底零重疊。


---

### Overnight Cycle 10 — Theme 1（友方寵物與怪物的對戰手感、站位自然度與打擊感）
- **時間**：2026-12-09 00:57
- **實測環境**：`http://localhost:5173/`（開啟「Z」彩蛋全 4 隻神獸，從 Stage 3 一路實戰打通 Stage 3、Stage 4、Stage 5 熔岩巴蘭 Boss 到 Stage 6，實測約 414 秒，Console 0 報錯，Cycle 9 回歸驗證 PASS：波數／Mid-Boss／Final Stand 均改為半透明霓虹頂部橫條且準時自動消失，`COMBO!` 徹底清出間距）。
- **本輪最影響爽感的小問題（15 歲玩家視角）**：
  - 在剛開局或兩波之間的空檔（`ENEMIES === 0`），4 隻神獸會停在原地或擠在隨機雜物（例如加油機、油桶）旁邊發呆，沒有自動拉開漂亮的防禦陣型；而且當 Stage 3 鋼鐵巴蘭或 Stage 5 熔岩巴蘭剛從左側登場時，只要下路有一隻雜兵靠圍欄近一點，熊貓與青龍就會分心跑去打雜兵，沒有第一時間集火攔截 Boss！
- **具體改動**：
  1. `src/systems/PetCombat.js`：新增「無敵人時自動巡航至戰術四線防守陣型（`_guardPoint`）」——空檔時前排三傑（雷獅上路／熊貓中路／青龍下路，`x ≈ 245–270px`）與後排火鳳凰（上中路後排，`x ≈ 365px`）會自動拉開陣型並稍微避開腳邊雜物，面朝左邊待命迎敵，開局瞬間就呈現超帥的四神獸防線！
  2. `src/systems/petTarget.js`：強化 Boss 威脅權重（`lava-balon` / `steel-balam`），在無緊貼城牆的危急漏怪時，全體神獸（特別是雷獅、青龍、鳳凰與熊貓）會更果斷地集火壓制 Boss，減少被單隻雜兵拉走分心的情況。


---

### Overnight Cycle 11 — Theme 2（寵物技能特效、進化回饋與養成爽快度）
- **時間**：2026-12-09 01:06
- **實測環境**：`http://localhost:5173/`（開啟「Z」彩蛋全 4 隻神獸，連續打通 Stage 3、Stage 4、Stage 5 全三關 `RANK S`，實測 270 秒，Console 0 報錯，Cycle 10 回歸驗證 PASS：空檔四線戰術陣型與鋼鐵巴蘭／熔岩巴蘭 Boss 集火全面生效）。
- **本輪最影響爽感的小問題（15 歲玩家視角）**：
  - 所有神獸在第 2 波就已進化到 `★★★ 完全體`，中後期半段關卡最主要的成長與互動爽感來自「主角水砲奶寵觸發 `HYPE`（+35% 攻速）」以及「`超載 +N` 疊層」，但目前用水砲幫神獸補血時只有一顆小十字與普通小字，缺少像 `CRIT!` 那樣震撼的水花爆環、水珠飛濺與卡片藍光回饋，而且 `⚡ 超載 +N!` 飄字偏小，容易被滿屏傷害數字蓋過。
- **具體改動**：
  1. `src/systems/PetCombat.js`：`boostFromWater()` 命中友方神獸時，新增雙層水藍加減光環水花衝擊波、6 顆飛濺水珠火花、寵物歡躍彈跳動畫與醒目飄字 `💧 好爽! +HP ⚡HYPE!`，並將 `hype` / `hypeSeq` 傳給右上角 HUD。
  2. `src/ui/PetDeployButton.js`：右上角神獸卡片在 `HYPE` 加速期間加上 `💧` 增益徽章，且每次吃到主角水砲補血時觸發水藍光澤閃爍＋微彈跳（`_pulseCard(card, 0x4fc3f7)`），隊友合作手感滿點！
  3. `src/systems/PetActiveSkills.js`：將 `_spawnOverdriveBurst()` 的 `⚡ 超載 +N! (+XX% DMG)` 升級為大號加粗彈性放大的專屬世界飄字（`19px`、900ms 懸浮淡出），在滿屏激戰中也一眼超帥！


---

### Overnight Cycle 12 — Theme 3（關卡節奏、數值平衡與視覺介面細節）
- **時間**：2026-12-09 01:18
- **實測環境**：`http://localhost:5173/`（開啟「Z」彩蛋全 4 隻神獸，連續實戰通關 Stage 6、Stage 7、Stage 8、Stage 9 四大後期關卡，實測約 345 秒，Console 0 報錯，Cycle 11 回歸驗證 PASS：水砲奶寵水藍爆環、`💧` 增益標記、卡片藍光脈動與大號 `⚡ 超載 +N! (+XX%)` 飄字均正常觸發）。
- **本輪最影響爽感的小問題（15 歲玩家視角）**：
  - 後期關卡激戰時，頂部中央三個提示（`🔥 FEVER TIME!!`、`WAVE / FINAL STAND` 橫條、`★★★ 進化` 橫幅）同時觸發時會疊在同一高度互擋文字；另外旁白條（`NarrationToast`）在 Boss 登場時會直接壓在 `STEEL BALAM` 血條正上方，而在 `STAGE CLEAR` 過關畫面時巨型捲軸框「`潮退了。先換彈。`」也會壓到 3 星評級獎盃上緣！
- **具體改動**：
  1. `src/scenes/StageScene.js`：將過關旁白 `clear` 改為俐落單行 `style: 'slim', y: 92` 置於 3 星獎盃正上方（零遮擋）；且波數橫條 `_showBanner({ ribbon: true })` 動態檢查 `this.comboHud?._feverToastActive`，若有 FEVER 橫幅同時在場則自動下移一格（`+56px`）不重疊。
  2. `src/ui/NarrationToast.js`：在 `_pump()` 中自動偵測 `scene.comboHud?.bossVisible`，Boss 血條顯示時自動將旁白條下移至 `y = 148`，徹底避開 Boss 血條！
  3. `src/systems/ComboFeverHud.js` & `src/systems/PetCombat.js`：追蹤 `_feverToastActive` 生命週期，並讓進化橫幅 `evoBannerY` 動態避開正在顯示的 FEVER 與 WAVE 橫條，達成頂部中央三層街機分道、零字疊字！


---

### Overnight Cycle 13 — Theme 1（友方寵物與怪物的對戰手感、站位自然度與打擊感）
- **時間**：2026-12-09 01:29
- **實測環境**：`http://localhost:5173/`（開啟「Z」彩蛋全 4 隻神獸，通關 Stage 10 終局 `RANK S` 並進行無盡模式 139 秒高壓實戰至 `295 COMBO!`、`★★★ 超載+18`，總實測約 193 秒，Console 0 報錯）。
- **Cycle 12 回歸驗證結果**：
  - `STAGE CLEAR` 過關單行旁白與無 Boss 時的 `FEVER`／進化分道均 **PASS**；但發現 `StageScene.js` 第 1497 行判斷 Boss 在場時誤寫 `z.skin === 'steel-balam'`（物件未取 `.id`），導致無盡 Boss 與 Stage 10 `WAVE 4` 橫條壓在 Boss 血條上（本輪同步一行修正）。
- **本輪最影響爽感的小問題（15 歲玩家視角）**：
  - 在 Stage 10 與無盡模式裡，完全體青龍、雷獅跟巨型 Boss（熔岩巴蘭／鋼鐵巴蘭）近身對敲時，雖然傷害數字一直跳，但**接觸點缺乏清脆的火花炸裂與受擊微震退回饋**，大型肉搏戰跟爆炸油桶相比顯得偏靜態不夠「拳拳到肉」；另外後排鳳凰的預設站位偏高（`frac: 0.32`），翅膀偶爾會被頂部中央 Boss 血條遮住。
- **具體改動**：
  1. `src/systems/PetCombat.js`：
     - 新增 `_spawnMeleeClashSparks(actor, hits)`：近戰神獸每次普攻命中敵人／Boss 時，在雙方接觸點爆出加減光暈的屬性撞擊閃環與 6–9 顆飛濺火星（打中 Boss／菁英再加倍強化），並對受擊目標施加俐落短促的受擊微擠壓震動（`scaleX/Y` 彈跳），讓每一記龍爪、獅撲、熊掌都拳拳到肉！
     - 將鳳凰待命防禦點（`_guardPoint`）微調至 `frac: 0.40, dx: 375`，讓火鳳凰展翅時徹底避開頂部中央 Boss 血條。
  2. `src/scenes/StageScene.js`：修正 `_showBanner` 中 `bossAlive` 檢查（改讀 `this.comboHud?.bossVisible || z.skin?.id`），確保 Boss 存在時所有波數與無盡首領橫條嚴格排在 Boss 血條下方零遮擋。


---

### Overnight Cycle 14 — Theme 2（寵物技能特效、進化回饋與養成爽快度）
- **時間**：2026-12-09 01:52
- **實測環境**：`http://localhost:5173/`（開啟「Z」彩蛋全 4 隻神獸，通關 Stage 5 熔岩巴蘭並連打 2 輪無盡模式衝至 `★★★ 超載+50`，實測約 327 秒，Console 0 報錯）。
- **Cycle 13 回歸驗證結果**：
  - 近戰神獸撞擊火花／閃環／受擊微震動 **PASS**；無盡 Boss 與波數橫條嚴格排在 Boss 血條下方 **PASS**；惟完全體 `★★★` 鳳凰展翅後身高大幅增加，站位上限仍會讓頭頂火焰碰到頂部中央 Boss 血條（本輪同步把 `★★★` 鳳凰上緣安全高度下壓至避開 Boss 血條）。
- **本輪最影響爽感的小問題（15 歲玩家視角）**：
  - 在後期 `FEVER TIME` 與神獸 `超載+40` 滿屏狂轟時，主角水砲把怪物打濕（`Wet`）後，神獸普攻與主動技能觸發「水砲 × 神獸元素連攜反應」缺乏專屬大字徽章與爆裂光環（主動技能甚至沒有觸發水連攜特效），玩家很難一眼看出「剛才是我用水砲幫神獸上水、觸發了神級合體技！」
- **具體改動**：
  1. `src/systems/PetActiveSkills.js`：新增並匯出 `spawnWaterPetReactionFx()` 與 `_triggerSkillWaterReactions()`——不論是神獸主動技能還是普攻打中主角水砲淋濕（`Wet`）的怪物，都會瞬間引爆對應屬性的加減光暈衝擊環＋6 顆元素火星＋大號彈性雙語反應徽章：
     - 火鳳凰 + 水 → `🔥 蒸發! STEAM!`（橙白蒸氣爆環）
     - 冰熊貓 + 水 → `❄ 冰碎! SHATTER!`（冰晶爆環＋定身）
     - 雷獅子 + 水 → `⚡ 感電! CONDUCT!`（金青感電爆環＋連鎖電弧線）
     - 青龍 + 水 → `🐉 龍濤! TIDAL!`（翠青龍濤旋波）
  2. `src/systems/PetCombat.js`：將普攻 `_applyPetWaterSynergy` 全面接上 `spawnWaterPetReactionFx`（連獅子連鎖電弧也畫出亮眼閃電線），並同步微調完全體 `★★★` 鳳凰的 `_aimPoint`／`_place` 上緣高度（`minHudY`），確保火鳳凰巨翼 100% 避開頂部 Boss 血條！


---

### Overnight Cycle 15 — Theme 3（關卡節奏、數值平衡與視覺介面細節）
- **時間**：2026-12-09 02:17
- **實測環境**：`http://localhost:5173/`（Part A Stage 5 連打 4 場驗證 `★★★` 鳳凰與 Boss 血條避讓，Part B 全新 `RESET` 檔從 0 金幣 0 寵物實戰通關 Stage 1 → 商店 → Stage 2 → 商店 → Stage 3，總實戰高達 584 秒，Console 0 報錯）。
- **Cycle 14 回歸驗證結果**：
  - `★★★` 鳳凰高度下修後整體避開 `LAVA BALON` Boss 血條文字與數值（PASS）；水砲 `💧` 增益標記與 `超載` 爆發均順暢運作。惟水砲 L3 與 `★★★` 神獸火力極強常秒殺小怪，後續 Theme 2 輪次可再放大水連攜觸發視窗與殘留時間讓反應徽章更搶眼。
- **本輪最影響爽感的小問題（15 歲新手玩家視角）**：
  - 新手通關 Stage 1 進商店時，左欄武器沒有依價錢由平到貴排列（`Lightning 780G` 竟然排在 `Frost 550G` 上面，看起來像亂排）；而且當玩家還沒有任何寵物（`出戰寵物 0/4`）時，中欄的 `寵物最大血量 (PET HP 130G)` 依然亮起可買，新手很容易手滑浪費第一關寶貴的 130G 買了沒用的升級！
- **具體改動**：
  1. `src/scenes/ShopScene.js`：
     - 左欄武器列表依解鎖價錢嚴格升冪排序（`Water → Sling 260G → Bubble 380G → Frost 550G → Lightning 780G → Flame 1100G`），進階路線一目了然。
     - 為中欄 `PET HP` 加入「無戰寵防呆保護」：當 `ownedPets.length === 0` 時，按鈕自動變暗鎖定並提示 `⚠ 需先招募戰寵 (0/4)`，點擊亦會親切提醒不扣金幣；一旦於右欄買下第一隻戰寵，該升級立即自動點亮解鎖！


---

### Overnight Cycle 16 — Theme 1（友方寵物與怪物的對戰手感、站位自然度與打擊感）
- **時間**：2026-12-09 02:26
- **實測環境**：`http://localhost:5173/`（全新 `RESET` 檔真實漸進路線：Stage 1 無寵 → 買火鳳凰打 Stage 2 → 買冰熊貓雙寵打通 Stage 3 鋼鐵巴蘭，實戰 248 秒，Console 0 報錯，Cycle 15 回歸驗證 PASS：商店武器庫嚴格升冪排序、`PET HP` 0/4 防呆鎖定與買入火鳳凰後即時解鎖全數生效）。
- **本輪最影響爽感的小問題（15 歲玩家視角）**：
  - 當冰熊貓／青龍／雷獅在前排近身硬扛鋼鐵巴蘭與怪群、剛好引爆場中油桶或自爆怪毒霧時，巨型不透明橘色爆炸火球與綠色酸霧圖層會直接蓋在神獸身上（遮住約 70% 身軀），剛好把最爽的近戰揮擊動作與火花撞擊回饋全部蓋掉！
- **具體改動**：
  1. `src/systems/BreakablePropManager.js`：將油桶爆炸的兩層巨型煙火圖層（`zombie-exploder-blast`、`vfx-flame-aoe-explode`）景深調至同排角色下方（`depthFromY(y, -5 / -4)`）並套用適度半透明（`alpha: 0.66 / 0.76`），閃光與衝擊環改用加減光暈（`ADD`），讓爆炸依然震撼卻絕不蓋掉神獸的帥氣揮擊身影！
  2. `src/entities/Zombie.js`：自爆怪／Boss 技能爆煙（`zombie-exploder-blast`）同樣降為半透明（`alpha: 0.72`）並置於前排肉搏角色之後，大幅提升前排對戰清晰度與打擊感。


---

### Overnight Cycle 17 — Theme 2（寵物技能特效、進化回饋與養成爽快度）
- **時間**：2026-12-09 02:35
- **實測環境**：`http://localhost:5173/`（開啟「Z」彩蛋全 4 隻神獸，連續實戰通關 Stage 3、Stage 4、Stage 5 三大關卡，實測 270 秒，Console 0 報錯，Cycle 16 回歸驗證 PASS：油桶在青龍與冰熊貓身旁 `BOOM!` 爆破時，兩隻神獸身軀與揮擊動作 100% 清晰不被遮擋）。
- **本輪最影響爽感的小問題（15 歲玩家視角）**：
  - 寵物紫色技能條滿格施放主動技（`青龍吐息波`／`雷霆連環斬`／`寒霜震波`／`烈焰羽幕`）時，純文字小字容易被戰場傷害數字淹沒，且因景深用 `depthFromY` 計算，排在上方的寵物觸發 `⚡ 超載 (+36%)` 時甚至會被下方大型 `冰熊貓` 身體截斷遮住；同時進化瞬間的直條光柱偏生硬像一塊半透明黃色方塊。
- **具體改動**：
  1. `src/systems/PetActiveSkills.js`：
     - 將主動技能徽章、`⚡ 超載 +N!` 與水連攜反應徽章全部提升至前景安全層 `HUD_DEPTH - 20`，徹底杜絕被下方大型神獸或 Boss 身體遮擋截斷！
     - 施放主動技能時改彈出「暗色霓虹屬性技能膠囊條（`_spawnSkillCalloutPill`）＋腳底屬性爆環」，並遞增 `actor.skillSeq` 通知 HUD。
  2. `src/ui/PetDeployButton.js` & `src/systems/PetCombat.js`：
     - 寵物每次施放主動技，右上角對應神獸卡片同步觸發該屬性的霓虹閃爍彈跳（`_pulseCard(card, card.color)`），讓「紫條滿格 → 卡片閃光 → 場上放絕招」的回饋一氣呵成！
     - 將 `_syncEvolutionStage` 的生硬黃色方塊柱升級為加減光暈細光束＋雙層衝擊環＋12 顆金色星芒迸射，進化瞬間帥度暴升！
