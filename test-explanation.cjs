const assert = require('node:assert/strict');
const handler = require('./api/explain.js');

async function run(language, offers, origin = 'https://callmemrsheeqa-oss.github.io') {
  const req = {method:'POST', headers:{origin},
    body:{language,quantity:100,offers}};
  const res = {setHeader(){}, status(code){this.code=code; return this;},
    json(body){this.body=body;return this;}, end(){return this;}};
  await handler(req,res);
  return res;
}
(async () => {
  process.env.QUOTE_INTERNAL_SECRET = 'local-test-only';
  const originalFetch = global.fetch;
  const originalKey = process.env.AI_GATEWAY_API_KEY;
  delete process.env.AI_GATEWAY_API_KEY;
  try {
    for(const language of ['English','Roman Urdu']){
      global.fetch = async (url,options) => {
        const messages = JSON.parse(options.body);
        const facts = JSON.parse(messages[1].content);
        assert.equal(facts.language,language);
        assert.deepEqual(facts.ranked,['[A2]','[A1]']);
        assert.equal(facts.savingsVsNext,300);
        assert.equal(facts.offers[0].surplus,8);
        assert.equal(facts.offers[0].subtotal,10800);
        assert.equal(facts.offers[0].total,11300);
        assert.equal(facts.offers[1].total,11000);
        assert.deepEqual(facts.offers[2].missing,['delivery']);
        return Response.json({model:'test-double',explanation:'Test response.'});
      };
      const res=await run(language,[[12,1200,500,0,0],[10,1100,0,0,0],[5,600,null,0,0]]);
      assert.equal(res.code,200);
      const vercel = await run(language,[[12,1200,500,0,0],[10,1100,0,0,0],[5,600,null,0,0]],'https://caspam-quote-explainer.vercel.app');
      assert.equal(vercel.code,200);
    }
    assert.equal((await run('English',[[1,100,0,0,0],[1,90,null,0,0]])).code,400);
    assert.equal((await run('English', [], 'https://example.com')).code,403);
    global.fetch = async()=>{throw Error('Offline');};
    assert.equal((await run('English',[[1,100,0,0,0],[1,100,0,0,0]])).code,503);
  } finally {
    global.fetch=originalFetch;
    if(originalKey!==undefined) process.env.AI_GATEWAY_API_KEY=originalKey;
    delete process.env.QUOTE_INTERNAL_SECRET;
  }
  console.log('Explanation facts, languages, missing charges and model failure passed.');
})().catch(err=>{console.error(err);process.exitCode=1;});
