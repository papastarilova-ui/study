<?php
require_once __DIR__ . '/config.php';

$showtimeId = isset($_GET['showtime_id']) ? (int) $_GET['showtime_id'] : 0;

if ($showtimeId <= 0) {
    jsonResponse([
        'success' => false,
        'message' => 'Укажите сеанс',
    ], 400);
}

try {
    $db = getDB();

    $showtimeStmt = $db->prepare(
        'SELECT st.id, st.hall_id, st.base_price, st.showtime_date, s.title AS show_title
         FROM showtimes st
         JOIN shows s ON s.id = st.show_id
         WHERE st.id = :id
         LIMIT 1'
    );
    $showtimeStmt->execute([':id' => $showtimeId]);
    $showtime = $showtimeStmt->fetch();

    if (!$showtime) {
        jsonResponse([
            'success' => false,
            'message' => 'Сеанс не найден',
        ], 404);
    }

    $seatsStmt = $db->prepare(
        'SELECT s.id, s.seat_number
         FROM seats s
         WHERE s.hall_id = :hall_id
         ORDER BY s.seat_number ASC'
    );
    $seatsStmt->execute([':hall_id' => $showtime['hall_id']]);
    $seats = $seatsStmt->fetchAll();

    $occupiedStmt = $db->prepare(
        'SELECT seat_id
         FROM tickets
         WHERE showtime_id = :showtime_id'
    );
    $occupiedStmt->execute([':showtime_id' => $showtimeId]);
    $occupiedIds = array_flip(array_column($occupiedStmt->fetchAll(), 'seat_id'));

    $seatList = array_map(static function (array $seat) use ($occupiedIds): array {
        return [
            'id' => (int) $seat['id'],
            'seat_number' => (int) $seat['seat_number'],
            'occupied' => isset($occupiedIds[$seat['id']]),
        ];
    }, $seats);

    $datetime = new DateTime($showtime['showtime_date']);

    jsonResponse([
        'success' => true,
        'showtime' => [
            'id' => (int) $showtime['id'],
            'hall_id' => (int) $showtime['hall_id'],
            'show_title' => $showtime['show_title'],
            'datetime_label' => $datetime->format('d.m.Y, H:i'),
            'base_price' => (float) $showtime['base_price'],
        ],
        'seats' => $seatList,
    ]);
} catch (Throwable $e) {
    jsonResponse([
        'success' => false,
        'message' => 'Ошибка загрузки мест',
    ], 500);
}
