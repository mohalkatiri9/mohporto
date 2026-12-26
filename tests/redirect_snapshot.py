"""Run manually from repository root. Redirect stdout to a new dated CSV."""
import csv
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from xml.etree import ElementTree

from seo_snapshot import DATE, ORIGIN, Page, fetch


def check(url):
    source = url.replace('https:', 'http:', 1)
    code, target = subprocess.check_output([
        'curl', '-sS', '--max-time', '25', '--retry', '1', '-o', '/dev/null',
        '-w', '%{http_code}\\t%{redirect_url}', source
    ], text=True).split('\t')
    page = Page(url)
    return DATE, source, code, target, page.status, int(page.canonicals == [url])


if __name__ == '__main__':
    status, xml = fetch(ORIGIN + 'sitemap.xml')
    urls = [loc.text for loc in ElementTree.fromstring(xml).findall('{*}url/{*}loc')]
    if status != 200 or not urls or not all(url.startswith(ORIGIN) for url in urls):
        sys.exit('Invalid sitemap')
    writer = csv.writer(sys.stdout, lineterminator='\n')
    writer.writerow(['tanggal_wib', 'url_http', 'status_http', 'tujuan', 'status_https', 'kanonis_sesuai'])
    with ThreadPoolExecutor(4) as pool:
        writer.writerows(pool.map(check, dict.fromkeys(urls)))
