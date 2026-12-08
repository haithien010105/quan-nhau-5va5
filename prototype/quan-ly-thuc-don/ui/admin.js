(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const form = $('form'), status = $('status'), list = $('list');
  const currency = new Intl.NumberFormat('vi-VN');
  let items = [], editing = null, busy = false;
  const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
  function announce(message) { status.textContent = message; }
  function setBusy(value) { busy = value; $('save').disabled = value; $('reload').disabled = value; }
  async function request(path, options = {}) {
    const response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...options });
    let body;
    try { body = await response.json(); } catch { throw new Error('Không nhận được dữ liệu hợp lệ từ máy chủ.'); }
    if (!response.ok) throw new Error(body.error || 'Không thể thực hiện yêu cầu.');
    return body;
  }
  function reset() {
    editing = null; form.reset(); $('visible').checked = true;
    $('form-title').textContent = 'Thêm món mới'; $('cancel').textContent = 'Làm mới';
  }
  function startEdit(item) {
    editing = { id: item.id, revision: item.revision, price: item.price };
    for (const key of ['name', 'price', 'category', 'note']) $(key).value = item[key];
    $('priceStatus').value = item.priceStatus === 'actual' ? 'actual' : 'sample';
    $('visible').checked = item.visible;
    $('form-title').textContent = 'Chỉnh sửa món'; $('cancel').textContent = 'Hủy chỉnh sửa';
    $('editor').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('name').focus({ preventScroll: true });
  }
  function render() {
    list.replaceChildren();
    const visibleItems = items.filter(item => normalize(item.name).includes(normalize($('search').value)));
    $('count').textContent = `Đang hiển thị ${visibleItems.length} / ${items.length} món`;
    if (!visibleItems.length) { const empty = document.createElement('p'); empty.className = 'empty'; empty.textContent = 'Không có món phù hợp.'; list.append(empty); return; }
    for (const item of visibleItems) {
      const row = document.createElement('article'); row.className = 'item';
      const text = document.createElement('div'), name = document.createElement('strong'), detail = document.createElement('small');
      name.textContent = item.name;
      const priceLabel = item.priceStatus === 'actual' ? 'Giá bán đã xác nhận' : 'Giá mẫu';
      detail.textContent = `${currency.format(item.price)}đ · ${priceLabel} · ${item.visible ? 'Đang hiện' : 'Đang ẩn'}`;
      if (!item.visible) detail.className = 'hidden-badge';
      text.append(name, detail);
      const actions = document.createElement('div'); actions.className = 'item-actions';
      const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'secondary'; edit.textContent = 'Sửa';
      edit.addEventListener('click', () => startEdit(item));
      const toggle = document.createElement('button'); toggle.type = 'button'; toggle.className = 'secondary'; toggle.textContent = item.visible ? 'Ẩn món' : 'Hiện món';
      toggle.addEventListener('click', async () => {
        if (busy) return;
        setBusy(true); announce('Đang lưu thay đổi…');
        try {
          await request(`/api/admin/dishes/${encodeURIComponent(item.id)}`, { method:'PATCH', headers:{'content-type':'application/json'}, body:JSON.stringify({ revision:item.revision, visible:!item.visible }) });
          if (editing?.id === item.id) reset();
          await load(); announce('Đã cập nhật trạng thái món.');
        } catch (error) { announce(error.message); }
        finally { setBusy(false); }
      });
      actions.append(edit, toggle); row.append(text, actions); list.append(row);
    }
  }
  async function load() { const result = await request('/api/admin/dishes'); items = result.items; render(); }
  $('reload').addEventListener('click', async () => {
    if (busy) return; setBusy(true); announce('Đang tải thực đơn…');
    try { await load(); reset(); announce('Đã tải lại thực đơn.'); }
    catch (error) { announce(error.message); } finally { setBusy(false); }
  });
  $('search').addEventListener('input', render);
  $('price').addEventListener('input', () => {
    if (editing && Number($('price').value) !== editing.price && $('priceStatus').value === 'actual') {
      $('priceStatus').value = 'sample';
      announce('Giá đã thay đổi. Hãy xác nhận lại trạng thái giá trước khi lưu.');
    }
  });
  $('new').addEventListener('click', () => { reset(); $('editor').scrollIntoView({ behavior:'smooth', block:'start' }); $('name').focus({ preventScroll:true }); });
  $('cancel').addEventListener('click', reset);
  form.addEventListener('submit', async event => {
    event.preventDefault(); if (busy || !form.reportValidity()) return;
    const price = Number($('price').value);
    if (!Number.isSafeInteger(price) || price < 0 || price > 1000000000) { announce('Giá cần là số nguyên hợp lệ.'); return; }
    const data = { name:$('name').value.trim(), price, priceStatus:$('priceStatus').value, category:$('category').value, note:$('note').value.trim(), visible:$('visible').checked };
    if (!data.name) { announce('Vui lòng nhập tên món.'); $('name').focus(); return; }
    const wasEditing = editing !== null;
    const path = wasEditing ? `/api/admin/dishes/${encodeURIComponent(editing.id)}` : '/api/admin/dishes';
    if (wasEditing) data.revision = editing.revision;
    setBusy(true); announce('Đang lưu món…');
    try {
      await request(path, { method:wasEditing?'PATCH':'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(data) });
      reset();
      try { await load(); announce(wasEditing?'Đã cập nhật món.':'Đã thêm món.'); }
      catch { announce('Đã lưu món, nhưng chưa tải lại được danh sách. Hãy bấm Tải lại.'); }
    }
    catch (error) { announce(error.message); }
    finally { setBusy(false); }
  });
  setBusy(true);
  load().then(() => announce('')).catch(error => announce(error.message)).finally(() => setBusy(false));
})();
