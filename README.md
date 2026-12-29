# Mathematics by ear

**[Open the phone reader](https://kokunoyumeto.github.io/mathematics-by-ear/)** · [Listen to six passages](https://kokunoyumeto.github.io/mathematics-by-ear/player.html) · [Compare three readings](https://kokunoyumeto.github.io/mathematics-by-ear/comparison.html) · [Download Cantor’s read-along EPUB](https://kokunoyumeto.github.io/mathematics-by-ear/Cantor-listen.epub)

Follow the ideas in a mathematical text without keeping your eyes on a screen. When a symbol matters, replay the phrase, hear more of the notation, or look at the typeset formula. This is an experimental reader. You can try it on a phone without an account, a desktop or a paid speech service.

## Try it on your phone

<a href="https://kokunoyumeto.github.io/mathematics-by-ear/"><img align="right" width="172" height="172" src="phone-reader.png" alt="Scan to open Mathematics by ear on your phone"></a>

Scan the QR code or [open the reader](https://kokunoyumeto.github.io/mathematics-by-ear/). If the voice menu lists a local English voice, select it and tap **Listen**. The reader runs in your browser. You don’t need a separate EPUB app, MathCAT or a paid service.

If the QR code opened in another app’s preview, open the link in your phone’s browser. If there’s no English voice, try the [phone setup guide](https://kokunoyumeto.github.io/mathematics-by-ear/#phone-setup).

- **iPhone** · Open in [Safari](https://apps.apple.com/app/safari/id1146562112). Under **Settings → Accessibility → [Read & Speak](https://support.apple.com/en-us/guide/iphone/iph96b214f0/ios) → Voices**, choose an English voice. Some versions call this [Spoken Content](https://support.apple.com/en-us/111798).
- **Android** · Open in [Chrome](https://play.google.com/store/apps/details?id=com.android.chrome). Search Settings for [Text-to-speech output](https://support.google.com/accessibility/android/answer/6006983?hl=en) and choose **Install voice data** for English. If you need a speech engine, [Speech Recognition & Synthesis from Google](https://play.google.com/store/apps/details?id=com.google.android.tts) is one option.

Return to the reader and tap **Refresh voice list** under **Phone setup**. Browsers can expose different voices. You can always [play the six recordings](https://kokunoyumeto.github.io/mathematics-by-ear/player.html) without a speech engine.

### Read offline

1. Wait for **Saved offline**. Bookmark the page or add it to your home screen. If you launch it as a separate app, open that copy once online as well.
2. Try **An indexed variable** by Georg Cantor. Switch on **Detailed notation** to hear how the index is printed.
3. Save an unencrypted EPUB or HTML file on your phone. Tap **Open a file** and choose a section. Test it in airplane mode before going offline for an extended period.

The reader saves its software, English speech rules and six excerpts in the browser. Files you open stay on your device. Reopen the book when you return. The browser may clear its cache. Lock-screen playback, local voice availability and support for downloaded HTML vary by device. Keep a [standalone copy of the reader](https://raw.githubusercontent.com/KokunoYumeto/mathematics-by-ear/main/docs/index.html) where your browser supports local HTML.

## What happens to a formula?

The same superscript can be an index, a derivative order or an exponent. In the 1878 passage, Cantor introduces auxiliary variables and gives each a range. That is why the listener hears **“f with index nu.”** In the Tenth Supplement, Dedekind has just discussed roots and a positive rational exponent. The listener hears **“alpha to the power of r.”** These are editorial readings based on the authors’ words. Their exact historical pronunciation is unknown.

- **An ordinary book** goes through the browser’s local copy of Speech Rule Engine. Unknown raised marks are read as superscripts. The app displays native MathML and reflows text for a narrow screen. Figures, tables, unusual notation, footnotes and page layout can require the source edition. Raw TeX, scans, protected EPUBs and PDF are outside the reader’s scope.
- **A prepared passage** carries words for the notation. The desktop converter uses MathCAT and can save the result as a small JSON script, which the phone can open directly. A reader can choose a different voice without preparing the book again. The six built-in examples also match their exact source volumes.
- **A recording** gives consistent pronunciation. The two recorded modes have 19 aligned replay points. The separate Cantor EPUB synchronizes seven English paragraphs with audio and links each one to the German.

## Hear the difference

| Example | Listen |
| --- | --- |
| The same Frobenius paragraph in two Kokoro voices | [Heart](https://kokunoyumeto.github.io/mathematics-by-ear/audio/Frobenius-af_heart.mp3) · [George](https://kokunoyumeto.github.io/mathematics-by-ear/audio/Frobenius-bm_george.mp3) |
| One Cantor symbol under three reading conventions | [Literal superscript](https://kokunoyumeto.github.io/mathematics-by-ear/audio/index-claude.mp3) · [Default MathCAT](https://kokunoyumeto.github.io/mathematics-by-ear/audio/index-mathcat.mp3) · [In context](https://kokunoyumeto.github.io/mathematics-by-ear/audio/index-guided.mp3) |
| Six historical excerpts | [Listening, 2:36](https://kokunoyumeto.github.io/mathematics-by-ear/audio/listen.mp3) · [Detailed, 2:49](https://kokunoyumeto.github.io/mathematics-by-ear/audio/detail.mp3) |
| Cantor’s diagonal argument for sequences | [English narration, 3:52](https://kokunoyumeto.github.io/mathematics-by-ear/audio/Cantor-diagonal.mp3) |

The phone reader uses device speech. For a phone without a local voice, choose **Save six passages offline** on the reader page while connected. This optional 6.2 MB download keeps both recorded readings in the browser. The other audio links are separate downloads. The four-language comparison includes English, German, French and Spanish examples. The automatic reader’s math rules are English.

## Build or extend the reader

[Converter guide and limitations](GUIDE.md) · [How to add an author’s notation](CONTRIBUTING.md) · [Machine-readable catalogue](samples/catalog.json) · [Source texts and credits](SOURCES.md) · [Complete repository ZIP](https://github.com/KokunoYumeto/mathematics-by-ear/archive/refs/heads/main.zip)

The public examples use AI-transcribed texts by Georg Cantor, Richard Dedekind, Georg Frobenius, Ernst Eduard Kummer, Felix Klein and Robert Fricke, and English AI translations. The project dedicates its own contributions to [CC0 1.0](LICENSE). Third-party software, the embedded font and voice materials retain their own [terms and credits](SOURCES.md).

Generated under the coordination of Floris Alderliefste.
