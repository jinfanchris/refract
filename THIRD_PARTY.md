# 第三方组件和数据 / Third-party components and data

| 内容 | 位置 | 许可 |
| --- | --- | --- |
| [PDF.js](https://github.com/mozilla/pdf.js) | `extension/vendor/pdfjs/` | Apache-2.0，见 [LICENSE](extension/vendor/pdfjs/LICENSE) |
| PDF.js 附带的字体、色彩配置和解码库 | `extension/vendor/pdfjs/standard_fonts/`、`iccs/`、`wasm/` | 见各文件夹里的 LICENSE 文件 |
| [python-build-standalone](https://github.com/astral-sh/python-build-standalone) | 不在仓库里；电脑上没有 Python 时由安装脚本下载 | Python 用 PSF-2.0，其余组件见该项目 |
| CCF 级别数据，取自 [CCFrank4dblp](https://github.com/WenyanLiu/CCFrank4dblp) | `extension/lib/venues.js` | MIT，全文见下 |
| [ICORE2026](https://portal.core.edu.au/conf-ranks/) 会议级别；少数会议参考 [ccfddl](https://ccfddl.com/) | `extension/lib/venues.js` | 公开发布的评级结果 |
| 截图中的论文：Jiawei Zhao 等，[GaLore: Memory-Efficient LLM Training by Gradient Low-Rank Projection](https://arxiv.org/abs/2403.03507) | `docs/images/` | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)；截图里的中文是机器翻译，不是作者的原文 |

## CCFrank4dblp

```
MIT License

Copyright (c) 2019-2023 WenyanLiu (https://github.com/WenyanLiu/CCFrank4dblp)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
