"""Publish the Chinese article editions and the translated chapters of Patterns."""
import hashlib
import json
from html import escape
from pathlib import Path
from urllib.parse import urlsplit

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
BOOK = ROOT / 'books/articles'
GUIDE = 'https://simonwillison.net/guides/agentic-engineering-patterns/'


def render(title, author, original, body, back, label, footer='', *, chinese_original=False, official_zh=False):
    edition = '中文原作' if chinese_original else '非官方中文译本'
    if official_zh:
        edition = 'OpenAI 中文版 · 站内整理'
    source_label = '原始出处' if chinese_original else '原文'
    return f'''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <title>{escape(title)} · 智能体星图</title>
  <link rel="icon" href="../book-icon.svg">
  <link rel="stylesheet" href="article.css?v=theme-2">
  <script defer src="article.js?v=source"></script>
</head>
<body>
<nav><a href="{back}" aria-label="{label}">{label}</a></nav>
<article>
<small>{escape(author)} · {edition}　<a href="{escape(original)}">{source_label}</a></small>
<h1>{escape(title)}</h1>
{body}
<footer>{footer}<a href="{back}">{label}</a></footer>
</article>
</body>
</html>
'''


def check_article_cards(output, pages):
    """Every article card opens one local full text, in both languages."""
    expected = {f'reading/{slug}.html' for slug, (item, _) in pages.items() if 'chapter' not in item}
    expected.add('reading/macro-evals/index.html')
    directories, features = [], []
    for directory, home in [('articles.html', 'index.html'), ('articles-zh.html', 'zh.html')]:
        editions = {}
        for name in (directory, home):
            soup = BeautifulSoup((output / name).read_text(encoding='utf-8'), 'html.parser')
            cards = {}
            for card in soup.select('.article-list > li'):
                link = card.select_one('h3 a[href]')
                path = link['href'] if link else None
                if path not in expected or any(a['href'] != path for a in card.select('a[href]')):
                    raise ValueError(f'{name}: article card must open a local reading page: {path}')
                if path in cards:
                    raise ValueError(f'{name}: duplicate article: {path}')
                cards[path] = (card.p.get_text(strip=True), link.img['src'])
                if name == directory:
                    editions[path] = card.find_parent('section')['aria-labelledby']
                elif cards[path] != catalogue.get(path):
                    raise ValueError(f'{name}: featured article differs from catalogue: {path}')
            if name == directory:
                catalogue = cards
                if catalogue.keys() != expected:
                    raise ValueError(f'{name}: missing articles: {expected - catalogue.keys()}')
                directories.append(editions)
            else:
                features.append(list(cards))
    if directories[0] != directories[1] or features[0] != features[1] or not 4 <= len(features[0]) <= 6:
        raise ValueError('Article topics or featured selections differ between languages')


def build_articles(output):
    target = output / 'reading'
    target.mkdir(exist_ok=True)
    manifest = json.loads((BOOK / 'manifest.json').read_text(encoding='utf-8'))
    files = {p.stem: p for p in (BOOK / 'zh').glob('*.json')}
    if files.keys() != manifest.keys():
        raise ValueError('Article editions and manifest do not match')
    chapters = {}
    pages = {}
    for slug, path in files.items():
        data = json.loads(path.read_text(encoding='utf-8'))
        blocks = data['blocks']
        body = '\n'.join(blocks)
        record = manifest[slug]
        if (not blocks or len(blocks) != record['blocks'] or
                hashlib.sha256(body.encode()).hexdigest() != record['sha256']):
            raise ValueError(f'{slug}: translation differs from the reviewed edition')
        if not data['author'] or urlsplit(data['original']).scheme != 'https':
            raise ValueError(f'{slug}: missing attribution')
        pages[slug] = (data, body)
        if 'chapter' in data:
            chapters[data['chapter']] = slug

    if sorted(chapters) != list(range(1, len(chapters) + 1)) or len(chapters) != sum(
            'chapter' in data for data, _ in pages.values()):
        raise ValueError('Duplicate or missing chapter numbers in Patterns')

    check_article_cards(output, pages)
    sources = json.loads((ROOT / 'catalogue/x-articles.json').read_text(encoding='utf-8'))
    posts = {row['url']: row['post_url'] for row in sources['articles'] if row.get('post_url')}
    for slug, (data, body) in pages.items():
        footer = ''
        if 'chapter' in data:
            back, label = 'patterns.html', '指南目录'
            number = data['chapter']
            for offset, text in ((-1, '上一章'), (1, '下一章')):
                neighbor = chapters.get(number + offset)
                if neighbor:
                    footer += f'<a href="{neighbor}.html">{text}</a>'
        else:
            back, label = '../articles-zh.html', '全部技术文章'
            post = posts.get(data['original'])
            if post and post != data['original']:
                footer = f'<a href="{escape(post)}">相关 X 帖子</a>'
        html = render(data['title'], data['author'], data['original'], body, back, label, footer,
                      chinese_original=data.get('source_language') == 'zh-CN',
                      official_zh=bool(data.get('official_zh_url')))
        (target / f'{slug}.html').write_text(html, encoding='utf-8')

    contents = ''.join(
        f'<li><a href="{slug}.html">{escape(pages[slug][0]["title"])}</a></li>'
        for _, slug in sorted(chapters.items()))
    guide = render('智能体工程实践模式', 'Simon Willison', GUIDE,
                   f'<ol class="chapters">{contents}</ol>', '../zh.html#books', '书籍与指南')
    (target / 'patterns.html').write_text(guide, encoding='utf-8')
    print(f'已校验 {len(pages)-len(chapters)} 篇中文文章、{len(chapters)} 个指南章节。')
