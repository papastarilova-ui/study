<?php
require_once __DIR__ . '/config.php';

$showId = isset($_GET['show_id']) ? (int) $_GET['show_id'] : 0;

if ($showId <= 0) {
    jsonResponse([
        'success' => false,
        'message' => 'Укажите спектакль',
    ], 400);
}

try {
    $db = getDB();
    $stmt = $db->prepare(
        'SELECT
            st.id,
            st.show_id,
            st.hall_id,
            st.showtime_date,
            st.base_price,
            s.title AS show_title
         FROM showtimes st
         JOIN shows s ON s.id = st.show_id
         WHERE st.show_id = :show_id
           AND st.showtime_date >= NOW()
         ORDER BY st.showtime_date ASC'
    );
    $stmt->execute([':show_id' => $showId]);

    $showtimes = array_map(static function (array $row): array {
        $datetime = new DateTime($row['showtime_date']);

        return [
            'id' => (int) $row['id'],
            'show_id' => (int) $row['show_id'],
            'hall_id' => (int) $row['hall_id'],
            'show_title' => $row['show_title'],
            'date' => $datetime->format('Y-m-d'),
            'time' => $datetime->format('H:i'),
            'datetime_label' => $datetime->format('d.m.Y, H:i'),
            'base_price' => (float) $row['base_price'],
        ];
    }, $stmt->fetchAll());

    jsonResponse([
        'success' => true,
        'showtimes' => $showtimes,
    ]);
} catch (Throwable $e) {
    jsonResponse([
        'success' => false,
        'message' => 'Ошибка загрузки расписания',
    ], 500);
}
