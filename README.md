<p align="center">
  <img src="docs/images/hero-zh-CN.webp" alt="Refract：论文原位翻译，左边是原文，右边是译文" width="100%">
</p>

<p align="center">
  <a href="https://github.com/z3roll/refract/releases/latest"><img src="https://img.shields.io/github/v/release/z3roll/refract?style=flat-square&color=3a6cff&label=release" alt="最新版本"></a>
  <img src="https://img.shields.io/badge/Chrome-116%2B-19c3f5?style=flat-square&logo=googlechrome&logoColor=white" alt="Chrome 116 以上">
  <img src="https://img.shields.io/badge/Manifest-V3-3a6cff?style=flat-square" alt="Manifest V3">
  <img src="https://img.shields.io/badge/界面-简体%20·%20繁體%20·%20English-19c3f5?style=flat-square" alt="三种界面语言">
</p>

<p align="center">
  <a href="#快速开始"><b>快速开始</b></a> ·
  <a href="#能做什么"><b>能做什么</b></a> ·
  <a href="#怎么用"><b>怎么用</b></a> ·
  <a href="docs/guide.md"><b>详细说明</b></a> ·
  <a href="#隐私"><b>隐私</b></a> ·
  <a href="README.en.md"><b>English</b></a>
</p>

<br>

打开一篇论文，点一下图标，译文就盖在原文的位置上。版面、公式、图表和引用都留在原处，再点一次切回原文。

读到不懂的地方，划一下就有解释；看到引用，点一下就知道那篇讲了什么、这里为什么引用它。读过的论文自动收进文献库，按会议、级别和你自己的标签整理好。

<br>

## 能做什么

### 译文留在原来的位置

网页论文直接替换段落。PDF 重新分析版面、逐段排版，双栏、脚注、图注都对得上。公式、代码、引用编号和参考文献保留原样。正在看的部分先译，译过的存在本机，再打开不花钱。

<br>

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/images/cite-zh-CN.webp" alt="点击引用后，右侧介绍被引论文">
<h3>点引用，看懂它为什么在这里</h3>
作者、单位、被引次数和会议级别一眼看到，下面说明本文引用它的理由。感兴趣就添加到文献库，选好文件夹，想读的时候再翻译。
</td>
<td width="50%" valign="top">
<img src="docs/images/explain-zh-CN.webp" alt="选中一句话后，右侧结合上下文解释">
<h3>划一下，结合上下文解释</h3>
选中一个词或一句话，右侧说明它在这篇论文里是什么意思。原文和译文里都能用，问过的不会重复提问。
</td>
</tr>
</table>

<img src="docs/images/library-zh-CN.webp" alt="知识库图谱：按文件夹分区，连线表示引用关系">

### 读过的论文，自己连成一张图

- **文献库**：多级文件夹，拖动整理，下次打开直接显示存下的译文。
- **自动标签**：CCF 和 CORE 级别、会议缩写加年份（`NeurIPS'17`）、有没有公开代码和数据集。点标签筛选，点 `Code`、`Dataset` 旁边的箭头跳到原文里提到它的那句话。
- **知识库**：论文之间的引用、共同引用和概念，在图谱里一起看。
- **不怕丢**：删除先进回收站；可以自动备份到你的云盘文件夹，也能导出成一篇一个 Markdown 文件。

<table>
<tr>
<td width="46%" valign="top"><img src="docs/images/usage-zh-CN.webp" alt="用量分析：总数、每天的柱状图和各模型占比"></td>
<td width="54%" valign="middle">
<h3>花了多少 token，清清楚楚</h3>
按天、按模型、按用途、按论文拆开看。数字来自各家程序和接口自己的报告，没有给出的才估算，并且会标明。
<br><br>
<h3>用你已经有的模型</h3>
Claude、ChatGPT 和 Antigravity 的套餐可以直接用，不需要 API key。也可以接 DeepSeek、OpenRouter、Ollama，或任何兼容 OpenAI 的接口。看论文时点模型名就能换。
</td>
</tr>
</table>

<br>

## 快速开始

**1. 下载**　到 [Releases](https://github.com/z3roll/refract/releases/latest) 下载最新的 `refract-….zip` 并解压，放到一个不会移动的位置。

**2. 装进 Chrome**　打开 `chrome://extensions`，打开右上角的“开发者模式”，点“加载已解压的扩展程序”，选解压出来的 `extension` 文件夹。

**3. 选模型**　设置页会自动打开，选一种来源：

| 来源 | 需要什么 | 系统 |
| --- | --- | --- |
| **Claude Code** | Claude 套餐 | macOS |
| **ChatGPT**（Codex） | ChatGPT 套餐 | macOS |
| **Antigravity** | Google 账号，[注意使用条款](docs/guide.md#选择翻译模型) | macOS |
| **OpenAI 兼容接口** | 接口地址和 API key | 不限 |

打开一篇论文，点工具栏上的 Refract 图标，就开始了。可以先拿 [这篇](https://arxiv.org/abs/2403.03507) 试试。

<details>
<summary><b>用本机的 Claude、ChatGPT 或 Antigravity，要多做一步（用 API key 的可以跳过）</b></summary>

<br>

浏览器插件不能直接运行本机程序，需要装一个很小的连接程序，自动备份到云盘文件夹也靠它。每台电脑装一次就行。

打开“终端”，粘贴下面这行，按回车：

```bash
 curl -fsSL https://github.com/z3roll/refract/releases/latest/download/install.sh | bash
```

不用管在哪个文件夹，不需要管理员密码，也不用先装别的东西。设置页会自动发现它，再带你完成官方程序的安装和登录。登录在官方页面里进行，Refract 不读取也不保存你的账号凭据。

它只写你自己的用户目录，平时不在后台运行，Chrome 用到时才启动。想先看看它做什么，可以读[安装脚本](native-host/install.sh)。

卸载：

```bash
 curl -fsSL https://github.com/z3roll/refract/releases/latest/download/install.sh | bash -s -- --uninstall
```

</details>

<details>
<summary><b>更新到新版本</b></summary>

<br>

用新版的文件覆盖原来的文件夹，在 `chrome://extensions` 里点 Refract 卡片上的圆形箭头，再刷新已打开的论文。文献库和设置都会留着。不要先移除插件，移除会清空本机的文献库。

</details>

<br>

## 怎么用

| 你想 | 这样做 |
| --- | --- |
| 翻译一篇论文 | 在论文网页或 PDF 上点图标 |
| 切换原文和译文 | 再点一次图标，或点工具栏上的“译文 / 原文” |
| 弄懂一句话 | 选中它 |
| 了解一篇引用 | 鼠标停上去看简介，点一下看介绍和引用理由 |
| 收藏一篇引用 | 点“添加到文献库”，选文件夹。打开后点“译文”才开始翻译 |
| 看一位作者 | 点作者名：单位、引用数、代表作、主页 |
| 换模型 | 点工具栏上的模型名 |
| 找一篇读过的 | 左侧文献库，搜标题、标签或概念，`SIGIR 2023` 和 `SIGIR'23` 都认 |
| 打开知识库 | 在非论文页面点图标 |

更多细节，例如备份、换电脑、回收站和标签规则，见[详细说明](docs/guide.md)。

<br>

## 隐私

- **没有服务器，没有统计。** 论文正文只发给你选的模型服务。
- **文献库在你自己的电脑上。** 自动备份只写进你指定的文件夹。
- **密钥只留在本机。** API key 以明文存在 Chrome 的扩展存储里，网页读不到，也不进备份和导出。
- **只在你点图标后处理当前页面。** 查作者、引用和会议级别时，会把论文的标题、编号或作者名发给 OpenAlex、Semantic Scholar、Crossref、arXiv、Wikidata 和 ORCID。
- **不执行论文里的指令。** 模型只能输出文字，不能读写文件、运行命令或上网。

## 现在还做不到

- 扫描版 PDF 没有文字层，翻译不了。
- 图片里的文字、伪代码和 PDF 表格保留原文。
- 本机的三种来源和自动备份目前只支持 macOS，其他系统请用 API。

## 致谢

PDF 解析使用 [PDF.js](https://mozilla.github.io/pdf.js/)。会议级别整理自 [CCF 推荐目录](https://www.ccf.org.cn/)、[CCFrank4dblp](https://github.com/WenyanLiu/CCFrank4dblp)、[ICORE](https://portal.core.edu.au/conf-ranks/) 和 [ccfddl](https://ccfddl.com/)。论文信息来自 [OpenAlex](https://openalex.org/)、[Semantic Scholar](https://www.semanticscholar.org/)、[Crossref](https://www.crossref.org/) 和 [arXiv](https://arxiv.org/)。各自的许可见 [THIRD_PARTY.md](THIRD_PARTY.md)。

<sub>截图里的论文是 <a href="https://arxiv.org/abs/2403.03507">GaLore</a>（Zhao 等，CC BY 4.0），译文由 Claude 生成。文献库和用量是示例数据。</sub>
