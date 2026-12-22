<p align="center">
  <img src="docs/images/hero-en.webp" alt="Refract: read any paper in your language, in place" width="100%">
</p>

<p align="center">
  <a href="https://github.com/z3roll/refract/releases/latest"><img src="https://img.shields.io/github/v/release/z3roll/refract?style=flat-square&color=3a6cff&label=release" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/Chrome-116%2B-19c3f5?style=flat-square&logo=googlechrome&logoColor=white" alt="Chrome 116 or later">
  <img src="https://img.shields.io/badge/Manifest-V3-3a6cff?style=flat-square" alt="Manifest V3">
  <img src="https://img.shields.io/badge/UI-English%20·%20简体%20·%20繁體-19c3f5?style=flat-square" alt="Three interface languages">
</p>

<p align="center">
  <a href="#quick-start"><b>Quick start</b></a> ·
  <a href="#what-it-does"><b>What it does</b></a> ·
  <a href="#using-it"><b>Using it</b></a> ·
  <a href="#privacy"><b>Privacy</b></a> ·
  <a href="README.md"><b>简体中文</b></a>
</p>

<br>

Open a paper and click the icon. The translation lands exactly where the original text was, with the layout, equations, figures and citations untouched. Click again to switch back.

Select anything you don't follow and get it explained in context. Click a citation to see what that paper is about and why it's cited here. Everything you read goes into a library, labelled by venue, rank and your own tags.

<br>

## What it does

### Translation stays in place

Web papers have their paragraphs replaced directly. PDFs are analyzed and typeset again paragraph by paragraph, so columns, footnotes and captions still line up. Equations, code, citation marks and references are kept as they are. What you're looking at is translated first, and finished translations are stored locally, so reopening a paper costs nothing.

<br>

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/images/cite-en.webp" alt="Clicking a citation introduces the cited paper">
<h3>Click a citation, see why it's there</h3>
Authors, affiliations, citation count and venue rank at a glance, followed by why this paper cites it. Add it to a folder in your library and translate it later, when you want to read it.
</td>
<td width="50%" valign="top">
<img src="docs/images/explain-en.webp" alt="Selecting a sentence explains it in context">
<h3>Select a phrase, get it explained</h3>
The side panel explains what a word or sentence means in this paper. It works on both the original and the translation, and never asks the same question twice.
</td>
</tr>
</table>

<img src="docs/images/library-en.webp" alt="Knowledge graph grouped by folder, with lines for citations">

### Your reading connects itself

- **Library**: nested folders, drag to organize, saved translations open instantly.
- **Automatic labels**: CCF and CORE ranks, venue and year (`NeurIPS'17`), and whether code or a dataset is public. Click a label to filter. Click the arrow next to `Code` or `Dataset` to jump to the sentence that mentions it.
- **Knowledge base**: citations, shared references and concepts in one graph.
- **Hard to lose**: deleted papers go to a recycle bin first. Back up automatically to a cloud folder, or export one Markdown file per paper.

<table>
<tr>
<td width="46%" valign="top"><img src="docs/images/usage-en.webp" alt="Usage page with totals, a daily chart and a breakdown by model"></td>
<td width="54%" valign="middle">
<h3>Know what it costs</h3>
Tokens by day, model, purpose and paper. The numbers come from the providers themselves. Anything they don't report is estimated and marked as such.
<br><br>
<h3>Bring the model you have</h3>
Use your Claude, ChatGPT or Antigravity plan without an API key, or connect DeepSeek, OpenRouter, Ollama or any OpenAI-compatible API. Switch models from the toolbar while reading.
</td>
</tr>
</table>

<br>

## Quick start

**1. Download** the latest `refract-….zip` from [Releases](https://github.com/z3roll/refract/releases/latest), unzip it, and keep the folder somewhere it won't move.

**2. Load it in Chrome.** Open `chrome://extensions`, turn on Developer mode, click "Load unpacked" and choose the `extension` folder.

**3. Pick a model.** The settings page opens by itself:

| Source | You need | System |
| --- | --- | --- |
| **Claude Code** | A Claude plan | macOS |
| **ChatGPT** (Codex) | A ChatGPT plan | macOS |
| **Antigravity** | A Google account; check [its terms](https://antigravity.google/terms) first | macOS |
| **OpenAI-compatible API** | An endpoint and an API key | Any |

Then open a paper and click the Refract icon. [This one](https://arxiv.org/abs/2403.03507) is a good first try.

<details>
<summary><b>One more step for Claude, ChatGPT or Antigravity on your Mac (skip this if you use an API key)</b></summary>

<br>

Extensions can't run local programs, so a small connector is needed. Automatic backup uses it too. Install it once per computer.

Open Terminal, paste this line and press Return:

```bash
 curl -fsSL https://github.com/z3roll/refract/releases/latest/download/install.sh | bash
```

It works from any folder, needs no admin password and has nothing to install first. The settings page notices it by itself, then walks you through installing and signing in to the official program. You sign in on the official page; Refract never reads or stores your credentials.

It writes only to your own user folder and runs only while Chrome is using it. You can read [the install script](native-host/install.sh) first.

To uninstall:

```bash
 curl -fsSL https://github.com/z3roll/refract/releases/latest/download/install.sh | bash -s -- --uninstall
```

</details>

<details>
<summary><b>Updating</b></summary>

<br>

Replace the files in the same folder, click the reload arrow on the Refract card in `chrome://extensions`, then refresh any open papers. Your library and settings stay. Don't remove the extension first: removing it deletes the local library.

</details>

<br>

## Using it

| To | Do this |
| --- | --- |
| Translate a paper | Click the icon on a paper's web page or PDF |
| Switch between original and translation | Click the icon again, or use the toolbar switch |
| Understand a sentence | Select it |
| Check a citation | Hover for a summary, click for an introduction and the reason it's cited |
| Save a citation | Click "Add to library" and choose a folder. It's translated only when you open it and click "Translation" |
| Look up an author | Click the name for affiliation, citations, top papers and homepage |
| Change models | Click the model name in the toolbar |
| Find a paper you've read | Search the library by title, label or concept. `SIGIR 2023` and `SIGIR'23` both work |
| Open the knowledge base | Click the icon on any page that isn't a paper |

The interface comes in English, Simplified Chinese and Traditional Chinese. Papers can be translated into eight languages. A [detailed guide](docs/guide.md) is available in Chinese.

<br>

## Privacy

- **No server, no tracking.** Paper text goes only to the model you choose.
- **Your library lives on your computer.** Automatic backup writes only to the folder you pick.
- **Keys stay local.** They're stored in plain text in Chrome's extension storage, which web pages can't read, and are never included in backups or exports.
- **It works on a page only after you click.** To look up authors, citations and venues, titles, identifiers or author names are sent to OpenAlex, Semantic Scholar, Crossref, arXiv, Wikidata and ORCID.
- **It doesn't follow instructions hidden in papers.** The model can only return text. It can't read files, run commands or browse.

## Not yet

- Scanned PDFs without a text layer can't be translated.
- Text inside images, pseudocode and PDF tables stays in the original language.
- The three local sources and automatic backup are macOS only. On other systems, use an API.

## Thanks

PDF parsing by [PDF.js](https://mozilla.github.io/pdf.js/). Venue ranks compiled from the [CCF list](https://www.ccf.org.cn/), [CCFrank4dblp](https://github.com/WenyanLiu/CCFrank4dblp), [ICORE](https://portal.core.edu.au/conf-ranks/) and [ccfddl](https://ccfddl.com/). Paper data from [OpenAlex](https://openalex.org/), [Semantic Scholar](https://www.semanticscholar.org/), [Crossref](https://www.crossref.org/) and [arXiv](https://arxiv.org/). Licenses are listed in [THIRD_PARTY.md](THIRD_PARTY.md).

<sub>The paper in the screenshots is <a href="https://arxiv.org/abs/2403.03507">GaLore</a> (Zhao et al., CC BY 4.0), translated by Claude. Library and usage data are examples.</sub>
