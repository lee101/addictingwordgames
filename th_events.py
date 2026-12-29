import json
import re
import threading
import time
import urllib.request

from loguru import logger

from runtime_security import public_id

SITE_ID = public_id("AWG_ANALYTICS_SITE_ID")
TH_SNIPPET = ('<script>window.th=window.th||function(){(th.q=th.q||[]).push(arguments)};'
              "window.__thConfig={siteId:'" + SITE_ID + "'};"
              "window.thFI=function(p){if(thFI.d)return;thFI.d=1;th('track','first_interaction',p||{})};"
              "['pointerdown','keydown'].forEach(function(e){addEventListener(e,function(){thFI()},true)});</script>"
              '<script async src="https://twohelixes.com/static/th.js"></script>')


def add_th(body):
    if not SITE_ID:
        return body
    if '__thConfig' in body:
        return body
    return re.sub(r'(<head\b[^>]*>)', lambda x: x.group(1) + TH_SNIPPET, body, count=1, flags=re.I)


def _post(payload):
    try:
        req = urllib.request.Request('https://twohelixes.com/v1/collect', data=json.dumps(payload).encode(),
                                     headers={'Content-Type': 'application/json', 'User-Agent': 'addictingwordgames-server'})
        urllib.request.urlopen(req, timeout=5).close()
    except Exception as e:
        logger.warning(f'twohelixes track failed: {e}')


def track(event, user_id, props=None, event_id=None):
    if not SITE_ID:
        return
    ev = {'event': event, 'client_id': user_id, 'user_id': user_id, 'ts': int(time.time() * 1000), 'props': props or {}}
    if event_id:
        ev['event_id'] = event_id
    threading.Thread(target=_post, args=({'site_id': SITE_ID, 'events': [ev]},), daemon=True).start()
