# Credits

StudyFlow uses these open-source libraries. Thank you to their authors. They are loaded from jsDelivr at pinned versions, and only when a feature needs them.

| Library | Version | License | Used for | Source |
|---|---|---|---|---|
| pdf-lib | 1.17.1 | MIT | Merge, extract and delete PDF pages ("PDF tools" in the Files library) | https://github.com/Hopding/pdf-lib |
| Mind Elixir | 6.0.3 | MIT | Mind maps (horizontal left/right layout and editing). Bundled in the repo as sf-me.js. The radial layout is StudyFlow's own code | https://github.com/SSShooter/mind-elixir-core |
| driver.js | 1.14.0 | MIT | The guided tour for new users (bundled in the repo as sf-driver.js) | https://github.com/kamranahmedse/driver.js |
| canvas-confetti | 1.9.4 | ISC | Confetti when a task is completed | https://github.com/catdad/canvas-confetti |
| Comlink | 4.4.2 | Apache-2.0 | Runs the PDF tools in a background Web Worker so the page stays responsive | https://github.com/GoogleChromeLabs/comlink |
| @supabase/supabase-js | 2.119.2 | MIT | Optional sign-in (email/password, Google) and cloud backup | https://github.com/supabase/supabase-js |
| Transformers.js (@huggingface/transformers) | 4.3.2 | Apache-2.0 | Runs speech-to-text in the browser, nothing is uploaded | https://github.com/huggingface/transformers.js |
| Whisper (OpenAI), ONNX weights from onnx-community/whisper-small and whisper-base | n/a | Code MIT, model weights Apache-2.0 | Speech-to-text model (Arabic, English, Chinese). Downloaded once from huggingface.co and cached by the browser | https://github.com/openai/whisper |

Earlier features also rely on MiniSearch (MIT) for search and PDF.js (Apache-2.0) for reading PDFs.

The same list is shown inside the app under Settings, "الشكر والمصادر المفتوحة".
