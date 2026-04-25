/**
 * Web3 Daily — Main Application
 * Single Page Application with LocalStorage persistence
 */

// ============================================
// STATE MANAGEMENT
// ============================================
const state = {
    currentPage: 'home',
    articles: [],
    cryptoData: [],
    theme: localStorage.getItem('theme') || 'dark',
    searchQuery: '',
    editingArticle: null
};

// ============================================
// UTILITIES
// ============================================
const utils = {
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    },

    formatDate(dateStr) {
        const date = new Date(dateStr);
        return new Intl.DateTimeFormat('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        }).format(date);
    },

    formatNumber(num) {
        if (num >= 1e9) return (num / 1e9).toFixed(2) + 'B';
        if (num >= 1e6) return (num / 1e6).toFixed(2) + 'M';
        if (num >= 1e3) return (num / 1e3).toFixed(2) + 'K';
        return num.toString();
    },

    formatPrice(price) {
        if (price >= 1) return '$' + price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        if (price >= 0.01) return '$' + price.toFixed(4);
        return '$' + price.toFixed(6);
    },

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    readingTime(content) {
        const wordsPerMinute = 200;
        const words = content.trim().split(/\s+/).length;
        return Math.ceil(words / wordsPerMinute);
    },

    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },

    getTagColor(tag) {
        const colors = ['cyan', 'purple', 'green', 'pink', 'orange', 'blue'];
        let hash = 0;
        for (let i = 0; i < tag.length; i++) hash = tag.charCodeAt(i) + ((hash << 5) - hash);
        return colors[Math.abs(hash) % colors.length];
    }
};

// ============================================
// TOAST NOTIFICATIONS
// ============================================
const toast = {
    container: document.getElementById('toastContainer'),

    show(message, type = 'info', duration = 4000) {
        const el = document.createElement('div');
        el.className = `toast toast-${type}`;

        const icons = {
            success: '✓',
            error: '✕',
            info: 'ℹ',
            warning: '⚠'
        };

        el.innerHTML = `
            <span style="font-size:1.2rem">${icons[type]}</span>
            <span>${utils.escapeHtml(message)}</span>
        `;

        this.container.appendChild(el);

        setTimeout(() => {
            el.classList.add('hiding');
            setTimeout(() => el.remove(), 300);
        }, duration);
    }
};

// ============================================
// ARTICLE STORAGE
// ============================================
const articleStore = {
    STORAGE_KEY: 'web3daily_articles',

    getAll() {
        try {
            const data = localStorage.getItem(this.STORAGE_KEY);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('Error reading articles:', e);
            return [];
        }
    },

    save(articles) {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(articles));
            state.articles = articles;
        } catch (e) {
            toast.show('Gagal menyimpan artikel. Storage mungkin penuh.', 'error');
        }
    },

    add(article) {
        const articles = this.getAll();
        article.id = utils.generateId();
        article.createdAt = new Date().toISOString();
        article.updatedAt = article.createdAt;
        articles.unshift(article);
        this.save(articles);
        return article;
    },

    update(id, updates) {
        const articles = this.getAll();
        const idx = articles.findIndex(a => a.id === id);
        if (idx !== -1) {
            articles[idx] = { ...articles[idx], ...updates, updatedAt: new Date().toISOString() };
            this.save(articles);
            return articles[idx];
        }
        return null;
    },

    delete(id) {
        const articles = this.getAll().filter(a => a.id !== id);
        this.save(articles);
    },

    getById(id) {
        return this.getAll().find(a => a.id === id);
    },

    search(query) {
        const q = query.toLowerCase();
        return this.getAll().filter(a => 
            a.title.toLowerCase().includes(q) ||
            a.content.toLowerCase().includes(q) ||
            a.tags.some(t => t.toLowerCase().includes(q)) ||
            a.excerpt.toLowerCase().includes(q)
        );
    },

    getByTag(tag) {
        return this.getAll().filter(a => a.tags.includes(tag));
    },

    export() {
        const data = JSON.stringify(this.getAll(), null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `web3daily-articles-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
    },

    import(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const articles = JSON.parse(e.target.result);
                    if (Array.isArray(articles)) {
                        this.save(articles);
                        resolve(articles.length);
                    } else {
                        reject(new Error('Format file tidak valid'));
                    }
                } catch (err) {
                    reject(err);
                }
            };
            reader.readAsText(file);
        });
    }
};

// Initialize articles
state.articles = articleStore.getAll();

// ============================================
// CRYPTO API (CoinGecko)
// ============================================
const cryptoAPI = {
    async fetchPrices() {
        try {
            const response = await fetch(
                'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=20&page=1&sparkline=true&price_change_percentage=24h'
            );
            if (!response.ok) throw new Error('API Error');
            const data = await response.json();
            state.cryptoData = data;
            this.renderTicker(data);
            return data;
        } catch (error) {
            console.error('Crypto fetch error:', error);
            const ticker = document.getElementById('tickerContent');
            if (ticker) {
                ticker.innerHTML = '<span class="ticker-loading">Gagal memuat data pasar. Coba lagi nanti.</span>';
            }
            return [];
        }
    },

    renderTicker(coins) {
        const ticker = document.getElementById('tickerContent');
        if (!coins.length || !ticker) return;

        const items = coins.map(coin => {
            const change = coin.price_change_percentage_24h;
            const changeClass = change >= 0 ? 'up' : 'down';
            const changeIcon = change >= 0 ? '▲' : '▼';
            const price = utils.formatPrice(coin.current_price);

            return `
                <div class="ticker-item">
                    <span class="coin-symbol">${coin.symbol.toUpperCase()}</span>
                    <span class="coin-price">${price}</span>
                    <span class="coin-change ${changeClass}">${changeIcon} ${Math.abs(change).toFixed(2)}%</span>
                </div>
            `;
        }).join('');

        ticker.innerHTML = items + items;
    },

    renderMarketPage(container) {
        if (!state.cryptoData.length) {
            container.innerHTML = `
                <div class="container">
                    <div class="market-header">
                        <h1>Pasar Kripto <span class="gradient-text">Live</span></h1>
                        <p>Data real-time dari CoinGecko API</p>
                    </div>
                    <div class="empty-state">
                        <div class="empty-state-icon">⏳</div>
                        <h3>Memuat Data Pasar...</h3>
                        <p>Silakan tunggu sebentar.</p>
                    </div>
                </div>
            `;
            return;
        }

        const cards = state.cryptoData.map(coin => {
            const change = coin.price_change_percentage_24h;
            const changeClass = change >= 0 ? 'up' : 'down';
            const changeIcon = change >= 0 ? '▲' : '▼';
            const sparklineData = coin.sparkline_in_7d?.price || [];
            const canvasId = `spark-${coin.id}`;

            return `
                <div class="market-card">
                    <div class="card-glow"></div>
                    <div class="market-card-header">
                        <div class="market-card-icon">
                            <img src="${coin.image}" alt="${coin.name}" width="32" height="32" style="border-radius:50%">
                        </div>
                        <div class="market-card-info">
                            <h3>${coin.name}</h3>
                            <span>${coin.symbol.toUpperCase()}</span>
                        </div>
                    </div>
                    <div class="market-card-price">${utils.formatPrice(coin.current_price)}</div>
                    <div class="market-card-change ${changeClass}">${changeIcon} ${Math.abs(change).toFixed(2)}%</div>
                    <canvas id="${canvasId}" class="sparkline" width="280" height="60"></canvas>
                    <div class="market-card-stats">
                        <div class="market-stat">
                            <span class="market-stat-label">Market Cap</span>
                            <span class="market-stat-value">$${utils.formatNumber(coin.market_cap)}</span>
                        </div>
                        <div class="market-stat">
                            <span class="market-stat-label">Volume 24h</span>
                            <span class="market-stat-value">$${utils.formatNumber(coin.total_volume)}</span>
                        </div>
                        <div class="market-stat">
                            <span class="market-stat-label">High 24h</span>
                            <span class="market-stat-value">${utils.formatPrice(coin.high_24h)}</span>
                        </div>
                        <div class="market-stat">
                            <span class="market-stat-label">Low 24h</span>
                            <span class="market-stat-value">${utils.formatPrice(coin.low_24h)}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        container.innerHTML = `
            <div class="container">
                <div class="market-header">
                    <h1>Pasar Kripto <span class="gradient-text">Live</span></h1>
                    <p>Data real-time dari CoinGecko API - Diperbarui setiap 60 detik</p>
                </div>
                <div class="market-grid">
                    ${cards}
                </div>
                <div class="market-last-update">
                    Terakhir diperbarui: ${new Date().toLocaleString('id-ID')}
                    <button class="btn btn-sm btn-secondary" onclick="cryptoAPI.fetchPrices()" style="margin-left:1rem">
                        Refresh
                    </button>
                </div>
            </div>
        `;

        setTimeout(() => {
            state.cryptoData.forEach(coin => {
                if (coin.sparkline_in_7d?.price) {
                    this.drawSparkline(`spark-${coin.id}`, coin.sparkline_in_7d.price, coin.price_change_percentage_24h >= 0);
                }
            });
        }, 100);
    },

    drawSparkline(canvasId, data, isPositive) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;

        ctx.clearRect(0, 0, width, height);

        const min = Math.min(...data);
        const max = Math.max(...data);
        const range = max - min || 1;

        const color = isPositive ? '#00ff88' : '#ff006e';

        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        data.forEach((point, i) => {
            const x = (i / (data.length - 1)) * width;
            const y = height - ((point - min) / range) * (height - 10) - 5;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });

        ctx.stroke();

        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        const gradient = ctx.createLinearGradient(0, 0, 0, height);
        gradient.addColorStop(0, isPositive ? 'rgba(0,255,136,0.2)' : 'rgba(255,0,110,0.2)');
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gradient;
        ctx.fill();
    }
};

// ============================================
// ROUTER
// ============================================
const router = {
    routes: {
        home: () => pages.home(),
        articles: () => pages.articles(),
        article: (id) => pages.article(id),
        market: () => pages.market(),
        write: () => pages.write(),
        edit: (id) => pages.write(id)
    },

    navigate(page, param = null) {
        state.currentPage = page;

        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.toggle('active', link.dataset.page === page);
        });

        document.getElementById('navLinks').classList.remove('active');
        document.getElementById('mobileMenuBtn').classList.remove('active');

        window.scrollTo(0, 0);

        const main = document.getElementById('mainContent');
        const renderer = this.routes[page];
        if (renderer) {
            main.innerHTML = '<div class="page">' + renderer(param) + '</div>';

            if (window.hljs) {
                document.querySelectorAll('pre code').forEach(block => hljs.highlightElement(block));
            }

            this.setupReveal();
        }
    },

    setupReveal() {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('active');
                }
            });
        }, { threshold: 0.1 });

        document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
    }
};

// ============================================
// PAGE RENDERERS
// ============================================
const pages = {
    home() {
        const recentArticles = state.articles.slice(0, 3);
        const tags = [...new Set(state.articles.flatMap(a => a.tags))].slice(0, 8);

        return `
            <section class="hero">
                <div class="hero-badge">
                    <span class="pulse"></span>
                    <span>Web3 Blog Terdesentralisasi</span>
                </div>
                <h1 class="hero-title">
                    Tulis & Jelajahi<br>
                    <span class="gradient-text">Dunia Web3</span>
                </h1>
                <p class="hero-subtitle">
                    Platform blog modern dengan harga kripto live, editor markdown, 
                    dan penyimpanan lokal. Miliki data Anda sepenuhnya.
                </p>
                <div class="hero-actions">
                    <button class="btn btn-primary shimmer" onclick="router.navigate('write')">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        Mulai Menulis
                    </button>
                    <button class="btn btn-secondary" onclick="router.navigate('articles')">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                        Baca Artikel
                    </button>
                </div>
            </section>

            <section class="container">
                <div class="section-header">
                    <h2><span class="icon">✨</span> Fitur Unggulan</h2>
                </div>
                <div class="features-grid">
                    <div class="feature-card reveal">
                        <div class="feature-icon">📈</div>
                        <h3>Harga Live</h3>
                        <p>Pantau pergerakan harga kripto real-time dari CoinGecko API langsung di dashboard.</p>
                    </div>
                    <div class="feature-card reveal">
                        <div class="feature-icon">📝</div>
                        <h3>Editor Markdown</h3>
                        <p>Tulis artikel dengan format markdown lengkap, preview real-time, dan syntax highlighting.</p>
                    </div>
                    <div class="feature-card reveal">
                        <div class="feature-icon">💾</div>
                        <h3>Penyimpanan Lokal</h3>
                        <p>Semua artikel tersimpan di browser Anda. Export/Import kapan saja dalam format JSON.</p>
                    </div>
                    <div class="feature-card reveal">
                        <div class="feature-icon">🔍</div>
                        <h3>Pencarian Cepat</h3>
                        <p>Temukan artikel berdasarkan judul, konten, atau tag dengan pencarian instan.</p>
                    </div>
                </div>
            </section>

            ${recentArticles.length > 0 ? `
            <section class="container">
                <div class="section-header">
                    <h2><span class="icon">📝</span> Artikel Terbaru</h2>
                    <a href="#" onclick="router.navigate('articles')">Lihat Semua →</a>
                </div>
                <div class="articles-grid">
                    ${recentArticles.map(article => this.renderArticleCard(article)).join('')}
                </div>
            </section>
            ` : `
            <section class="container">
                <div class="section-header">
                    <h2><span class="icon">📝</span> Artikel Terbaru</h2>
                </div>
                <div class="empty-state">
                    <div class="empty-state-icon">📝</div>
                    <h3>Belum Ada Artikel</h3>
                    <p>Mulai tulis artikel pertama Anda tentang Web3, blockchain, atau topik menarik lainnya.</p>
                    <button class="btn btn-primary" onclick="router.navigate('write')">Tulis Artikel Pertama</button>
                </div>
            </section>
            `}

            ${tags.length > 0 ? `
            <section class="container" style="padding-bottom: var(--space-2xl)">
                <div class="section-header">
                    <h2><span class="icon">🏷️</span> Topik Populer</h2>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:center">
                    ${tags.map(tag => `
                        <button class="tag tag-${utils.getTagColor(tag)}" onclick="filterByTag('${utils.escapeHtml(tag)}')" style="cursor:pointer;font-size:0.9rem;padding:8px 20px">
                            ${utils.escapeHtml(tag)}
                        </button>
                    `).join('')}
                </div>
            </section>
            ` : ''}
        `;
    },

    articles() {
        const articles = state.articles;
        const allTags = [...new Set(articles.flatMap(a => a.tags))];

        return `
            <section class="container">
                <div class="article-header" style="padding-bottom: var(--space-lg)">
                    <h1>Semua <span class="gradient-text">Artikel</span></h1>
                    <p style="color: var(--text-secondary); margin-top: var(--space-sm)">
                        ${articles.length} artikel tersimpan secara lokal
                    </p>
                    ${allTags.length > 0 ? `
                    <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:var(--space-md)">
                        <button class="tag tag-cyan" onclick="showAllArticles()" style="cursor:pointer">Semua</button>
                        ${allTags.map(tag => `
                            <button class="tag tag-${utils.getTagColor(tag)}" onclick="filterByTag('${utils.escapeHtml(tag)}')" style="cursor:pointer">
                                ${utils.escapeHtml(tag)}
                            </button>
                        `).join('')}
                    </div>
                    ` : ''}
                </div>

                ${articles.length > 0 ? `
                <div class="articles-grid" id="articlesGrid">
                    ${articles.map(article => this.renderArticleCard(article)).join('')}
                </div>
                ` : `
                <div class="empty-state">
                    <div class="empty-state-icon">📭</div>
                    <h3>Belum Ada Artikel</h3>
                    <p>Mulai tulis artikel pertama Anda.</p>
                    <button class="btn btn-primary" onclick="router.navigate('write')" style="margin-top:var(--space-md)">
                        Tulis Artikel
                    </button>
                </div>
                `}
            </section>
        `;
    },

    article(id) {
        const article = articleStore.getById(id);
        if (!article) {
            return `
                <div class="container" style="padding: var(--space-2xl) 0; text-align: center">
                    <div class="empty-state-icon">😕</div>
                    <h2>Artikel Tidak Ditemukan</h2>
                    <p>Artikel yang Anda cari mungkin telah dihapus.</p>
                    <button class="btn btn-primary" onclick="router.navigate('articles')" style="margin-top:var(--space-md)">
                        Kembali ke Artikel
                    </button>
                </div>
            `;
        }

        const htmlContent = marked.parse(article.content);
        const readingTime = utils.readingTime(article.content);

        return `
            <article class="container-narrow">
                <div class="article-header">
                    <div class="article-tags" style="justify-content:center">
                        ${article.tags.map(tag => `
                            <span class="tag tag-${utils.getTagColor(tag)}">${utils.escapeHtml(tag)}</span>
                        `).join('')}
                    </div>
                    <h1>${utils.escapeHtml(article.title)}</h1>
                    <div class="article-meta">
                        <div class="article-meta-left">
                            <span>${utils.formatDate(article.createdAt)}</span>
                            <span class="reading-time">${readingTime} menit baca</span>
                        </div>
                    </div>
                </div>

                <div class="article-body">
                    ${htmlContent}
                </div>

                <div class="article-actions">
                    <button class="btn btn-secondary" onclick="router.navigate('edit', '${article.id}')">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        Edit
                    </button>
                    <button class="btn btn-ghost" onclick="shareArticle('${article.id}')">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
                        Bagikan
                    </button>
                    <button class="btn btn-ghost" onclick="deleteArticle('${article.id}')" style="color: var(--accent-pink)">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                        Hapus
                    </button>
                </div>
            </article>
        `;
    },

    market() {
        setTimeout(() => {
            const container = document.getElementById('marketContainer');
            if (container) cryptoAPI.renderMarketPage(container);
        }, 50);

        return `
            <div id="marketContainer">
                <div class="container">
                    <div class="market-header">
                        <h1>Pasar Kripto <span class="gradient-text">Live</span></h1>
                        <p>Data real-time dari CoinGecko API</p>
                    </div>
                    <div class="market-grid">
                        ${Array(6).fill(0).map(() => `
                            <div class="market-card skeleton skeleton-card" style="height: 300px"></div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
    },

    write(editId = null) {
        const isEdit = !!editId;
        const article = isEdit ? articleStore.getById(editId) : null;

        if (isEdit && !article) {
            toast.show('Artikel tidak ditemukan', 'error');
            setTimeout(() => router.navigate('articles'), 100);
            return '';
        }

        state.editingArticle = article;

        setTimeout(() => this.initEditor(), 50);

        return `
            <div class="container-narrow editor-container">
                <div class="editor-header">
                    <h1>${isEdit ? 'Edit Artikel' : 'Tulis Artikel Baru'}</h1>
                    <p>Gunakan markdown untuk memformat artikel Anda</p>
                </div>

                <form class="editor-form" id="articleForm" onsubmit="handleArticleSubmit(event)">
                    <div class="form-group">
                        <label for="articleTitle">Judul Artikel</label>
                        <input type="text" id="articleTitle" required 
                            value="${article ? utils.escapeHtml(article.title) : ''}"
                            placeholder="Contoh: Panduan Lengkap DeFi untuk Pemula">
                    </div>

                    <div class="form-group">
                        <label for="articleTags">Tag (pisahkan dengan koma)</label>
                        <input type="text" id="articleTags" 
                            value="${article ? utils.escapeHtml(article.tags.join(', ')) : ''}"
                            placeholder="Contoh: Blockchain, DeFi, Tutorial">
                    </div>

                    <div class="form-group">
                        <label for="articleExcerpt">Ringkasan</label>
                        <input type="text" id="articleExcerpt" 
                            value="${article ? utils.escapeHtml(article.excerpt) : ''}"
                            placeholder="Ringkasan singkat tentang artikel ini...">
                    </div>

                    <div class="form-group">
                        <label>Konten</label>
                        <div class="editor-tabs">
                            <button type="button" class="editor-tab active" onclick="switchEditorTab('write')" id="tabWrite">Tulis</button>
                            <button type="button" class="editor-tab" onclick="switchEditorTab('preview')" id="tabPreview">Preview</button>
                        </div>

                        <div class="editor-toolbar">
                            <button type="button" onclick="insertMarkdown('**', '**')" title="Bold"><b>B</b></button>
                            <button type="button" onclick="insertMarkdown('*', '*')" title="Italic"><i>I</i></button>
                            <button type="button" onclick="insertMarkdown('# ', '')" title="Heading">H1</button>
                            <button type="button" onclick="insertMarkdown('## ', '')" title="Heading 2">H2</button>
                            <button type="button" onclick="insertMarkdown('- ', '')" title="List">List</button>
                            <button type="button" onclick="insertMarkdown('1. ', '')" title="Ordered List">1.List</button>
                            <button type="button" onclick="insertMarkdown('> ', '')" title="Quote">Quote</button>
                            <button type="button" onclick="insertMarkdown('\\n\\`\\`\\`\\n', '\\n\\`\\`\\`\\n')" title="Code Block">Code</button>
                            <button type="button" onclick="insertMarkdown('[', '](url)')" title="Link">Link</button>
                            <button type="button" onclick="insertMarkdown('![alt](', ')')" title="Image">Image</button>
                        </div>

                        <textarea id="articleContent" placeholder="Tulis konten artikel Anda di sini menggunakan markdown...">${article ? utils.escapeHtml(article.content) : ''}</textarea>

                        <div class="editor-preview" id="editorPreview" style="display:none"></div>
                    </div>

                    <div style="display:flex;gap:var(--space-sm);flex-wrap:wrap">
                        <button type="submit" class="btn btn-primary">
                            ${isEdit ? 'Simpan Perubahan' : 'Publikasikan Artikel'}
                        </button>
                        <button type="button" class="btn btn-secondary" onclick="router.navigate('articles')">
                            Batal
                        </button>
                        ${isEdit ? '' : `
                        <button type="button" class="btn btn-ghost" onclick="exportArticles()">
                            Export JSON
                        </button>
                        <label class="btn btn-ghost" style="cursor:pointer">
                            Import JSON
                            <input type="file" accept=".json" style="display:none" onchange="importArticles(this)">
                        </label>
                        `}
                    </div>
                </form>
            </div>
        `;
    },

    renderArticleCard(article) {
        const readingTime = utils.readingTime(article.content);
        const excerpt = article.excerpt || article.content.substring(0, 150) + '...';

        return `
            <article class="article-card reveal" onclick="router.navigate('article', '${article.id}')">
                <div class="article-image">
                    <div class="article-image-placeholder">
                        ${article.tags[0] ? getEmojiForTag(article.tags[0]) : '📝'}
                    </div>
                </div>
                <div class="article-content">
                    <div class="article-tags">
                        ${article.tags.slice(0, 3).map(tag => `
                            <span class="tag tag-${utils.getTagColor(tag)}">${utils.escapeHtml(tag)}</span>
                        `).join('')}
                    </div>
                    <h3 class="article-title">${utils.escapeHtml(article.title)}</h3>
                    <p class="article-excerpt">${utils.escapeHtml(excerpt)}</p>
                    <div class="article-meta">
                        <div class="article-meta-left">
                            <span>${utils.formatDate(article.createdAt)}</span>
                            <span class="reading-time">${readingTime} menit</span>
                        </div>
                    </div>
                </div>
            </article>
        `;
    },

    initEditor() {
        const textarea = document.getElementById('articleContent');
        if (!textarea) return;

        textarea.addEventListener('keydown', (e) => {
            if (e.key === 'Tab') {
                e.preventDefault();
                const start = textarea.selectionStart;
                const end = textarea.selectionEnd;
                textarea.value = textarea.value.substring(0, start) + '    ' + textarea.value.substring(end);
                textarea.selectionStart = textarea.selectionEnd = start + 4;
            }
        });
    }
};

// ============================================
// EDITOR FUNCTIONS
// ============================================
function switchEditorTab(tab) {
    const writeTab = document.getElementById('tabWrite');
    const previewTab = document.getElementById('tabPreview');
    const textarea = document.getElementById('articleContent');
    const preview = document.getElementById('editorPreview');

    if (tab === 'write') {
        writeTab.classList.add('active');
        previewTab.classList.remove('active');
        textarea.style.display = 'block';
        preview.style.display = 'none';
    } else {
        writeTab.classList.remove('active');
        previewTab.classList.add('active');
        textarea.style.display = 'none';
        preview.style.display = 'block';
        preview.innerHTML = marked.parse(textarea.value);
        if (window.hljs) {
            preview.querySelectorAll('pre code').forEach(block => hljs.highlightElement(block));
        }
    }
}

function insertMarkdown(before, after) {
    const textarea = document.getElementById('articleContent');
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selected = text.substring(start, end);

    textarea.value = text.substring(0, start) + before + selected + after + text.substring(end);
    textarea.focus();
    textarea.selectionStart = start + before.length;
    textarea.selectionEnd = start + before.length + selected.length;
}

function handleArticleSubmit(e) {
    e.preventDefault();

    const title = document.getElementById('articleTitle').value.trim();
    const tagsInput = document.getElementById('articleTags').value;
    const excerpt = document.getElementById('articleExcerpt').value.trim();
    const content = document.getElementById('articleContent').value.trim();

    if (!title || !content) {
        toast.show('Judul dan konten wajib diisi', 'warning');
        return;
    }

    const tags = tagsInput.split(',').map(t => t.trim()).filter(t => t);

    const articleData = {
        title,
        tags: tags.length ? tags : ['Uncategorized'],
        excerpt: excerpt || content.substring(0, 200) + '...',
        content
    };

    if (state.editingArticle) {
        articleStore.update(state.editingArticle.id, articleData);
        toast.show('Artikel berhasil diperbarui!', 'success');
        router.navigate('article', state.editingArticle.id);
    } else {
        const newArticle = articleStore.add(articleData);
        toast.show('Artikel berhasil dipublikasikan!', 'success');
        router.navigate('article', newArticle.id);
    }

    state.articles = articleStore.getAll();
}

// ============================================
// ARTICLE ACTIONS
// ============================================
function deleteArticle(id) {
    if (confirm('Apakah Anda yakin ingin menghapus artikel ini?')) {
        articleStore.delete(id);
        state.articles = articleStore.getAll();
        toast.show('Artikel dihapus', 'info');
        router.navigate('articles');
    }
}

function shareArticle(id) {
    const article = articleStore.getById(id);
    if (!article) return;

    const shareData = {
        title: article.title,
        text: article.excerpt,
        url: window.location.href
    };

    if (navigator.share) {
        navigator.share(shareData);
    } else {
        navigator.clipboard.writeText(window.location.href);
        toast.show('Link artikel disalin ke clipboard', 'success');
    }
}

function filterByTag(tag) {
    const filtered = articleStore.getByTag(tag);
    const grid = document.getElementById('articlesGrid');
    if (grid) {
        if (filtered.length) {
            grid.innerHTML = filtered.map(a => pages.renderArticleCard(a)).join('');
            router.setupReveal();
        } else {
            grid.innerHTML = `
                <div class="empty-state" style="grid-column: 1/-1">
                    <div class="empty-state-icon">🏷️</div>
                    <h3>Tidak ada artikel dengan tag "${utils.escapeHtml(tag)}"</h3>
                </div>
            `;
        }
    } else {
        router.navigate('articles');
        setTimeout(() => filterByTag(tag), 100);
    }
}

function showAllArticles() {
    const grid = document.getElementById('articlesGrid');
    if (grid) {
        grid.innerHTML = state.articles.map(a => pages.renderArticleCard(a)).join('');
        router.setupReveal();
    }
}

function exportArticles() {
    articleStore.export();
    toast.show('Artikel berhasil diexport', 'success');
}

function importArticles(input) {
    const file = input.files[0];
    if (!file) return;

    articleStore.import(file)
        .then(count => {
            state.articles = articleStore.getAll();
            toast.show(`${count} artikel berhasil diimport`, 'success');
            router.navigate('articles');
        })
        .catch(err => {
            toast.show('Gagal import: ' + err.message, 'error');
        });

    input.value = '';
}

// ============================================
// SEARCH
// ============================================
const searchOverlay = document.getElementById('searchOverlay');
const searchInput = document.getElementById('searchInput');
const searchResults = document.getElementById('searchResults');

function toggleSearch() {
    searchOverlay.classList.toggle('active');
    if (searchOverlay.classList.contains('active')) {
        setTimeout(() => searchInput.focus(), 100);
    }
}

function closeSearch() {
    searchOverlay.classList.remove('active');
    searchInput.value = '';
    searchResults.innerHTML = '';
}

function performSearch(query) {
    if (!query.trim()) {
        searchResults.innerHTML = '';
        return;
    }

    const results = articleStore.search(query);

    if (results.length === 0) {
        searchResults.innerHTML = `
            <div style="text-align:center;padding:var(--space-xl);color:var(--text-muted)">
                Tidak ada hasil untuk "${utils.escapeHtml(query)}"
            </div>
        `;
        return;
    }

    searchResults.innerHTML = results.map(article => `
        <div class="search-result-item" onclick="closeSearch(); router.navigate('article', '${article.id}')">
            <div>
                <div class="result-title">${utils.escapeHtml(article.title)}</div>
                <div class="result-meta">
                    ${article.tags.slice(0, 3).map(t => utils.escapeHtml(t)).join(' • ')} • 
                    ${utils.formatDate(article.createdAt)}
                </div>
            </div>
        </div>
    `).join('');
}

// ============================================
// THEME MANAGEMENT
// ============================================
function initTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    updateThemeIcon();
}

function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('theme', state.theme);
    document.documentElement.setAttribute('data-theme', state.theme);
    updateThemeIcon();
}

function updateThemeIcon() {
    const sun = document.querySelector('.sun-icon');
    const moon = document.querySelector('.moon-icon');
    if (state.theme === 'dark') {
        sun.style.display = 'block';
        moon.style.display = 'none';
    } else {
        sun.style.display = 'none';
        moon.style.display = 'block';
    }
}

// ============================================
// MOBILE MENU
// ============================================
function initMobileMenu() {
    const btn = document.getElementById('mobileMenuBtn');
    const links = document.getElementById('navLinks');

    btn.addEventListener('click', () => {
        btn.classList.toggle('active');
        links.classList.toggle('active');
    });
}

// ============================================
// NAVBAR SCROLL EFFECT
// ============================================
function initNavbarScroll() {
    const navbar = document.getElementById('navbar');
    window.addEventListener('scroll', () => {
        navbar.classList.toggle('scrolled', window.scrollY > 20);
    });
}

// ============================================
// EMOJI MAPPING
// ============================================
function getEmojiForTag(tag) {
    const map = {
        'blockchain': '⛓️',
        'defi': '💰',
        'nft': '🎨',
        'ethereum': '💎',
        'bitcoin': '₿',
        'solana': '⚡',
        'smart contract': '📜',
        'web3': '🌐',
        'crypto': '🔐',
        'tutorial': '📖',
        'news': '📰',
        'opinion': '💭',
        'review': '⭐',
        'gaming': '🎮',
        'metaverse': '🥽'
    };
    return map[tag.toLowerCase()] || '📝';
}

// ============================================
// KEYBOARD SHORTCUTS
// ============================================
document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        toggleSearch();
    }
    if (e.key === 'Escape') {
        closeSearch();
    }
});

// ============================================
// EVENT LISTENERS
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initMobileMenu();
    initNavbarScroll();

    document.getElementById('searchToggle').addEventListener('click', toggleSearch);
    document.getElementById('searchClose').addEventListener('click', closeSearch);
    searchOverlay.addEventListener('click', (e) => {
        if (e.target === searchOverlay) closeSearch();
    });
    searchInput.addEventListener('input', utils.debounce((e) => performSearch(e.target.value), 300));

    document.getElementById('themeToggle').addEventListener('click', toggleTheme);

    cryptoAPI.fetchPrices();
    setInterval(() => cryptoAPI.fetchPrices(), 60000);

    router.navigate('home');
});
