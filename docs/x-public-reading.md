# Reading public X posts and articles

**English** · [简体中文](x-public-reading.zh-CN.md)

This library has used FxTwitter’s public read endpoint to inspect X posts, X Articles, and source metadata. It is a third-party service, not the official X API. The procedure below was verified during collection on December 4, 2026 without an API key. Availability and response fields can change.

## Fetch the post JSON

Given a link such as `https://x.com/<handle>/status/<status_id>?<sharing_parameters>`, take the digits after `/status/` and discard the sharing parameters. The read endpoint is:

```text
https://api.fxtwitter.com/status/<status_id>
```

Example:

```sh
curl --fail --show-error --silent --location --max-time 30 \
  'https://api.fxtwitter.com/status/2128546860163879229' \
  --output /tmp/x-post.json
```

No X cookie, login credentials, or API key was needed for the verified requests. An HTTP success is not enough: check the JSON `code` and `message` and confirm that `tweet` exists.

## Inspect the response and read the body

This example requires only the Python standard library. It prints the text blocks in order to check body availability; it is not a renderer that preserves all formatting, links, and media.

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

If the response contains only a URL pointing to an article, do not treat that URL or a preview as the full body. A single ordinary-post response is not necessarily the complete multi-post thread either.

## Body, links, and media fields

| Field | Purpose |
| --- | --- |
| `tweet.url`, `tweet.id` | Canonical post URL and status ID for attribution and deduplication |
| `tweet.author.name`, `screen_name` | Verify the author or posting account instead of trusting the handle in the input URL |
| `tweet.created_at`, `created_timestamp` | Post publication time |
| `tweet.text` | Ordinary post body; a long-form article may have separate content in `article` |
| `tweet.article.id`, `title`, `created_at`, `modified_at` | Article identity, title, creation time, and modification time; record these separately from post time |
| `tweet.article.content.blocks` | Article blocks in their original order |
| `tweet.article.content.entityMap` | Inline link, media, table, and other entities |
| `tweet.article.media_entities` | Information about embedded article media |
| `tweet.likes`, `retweets`, `views`, `bookmarks`, `replies` | Engagement returned at collection time; missing values are unknown |

Do not substitute `article.preview_text` for the article body. The status ID and article ID are different: the example uses status `2128546860163879229`, while its article is `2128540039353139200`, at `https://x.com/i/article/2128540039353139200`. The read request still uses the status ID.

### Interpret article structure

- Preserve paragraph, heading, list, and blockquote semantics: common types include `unstyled`, `header-one`, and `header-two`.
- An `atomic` block often carries media, a table, or a divider. Resolve its `entityRanges[].key` against `entityMap`; do not drop all atomic blocks as empty paragraphs.
- Verified responses returned `entityMap` as an array of `{key, value}` entries. If a response instead uses an object, normalize it to a key-based lookup. Entity keys are not necessarily array positions.
- A `LINK` target is usually in `value.data.url`; use the block’s `entityRanges` to restore its position.
- Offsets and lengths in `entityRanges` and `inlineStyleRanges` use **UTF-16 code units**. They cannot be applied directly as Python string indexes, especially after emoji. Convert the boundaries before inserting markup.
- `MEDIA` references in `value.data.mediaItems[].mediaId` map to `media_entities[].media_id`. Static image URLs are usually in `media_info.original_img_url`; captions may appear in the entity’s `data.caption`. Inspect the media type instead of treating GIFs and videos as JPEGs.
- A `MARKDOWN` entity can hold a table in `value.data.markdown`; `DIVIDER` represents a separator, and `TWEMOJI` represents emoji. Inspect and record unknown types.

Some direct `pbs.twimg.com` image URLs returned HTTP 403 while the same static image was accessible through its format-parameter URL. Preserve its actual format, for example `https://pbs.twimg.com/media/<media_key>?format=jpg&name=orig`, and set an ordinary `User-Agent`. This is an observed variant, not a universal media-download rule: inspect the type, URL, and response, and keep retries bounded.

## Retain collection metadata

Update [catalogue/x-articles.json](../catalogue/x-articles.json) with canonical source and post URLs, article and status IDs, author, dates, verified engagement, and capture time. Keep `retrieved_via` so a later reader can identify the third-party data source. Avoid retaining unrelated account information.

- A user-selected article does not need to fit the automatic discovery window of 48 hours.
- Discover candidates separately. This ID-based read endpoint is neither a platform search API nor a trending list.
- Deduplicate by status ID, article ID, canonical URL, and title. Different sharing parameters do not identify different articles.
- Read and verify the source, then update both language directories. Use `site/x-logo.svg` for X sources, and keep featured entries consistent with their directory titles, summaries, and edition links.
- Keep collection implementation details in maintenance documentation rather than reader-facing article cards.

## Failures and incomplete responses

1. Retry timeouts, HTTP 429, and server errors a bounded number of times, honoring retry instructions when supplied. Retain the source link and record the failure if it persists.
2. A missing, deleted, or non-public post, `code != 200`, or absent `tweet` is not a successful read. Do not repeat the same HTTP 404 indefinitely.
3. If only title or preview metadata is available, try the author’s website or official blog explicitly linked from the post. Use third-party copies only as cross-checks, not as purported original sources.
4. Mark unavailable metrics and body content as unknown or unavailable. Do not invent engagement from search snippets or reconstruct missing article content.
