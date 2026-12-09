# profile

Muhtarur Rijal's profile website. Plain HTML, CSS, and JavaScript — no build step and no libraries.

| File | Contents |
| --- | --- |
| `index.html` | all text, skills list, timeline (`data-dari`, `data-sampai`), contact |
| `gaya.css` | styling, colors at the top of the file |
| `kurage/` | the Kurage page: guide, download button, its own `kurage.css` |
| `js/senja.js` | the dusk photo turning to night, village lights |
| `js/lampu.js` | light positions, in pixels of `img/senja.jpg` |
| `js/dapur.js` | the Kafka kitchen: tickets on the rail, boxes, breaks |
| `js/wayang.js` | the cook, barista and cashier: puppet meshes drawn with WebGL, faces drawn in code |
| `img/dapur/wayang.webp` | puppet parts; their positions are in `BAGIAN` in `js/wayang.js` |
| `js/balon.js` | contact balloons, skill logos lighting up |
| `js/pita.js` | the excise-stamp conveyor belt |
| `js/jejak.js` | the timeline rendered as a trace |
| `js/utama.js` | the Kurage pill |
| `js/bahasa.js` | EN/ID switch: the Indonesian text sits next to the English in `data-id` (content) and `data-id-<attribute>` attributes; text written by scripts uses `bahasa.t('English', 'Indonesia')` |

The Kurage installer lives in GitHub Releases. For a new version, upload it as `Kurage-Setup.exe` in a new release, then update the version, size and SHA-256 in `kurage/index.html` (the version and size appear twice: in the English text and in its `data-id`).

`img/topeng.png`: red = sky, green = the person. If the photo is replaced, the mask and the light positions have to be rebuilt too.

Font: Mona Sans (SIL Open Font License).

Technology logos from Devicon (MIT), contact icons from Simple Icons (CC0); the MyBatis bird and the REST icon are drawn by hand.

The Mac build is a file in `kurage/`, not a release: the Windows button uses `releases/latest`, so the newest release must always contain `Kurage-Setup.exe`. For a new Mac version, add the new `.dmg`, delete the old one, then update the file name, version, size and SHA-256 in `kurage/index.html`.
