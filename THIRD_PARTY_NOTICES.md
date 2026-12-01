# Audio attribution and provenance

Japanese speech is **synthetic**, generated with Open JTalk using HTS voice tohoku-f01-neutral.

HTS voice tohoku-f01 © 2015 Intelligent Communication Network (Ito-Nose) Laboratory, Tohoku University.

- Upstream: https://github.com/icn-lab/htsvoice-tohoku-f01
- Pinned voice revision: `8e3306021db135c265f5eda5f062dc489707ddf8`
- Voice copyright notice: https://github.com/icn-lab/htsvoice-tohoku-f01/blob/8e3306021db135c265f5eda5f062dc489707ddf8/COPYRIGHT.txt
- License: Creative Commons Attribution 4.0 International, https://creativecommons.org/licenses/by/4.0/
- Modifications: original authored Japanese learning text was synthesized at speech rate 0.95 and converted to mono 24 kHz, 64 kbit/s MP3. The voice model itself is unmodified.
- Open JTalk: https://open-jtalk.sourceforge.net/ . The engine and dictionary run in the build environment and are not bundled in the Android application.
- Build manifest records each clip's text, SHA-256, duration and pinned voice revision.

No endorsement by Tohoku University, its researchers or the voice contributors is implied. Include this notice and the CC BY link when redistributing the generated audio. The audio and content are not covered by the code's MIT license; see CONTENT-LICENSE.md.

The course's dialogues, translations, quizzes and explanations are original project materials. Irodori and Marugoto are linked as methodological references only. Their copyrighted audio and textbook pages are not redistributed.

Android SDK/Gradle and Playwright are build/test tools; see their upstream licenses. The distributed app uses the platform Android WebView and MediaRecorder APIs without bundled third-party JavaScript libraries.
