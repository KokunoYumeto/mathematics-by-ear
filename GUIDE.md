# How the reader works

[Try the reader](https://kokunoyumeto.github.io/mathematics-by-ear/) · [Example source files](samples/) · [Adding a reading](CONTRIBUTING.md) · [Credits and versions](SOURCES.md)

## Reading with a phone alone

Open the page while online, wait for **Saved offline**, then bookmark it or add it to your home screen. Open the installed copy online once too. Select a local English voice and tap **Listen**. Download a speech voice through the device settings if needed. Keep the book on the device. Before a trip, turn on airplane mode, reopen the reader, and try a real passage from the book.

**Open a file** accepts a local, unencrypted EPUB, HTML, XHTML, MathML, UTF-8 text or a prepared speech script. The reader opens one section at a time. **Back**, **Replay** and **Next** move by phrase. At a section boundary, choose the next section. **Detailed notation** gives more of the printed structure. **What the voice will say** lets you jump to a phrase. **Aa** enlarges the passage. Wide formulas scroll horizontally.

The reader saves its own software, English speech rules and six excerpts in browser storage. **Save six passages offline** also stores a self-contained recording player, about 6.2 MB, with both narration modes. The separate comparison page, MP3 links and read-along EPUB are optional downloads. Browser storage can be evicted. If a browser allows opening standalone HTML, the **Save standalone HTML** link gives another way to keep the reader and English rules.

The reader keeps an imported file in memory. It does not transmit the book to a server, load its scripts or fetch its referenced images. It does not save personal books or reading positions between visits. Reopen the local file on your next visit. The voice list accepts only services the browser marks as [local](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService). The operating system controls which voices are exposed and how they behave. An empty list disables device narration. The saved recordings still work.

## What is reusable across books?

1. **The text and formula.** Keep the book in reflowable XHTML with [presentation MathML](https://www.w3.org/TR/mathml-core/). Give paragraphs stable identifiers. The browser importer reads the EPUB spine, then builds a reading view from text and a subset of MathML. It leaves the original book intact.
2. **The mathematical reading.** For an unfamiliar book, [Speech Rule Engine](https://github.com/Speech-Rule-Engine/speech-rule-engine) works locally on the current passage. Raised marks without a known meaning are spoken neutrally. For a prepared passage, the converter uses [MathCAT](https://daisy.github.io/MathCAT/callers.html) and decisions tied to the source. It produces a short reading and a detailed one. A voice can read either.
3. **The voice.** The phone speaks these words on demand. A separately generated recording is useful for a consistent performance or for readers without a suitable installed voice. The recorded Cantor excerpt uses [EPUB 3.3 Media Overlays](https://www.w3.org/TR/epub-33/#sec-media-overlays) to link seven English paragraphs to one MP3. Use a reading app supporting overlays for synchronized playback. Opening the same EPUB in the browser reader extracts its text for device speech.

A new book can use the general rules immediately if its markup is suitable. The extra editorial work concerns places where the notation needs context. A passage in the six source volumes gets its prepared reading only if the file digest, chapter path and paragraph identifier match. Other editions fall back to general rules. The reader can also open a prepared JSON script directly. The original source and evidence remain available separately.

The JSON format is specific to this project. The [MathML 4 working draft](https://www.w3.org/TR/mathml4/) describes mathematical intent. The converter uses intent in temporary MathCAT input and flags existing intent for separate interpretation. The browser uses a separate speech copy for Speech Rule Engine and does not interpret arbitrary intent annotations. The [EPUB text-to-speech note](https://www.w3.org/TR/epub-tts-10/) describes pronunciation hints. Reader support varies. For a native app, [Readium’s Android speech interface](https://readium.org/kotlin-toolkit/latest/guides/tts/) is one possible integration point.

## Build the web reader

Run these commands from the repository root with Python 3.13. The browser libraries, English maps, icons and example recordings are included. No model or package download is needed for this step.

```sh
python -B web/build.py
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [the local reader](http://127.0.0.1:8000/). Use HTTPS for a hosted copy so its service worker can save the app. The build assembles the three HTML readers and the synchronized EPUB, then derives a cache version from the core assets. The HTML templates and editable EPUB contents are under [web](web/). The recordings are under [docs/audio](docs/audio/).

To exercise offline reload, local files, simulated voices, the optional recording download and the two recorded players in headless Chromium, use Node.js and Playwright.

```sh
npm install --no-save playwright-core@1.57.0
npx playwright-core install chromium --only-shell
node web/test-reader.cjs
```

## Prepare a reading with MathCAT

These optional steps were tested with 64-bit Windows, Python 3.13 and lxml 6.1.1. Download the two MathCAT 0.7.7 archives listed in [the asset manifest](tool/assets.json). Check their SHA-256 digests. Extract them so that the same directory contains `libmathcat_py.pyd` and the `Rules` folder. In PowerShell, with that directory named `mc`, run the following.

```powershell
python -m pip install lxml==6.1.1
$env:MATHCAT_HOME = (Resolve-Path -LiteralPath 'mc').Path
python -B tool/test_reader.py
python -B experiments/check_roles.py
python -B tool/read_math.py samples/cantor.xhtml --roles samples/cantor.roles.json --out script.json
```

Open `script.json` in the reader or inspect it alongside the [English passage](samples/cantor.xhtml) and [original-language passage](samples/cantor.de.xhtml). Without the decisions file, the same raised mark stays a superscript. Use a fresh output filename for each run.

For a full EPUB, use `--list` to see its reading order. Here is the corresponding passage in the exact Cantor volume identified in [the catalogue](samples/catalog.json). Substitute the actual filename for `book.epub`.

```sh
python -B tool/read_math.py book.epub --list
python -B tool/read_math.py book.epub --part en-C84 --id en-C84-p57 --roles tool/en-C84.roles.json --out cantor.json
```

For another book, select its own chapter, omit `--roles` and omit `--id` to process the whole chapter. The output preserves each formula, its occurrence key, alternative readings, evidence and flags. Exit status 2 means the script contains stops. Inspect the affected passages before narration. For example, a figure may need a separate description. A stale role decision causes an error. See [the worked examples](CONTRIBUTING.md).

## Make a recording locally

Use a separate Python 3.12 environment. Install FFmpeg with MP3 encoding on the command path. Download the Kokoro files in [the asset manifest](tool/assets.json) and verify their digests. Store the model as `voices/q8.onnx` and the voice bank as `voices/voices-v1.0.bin`. The two files total about 121 MB. The phone reader needs neither.

```sh
python -m pip install kokoro-onnx==0.7.0 onnxruntime==1.32.0 numpy==2.5.5
python -B tool/narrate_local.py --model voices --list-voices
python -B tool/narrate_local.py script.json --model voices --voice af_heart --out recording
python -B tool/narrate_local.py script.json --model voices --voice bm_george --mode detail --out detailed
```

Each output directory receives `listening.mp3` and `timing.json`. The test voice bank exposed 28 English choices. The two Frobenius recordings demonstrate two of them. These voices are independent of the phone’s voice list. Check pronunciation, formula boundaries and letter names whenever changing voices. The recorder refuses blocked passages and flags other than unresolved raised marks. Use [the six scripts](tool/selections.json) in place of `script.json` for the two complete listening tracks.

## Limits of the pilot

- The [converter scan](tool/scan.json) covers 392 blocks in seven sections with 3,696 MathML formulas. It left 438 formulas with neutral readings and stopped in 18 blocks, including 15 unsupported formula occurrences, six HTML superscripts and one image. Several stops can occur in one block. There are additional flags for inspection. These counts measure coverage of the converter and say nothing about listener comprehension.
- In a [small classification experiment](experiments/decisions.json), a local model matched 12 of 14 reference decisions. A label mistaken for an index illustrates why an inferred reading needs to be tied to the author's context. No classifier runs on the phone.
- The web test uses a 375 × 812 viewport and simulated speech services. It checks which words and settings the browser sends to a voice. Real phones, background playback, screen readers and assistive navigation need device testing.
- Use small, trusted, UTF-8 files. The browser limits inputs to 64 MB and individual EPUB entries to 12 MB, with further limits on complexity. It presents a simplified reading view. It cannot reliably speak diagrams, tables, scanned formulas, raw TeX, PDFs or protected books. Reference links, footnotes, elaborate typography and book navigation may require the source reader. The automatic math rules are English. Multilingual and Braille outputs in the experiments are limited examples.
