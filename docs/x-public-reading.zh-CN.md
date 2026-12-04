# 读取 X 公开推文和长文

[English](x-public-reading.md) · **简体中文**

本仓库收录 X 来源时，使用过 FxTwitter 的公开读取接口获取推文、X Article 正文和来源信息。它是第三方服务，不是 X 官方 API。以下方式已在 2026-12-04 的实际收录中验证，无需 API Key；可用性和响应字段可能变化。

## 从推文链接获取 JSON

链接格式：

```text
https://x.com/<handle>/status/<status_id>?<分享参数>
```

只取 `/status/` 后的数字，忽略用户名大小写和 `?a=...&s=...` 等分享参数。读取接口：

```text
https://api.fxtwitter.com/status/<status_id>
```

例如：

```sh
curl --fail --show-error --silent --location --max-time 30 \
  'https://api.fxtwitter.com/status/2128546860163879229' \
  --output /tmp/x-post.json
```

`curl` 不需要携带 X Cookie、登录凭证或 API Key。HTTP 请求成功后，还要检查 JSON 中的业务状态 `code` 和 `message`，确认 `tweet` 存在。

## 检查响应并读取正文

下面的例子只用 Python 标准库。它把文字块按顺序输出，适合检查是否读到了完整正文；它不负责生成保留全部排版、链接和配图的阅读页。

```sh
python3 - /tmp/x-post.json <<'PY'
import json
import sys

with open(sys.argv[1], encoding="utf-8") as stream:
    data = json.load(stream)

if data.get("code") != 200 or not isinstance(data.get("tweet"), dict):
    raise SystemExit(f"Read failed: {data.get('code')} {data.get('message')}")

tweet = data["tweet"]
print("Source:", tweet.get("url"))
print("Author:", (tweet.get("author") or {}).get("screen_name"))
print("Posted:", tweet.get("created_at"))
article = tweet.get("article")

if isinstance(article, dict):
    blocks = (article.get("content") or {}).get("blocks")
    if not isinstance(blocks, list) or not blocks:
        raise SystemExit("Article metadata was returned without body blocks")
    print("Title:", article.get("title"))
    for block in blocks:
        if block.get("type") == "atomic":
            print("[embedded content: inspect entityMap and media_entities]")
        elif block.get("text"):
            print(block["text"])
else:
    text = tweet.get("text")
    if not isinstance(text, str) or not text.strip():
        raise SystemExit("No post text returned")
    print(text)
PY
```

如果仅返回一条指向文章的 URL，而没有文章正文，不要把这个 URL 或预览文本当作全文。普通推文的单次响应也不等于完整的多帖线程。

## 正文、链接和媒体字段

| 字段 | 用途 |
| --- | --- |
| `tweet.url`、`tweet.id` | 规范化推文地址和 status ID，用于来源追踪和去重 |
| `tweet.author.name`、`screen_name` | 核对作者／发布账号，不凭输入链接里的用户名推断 |
| `tweet.created_at`、`created_timestamp` | 推文发布时间 |
| `tweet.text` | 普通推文正文；长文可能在 `article` 中另有完整内容 |
| `tweet.article.id`、`title`、`created_at`、`modified_at` | X Article 的标识、标题、创建和修改时间；与推文时间分别记录 |
| `tweet.article.content.blocks` | 按原始顺序排列的文章结构块 |
| `tweet.article.content.entityMap` | 内联链接、媒体引用、表格等实体 |
| `tweet.article.media_entities` | 文章内嵌媒体的信息 |
| `tweet.likes`、`retweets`、`views`、`bookmarks`、`replies` | 当次返回的互动数据，缺失值记为未知 |

不要用 `article.preview_text` 代替正文。`status_id` 和 `article.id` 也不是同一个 ID。本例的 status ID 为 `2128546860163879229`，文章 ID 为 `2128540039353139200`；文章地址是 `https://x.com/i/article/2128540039353139200`，读取上述接口仍使用 status ID。

### 处理文章结构

- `unstyled` 是普通段落，`header-one`／`header-two` 是标题，列表和 `blockquote` 保留各自语义，不要只拼接文字而丢掉层级。
- `atomic` 往往承载图片、视频、表格或分隔线。根据块中的 `entityRanges[].key` 查 `entityMap`，不能把全部 `atomic` 块当空段落删除。
- 本次验证的 `entityMap` 是 `{key, value}` 数组。若新响应改为对象，先规范化为按 key 查询的映射；不要依赖数组位置等于实体 key。
- `LINK` 的目标通常在 `value.data.url`。用正文的 `entityRanges` 恢复链接位置。
- `entityRanges` 和 `inlineStyleRanges` 的 offset／length 以 **UTF-16 code unit** 计数。Python 字符串索引不能直接套用，尤其是前面出现 emoji 时；应按 UTF-16 边界换算后插入标记。
- `MEDIA` 的 `value.data.mediaItems[].mediaId` 对应 `media_entities[].media_id`。静态图片 URL 通常在 `media_info.original_img_url`；图注可能在实体的 `data.caption`。按媒体类型处理，GIF／视频不能统一当 JPG 下载。
- `MARKDOWN` 实体可能把表格放在 `value.data.markdown`。`DIVIDER` 是分隔线，`TWEMOJI` 是表情；未知类型应检查并记录。

如需下载静态原图，部分 `pbs.twimg.com` 的 `.jpg` 直链曾返回 403，而同一图片的格式参数地址可用。例如保留原图的实际格式，使用 `https://pbs.twimg.com/media/<media_key>?format=jpg&name=orig`，并设置普通 `User-Agent`。这不是所有媒体都适用的规则；先检查媒体类型、URL 和 HTTP 响应，不要无休止重试。

## 收录时保留的信息

更新 [catalogue/x-articles.json](../catalogue/x-articles.json)，保存规范化原文和推文链接、文章／推文 ID、作者、日期，以及实际获取到的热度和抓取时间。记录 `retrieved_via`，以便知道数据来自第三方接口。只保存必要的目录信息，不把无关账号资料混进元数据。

- 用户指定文章可以直接核对收录，不受自动筛选的近 48 小时窗口限制。
- 自动筛选需要另行发现候选；这个按 ID 读取的接口不是全站搜索接口，也不是热榜。
- 用 status ID、article ID、规范化 URL 和标题一起去重。分享参数不同不代表新文章。
- 阅读并核对原文后，同步更新中英文目录；X 来源沿用 `site/x-logo.svg`。首页精选和目录的标题、摘要、版本链接保持一致。
- 抓取方法属于维护文档，不需要展示在面向读者的文章卡片上。

## 失败与不完整响应

1. 遇到超时、HTTP 429 或服务端错误，做有限次重试，遵守返回的重试提示；仍失败时记录原因并保留原链接。
2. 遇到不存在、已删除、不可公开读取等响应，或 `code != 200`／缺少 `tweet`，不要当成读取成功，也不要把同一个 404 一直重试。
3. 有标题和预览但没有正文块时，尝试推文中明确提供的作者官网／官方博客原文；第三方转载只作核对线索，不冒充作者原文。
4. API 中没有热度或正文，就明确标为未知／未取得，不用搜索摘要猜测数值或补齐文章。
