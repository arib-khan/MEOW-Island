# Third-party notices

Meow Island itself is licensed under the PolyForm Noncommercial License 1.0.0 (see `LICENSE`). The items below are third-party
material that keeps its own licence. Using Meow Island does not change those licences, and the non-commercial restriction in
`LICENSE` does not apply to them.

## Adult-domain blocklist (`plugins/assets/adult_seed.txt`)

The bundled seed list of adult domains is derived from the "porn-only" hosts list of the **StevenBlack/hosts** project
(https://github.com/StevenBlack/hosts), which is released under the MIT License:

```
The MIT License (MIT)

Copyright © 2026 Steven Black

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the “Software”), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
of the Software, and to permit persons to whom the Software is furnished to do
so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

The in-app "Update blocklist" button downloads the same list directly from its source; that download is governed by the source's own licence.

## npm / Expo / React Native dependencies

All packages installed through `npm install` (React, React Native, Expo and their dependencies) remain under their own licences
(mostly MIT). See each package's `LICENSE` file inside `node_modules`.

Added with the UI redesign:

- **lucide-react-native** (icons), ISC licence. Icon artwork is from the Lucide project (https://lucide.dev), also ISC, with parts derived from Feather (MIT).
- **react-native-svg** (vector drawing for the progress ring and cat mascot), MIT licence.

## Meow Coach (on-device chat)

* **MediaPipe Tasks GenAI** (`com.google.mediapipe:tasks-genai`): Apache License 2.0, Copyright Google LLC.
* **Gemma 3 1B Instruct** (not bundled; each user downloads it separately): provided by Google under the [Gemma Terms of Use](https://ai.google.dev/gemma/terms) and the Gemma Prohibited Use Policy. Anyone who downloads the model accepts those terms. Gemma is a trademark of Google LLC.
