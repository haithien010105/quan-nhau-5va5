(() => {
  'use strict';
  const items = window.MENU_ITEMS;
  const grid = document.querySelector('#menu-grid');
  const search = document.querySelector('#search');
  const count = document.querySelector('#menu-count');
  const empty = document.querySelector('#empty');
  const more = document.querySelector('#show-more');
  const filters = [...document.querySelectorAll('.filter')];
  const categories = { 'bò': 'MÓN BÒ & LÒNG', 'gà': 'GÀ & TRỨNG NON', 'cá_hải_sản': 'CÁ & HẢI SẢN', 'ốc_ếch': 'ỐC & ẾCH', 'rau': 'KHỔ QUA & RAU', 'khác': 'MÓN KHÁC' };
  const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
  const money = new Intl.NumberFormat('vi-VN');
  let selected = 'all';
  let limit = 12;
  function render() {
    const query = normalize(search.value);
    const matches = items.filter(item => (selected === 'all' || item.category === selected) && normalize(item.name).includes(query));
    const shown = matches.slice(0, limit);
    grid.replaceChildren(...shown.map(item => {
      const article = document.createElement('article');
      article.className = 'dish';
      const top = document.createElement('div'); top.className = 'dish-top';
      const category = document.createElement('span'); category.textContent = categories[item.category];
      const mark = document.createElement('span'); mark.className = 'dish-star'; mark.setAttribute('aria-hidden', 'true'); mark.textContent = '✳';
      top.append(category, mark);
      const heading = document.createElement('h3'); heading.textContent = item.name;
      const bottom = document.createElement('div'); bottom.className = 'dish-bottom';
      const note = document.createElement('span'); note.textContent = item.note || 'Giá tham khảo';
      const price = document.createElement('strong'); price.textContent = money.format(item.price) + 'đ';
      bottom.append(note, price); article.append(top, heading, bottom); return article;
    }));
    count.textContent = matches.length ? `Hiển thị ${shown.length} / ${matches.length} món` : 'Không có món phù hợp';
    empty.hidden = matches.length !== 0;
    more.hidden = matches.length <= limit;
    more.textContent = `Xem thêm món (${matches.length - shown.length})`;
  }
  filters.forEach(button => button.addEventListener('click', () => {
    selected = button.dataset.category; limit = 12;
    filters.forEach(el => { const active = el === button; el.classList.toggle('active', active); el.setAttribute('aria-pressed', String(active)); });
    render();
  }));
  search.addEventListener('input', () => { limit = 12; render(); });
  more.addEventListener('click', () => { limit += 12; render(); });
  render();
})();
