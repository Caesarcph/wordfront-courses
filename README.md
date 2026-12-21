# Wordfront Courses

[中文说明](README.zh-CN.md)

Four language courses, free to read and hear: **French, English, Spanish and German**, each from A1 to B1 in ninety lessons. These are the lessons from the game [Wordfront](https://wordfront.ca), laid out so you can study or review them without playing.

**[Study on the website](https://caesarcph.github.io/wordfront-courses/)** to hear every line, check your answers and keep a review schedule. Or read the lessons right here on GitHub.

[![The home page: four covers, one per course, each with a first sentence to play](.github/images/home-en.png)](https://caesarcph.github.io/wordfront-courses/)

| Course | Lessons | Read here | Study on the site |
|---|---|---|---|
| Français (French) | 90, A1 to B1 | [courses/fr](courses/fr/README.md) | [open](https://caesarcph.github.io/wordfront-courses/fr/) |
| English | 90, A1 to B1 | [courses/en](courses/en/README.md) | [open](https://caesarcph.github.io/wordfront-courses/en/) |
| Español (Spanish) | 90, A1 to B1 | [courses/es](courses/es/README.md) | [open](https://caesarcph.github.io/wordfront-courses/es/) |
| Deutsch (German) | 90, A1 to B1 | [courses/de](courses/de/README.md) | [open](https://caesarcph.github.io/wordfront-courses/de/) |

The site is written in five languages, each at its own address: [English](https://caesarcph.github.io/wordfront-courses/), [中文](https://caesarcph.github.io/wordfront-courses/from-zh/), [Français](https://caesarcph.github.io/wordfront-courses/from-fr/), [Español](https://caesarcph.github.io/wordfront-courses/from-es/), [Deutsch](https://caesarcph.github.io/wordfront-courses/from-de/).

In total: 360 lessons, about 2,000 words and 3,800 recordings. Every lesson is explained in English, Chinese, French, Spanish and German. The Markdown files here show English and Chinese; the website shows all five.

## What is in a lesson

- **One key sentence** you will actually say, taken apart piece by piece.
- **Six to eight words**, each with its pronunciation, its meaning and an example.
- **One point of grammar**: the rule, the pattern, a table where it helps, and the mistake to avoid.
- **Two rounds of practice**: listen to a short passage, fill a gap, find a missing word, then say and write a line of your own. The second round moves the same language into a new situation.

[![A lesson page: the key sentence taken apart, then the words](.github/images/lesson-en.png)](https://caesarcph.github.io/wordfront-courses/fr/a1/02-introduce-name.html)

Every fifth lesson is a review. It brings back the words and grammar of the four before it in new sentences.

## How to study

The short version, with the reasons on the [method page](https://caesarcph.github.io/wordfront-courses/method.html):

1. **One group of five lessons a week.** Four days of new lessons, a fifth day for the review lesson, a sixth to catch up, one day off. That is six weeks a level and eighteen weeks a course.
2. **Twenty to thirty minutes a day.** Do the reviews that are due first, then the new lesson. Play each line before you read it and repeat it aloud.
3. **Answer before you look.** The practice hides its answers on purpose. Type or say an answer even when you are unsure.
4. **Come back after 1, 3, 7, 14 and 30 days.** The website schedules these returns when you mark a lesson as done. Progress stays in your browser; there is no account.

These lessons are a spine, not a whole education. Reaching B1 usually takes several hundred hours with the language, so read, listen and talk to people alongside them.

## What is in this repository

| Path | What it holds |
|---|---|
| [`courses/`](courses) | The lessons as Markdown, one file per lesson. Generated. |
| [`data/`](data) | The lessons as JSON, one file per course and level. This is the source everything else is built from. |
| [`docs/`](docs) | The website, served by GitHub Pages. Generated. Recordings are in `docs/audio/`. |
| [`docs/downloads/anki/`](docs/downloads/anki) | Word lists for Anki, one per course and explanation language. Generated. |
| [`site/`](site) | The website's stylesheet and script. |
| [`tools/`](tools) | The build script and the interface text. |

### Anki

Each file in `docs/downloads/anki/` holds every word of one course, about 500 cards, with the meaning in one language (`wordfront-fr-en.tsv` is French words with English meanings). In Anki choose **File, Import** and pick the file. The deck name, the note type and the tags are set by the file. Each card is tagged with its course, its level and its lesson, for example `wordfront fr a1 a1-07`. The cards carry no audio.

### Building

You need Node 20 or later and nothing else.

```
node tools/build.mjs
```

This rebuilds `courses/`, the pages in `docs/` and the Anki lists from `data/`. Set the site and repository addresses in `tools/site.config.json`. The pictures that shared links show are drawn by `tools/share-images.mjs`, which needs Chrome or Edge; run it only when a title or the design changes. `tools/export-from-game.mjs` refreshes `data/` and the recordings from the game's source, which is private, so only the maintainers can run it.

## Found a mistake?

Please [open an issue](https://github.com/Caesarcph/wordfront-courses/issues/new). The lessons were written with the help of language models and went through a second review pass, but no native-speaking teacher has read them yet, so corrections are welcome and wanted. A fix here is also made in the game. See [CONTRIBUTING.md](CONTRIBUTING.md) for what to include.

Known limits:

- The recordings are synthetic voices, not human speakers. English has an American voice and Spanish a Latin American one.
- Four French A2 recordings in [lesson 18, the recipe lesson](courses/fr/a2/18-follow-recipe.md), are due to be re-recorded.
- English spelling is not yet consistent: most lessons use American spelling, a few use British.
- Nothing here checks your pronunciation or marks free writing.
- The site stops at B1. In the game the same courses go on to C2.

## Licence

The lessons, their translations and the recordings are under [Creative Commons Attribution-NonCommercial-ShareAlike 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). You may copy, share and adapt them for any non-commercial purpose if you credit "Wordfront (wordfront.ca)" and share what you make under the same licence. The code in `tools/`, `site/` and `docs/assets/` is under the MIT licence. Details are in [LICENSE.md](LICENSE.md), and the voices are credited in [CREDITS.md](CREDITS.md).

If you would rather play these lessons than read them, the game is at [wordfront.ca](https://wordfront.ca).
