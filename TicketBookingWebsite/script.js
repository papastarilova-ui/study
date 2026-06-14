const API_BASE = 'api';

let apiOnline = false;
let shows = [];
let showtimes = [];
let hallSeats = [];
let currentShowtime = null;
let selectedSeatIds = [];
let calendarMonth = null;
let selectedDate = null;

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatNewsContent(content) {
    return content
        .split(/\n\n+/)
        .map(paragraph => `<p>${escapeHtml(paragraph.trim())}</p>`)
        .join('');
}

function getNewsImage(image) {
    return image || 'https://images.unsplash.com/photo-1514306191717-6bf5c8cc8b28?w=600';
}

function renderNewsCard(item, clickable = false) {
    const clickAttr = clickable
        ? ` data-news-id="${item.id}" role="button" tabindex="0"`
        : '';

    return `
        <article class="news-card"${clickAttr}>
            <img src="${escapeHtml(getNewsImage(item.image))}" alt="${escapeHtml(item.title)}">
            <div class="news-card-body">
                <span class="news-badge ${item.category}">${escapeHtml(item.category_label)}</span>
                <h3>${escapeHtml(item.title)}</h3>
                <span class="news-date">${escapeHtml(item.date_label)}</span>
                <p>${escapeHtml(item.excerpt)}</p>
                ${clickable ? '' : `<a href="news.html?id=${item.id}" class="btn btn-secondary">Читать далее</a>`}
            </div>
        </article>
    `;
}

async function loadNews(limit = 0) {
    const url = limit > 0 ? `${API_BASE}/news.php?limit=${limit}` : `${API_BASE}/news.php`;

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data = await response.json();
        if (data.success && Array.isArray(data.news)) {
            return data.news;
        }

        throw new Error('Пустой ответ API');
    } catch (error) {
        console.error('Не удалось загрузить новости:', error);
        return null;
    }
}

async function loadNewsItem(newsId) {
    try {
        const response = await fetch(`${API_BASE}/news.php?id=${newsId}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data = await response.json();
        if (data.success && data.news) {
            return data.news;
        }

        return null;
    } catch (error) {
        console.error('Не удалось загрузить новость:', error);
        return null;
    }
}

async function setupHomeNews() {
    const feed = document.getElementById('newsFeed');
    if (!feed) return;

    const news = await loadNews(3);

    if (!news || news.length === 0) {
        feed.innerHTML = '<p class="news-empty">Новости пока не опубликованы. Запустите MySQL и выполните schema.sql.</p>';
        return;
    }

    feed.innerHTML = news.map(item => renderNewsCard(item)).join('');
}

function renderNewsArticle(item) {
    return `
        <img src="${escapeHtml(getNewsImage(item.image))}" alt="${escapeHtml(item.title)}">
        <span class="news-badge ${item.category}">${escapeHtml(item.category_label)}</span>
        <h2>${escapeHtml(item.title)}</h2>
        <p class="article-meta">${escapeHtml(item.date_label)}</p>
        <div class="article-content">${formatNewsContent(item.content)}</div>
    `;
}

async function openNewsArticle(newsId) {
    const list = document.getElementById('newsList');
    const articleBlock = document.getElementById('newsArticle');
    const articleContent = document.getElementById('newsArticleContent');

    if (!list || !articleBlock || !articleContent) return;

    const item = await loadNewsItem(newsId);
    if (!item) {
        alert('Новость не найдена');
        return;
    }

    articleContent.innerHTML = renderNewsArticle(item);
    list.classList.add('hidden');
    articleBlock.classList.remove('hidden');
    window.history.replaceState(null, '', `news.html?id=${newsId}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function closeNewsArticle() {
    const list = document.getElementById('newsList');
    const articleBlock = document.getElementById('newsArticle');

    if (!list || !articleBlock) return;

    list.classList.remove('hidden');
    articleBlock.classList.add('hidden');
    window.history.replaceState(null, '', 'news.html');
}

async function setupNewsPage() {
    const list = document.getElementById('newsList');
    if (!list) return;

    const params = new URLSearchParams(window.location.search);
    const newsId = params.get('id');

    document.getElementById('newsBackBtn')?.addEventListener('click', closeNewsArticle);

    if (newsId) {
        await openNewsArticle(newsId);
        return;
    }

    const news = await loadNews();

    if (!news || news.length === 0) {
        list.innerHTML = '<p class="news-empty">Новости пока не опубликованы.</p>';
        return;
    }

    list.innerHTML = news.map(item => renderNewsCard(item, true)).join('');

    list.querySelectorAll('.news-card[data-news-id]').forEach(card => {
        const id = card.dataset.newsId;

        card.addEventListener('click', () => openNewsArticle(id));
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openNewsArticle(id);
            }
        });
    });
}

function showApiStatus(message, isError = true) {
    const statusEl = document.getElementById('apiStatus');
    if (!statusEl) return;

    statusEl.textContent = message;
    statusEl.classList.toggle('error', isError);
    statusEl.classList.toggle('success', !isError);
    statusEl.hidden = false;
}

function setBookingFormEnabled(enabled) {
    const form = document.getElementById('bookingForm');
    if (!form) return;

    form.querySelectorAll('select, input:not([type="hidden"]), button[type="submit"]').forEach(el => {
        el.disabled = !enabled;
    });

    document.getElementById('showCalendar')?.classList.toggle('calendar-disabled', !enabled);

    if (!enabled) {
        clearSeatMap();
        hideShowtimeInfo();
    }
}

async function loadShows() {
    try {
        const response = await fetch(`${API_BASE}/shows.php`);

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        if (data.success && Array.isArray(data.shows) && data.shows.length > 0) {
            apiOnline = true;
            shows = data.shows.map(show => ({
                ...show,
                min_price: show.min_price !== null ? Number(show.min_price) : null,
            }));
            document.getElementById('apiStatus')?.setAttribute('hidden', '');
            return true;
        }

        throw new Error('Пустой ответ API');
    } catch (error) {
        apiOnline = false;
        shows = [];
        console.error('API недоступен:', error);
        showApiStatus('Сервер или база данных недоступны. Запустите Apache и MySQL, затем обновите страницу.');
        return false;
    }
}

function formatDateLabel(dateStr) {
    const date = new Date(`${dateStr}T12:00:00`);
    return date.toLocaleDateString('ru-RU', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

function getShowtimeByDate(dateStr) {
    return showtimes.find(st => st.date === dateStr) ?? null;
}

function setCalendarHint(message, visible = true) {
    const hint = document.getElementById('calHint');
    if (!hint) return;

    hint.textContent = message;
    hint.hidden = !visible;
}

function resetCalendar(message = 'Сначала выберите мероприятие') {
    selectedDate = null;
    calendarMonth = null;

    const dateInput = document.getElementById('showDate');
    if (dateInput) dateInput.value = '';

    document.getElementById('calGrid')?.replaceChildren();
    const monthLabel = document.getElementById('calMonthLabel');
    if (monthLabel) monthLabel.textContent = '';

    document.getElementById('showCalendar')?.classList.add('hidden');
    setCalendarHint(message);
}

function initCalendarMonthFromShowtimes() {
    if (showtimes.length === 0) return;

    const [firstDate] = [...showtimes].sort((a, b) => a.date.localeCompare(b.date));
    const date = new Date(`${firstDate.date}T12:00:00`);
    calendarMonth = { year: date.getFullYear(), month: date.getMonth() };
}

function renderCalendar() {
    const grid = document.getElementById('calGrid');
    const monthLabel = document.getElementById('calMonthLabel');
    if (!grid || !monthLabel || !calendarMonth) return;

    const { year, month } = calendarMonth;
    const availableDates = new Set(showtimes.map(st => st.date));

    monthLabel.textContent = new Date(year, month, 1).toLocaleDateString('ru-RU', {
        month: 'long',
        year: 'numeric',
    });

    grid.replaceChildren();

    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let i = 0; i < firstWeekday; i++) {
        grid.appendChild(document.createElement('span'));
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'calendar-day';
        button.textContent = String(day);

        if (availableDates.has(dateStr)) {
            button.classList.add('available');
            if (selectedDate === dateStr) {
                button.classList.add('selected');
            }
            button.addEventListener('click', () => selectCalendarDate(dateStr));
        }

        grid.appendChild(button);
    }
}

function showCalendar() {
    const calendar = document.getElementById('showCalendar');
    if (!calendar) return;

    calendar.classList.remove('hidden');
    setCalendarHint('', false);
    renderCalendar();
}

async function selectCalendarDate(dateStr) {
    const showtime = getShowtimeByDate(dateStr);
    if (!showtime) return;

    selectedDate = dateStr;
    const dateInput = document.getElementById('showDate');
    if (dateInput) dateInput.value = dateStr;

    renderCalendar();
    await loadSeats(showtime.id);
}

function shiftCalendarMonth(delta) {
    if (!calendarMonth) return;

    const date = new Date(calendarMonth.year, calendarMonth.month + delta, 1);
    calendarMonth = { year: date.getFullYear(), month: date.getMonth() };
    renderCalendar();
}

async function loadShowtimes(showId) {
    showtimes = [];
    currentShowtime = null;
    selectedSeatIds = [];
    clearSeatMap();
    hideShowtimeInfo();
    updateTotalPrice();
    updateSeatsHint('Сначала выберите мероприятие и дату — тогда отобразятся свободные места.');

    if (!showId) {
        resetCalendar();
        return;
    }

    if (!apiOnline) {
        resetCalendar('Сервер недоступен');
        return;
    }

    resetCalendar('Загрузка дат...');

    try {
        const response = await fetch(`${API_BASE}/showtimes.php?show_id=${showId}`);
        const data = await response.json();

        if (data.success && data.showtimes.length > 0) {
            showtimes = data.showtimes;
            initCalendarMonthFromShowtimes();
            showCalendar();

            const params = new URLSearchParams(window.location.search);
            const showtimeId = params.get('showtime');
            if (showtimeId) {
                const showtime = showtimes.find(st => String(st.id) === showtimeId);
                if (showtime) {
                    const date = new Date(`${showtime.date}T12:00:00`);
                    calendarMonth = { year: date.getFullYear(), month: date.getMonth() };
                    await selectCalendarDate(showtime.date);
                }
            }
            return;
        }

        resetCalendar('Нет доступных дат для этого спектакля');
    } catch (error) {
        console.warn('Не удалось загрузить сеансы', error);
        resetCalendar('Ошибка загрузки дат');
    }
}

function updateSeatsHint(text) {
    const hint = document.getElementById('seatsHint');
    if (hint) hint.textContent = text;
}

async function loadSeats(showtimeId) {
    selectedSeatIds = [];
    currentShowtime = null;
    hallSeats = [];
    clearSeatMap();
    hideShowtimeInfo();
    updateTotalPrice();

    if (!showtimeId) {
        updateSeatsHint('Сначала выберите мероприятие и дату — тогда отобразятся свободные места.');
        return;
    }

    updateSeatsHint('Загрузка схемы зала...');

    try {
        const response = await fetch(`${API_BASE}/seats.php?showtime_id=${showtimeId}`);
        const data = await response.json();

        if (!data.success) {
            updateSeatsHint('Не удалось загрузить места для выбранного сеанса.');
            return;
        }

        currentShowtime = data.showtime;
        hallSeats = data.seats;
        renderShowtimeInfo();
        renderSeatMap();
        updateTotalPrice();
        updateSeatsHint('Актовый зал: выберите свободные места.');
    } catch (error) {
        console.warn('Не удалось загрузить места', error);
        updateSeatsHint('Ошибка загрузки мест. Проверьте подключение к серверу.');
    }
}

function renderShowtimeInfo() {
    const infoBlock = document.getElementById('showtimeInfo');
    if (!infoBlock || !currentShowtime) return;

    const showtime = showtimes.find(st => st.id === currentShowtime.id);

    document.getElementById('infoShowTitle').textContent = currentShowtime.show_title;
    document.getElementById('infoDate').textContent = showtime
        ? formatDateLabel(showtime.date)
        : currentShowtime.datetime_label.split(',')[0].trim();
    document.getElementById('infoTime').textContent = showtime
        ? showtime.time
        : currentShowtime.datetime_label.split(',')[1]?.trim() ?? '';
    document.getElementById('infoPrice').textContent = currentShowtime.base_price;
    infoBlock.classList.add('visible');
}

function hideShowtimeInfo() {
    document.getElementById('showtimeInfo')?.classList.remove('visible');
}

function clearSeatMap() {
    const seatMap = document.getElementById('seatMap');
    if (seatMap) seatMap.innerHTML = '';
}

function renderSeatMap() {
    const seatMap = document.getElementById('seatMap');
    if (!seatMap) return;

    seatMap.innerHTML = '';

    hallSeats.forEach(seat => {
        const seatEl = document.createElement('div');
        seatEl.className = 'seat';
        seatEl.textContent = seat.seat_number;
        seatEl.dataset.seatId = seat.id;

        if (seat.occupied) {
            seatEl.classList.add('occupied');
        } else {
            if (selectedSeatIds.includes(seat.id)) {
                seatEl.classList.add('selected');
            }
            seatEl.addEventListener('click', () => toggleSeat(seatEl, seat.id));
        }

        seatMap.appendChild(seatEl);
    });
}

function toggleSeat(seatEl, seatId) {
    if (seatEl.classList.contains('occupied')) return;

    seatEl.classList.toggle('selected');

    if (seatEl.classList.contains('selected')) {
        selectedSeatIds.push(seatId);
    } else {
        selectedSeatIds = selectedSeatIds.filter(id => id !== seatId);
    }

    updateTotalPrice();
}

function updateTotalPrice() {
    const totalPriceElement = document.getElementById('totalPrice');
    if (!totalPriceElement) return;

    const total = currentShowtime
        ? currentShowtime.base_price * selectedSeatIds.length
        : 0;

    totalPriceElement.textContent = total;
}

function populateShowSelect() {
    const showSelect = document.getElementById('show');
    if (!showSelect) return;

    showSelect.innerHTML = '<option value="">-- Выберите --</option>' +
        shows.map(show => `<option value="${show.id}">${show.title}</option>`).join('');

    const params = new URLSearchParams(window.location.search);
    const showId = params.get('show');
    if (showId) {
        showSelect.value = showId;
    }
}

function setupBookingPage() {
    const bookingForm = document.getElementById('bookingForm');
    if (!bookingForm) return;

    setBookingFormEnabled(apiOnline);
    clearSeatMap();

    document.getElementById('show')?.addEventListener('change', async (e) => {
        await loadShowtimes(e.target.value);
    });

    document.getElementById('calPrev')?.addEventListener('click', () => shiftCalendarMonth(-1));
    document.getElementById('calNext')?.addEventListener('click', () => shiftCalendarMonth(1));

    bookingForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        if (!currentShowtime) {
            alert('Выберите дату сеанса');
            return;
        }

        if (selectedSeatIds.length === 0) {
            alert('Пожалуйста, выберите хотя бы одно место!');
            return;
        }

        const formData = {
            showtime_id: currentShowtime.id,
            seat_ids: selectedSeatIds,
            name: document.getElementById('name').value,
            email: document.getElementById('email').value,
            phone: document.getElementById('phone').value,
        };

        try {
            const response = await fetch(`${API_BASE}/book.php`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });

            const result = await response.json();

            if (!result.success) {
                alert('❌ ' + result.message);
                await loadSeats(currentShowtime.id);
                return;
            }

            const ticketUuidLines = Array.isArray(result.ticket_uuids) && Array.isArray(result.seats)
                ? result.ticket_uuids.map((uuid, index) => `Место ${result.seats[index]}: ${uuid}`).join('\n')
                : '';

            alert(
                `✅ Бронирование успешно!\n\n` +
                `Номер заказа: ${result.booking_number}\n` +
                `Мероприятие: ${result.show}\n` +
                `Показ: ${result.datetime}\n` +
                `Актовый зал\n` +
                `Места: ${result.seats.join(', ')}\n` +
                (ticketUuidLines ? `UUID билетов:\n${ticketUuidLines}\n` : '') +
                `Итого: ${result.total} ₽`
            );

            bookingForm.reset();
            selectedSeatIds = [];
            currentShowtime = null;
            showtimes = [];
            resetCalendar();
            clearSeatMap();
            hideShowtimeInfo();
            updateTotalPrice();
            updateSeatsHint('Сначала выберите мероприятие и дату — тогда отобразятся свободные места.');
        } catch (error) {
            alert('❌ Не удалось связаться с сервером. Запустите Apache и MySQL.');
            console.error(error);
        }
    });
}

document.addEventListener('DOMContentLoaded', async () => {
    await setupHomeNews();
    await setupNewsPage();

    const hasBookingForm = document.getElementById('bookingForm');
    if (hasBookingForm) {
        await loadShows();
        populateShowSelect();
        setupBookingPage();

        if (apiOnline) {
            const showSelect = document.getElementById('show');
            if (showSelect?.value) {
                await loadShowtimes(showSelect.value);
            }
        }
    }
});
