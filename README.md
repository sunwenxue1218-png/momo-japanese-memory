# 一一の日语小厨房

面向初一、日语零基础学习者的离线学习软件。内容来自项目根目录的 PDF《2026-27第25回単語王（上期第二回）初一零基礎 範囲表１課～２課①》。

## 直接开始

双击 [dist/index.html](dist/index.html) 即可打开构建后的单文件版本。应用不要求注册或联网，学习进度只保存在当前浏览器的 `localStorage`。

也可以在开发模式下运行：

```powershell
npm.cmd install
npm.cmd run dev
```

## 学习内容

- 70 个词条：身份、国家、职业、问候、爱好、地点、交通、生活用品、食物、数字和日期。
- 10 个短句：覆盖 PDF 第 3 页的“看中文写日语”句子练习。
- 默认按 PDF 原表顺序连续学习：看一张“关键词 + 声音 + 联想钩子”记忆卡，马上回答同一个词，首次答对就继续下一个。
- 不设固定分组、每日数量、倒计时或断签；有时间可以一直学。
- 也可以自由选择“我是谁、初次见面、爱好、地点、物品、数字、日期”等主题，主题之间没有锁。
- 错词可以继续前进，但不会记为已学会，会在后续复习中再次出现。
- 单独的“短句学习”完整覆盖 PDF 第 3 页 10 个句子：逐句看中文、日语、假名、听整句，再做句子理解和“看中文写日语”。
- 另有随机中译日专项，可随时加练词句默写。
- 独立的中译日练习，每次 4 个词条和 2 个短句。

PDF 原表词条 52 印作“ニ”，根据数字顺序、读音“に”和释义“二”，数据中规范为“二”，序号保持不变。

## 答案判定

中译日练习接受以下等价写法：

- 忽略空格、全角/半角标点和句末标点。
- PDF 中的 `（お）` 可写也可省略。
- 数字接受汉字及表中假名读法，例如“四”可以写 `四`、`し` 或 `よん`。
- `……さん` 和 `……人` 可以只写 `さん`、`人`。

答错时会保留输入并显示读音提示，不会扣分或结束练习。

## 发音

70 个词条和 10 个短句均内置日语女声音频，不再依赖 Windows 是否安装日语语音。点击“听发音”“听日语女声”或词条旁的“听”即可播放。

## 进度与隐私

- 不收集姓名、录音、位置或学习记录。
- 进度只存在本机浏览器中。
- 首页“清空本机进度”可重置全部记录，操作前会再次确认。

## 开发与验证

```powershell
npm.cmd test -- --run
npm.cmd run build
npm.cmd run preview
```

构建使用 `vite-plugin-singlefile` 将脚本和样式内联到 `dist/index.html`，因此构建结果可以直接从 `file://` 打开。

## 外部依赖与参考

- [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs)，MIT License：间隔复习调度。
- [edge-tts](https://github.com/rany2/edge-tts)，LGPLv3：构建期预生成日语女声音频；运行时不依赖该工具。
- [Vite](https://github.com/vitejs/vite)，MIT License：开发服务器和构建。
- [vite-plugin-singlefile](https://github.com/richardtallent/vite-plugin-singlefile)，MIT License：单文件离线构建。
- [Duolingo Japanese](https://www.duolingo.com/course/ja/en/Learn-Japanese)：短时任务和游戏化学习参考。
- [Bunpo](https://bunpo.app/)：词汇、语法和会话分项练习参考。
- [Renshuu](https://www.renshuu.org/)：多题型交替和自适应练习参考。
- [KanaTest](https://github.com/MussabPro/KanaTest)：零依赖离线网页形态参考；仓库未声明许可证，未复制其代码。
- [YakiQuiz-Mobile](https://github.com/Rensama808/YakiQuiz-Mobile)：FSRS 回合式练习形态参考；许可证为 `NOASSERTION`，未复制其代码。
- [Roediger & Karpicke, 2006, PMID 16507066](https://pubmed.ncbi.nlm.nih.gov/16507066/)：提取练习提高长期记忆。
- [Soderstrom et al., 2016, PMID 26674128](https://pubmed.ncbi.nlm.nih.gov/26674128/)：提取与间隔结合对学习的重要性。
- [Miyatsu & McDaniel, 2019, PMID 31077068](https://pubmed.ncbi.nlm.nih.gov/31077068/)：关键词联想与提取练习组合。
- [Qu et al., 2024, PMID 38317910](https://pubmed.ncbi.nlm.nih.gov/38317910/)：关键词联想提高二语词汇提取表现。
- [Dunlosky et al., 2013, PMID 26173288](https://pubmed.ncbi.nlm.nih.gov/26173288/)：高效学习方法综述。
