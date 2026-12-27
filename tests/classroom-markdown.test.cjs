const assert=require('node:assert/strict'),{test}=require('node:test'),M=require('../assets/dashboard/dashboard-markdown.js');
test('common Markdown formatting and code is escaped',()=>{
  assert.equal(M.inline('**bold** *italic* ~~old~~ '+String.fromCharCode(96)+'a < b'+String.fromCharCode(96)),'<strong>bold</strong> <em>italic</em> <del>old</del> <code>a &lt; b</code>');
  assert.equal(M.inline('snake_case and x * 3'),'snake_case and x * 3');
  assert.match(M.block('# Goal\n\n- First\n- Second\n\n> Think'),/<h3>Goal<\/h3><ul><li>First<\/li><li>Second<\/li><\/ul><blockquote>Think<\/blockquote>/);
  assert.match(M.block('~~~python\nprint("<tag>")\n~~~'),/<pre><code>print\(&quot;&lt;tag&gt;&quot;\)<\/code><\/pre>/);
});
test('only safe generated markup and HTTPS links',()=>{
  const input='<script>alert(1)</script>\n<img src=x onerror=alert(1)>\n[bad](javascript:alert(1))\n[good](https://example.com/)';
  const html=M.block(input);assert.doesNotMatch(html,/<script|<img|href="javascript:/);assert.match(html,/href="https:\/\/example.com\/"/);
  assert.equal(M.inline('[text](https://example.com/)',0,false),'[text](https://example.com/)');
});
