<?php
require_once __DIR__ . '/config.php';

try {
    $db = getDB();
    $stmt = $db->query(
        'SELECT
            s.id,
            s.title,
            s.duration_minutes,
            s.image,
            MIN(st.base_price) AS min_price
         FROM shows s
         LEFT JOIN showtimes st
            ON st.show_id = s.id
           AND st.showtime_date >= NOW()
         GROUP BY s.id, s.title, s.duration_minutes, s.image
         ORDER BY s.id'
    );

    $shows = array_map(static function (array $show): array {
        $show['min_price'] = $show['min_price'] !== null ? (float) $show['min_price'] : null;
        $show['duration'] = formatDurationMinutes((int) $show['duration_minutes']);

        return $show;
    }, $stmt->fetchAll());

    jsonResponse([
        'success' => true,
        'shows' => $shows,
    ]);
} catch (Throwable $e) {
    jsonResponse([
        'success' => false,
        'message' => 'Ошибка загрузки спектаклей',
    ], 500);
}
