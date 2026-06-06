/* ═══════════════════════════════════════════════
   Book.Store — script.js
   Features: Fetch, Render, Cart (localStorage),
             Filter, Sort, Search, Dark Mode, Toast
   ═══════════════════════════════════════════════ */

'use strict';

/* ── State ─────────────────────────────────────── */
let allBooks      = [];   // master list from JSON
let filteredBooks = [];   // currently displayed
let cart          = JSON.parse(localStorage.getItem('bs-cart')) || [];
let activeFilter  = 'all';
let activeSort    = 'default';
let searchQuery   = '';

/* ── DOM refs ───────────────────────────────────── */
const booksGrid       = document.getElementById('books-grid');
const noResults       = document.getElementById('no-results');
const filterBar       = document.getElementById('filter-bar');
const sortSelect      = document.getElementById('sort-select');
const searchInput     = document.getElementById('search-input');
const cartBtn         = document.getElementById('cart-btn');
const cartClose       = document.getElementById('cart-close');
const cartOverlay     = document.getElementById('cart-overlay');
const cartSidebar     = document.getElementById('cart-sidebar');
const cartBadge       = document.getElementById('cart-badge');
const cartCountBadge  = document.getElementById('cart-count-badge');
const cartItemsList   = document.getElementById('cart-items');
const cartTotal       = document.getElementById('cart-total');
const cartEmpty       = document.getElementById('cart-empty');
const cartFooter      = document.getElementById('cart-footer');
const themeBtn        = document.getElementById('theme-btn');
const toast           = document.getElementById('toast');
const toastMsg        = document.getElementById('toast-msg');
const subscribeBtn    = document.getElementById('subscribe-btn');
const emailInput      = document.getElementById('email-input');

/* ═══════════════════════════════════════════════
   1. FETCH & RENDER
   ═══════════════════════════════════════════════ */
async function fetchBooks() {
  try {
    const res  = await fetch('books.json');
    if (!res.ok) throw new Error('Network response was not ok');
    allBooks = await res.json();
    filteredBooks = [...allBooks];
    renderBooks(filteredBooks);
  } catch (err) {
    booksGrid.innerHTML = `<p style="color:red;grid-column:1/-1;text-align:center;">
      Failed to load books. Make sure books.json is in the same folder.<br>
      <small>${err.message}</small>
    </p>`;
    console.error('Fetch error:', err);
  }
}

function buildStars(rating) {
  const full  = Math.floor(rating);
  const half  = rating % 1 >= 0.5;
  let stars   = '★'.repeat(full);
  if (half) stars += '½';
  return stars;
}

function renderBooks(books) {
  /* Clear everything except the no-results placeholder */
  Array.from(booksGrid.querySelectorAll('.book-item')).forEach(el => el.remove());

  if (books.length === 0) {
    noResults.style.display = 'block';
    return;
  }
  noResults.style.display = 'none';

  const fragment = document.createDocumentFragment();

  books.forEach((book, i) => {
    const inCart = cart.find(c => c.id === book.id);

    const item = document.createElement('div');
    item.className = 'book-item';
    item.style.animationDelay = `${i * 60}ms`;
    item.dataset.id = book.id;

    item.innerHTML = `
      <div class="book-cover ${book.coverClass}">
        <div class="book-cover-title">${book.title}</div>
        <span class="book-category-badge">${book.category}</span>
      </div>
      <div class="book-info">
        <h3 class="book-title">${book.title}</h3>
        <p class="book-author">${book.author}</p>
        <div class="book-meta">
          <span class="book-rating" title="${book.rating} / 5">${buildStars(book.rating)} ${book.rating}</span>
        </div>
        <div class="book-footer">
          <span class="book-price">$${book.price.toFixed(2)}</span>
          <button class="btn-add ${inCart ? 'in-cart' : ''}" data-id="${book.id}">
            ${inCart ? '✔ Added' : 'Add +'}
          </button>
        </div>
      </div>
    `;
    fragment.appendChild(item);
  });

  booksGrid.appendChild(fragment);

  /* Delegate clicks on add buttons */
  booksGrid.querySelectorAll('.btn-add').forEach(btn => {
    btn.addEventListener('click', () => handleAddToCart(Number(btn.dataset.id)));
  });
}

/* ═══════════════════════════════════════════════
   2. FILTER
   ═══════════════════════════════════════════════ */
filterBar.addEventListener('click', e => {
  const btn = e.target.closest('.filter-btn');
  if (!btn) return;

  filterBar.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');

  activeFilter = btn.dataset.filter;
  applyFiltersAndSort();
});

/* ═══════════════════════════════════════════════
   3. SORT
   ═══════════════════════════════════════════════ */
sortSelect.addEventListener('change', () => {
  activeSort = sortSelect.value;
  applyFiltersAndSort();
});

/* ═══════════════════════════════════════════════
   4. SEARCH
   ═══════════════════════════════════════════════ */
searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value.trim().toLowerCase();
  applyFiltersAndSort();
});

/* ── Master pipeline: filter → search → sort → render ── */
function applyFiltersAndSort() {
  let result = [...allBooks];

  /* Filter by category */
  if (activeFilter !== 'all') {
    result = result.filter(b => b.category === activeFilter);
  }

  /* Search by title or author */
  if (searchQuery) {
    result = result.filter(b =>
      b.title.toLowerCase().includes(searchQuery) ||
      b.author.toLowerCase().includes(searchQuery)
    );
  }

  /* Sort */
  switch (activeSort) {
    case 'price-asc':
      result.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      result.sort((a, b) => b.price - a.price);
      break;
    case 'rating':
      result.sort((a, b) => b.rating - a.rating);
      break;
    default:
      /* Keep original JSON order */
      result.sort((a, b) => a.id - b.id);
  }

  filteredBooks = result;
  renderBooks(filteredBooks);
}

/* ═══════════════════════════════════════════════
   5. CART (localStorage)
   ═══════════════════════════════════════════════ */
function saveCart() {
  localStorage.setItem('bs-cart', JSON.stringify(cart));
}

function handleAddToCart(id) {
  const book     = allBooks.find(b => b.id === id);
  if (!book) return;

  const existing = cart.find(c => c.id === id);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ ...book, qty: 1 });
  }

  saveCart();
  updateCartUI();
  renderBooks(filteredBooks);   // refresh button states
  showToast(`"${book.title}" added to cart!`);
}

function removeFromCart(id) {
  cart = cart.filter(c => c.id !== id);
  saveCart();
  updateCartUI();
  renderBooks(filteredBooks);
}

function changeQty(id, delta) {
  const item = cart.find(c => c.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    removeFromCart(id);
    return;
  }
  saveCart();
  updateCartUI();
}

function updateCartUI() {
  const totalQty   = cart.reduce((sum, c) => sum + c.qty, 0);
  const totalPrice = cart.reduce((sum, c) => sum + c.price * c.qty, 0);

  /* Badge counts */
  cartBadge.textContent      = totalQty;
  cartCountBadge.textContent = `${totalQty} item${totalQty !== 1 ? 's' : ''}`;
  cartTotal.textContent      = `$${totalPrice.toFixed(2)}`;

  /* Empty / footer visibility */
  if (cart.length === 0) {
    cartEmpty.style.display       = 'flex';
    cartFooter.style.display      = 'none';
    cartItemsList.style.display   = 'none';
  } else {
    cartEmpty.style.display       = 'none';
    cartFooter.style.display      = 'block';
    cartItemsList.style.display   = 'block';
  }

  /* Render cart line items */
  cartItemsList.innerHTML = '';
  cart.forEach(item => {
    const li = document.createElement('li');
    li.className = 'cart-item';
    li.innerHTML = `
      <div class="cart-item__cover ${item.coverClass}"></div>
      <div class="cart-item__info">
        <p class="cart-item__title">${item.title}</p>
        <p class="cart-item__author">${item.author}</p>
        <p class="cart-item__price">$${(item.price * item.qty).toFixed(2)}</p>
      </div>
      <div class="cart-item__controls">
        <button class="qty-btn" data-id="${item.id}" data-delta="-1">−</button>
        <span class="qty-num">${item.qty}</span>
        <button class="qty-btn" data-id="${item.id}" data-delta="1">+</button>
        <button class="remove-btn" data-id="${item.id}" title="Remove">✕</button>
      </div>
    `;
    cartItemsList.appendChild(li);
  });

  /* Qty & remove button listeners */
  cartItemsList.querySelectorAll('.qty-btn').forEach(btn => {
    btn.addEventListener('click', () =>
      changeQty(Number(btn.dataset.id), Number(btn.dataset.delta))
    );
  });
  cartItemsList.querySelectorAll('.remove-btn').forEach(btn => {
    btn.addEventListener('click', () => removeFromCart(Number(btn.dataset.id)));
  });
}

/* ═══════════════════════════════════════════════
   6. UI TOGGLES — Cart Sidebar & Dark Mode
   ═══════════════════════════════════════════════ */
function openCart() {
  cartSidebar.classList.add('open');
  cartOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeCart() {
  cartSidebar.classList.remove('open');
  cartOverlay.classList.remove('open');
  document.body.style.overflow = '';
}

cartBtn.addEventListener('click', openCart);
cartClose.addEventListener('click', closeCart);
cartOverlay.addEventListener('click', closeCart);

/* Dark mode */
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
if (prefersDark) {
  document.documentElement.setAttribute('data-theme', 'dark');
  themeBtn.textContent = '☀️';
}

themeBtn.addEventListener('click', () => {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  document.documentElement.setAttribute('data-theme', isDark ? 'light' : 'dark');
  themeBtn.textContent = isDark ? '🌙' : '☀️';
});

/* ═══════════════════════════════════════════════
   7. TOAST
   ═══════════════════════════════════════════════ */
let toastTimer = null;

function showToast(message) {
  toastMsg.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}

/* ═══════════════════════════════════════════════
   8. NEWSLETTER
   ═══════════════════════════════════════════════ */
subscribeBtn.addEventListener('click', () => {
  const email = emailInput.value.trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email)) {
    showToast('Please enter a valid email address.');
    return;
  }
  emailInput.value = '';
  showToast('🎉 You\'re subscribed! Welcome to the club.');
});

/* ═══════════════════════════════════════════════
   INIT
   ═══════════════════════════════════════════════ */
(async function init() {
  await fetchBooks();
  updateCartUI();   // restore cart from localStorage on page load
})();