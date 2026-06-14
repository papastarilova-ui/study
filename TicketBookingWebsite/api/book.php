<?php
require_once __DIR__ . '/config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse([
        'success' => false,
        'message' => 'Метод не поддерживается',
    ], 405);
}

$data = json_decode(file_get_contents('php://input'), true);

if (!is_array($data)) {
    jsonResponse([
        'success' => false,
        'message' => 'Неверный формат данных',
    ], 400);
}

$showtimeId = isset($data['showtime_id']) ? (int) $data['showtime_id'] : 0;
$seatIds = $data['seat_ids'] ?? [];
$name = trim($data['name'] ?? '');
$email = trim($data['email'] ?? '');
$phone = trim($data['phone'] ?? '');

if (
    $showtimeId <= 0
    || !is_array($seatIds)
    || count($seatIds) === 0
    || $name === ''
    || !filter_var($email, FILTER_VALIDATE_EMAIL)
    || $phone === ''
) {
    jsonResponse([
        'success' => false,
        'message' => 'Заполните все поля и выберите места',
    ], 400);
}

$seatIds = array_values(array_unique(array_map('intval', $seatIds)));
$seatIds = array_filter($seatIds, fn($id) => $id > 0);

if (count($seatIds) === 0) {
    jsonResponse([
        'success' => false,
        'message' => 'Выберите корректные места',
    ], 400);
}

try {
    $db = getDB();
    $db->beginTransaction();

    $showtimeStmt = $db->prepare(
        'SELECT st.id, st.hall_id, st.base_price, st.showtime_date, s.title AS show_title
         FROM showtimes st
         JOIN shows s ON s.id = st.show_id
         WHERE st.id = :id
           AND st.showtime_date >= NOW()
         LIMIT 1'
    );
    $showtimeStmt->execute([':id' => $showtimeId]);
    $showtime = $showtimeStmt->fetch();

    if (!$showtime) {
        $db->rollBack();
        jsonResponse([
            'success' => false,
            'message' => 'Сеанс не найден или уже прошёл',
        ], 404);
    }

    $hallId = (int) $showtime['hall_id'];
    $basePrice = (float) $showtime['base_price'];
    $placeholders = implode(',', array_fill(0, count($seatIds), '?'));

    $seatCheckStmt = $db->prepare(
        "SELECT id, seat_number
         FROM seats
         WHERE hall_id = ?
           AND id IN ($placeholders)"
    );
    $seatCheckStmt->execute(array_merge([$hallId], $seatIds));
    $validSeats = $seatCheckStmt->fetchAll();

    if (count($validSeats) !== count($seatIds)) {
        $db->rollBack();
        jsonResponse([
            'success' => false,
            'message' => 'Выбранные места не принадлежат залу этого сеанса',
        ], 400);
    }

    $occupiedStmt = $db->prepare(
        'SELECT t.seat_id, s.seat_number
         FROM tickets t
         JOIN seats s ON s.id = t.seat_id
         WHERE t.showtime_id = ?
           AND t.seat_id IN (' . $placeholders . ')'
    );
    $occupiedStmt->execute(array_merge([$showtimeId], $seatIds));
    $occupied = $occupiedStmt->fetch();

    if ($occupied) {
        $db->rollBack();
        jsonResponse([
            'success' => false,
            'message' => 'Место №' . $occupied['seat_number'] . ' уже занято',
        ], 409);
    }

    $totalAmount = $basePrice * count($seatIds);
    $bookingNumber = generateBookingNumber();

    $bookingStmt = $db->prepare(
        'INSERT INTO bookings
            (customer_email, customer_name, customer_phone, booking_number, total_amount, status)
         VALUES
            (:email, :name, :phone, :booking_number, :total_amount, \'confirmed\')'
    );
    $bookingStmt->execute([
        ':email' => $email,
        ':name' => $name,
        ':phone' => $phone,
        ':booking_number' => $bookingNumber,
        ':total_amount' => $totalAmount,
    ]);

    $bookingId = (int) $db->lastInsertId();

    $ticketStmt = $db->prepare(
        'INSERT INTO tickets
            (booking_id, showtime_id, seat_id, price, ticket_uuid)
         VALUES
            (:booking_id, :showtime_id, :seat_id, :price, :ticket_uuid)'
    );

    $tickets = [];

    foreach ($validSeats as $seat) {
        $ticketUuid = generateTicketUuid();

        $ticketStmt->execute([
            ':booking_id' => $bookingId,
            ':showtime_id' => $showtimeId,
            ':seat_id' => (int) $seat['id'],
            ':price' => $basePrice,
            ':ticket_uuid' => $ticketUuid,
        ]);

        $tickets[] = [
            'seat_number' => (int) $seat['seat_number'],
            'ticket_uuid' => $ticketUuid,
        ];
    }

    usort($tickets, static fn(array $a, array $b): int => $a['seat_number'] <=> $b['seat_number']);
    $seatNumbers = array_column($tickets, 'seat_number');
    $ticketUuids = array_column($tickets, 'ticket_uuid');

    $db->commit();

    $datetime = new DateTime($showtime['showtime_date']);

    jsonResponse([
        'success' => true,
        'message' => 'Бронирование успешно сохранено',
        'booking_number' => $bookingNumber,
        'show' => $showtime['show_title'],
        'datetime' => $datetime->format('d.m.Y, H:i'),
        'hall_id' => $hallId,
        'seats' => $seatNumbers,
        'ticket_uuids' => $ticketUuids,
        'total' => $totalAmount,
    ]);
} catch (PDOException $e) {
    if (isset($db) && $db->inTransaction()) {
        $db->rollBack();
    }

    if ((int) $e->getCode() === 23000) {
        jsonResponse([
            'success' => false,
            'message' => 'Одно из мест уже занято',
        ], 409);
    }

    jsonResponse([
        'success' => false,
        'message' => 'Ошибка сохранения бронирования',
    ], 500);
} catch (Throwable $e) {
    if (isset($db) && $db->inTransaction()) {
        $db->rollBack();
    }

    jsonResponse([
        'success' => false,
        'message' => 'Ошибка сохранения бронирования',
    ], 500);
}
