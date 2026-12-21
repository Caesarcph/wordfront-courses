# Credits

## Lessons

The lesson plans, sentences, word lists, grammar notes, translations and exercises were written for the game [Wordfront](https://wordfront.ca). They were drafted with the help of large language models and then went through a second review pass, also by a language model, with automatic checks on every lesson. No native-speaking teacher has read them yet.

## Voices

Every recording is synthetic speech. No human speaker was recorded for this project. The lines spoken are the project's own text.

| Course | Model | Voice | Model licence |
|---|---|---|---|
| French | [hexgrad/Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) v1.0 | `ff_siwis` | Apache-2.0 |
| English | [hexgrad/Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) v1.0 | `af_heart` (American) | Apache-2.0 |
| Spanish | [hexgrad/Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) v1.0 | `ef_dora` (Latin American phonemes) | Apache-2.0 |
| German | [Thorsten-Voice/Kokoro](https://huggingface.co/Thorsten-Voice/Kokoro) | `thorsten-epoch5` | Apache-2.0 |

Text was turned into phonemes with Misaki and [eSpeak NG](https://github.com/espeak-ng/espeak-ng). `data/voices.json` records the model and voice for each course.

The Kokoro model card lists among its training data the Koniwa `tnc` data (CC BY 3.0) and *The SIWIS French Speech Synthesis Database* by Junichi Yamagishi, Pierre-Edouard Honnet, Philip Garner and Alexandros Lazaridis, University of Edinburgh, 2017 (CC BY 4.0, https://doi.org/10.7488/ds/1705). The German voice was fine-tuned by Thorsten Müller on his own [Thorsten-Voice](https://www.thorsten-voice.de/) dataset, which he released as CC0. None of those original recordings are distributed here.

## Study method

The review intervals follow the research on spaced and test-based practice, in particular:

- Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., and Rohrer, D. (2006). Distributed practice in verbal recall tasks: A review and quantitative synthesis. *Psychological Bulletin*, 132(3), 354–380.
- Roediger, H. L., and Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests improves long-term retention. *Psychological Science*, 17(3), 249–255.

The level names A1, A2 and B1 refer to the Common European Framework of Reference for Languages. These courses are not certified against it.
