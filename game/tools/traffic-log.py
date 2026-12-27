"""For mitmdump -s: writes every request into traffic.jsonl."""
import json


def request(flow):
    r = flow.request
    with open('traffic.jsonl', 'a') as f:
        f.write(json.dumps({'host': r.pretty_host, 'method': r.method, 'url': r.pretty_url, 'headers': {k.lower(): v for k, v in r.headers.items()}, 'body': (r.get_text(strict=False) or '')[:60000]}) + '\n')


def tls_failed_client(data):
    print('REFUSED THE PROXY', data.conn.sni, flush=True)
