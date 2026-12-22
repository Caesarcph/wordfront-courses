# Reporting a mistake

Corrections are the most useful thing you can send. A wrong translation, an unnatural sentence, a grammar rule that is stated badly, a recording that mispronounces a word: all of these are worth an issue.

[Open an issue](https://github.com/Caesarcph/wordfront-courses/issues/new) and include:

1. **Which lesson.** The course, level and lesson number, or a link to the page.
2. **What is wrong.** Quote the line as it is now.
3. **What it should be,** and why if it is not obvious. If you are a native speaker or a teacher of the language, say so; it helps us weigh the report.

For a recording, say what you hear and what you expected.

## Why pull requests to the lessons are not merged directly

`courses/`, `docs/` and the Anki lists are generated from `data/`, and `data/` is exported from the game. A change made only here would be overwritten at the next export. So a correction is first made in the game's source, then exported, and the recording is made again if the line changed. You are welcome to open a pull request against a file in `data/` to show exactly what you mean; it will be applied by hand and you will be credited in the commit.

Changes to the website itself (`site/`, `tools/build.mjs`, `tools/strings.mjs`) can be merged as normal pull requests. Run `node tools/build.mjs` before you commit so the generated pages match. These files also run at wordfront.ca, beside the game's sign-in, so every line is read before it is merged and pages may carry no other script than `site/site.js`.

By contributing you agree that your contribution is released under the licences in [LICENSE.md](LICENSE.md), and that Wordfront may also use it in the game.
