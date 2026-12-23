# Privacy

[中文](#隐私说明)

Refract has no server of its own and collects no analytics.

**What is sent, and where**

- When you click the icon to translate a paper, its text is sent to the model service you chose. Introducing a citation sends the cited paper's title and abstract, the paragraph that cites it, and the title of the paper you're reading to the same service.
- To look up authors, citations and venues, paper titles, identifiers, reference entries or author names are sent to OpenAlex, Semantic Scholar, Crossref, arXiv, Wikidata and ORCID.
- Import from Zotero reads folders and paper details from the Zotero app on your computer, only when you click it. It never changes anything in Zotero. Venues it can't work out from those details are looked up in the databases above.
- While the knowledge base is open, papers in your library that you haven't opened have their reference lists looked up in Crossref and OpenAlex by DOI, arXiv ID or title.
- API keys are sent only to the service they belong to.

**What is stored**

- Translations, your library, notes, usage records, settings and API keys are stored in Chrome on your computer.
- Papers you open are kept in a history for 24 hours, on your computer only. You can clear it at any time.
- If you turn on automatic backup, your library is written to the folder you choose. Settings and API keys are not included.
- Removing the extension deletes the data stored in Chrome. Backups in your own folder stay until you delete them.

**What we don't do**

We don't sell your data, share it with anyone else, or use it for anything other than translating and organizing your papers.

Questions: [open an issue](https://github.com/z3roll/refract/issues).

## 隐私说明

Refract 没有自己的服务器，不收集统计数据。

**发出去什么，发给谁**

- 你点图标翻译时，论文正文会发给你选择的模型服务。点引用看介绍时，会把被引论文的标题和摘要、引用所在的那段话，以及正在读的论文标题发给同一个服务。
- 查询作者、引用和发表信息时，会把论文标题、编号、参考文献条目或作者姓名发给 OpenAlex、Semantic Scholar、Crossref、arXiv、Wikidata 和 ORCID。
- “从 Zotero 导入”只在你点的时候，从这台电脑上的 Zotero 读文件夹和论文信息，不改动 Zotero 里的内容。看不出发表处的论文，会到上面那些论文库里查。
- 知识库开着时，会把文献库里还没打开过的论文的 DOI、arXiv 编号或标题发给 Crossref 和 OpenAlex，用来取它们的参考文献。
- API key 只发给它所属的服务。

**存下什么**

- 译文、文献库、笔记、用量记录、设置和 API key 存在你电脑上的 Chrome 里。
- 打开过的论文会在浏览记录里保留 24 小时，只存在你的电脑上，可以随时清空。
- 开启自动备份后，文献库会写进你指定的文件夹，不包括设置和 API key。
- 移除插件会删除存在 Chrome 里的数据。你自己文件夹里的备份会留着，由你决定删不删。

**不做什么**

不出售你的数据，不分享给其他人，也不用于翻译和整理论文以外的用途。

有问题可以[提 issue](https://github.com/z3roll/refract/issues)。
