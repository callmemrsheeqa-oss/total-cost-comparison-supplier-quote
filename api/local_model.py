"""Private helper for the quote endpoint. Load the pinned open model once per instance."""
import hashlib
import hmac
import json
import os
import threading
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.request import urlopen

MODEL = 'https://huggingface.co/Qwen/Qwen1.5-0.5B-Chat-GGUF/resolve/cfab082d2fef4a8736ef384dc764c2fb6887f387/qwen1_5-0_5b-chat-q4_k_m.gguf'
lock = threading.Lock()
engine = None

def complete(messages):
    from llama_cpp import Llama, LlamaGrammar
    global engine
    with lock:
        if engine is None:
            path = Path('/tmp/quote-qwen.gguf')
            if not path.exists():
                part = path.with_suffix('.download')
                digest = hashlib.sha256()
                with urlopen(MODEL, timeout=55) as source, part.open('wb') as target:
                    while chunk := source.read(1024 * 1024):
                        digest.update(chunk)
                        target.write(chunk)
                if digest.hexdigest() != "92916b71d32f5afea48fb7383e3b48c5b1c111f5a59f0b83c764ea1d07fe1a3a":
                    part.unlink(missing_ok=True)
                    raise ValueError("Model checksum mismatch")
                part.replace(path)
            engine = Llama(model_path=str(path), n_ctx=768, n_batch=32, n_threads=2, verbose=False, chat_format='chatml')
        facts = json.loads(messages[1]['content'])
        best, other = [next(o for o in facts['offers'] if o['id'] == ref) for ref in facts['ranked'][:2]]
        urdu = facts['language'] == 'Roman Urdu'
        grammar = grounded_grammar(best, other, urdu)
        # Only these two offers determine the marginal difference. The UI names every
        # tied winner and every incomplete offer independently of the model.
        context = {'requested': facts['requestedUnits'], 'best': best, 'next': other,
                   'savings': facts['savingsVsNext'], 'language': facts['language']}
        result = engine.create_chat_completion(messages=[
            {'role': 'system', 'content': 'Briefly explain the cost drivers using the given facts and language.'},
            {'role': 'user', 'content': json.dumps(context, separators=(',', ':'))}],
            grammar=LlamaGrammar.from_string(grammar, verbose=False), max_tokens=170, temperature=0)
        if result['choices'][0].get('finish_reason') == 'length':
            raise ValueError('Incomplete explanation')
        return result['choices'][0]['message']['content'].strip()


def grounded_grammar(best, other, urdu):
    """Allow the model to compose only clauses supported by verified numeric facts."""
    def price(value):
        return 'PKR ' + f'{value:,.2f}'.rstrip('0').rstrip('.')
    def options(phrases):
        return '(' + ' | '.join(json.dumps(p) for p in phrases) + ')'
    # Two independently generated clauses: pricing/pack arithmetic, then the
    # largest favourable cost component. Wording and clause order are generated.
    a, b = best['id'], other['id']
    if other['unitPrice'] < best['unitPrice'] and other['surplus']:
        if urdu:
            first = [f"{b} ka per-unit rate kam hai, magar {other['packs']} poore packs lene se {other['surplus']} units zyada milte hain",
                     f"{b} har unit sasti deta hai, lekin poore packs mein {other['received']} units khareedne parte hain"]
        else:
            first = [f"{b} has a lower unit price, but buying {other['packs']} whole packs leaves {other['surplus']} extra units",
                     f"{b} charges less per unit, although its full packs supply {other['received']} units"]
    else:
        first = ([f"{a} ke {best['packs']} packs se {best['received']} units milte hain",
                  f"{a} se order poora karne ke liye {best['packs']} packs chahiye"]
                 if urdu else [f"{a} supplies {best['received']} units in {best['packs']} whole packs",
                               f"The order requires {best['packs']} full packs from {a}"])
    components = [('delivery', 'delivery', 'delivery'), ('otherFees', 'other fees', 'doosri fees'),
                  ('subtotal', 'goods before discounts', 'discount se pehle samaan')]
    drivers = [(other[k]-best[k], k, en, ru) for k,en,ru in components]
    drivers.append((best['discountAmount']-other['discountAmount'], 'discountAmount', 'discount', 'discount'))
    advantage, key, en, ru = max(drivers)
    bv, ov = price(best[key]), price(other[key])
    if key == 'discountAmount' and advantage > 0:
        second = ([f"{a} ka discount {bv} hai aur {b} ka {ov}", f"{a} par {bv} ki chhoot milti hai jabke {b} par {ov}"]
                  if urdu else [f"{a} receives a {bv} discount versus {ov} for {b}",f"The discount is {bv} for {a} and {ov} for {b}"])
    else:
        second = ([f"{ru} ki raqam {a} ke liye {bv} aur {b} ke liye {ov} hai",f"{a} ke liye {ru} ka kharcha {bv} hai, jabke {b} ka {ov} hai"]
                  if urdu else [f"The cost of {en} is {bv} for {a} and {ov} for {b}",f"{a} costs {bv} for {en}, compared with {ov} for {b}"])
    return ('root ::= (first ". " second | second ". " first) "."\nfirst ::= ' +
            options(first) + '\nsecond ::= ' + options(second) + '\n')


class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        from hashlib import sha256
        key = os.environ.get('QUOTE_INTERNAL_SECRET','')
        size = int(self.headers.get('Content-Length','0'))
        if not key or size < 1 or size > 32000:
            self.send_error(403)
            return
        body = self.rfile.read(size)
        signature = hmac.new(key.encode(),body,sha256).hexdigest()
        if not hmac.compare_digest(signature,self.headers.get('X-Quote-Signature','')):
            self.send_error(403)
            return
        try:
            messages=json.loads(body)
            answer=complete(messages)
            data=json.dumps({'explanation':answer,'model':'Qwen1.5-0.5B-Chat'}).encode()
            self.send_response(200)
            self.send_header('Content-Type','application/json')
            self.end_headers()
            self.wfile.write(data)
        except Exception as error:
            print('Inference error:',type(error).__name__,str(error)[:220],flush=True)
            self.send_error(503)
