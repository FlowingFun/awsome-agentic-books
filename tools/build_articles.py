"""Publish bilingual articles and chapters of Patterns."""
import hashlib
import json
from html import escape
from pathlib import Path
from urllib.parse import urlsplit

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
BOOK = ROOT / 'books/articles'
GUIDE = 'https://simonwillison.net/guides/agentic-engineering-patterns/'


def render(title, author, original, body, back, label, footer='', *, alternate, english, chinese_original=False, official_zh=None):
    edition = '中文原作' if chinese_original else '非官方中文译本'
    if official_zh and not english:
        if urlsplit(official_zh).scheme != 'https':
            raise ValueError('Invalid official Chinese source')
        if urlsplit(original).hostname == 'openai.com':
            edition = 'OpenAI 中文版 · 站内整理'
        else:
            edition = '作者中文版 · 站内整理'
            original = official_zh
    source_label = '原始出处' if chinese_original else '原文'
    lang, other, switch = ('en', 'zh-CN', '中文') if english else ('zh-CN', 'en', 'English')
    if english:
        edition = 'Unofficial English translation' if chinese_original else 'English original'
        source_label = 'Source'
    brand = 'Agent Library' if english else '智能体文库'
    return f'''<!doctype html>
<html lang="{lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <title>{escape(title)} · {brand}</title>
  <link rel="alternate" hreflang="{other}" href="{alternate}">
  <link rel="icon" href="../book-icon.svg">
  <link rel="stylesheet" href="article.css?v=bilingual">
  <script defer src="article.js?v=bilingual"></script>
</head>
<body>
<nav><a href="{back}" aria-label="{label}">{label}</a>
<a class="language" href="{alternate}" lang="{other}" hreflang="{other}">{switch}</a></nav>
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
                if not path or any(a['href'] != path for a in card.select('a[href]')):
                    raise ValueError(f'{name}: inconsistent article links')
                if directory == 'articles.html':
                    if not path.endswith('-en.html'):
                        raise ValueError(f'{name}: expected English article: {path}')
                    path = path.removesuffix('-en.html') + '.html'
                if path not in expected:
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


def load_editions(language, index):
    manifest = json.loads((BOOK / index).read_text(encoding='utf-8'))
    files = {p.stem: p for p in (BOOK / language).glob('*.json')}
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
            raise ValueError(f'{slug}: article differs from the reviewed edition')
        if not data['author'] or urlsplit(data['original']).scheme != 'https':
            raise ValueError(f'{slug}: missing attribution')
        pages[slug] = (data, body)
        if 'chapter' in data:
            chapters[data['chapter']] = slug

    if sorted(chapters) != list(range(1, len(chapters) + 1)) or len(chapters) != sum(
            'chapter' in data for data, _ in pages.values()):
        raise ValueError('Duplicate or missing chapter numbers in Patterns')

    return pages, chapters


def publish(target, pages, chapters, posts, *, english):
    suffix, other = ('-en.html', '.html') if english else ('.html', '-en.html')
    for slug, (data, body) in pages.items():
        footer = ''
        if 'chapter' in data:
            back = 'patterns' + suffix
            label = 'Guide contents' if english else '指南目录'
            number = data['chapter']
            for offset, text in ((-1, 'Previous' if english else '上一章'), (1, 'Next' if english else '下一章')):
                neighbor = chapters.get(number + offset)
                if neighbor:
                    footer += f'<a href="{neighbor}{suffix}">{text}</a>'
        else:
            back, label = ('../articles.html', 'All articles') if english else ('../articles-zh.html', '全部技术文章')
            post = posts.get(data['original'])
            if post and post != data['original']:
                text = 'Related X post' if english else '相关 X 帖子'
                footer = f'<a href="{escape(post)}">{text}</a>'
        html = render(data['title'], data['author'], data['original'], body, back, label, footer,
                      alternate=slug + other, english=english,
                      chinese_original=data.get('source_language') == 'zh-CN',
                      official_zh=data.get('official_zh_url'))
        (target / (slug + suffix)).write_text(html, encoding='utf-8')

    contents = ''.join(
        f'<li><a href="{slug}{suffix}">{escape(pages[slug][0]["title"])}</a></li>'
        for _, slug in sorted(chapters.items()))
    guide = render('Agentic Engineering Patterns' if english else '智能体工程实践模式',
                   'Simon Willison', GUIDE, f'<ol class="chapters">{contents}</ol>',
                   '../index.html#books' if english else '../zh.html#books',
                   'Books and guides' if english else '书籍与指南', alternate='patterns' + other, english=english)
    (target / ('patterns' + suffix)).write_text(guide, encoding='utf-8')


def build_articles(output):
    target = output / 'reading'
    target.mkdir(exist_ok=True)
    pages, chapters = load_editions('zh', 'manifest.json')
    originals, en_chapters = load_editions('en', 'manifest-en.json')
    if pages.keys() != originals.keys() or chapters != en_chapters:
        raise ValueError('Article or guide chapter missing in one language')
    for slug, (data, body) in pages.items():
        en, en_body = originals[slug]
        if any(data.get(k) != en.get(k) for k in ('original', 'source_language')) or en_body == body:
            raise ValueError(f'{slug}: mismatched article editions')
    check_article_cards(output, pages)
    sources = json.loads((ROOT / 'catalogue/x-articles.json').read_text(encoding='utf-8'))
    posts = {row['url']: row['post_url'] for row in sources['articles'] if row.get('post_url')}
    publish(target, pages, chapters, posts, english=False)
    publish(target, originals, chapters, posts, english=True)
    print(f'已校验 {len(pages)-len(chapters)} 篇双语文章、{len(chapters)} 个双语指南章节。')
