"""Validate crawler metadata and sitemap coverage in the production output."""
import json
import os
import subprocess
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin
import xml.etree.ElementTree as ET


class Document(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.canonical = []
        self.robots = []
        self.structured = []
        self.in_structured = False
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'link' and attrs.get('rel') == 'canonical':
            self.canonical.append(attrs['href'])
        if tag == 'meta' and attrs.get('name') == 'robots':
            self.robots.append(attrs['content'])
        if tag == 'script' and attrs.get('type') == 'application/ld+json':
            self.in_structured = True

    def handle_endtag(self, tag):
        if tag == 'script':
            self.in_structured = False

    def handle_data(self, data):
        if self.in_structured:
            self.structured.append(json.loads(data))


root = Path('dist')
base = os.environ.get('SITE_URL', 'https://zxabinbina.top/').rstrip('/') + '/'
sitemap = ET.parse(root / 'sitemap.xml')
urls = [node.text for node in sitemap.findall('{*}url/{*}loc')]
assert len(urls) == len(set(urls)), 'Duplicate sitemap URLs'
canonical_urls = []
error_codes = {400, 401, 403, 404, 408, 429, 500, 502, 503, 504}
error_files = {f'{code}.html' for code in error_codes}
for file in root.rglob('*.html'):
    doc = Document(file.read_text())
    if file.relative_to(root).as_posix().startswith('office-viewer/'):
        # The standalone Office engine is an embedded resource, not a site page.
        assert urljoin(base, file.relative_to(root).as_posix()) not in urls, file
        continue
    if file.relative_to(root).as_posix() == 'tool-assets/xcpdf/runtime.html' or file.relative_to(root).match('game-assets/*/runtime.html'):
        assert doc.robots == ['noindex'] and not doc.canonical, file
        assert urljoin(base, file.relative_to(root).as_posix()) not in urls
        continue
    route = file.relative_to(root).as_posix().removesuffix('.html')
    error = file.relative_to(root).as_posix() in error_files
    expected = urljoin(base, '' if route == 'index' else route)
    assert doc.canonical == [expected], (file, doc.canonical)
    assert doc.robots == (['noindex'] if error else ['index, follow, max-image-preview:large']), file
    assert len(doc.structured) == 1, file
    data = doc.structured[0]
    assert data['@context'] == 'https://schema.org'
    graph = data['@graph']
    assert 2 <= len(graph) <= 3, file
    website, page = graph[0], graph[1]
    assert website['url'] == base
    assert page['url'] == expected and page['name'] and page['description']
    assert page['isPartOf']['@id'] == website['@id']
    if len(graph) == 3:
        entity = graph[2]
        assert entity['url'] == expected and entity['name'], file
        assert entity['@type'] in {'SoftwareApplication', 'VideoGame', 'Book'}, file
    if error:
        assert expected not in urls, f'Error page indexed: {expected}'
    else:
        canonical_urls.append(expected)
assert base in canonical_urls, 'Missing homepage'
for game in ('billiards', 'cube-composer', 'stolen-sword', 'drift-dock', 'elematter', 'monochrome-race', 'eworm', 'fireboy-watergirl-4'):
    assert urljoin(base, f'games/{game}') in canonical_urls, f'Missing {game} canonical URL'
    assert urljoin(base, f'games/{game}') in urls, f'Missing {game} sitemap URL'
tools = json.loads(subprocess.check_output(['node', 'scripts/list-tools.mjs']))
books = json.loads(Path('src/books/library.json').read_text())
assert urljoin(base, 'projects/SPTL') in canonical_urls, 'Missing SPTL canonical URL'
assert urljoin(base, 'projects/SPTL') in urls, 'Missing SPTL sitemap URL'
myriad_url = urljoin(base, 'myriad')
assert myriad_url in canonical_urls, 'Missing Myriad canonical URL'
assert myriad_url in urls, 'Missing Myriad sitemap URL'
assert urljoin(base, 'book') in canonical_urls
assert all(urljoin(base, 'books/' + book['id']) in canonical_urls for book in books)
assert all(urljoin(base, tool['path']) in canonical_urls for tool in tools), 'Missing tool canonical URL'
assert set(urls) == set(canonical_urls), 'Sitemap must contain all canonical pages only'
url_nodes = sitemap.findall('{*}url')
assert all(node.find('{*}lastmod') is not None and node.find('{*}priority') is not None for node in url_nodes), 'Sitemap entries need lastmod and priority'
robots = (root / 'robots.txt').read_text()
assert 'User-agent: *\nAllow: /' in robots
assert f'Sitemap: {urljoin(base, "sitemap.xml")}' in robots
assert all((root / file).is_file() for file in error_files), 'Missing error document'
print(f'SEO checks passed: {len(urls)} canonical pages, JSON-LD, robots, sitemap and {len(error_files)} noindex error pages.')
