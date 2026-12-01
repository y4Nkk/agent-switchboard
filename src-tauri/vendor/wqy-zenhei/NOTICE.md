# WenQuanYi Zen Hei 0.9.45

Copyright © 2007–2010 Qianqian Fang and The WenQuanYi Project Board of Trustees.

The font and both conversions are distributed under the [GNU General Public License version 2](COPYING) with the font embedding exception described in the [upstream README](UPSTREAM-README.txt).

The [corresponding source archive](fonts-wqy-zenhei_0.9.45.orig.tar.gz) is the unmodified upstream release archived by [Debian](https://packages.debian.org/source/bookworm/fonts-wqy-zenhei). Its SHA-256 is `e4b7e306475bf9427d1757578f0e4528930c84c44eaa3f167d4c42f110ee75d6`.

The application uses the proportional Zen Hei face (index 0) as a WOFF2 with its full character coverage. The Windows installer derives its TrueType resource from that WOFF2 and retains its Latin-1 and GB 2312 glyphs. Regenerate both from the repository root with Python, FontTools 4.61.1, and Brotli 1.2.0.

```sh
python src-tauri/vendor/wqy-zenhei/convert.py src/assets/fonts/wqy-zenhei.woff2
python src-tauri/vendor/wqy-zenhei/convert.py installer/assets/fonts/wqy-zenhei.ttf --web-font src/assets/fonts/wqy-zenhei.woff2
```
