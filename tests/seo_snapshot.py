"""Run manually from project root. Write a dated CSV of public sitemap checks to stdout."""
import csv
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
from urllib.parse import urljoin, urldefrag
from xml.etree import ElementTree

ORIGIN = 'https://mohalkatiri.my.id/'
DATE = datetime.now(timezone(timedelta(hours=7))).date().isoformat()


def fetch(url):
    result = subprocess.check_output([
        'curl', '-sS', '--max-time', '25', '--retry', '1', '-w', '%{http_code}', url
    ])
    return int(result[-3:]), result[:-3].decode('utf-8')


class Page(HTMLParser):
    def __init__(self, url):
        super().__init__()
        self.url = url
        self.links = set()
        self.canonicals = []
        self.status, html = fetch(url)
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if not attrs.get('href'):
            return
        target = urljoin(self.url, attrs['href'])
        if tag == 'a':
            self.links.add(urldefrag(target).url)
        if tag == 'link' and 'canonical' in attrs.get('rel', '').split():
            self.canonicals.append(target)


if __name__ == '__main__':
    status, xml = fetch(ORIGIN + 'sitemap.xml')
    urls = [loc.text for loc in ElementTree.fromstring(xml).findall('{*}url/{*}loc')]
    if status != 200 or not urls or not all(url.startswith(ORIGIN) for url in urls):
        sys.exit('Invalid sitemap')
    with ThreadPoolExecutor(4) as pool:
        pages = list(pool.map(Page, dict.fromkeys(urls)))
    writer = csv.writer(sys.stdout, lineterminator='\n')
    writer.writerow(['tanggal_wib', 'url', 'http', 'canonical_sesuai', 'halaman_perujuk_internal'])
    for page in pages:
        count = sum(p is not page and page.url in p.links for p in pages)
        writer.writerow([DATE, page.url, page.status, int(page.canonicals == [page.url]), count])
