import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const code = await readFile(join(root, 'ui/admin.js'), 'utf8');

class Element {
  constructor() { this.children = []; this.listeners = {}; this.value = ''; this.textContent = ''; this.checked = false; this.disabled = false; this.className = ''; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  addEventListener(event, fn) { this.listeners[event] = fn; }
  scrollIntoView() {}
  focus() {}
  reportValidity() { return true; }
}

async function setup() {
  const names = ['form','status','list','new','reload','search','count','editor','form-title','name','price','priceStatus','category','note','visible','save','cancel'];
  const nodes = Object.fromEntries(names.map(name => [name, new Element()]));
  nodes.form.reset = () => { for (const field of ['name','price','category','note']) nodes[field].value = ''; nodes.priceStatus.value = 'sample'; nodes.visible.checked = false; };
  nodes.priceStatus.value = 'sample';
  let rows = [{ id:'one', name:'Gà hấp hành', price:130000, priceStatus:'actual', category:'gà', note:'', visible:true, revision:1 }];
  let calls = [];
  let failList = false;
  const fetch = async (url, options = {}) => {
    calls.push({ url, method:options.method || 'GET', body:options.body ? JSON.parse(options.body) : null });
    const method = options.method || 'GET';
    if (method === 'GET' && failList) throw new Error('Mất kết nối');
    if (method === 'POST') rows.push({ id:'new-item', ...JSON.parse(options.body), revision:1 });
    if (method === 'PATCH') {
      const id = decodeURIComponent(url.split('/').pop()), data = JSON.parse(options.body);
      const item = rows.find(row => row.id === id);
      if (!item || item.revision !== data.revision) return { ok:false, json:async()=>({ error:'Cần tải lại' }) };
      Object.assign(item, data, { revision:item.revision + 1 });
    }
    return { ok:true, json:async()=>({ items:rows.map(row => ({...row})) }) };
  };
  const document = { getElementById:id => nodes[id], createElement:() => new Element() };
  vm.runInNewContext(code, { document, fetch, Intl, console }, { filename:'admin.js' });
  await new Promise(resolve => setImmediate(resolve));
  return { nodes, get rows(){return rows;}, get calls(){return calls;}, failNextList(){failList=true;} };
}

test('tải và hiển thị danh sách ban đầu', async () => {
  const app = await setup();
  assert.equal(app.nodes.count.textContent, 'Đang hiển thị 1 / 1 món');
  assert.equal(app.nodes.list.children[0].children[0].children[0].textContent, 'Gà hấp hành');
});

test('thêm món gửi đúng dữ liệu và làm mới biểu mẫu', async () => {
  const app = await setup(), n = app.nodes;
  n.name.value='Ốc xào'; n.price.value='60000'; n.category.value='ốc_ếch'; n.visible.checked=true;
  await n.form.listeners.submit({ preventDefault(){} });
  assert.equal(app.calls.at(-2).method, 'POST');
  assert.equal(app.rows.length, 2);
  assert.equal(n.status.textContent, 'Đã thêm món.');
  assert.equal(n.name.value, '');
});

test('sửa món và ẩn món dùng revision để tránh ghi đè', async () => {
  const app=await setup(), n=app.nodes;
  n.list.children[0].children[1].children[0].listeners.click();
  n.price.value='140000';
  n.price.listeners.input();
  assert.equal(n.priceStatus.value, 'sample');
  await n.form.listeners.submit({ preventDefault(){} });
  assert.equal(app.rows[0].price, 140000);
  assert.equal(app.rows[0].priceStatus, 'sample');
  assert.equal(app.calls.find(c=>c.method==='PATCH').body.revision, 1);
  await n.list.children[0].children[1].children[1].listeners.click();
  assert.equal(app.rows[0].visible, false);
  assert.equal(app.rows[0].revision, 3);
});

test('chủ quán có thể xác nhận lại giá bán sau khi chỉnh giá', async () => {
  const app=await setup(), n=app.nodes;
  n.list.children[0].children[1].children[0].listeners.click();
  n.price.value='145000'; n.price.listeners.input();
  n.priceStatus.value='actual';
  await n.form.listeners.submit({ preventDefault(){} });
  assert.equal(app.rows[0].priceStatus, 'actual');
  assert.equal(app.calls.find(c=>c.method==='PATCH').body.priceStatus, 'actual');
});

test('sau khi tạo thành công nhưng tải lại lỗi, biểu mẫu không giữ dữ liệu để tránh thêm trùng', async () => {
  const app=await setup(), n=app.nodes;
  n.name.value='Món thử'; n.price.value='60000'; n.category.value='khác'; n.visible.checked=true;
  app.failNextList();
  await n.form.listeners.submit({ preventDefault(){} });
  assert.equal(app.rows.length, 2);
  assert.equal(n.name.value, '');
  assert.match(n.status.textContent, /Đã lưu món/);
});
