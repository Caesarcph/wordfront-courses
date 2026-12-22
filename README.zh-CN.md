# Wordfront 课程

[English](README.md)

四门语言课，免费读、免费听：**法语、英语、西班牙语、德语**，每门从 A1 到 B1 共九十课。这些就是游戏 [Wordfront](https://wordfront.ca) 里的课程，整理成不玩游戏也能学习和复习的样子。

**[在网站上学](https://wordfront.ca/learn/from-zh/)**：可以听每一句的录音、检查答案、安排复习。也可以直接在 GitHub 上读课文。

[![网站首页：四门课四个封面，每门都能播放第一句](.github/images/home-zh.png)](https://wordfront.ca/learn/from-zh/)

| 课程 | 课数 | 在这里读 | 在网站上学 |
|---|---|---|---|
| 法语 Français | 90 课，A1 到 B1 | [courses/fr](courses/fr/README.md) | [打开](https://wordfront.ca/learn/from-zh/fr/) |
| 英语 English | 90 课，A1 到 B1 | [courses/en](courses/en/README.md) | [打开](https://wordfront.ca/learn/from-zh/en/) |
| 西班牙语 Español | 90 课，A1 到 B1 | [courses/es](courses/es/README.md) | [打开](https://wordfront.ca/learn/from-zh/es/) |
| 德语 Deutsch | 90 课，A1 到 B1 | [courses/de](courses/de/README.md) | [打开](https://wordfront.ca/learn/from-zh/de/) |

网站有五种语言，各有自己的网址：[English](https://wordfront.ca/learn/)、[中文](https://wordfront.ca/learn/from-zh/)、[Français](https://wordfront.ca/learn/from-fr/)、[Español](https://wordfront.ca/learn/from-es/)、[Deutsch](https://wordfront.ca/learn/from-de/)。

合计 360 课、约 2000 个词、3800 条录音。每一课都有英语、中文、法语、西班牙语、德语五种讲解。这里的 Markdown 文件显示英语和中文，网站上五种都有。

## 一课里有什么

- **一句关键句**：真正用得上的一句话，逐段拆开讲。
- **六到八个词**：每个都有读音、释义和例句。
- **一个语法点**：规则、句型、必要时的表格，以及容易犯的错。
- **两轮练习**：听一小段话、填空、补上缺的词，再自己说一句、写一句。第二轮把同样的内容换到新的情境里。

[![课文页：关键句逐段拆解，下面是词汇](.github/images/lesson-zh.png)](https://wordfront.ca/learn/from-zh/fr/a1/02-introduce-name)

每五课有一节复习课，把前四课的词和语法放进新句子里再练一遍。

## 怎么学

这里是简版，理由见[学习方法页](https://wordfront.ca/learn/from-zh/method)：

1. **一周学一组五课。** 四天新课，第五天复习课，第六天补漏，休息一天。一个等级六周，一门课十八周。
2. **每天二十到三十分钟。** 先做到期的复习，再学新课。每句话先听再看，并大声跟读。
3. **先答再看。** 练习故意把答案藏起来。没把握也先写出来或说出来。
4. **在第 1、3、7、14、30 天回来复习。** 在网站上把一课标记为学完，它就会按这个间隔安排复习，每次最多十道题，答对八成才算过。进度只保存在你的浏览器里，不需要账号，可以存成文件带到别的设备。

这些课是骨架，不是全部。达到 B1 通常需要几百小时的接触，所以还要多读、多听、多开口。

## 仓库里有什么

| 路径 | 内容 |
|---|---|
| [`courses/`](courses) | Markdown 课文，一课一个文件。自动生成。 |
| [`data/`](data) | JSON 课程数据，每门课每个等级一个文件。其他内容都由它生成。 |
| [`docs/`](docs) | 网站的完整副本，录音在 `docs/audio/`。自动生成。GitHub Pages 上有[镜像](https://caesarcph.github.io/wordfront-courses/)。 |
| [`docs/downloads/anki/`](docs/downloads/anki) | Anki 词表，每门课每种讲解语言一份。自动生成。 |
| [`site/`](site) | 网站的样式和脚本。 |
| [`tools/`](tools) | 构建脚本和界面文字。 |

### Anki

`docs/downloads/anki/` 里的每个文件是一门课的全部单词，约 500 张卡片，释义用一种语言（`wordfront-fr-zh-CN.tsv` 是法语单词配中文释义）。在 Anki 里选择**文件、导入**，选中文件即可。牌组名、笔记类型和标签由文件自动设置。每张卡片带有课程、等级和课次标签，例如 `wordfront fr a1 a1-07`。这些词表不带录音。想要带录音的卡片，请在[发布页](https://github.com/Caesarcph/wordfront-courses/releases/latest)下载牌组（`.apkg`）：每个词两张卡，一张听和认，一张看意思想词。以后导入新版会更新卡片，学习记录不受影响。牌组由 `node tools/anki.mjs` 根据 `data/` 生成，需要 Node 24。

### 构建

只需要 Node 20 或更高版本。

```
node tools/build.mjs
```

它会根据 `data/` 重新生成 `courses/`、`docs/` 里的页面和 Anki 词表，并写出 `dist/learn/`，也就是 wordfront.ca/learn 上的同一套页面，那里的录音用的是游戏里的文件。网站和仓库地址在 `tools/site.config.json` 里设置。分享链接时显示的图片由 `tools/share-images.mjs` 生成，需要 Chrome 或 Edge，只有改了标题或设计时才要重跑。`tools/export-from-game.mjs` 用来从游戏源码刷新 `data/` 和录音；游戏源码不公开，所以只有维护者能运行。

## 发现错误？

请[提交 issue](https://github.com/Caesarcph/wordfront-courses/issues/new)。课程由语言模型协助编写，并经过第二轮复核，但还没有母语教师通读过，所以非常欢迎纠错。这里改了，游戏里也会一起改。需要提供哪些信息见 [CONTRIBUTING.md](CONTRIBUTING.md)。

已知的不足：

- 录音是合成语音，不是真人朗读。英语是美式发音，西班牙语是拉丁美洲发音。
- 法语 A2 [第 18 课（食谱）](courses/fr/a2/18-follow-recipe.md)里有四条录音需要重录。
- 英语拼写还不统一：大部分课用美式拼写，少数用英式。
- 这里不会检查你的发音，也不会批改自由写作。
- 网站到 B1 为止。游戏里同样的课程会继续讲到 C2。

## 许可

课文、翻译和录音采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)：可以出于非商业目的复制、分享和改编，但要署名“Wordfront (wordfront.ca)”，并以同样的许可分享你的改编。`tools/`、`site/` 和 `docs/assets/` 里的代码采用 MIT 许可。详见 [LICENSE.md](LICENSE.md)，语音来源见 [CREDITS.md](CREDITS.md)。

如果你更想把这些课玩出来而不是读出来，游戏在 [wordfront.ca](https://wordfront.ca)。
