-- Полная схема БД для дипломного проекта (7 таблиц)
-- MySQL Workbench / phpMyAdmin: выполнить целиком

DROP DATABASE IF EXISTS theater_booking;

CREATE DATABASE theater_booking
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE theater_booking;

-- 1. Спектакли (студенческие постановки)
CREATE TABLE shows (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    duration_minutes INT NOT NULL,
    image VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 7. Новости и анонсы
CREATE TABLE news (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    excerpt TEXT NOT NULL,
    content TEXT NOT NULL,
    category ENUM('announcement', 'history', 'general') NOT NULL DEFAULT 'general',
    image VARCHAR(255),
    published_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_news_published (published_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Залы (только идентификатор)
CREATE TABLE halls (
    id INT AUTO_INCREMENT PRIMARY KEY
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Места (100 мест на каждый зал)
CREATE TABLE seats (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hall_id INT NOT NULL,
    seat_number SMALLINT NOT NULL,
    FOREIGN KEY (hall_id) REFERENCES halls(id) ON DELETE CASCADE,
    UNIQUE KEY unique_hall_seat (hall_id, seat_number),
    CHECK (seat_number BETWEEN 1 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Сеансы (конкретные показы)
CREATE TABLE showtimes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    show_id INT NOT NULL,
    hall_id INT NOT NULL,
    showtime_date DATETIME NOT NULL,
    base_price DECIMAL(10, 2) NOT NULL,
    FOREIGN KEY (show_id) REFERENCES shows(id) ON DELETE CASCADE,
    FOREIGN KEY (hall_id) REFERENCES halls(id) ON DELETE RESTRICT,
    INDEX idx_showtime_date (showtime_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Заказы (без регистрации)
CREATE TABLE bookings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_email VARCHAR(255) NOT NULL,
    customer_name VARCHAR(255) NOT NULL,
    customer_phone VARCHAR(20) NOT NULL,
    booking_number VARCHAR(50) NOT NULL UNIQUE,
    total_amount DECIMAL(10, 2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'confirmed',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_booking_email (customer_email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. Билеты (конкретное место на конкретном сеансе)
CREATE TABLE tickets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    booking_id INT NOT NULL,
    showtime_id INT NOT NULL,
    seat_id INT NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    ticket_uuid CHAR(36) NOT NULL UNIQUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
    FOREIGN KEY (showtime_id) REFERENCES showtimes(id) ON DELETE RESTRICT,
    FOREIGN KEY (seat_id) REFERENCES seats(id) ON DELETE RESTRICT,
    UNIQUE KEY unique_showtime_seat (showtime_id, seat_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- === Тестовые данные ===

INSERT INTO shows (title, duration_minutes, image) VALUES
('Репетиционный показ «Смех сквозь слёзы»', 75, 'imgs/r&j.jpg'),
('Новогодний капустник', 60, 'imgs/v_s.jpg'),
('Студенческая версия «Вишнёвого сада»', 90, 'imgs/ga.jpg'),
('Импровизационный вечер', 50, 'imgs/m&m.jpg');

INSERT INTO news (title, excerpt, content, category, image, published_at) VALUES
(
    'Премьера «Смех сквозь слёзы» — 15 июня',
    'Студенческий театр представляет новую постановку, над которой труппа работала весь семестр.',
    'Наша труппа готовится к премьере спектакля «Смех сквозь слёзы». Это первая полноценная постановка нового состава — ребята сами написали сценарий, подобрали музыку и сделали декорации своими руками.\n\nСпектакль рассказывает о буднях студентов: сессия, репетиции, дружба и поиск себя. Режиссёр-постановщик — выпускник прошлого года, а в актёрском составе — первокурсники и второкурсники театрального кружка.\n\nНачало в 18:00 в актовом зале колледжа. Вход свободный для студентов и преподавателей, остальным — по предварительному бронированию.',
    'announcement',
    'imgs/r&j.jpg',
    '2026-06-01 10:00:00'
),
(
    'Открыт набор в театральный кружок',
    'Любишь сцену, импровизацию или работу за кулисами? Приходи на пробные репетиции!',
    'Студенческий театр колледжа объявляет набор новых участников. Нам нужны не только актёры, но и помощники режиссёра, светорежиссёры, оформители и ведущие соцсетей.\n\nПробные репетиции проходят по средам и пятницам в 16:30 в кабинете 214. Опыт не обязателен — главное желание и готовность приходить на занятия. Педагог-наставник поможет освоить основы сценической речи и движения.\n\nЗаписаться можно у куратора кружка или через форму бронирования на ближайший открытый показ.',
    'announcement',
    'imgs/v_s.jpg',
    '2026-05-28 12:00:00'
),
(
    'Как появился студенческий театр в нашем колледже',
    'История кружка началась с одной инициативной группы и школьной сцены.',
    'Первый студенческий спектакль в колледже состоялся более десяти лет назад. Тогда группа из пяти человек поставила короткий этюд на вечере талантов. Зрители аплодировали стоя, и администрация выделила кружку постоянное время в расписании.\n\nС тех пор театр пережил несколько этапов: были годы, когда труппа распалась после выпуска, и годы, когда в зале не было свободных мест. Сейчас кружок — это около двадцати активных участников и традиция ежегодного весеннего капустника.\n\nГлавная идея остаётся прежней: театр здесь не профессиональная сцена, а место, где студенты учатся слушать друг друга и не бояться публики.',
    'history',
    'imgs/ga.jpg',
    '2026-05-20 09:00:00'
),
(
    'Традиции студенческих театров России',
    'От университетских капустников до современных студий — краткий обзор.',
    'Студенческий театр в России вырос из дворовых представлений и самодеятельных кружков при вузах. В XX веке многие известные режиссёры начинали именно со студенческой сцены: там можно было экспериментировать без давления репертуарного плана.\n\nОтличительная черта студтеатра — коллективное творчество. Часто текст, музыка и сценография рождаются вместе с актёрами на репетициях. Зрители приходят не только на «готовый продукт», но и на живой процесс взросления труппы.\n\nНаш колледж продолжает эту традицию: мы не гонимся за коммерческим репертуаром, а ставим то, что откликается самой команде.',
    'history',
    'imgs/m&m.jpg',
    '2026-05-10 11:00:00'
),
(
    'Итоги весеннего сезона',
    'Три показа, полный зал и новый состав — подводим черту под учебным годом.',
    'Весенний сезон завершился отчётным концертом и мастер-классом от приглашённого актёра местного драмтеатра. За семестр мы провели три открытых показа, собрали средства на новые микрофоны и приняли шесть новичков.\n\nЛетом часть труппы поедет в театральный лагерь, а в сентябре начнём работу над новой программой к Дню знаний. Следите за анонсами на главной странице.',
    'general',
    'imgs/i_m.webp',
    '2026-05-05 14:00:00'
),
(
    'Капустник к Дню студента — бронируйте места',
    'Юмористические сценки, пародии и сюрпризы от нашей труппы уже в расписании.',
    'Каждый год мы закрываем семестр капустником — лёгкой программой из миниатюр, пародий на преподавателей и музыкальных номеров. В этом году добавим блок импровизации с участием зала.\n\nМероприятие пройдёт в актовом зале. Количество мест ограничено — рекомендуем забронировать билеты заранее через сайт. Начало в 19:00, сбор гостей с 18:30.',
    'announcement',
    'imgs/t_s.webp',
    '2026-04-25 10:00:00'
);

INSERT INTO halls () VALUES ();

-- 100 мест в актовом зале
INSERT INTO seats (hall_id, seat_number)
WITH RECURSIVE seat_nums AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1 FROM seat_nums WHERE n < 100
)
SELECT 1, seat_nums.n
FROM seat_nums;

-- Расписание показов (будущие даты)
INSERT INTO showtimes (show_id, hall_id, showtime_date, base_price) VALUES
(1, 1, '2026-06-15 18:00:00', 100.00),
(2, 1, '2026-06-20 19:00:00', 100.00),
(3, 1, '2026-06-25 18:30:00', 150.00),
(4, 1, '2026-07-01 19:00:00', 100.00);
