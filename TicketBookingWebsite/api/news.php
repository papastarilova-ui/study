<?php
require_once __DIR__ . '/config.php';

$newsId = isset($_GET['id']) ? (int) $_GET['id'] : 0;
$limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 0;

$categoryLabels = [
    'announcement' => 'Анонс',
    'history' => 'История',
    'general' => 'Новость',
];

function formatNewsRow(array $row, array $categoryLabels, bool $full = false): array
{
    $publishedAt = new DateTime($row['published_at']);

    $item = [
        'id' => (int) $row['id'],
        'title' => $row['title'],
        'excerpt' => $row['excerpt'],
        'category' => $row['category'],
        'category_label' => $categoryLabels[$row['category']] ?? 'Новость',
        'image' => $row['image'],
        'published_at' => $row['published_at'],
        'date_label' => $publishedAt->format('d.m.Y'),
    ];

    if ($full) {
        $item['content'] = $row['content'];
    }

    return $item;
}

try {
    $db = getDB();

    if ($newsId > 0) {
        $stmt = $db->prepare(
            'SELECT id, title, excerpt, content, category, image, published_at
             FROM news
             WHERE id = :id
             LIMIT 1'
        );
        $stmt->execute([':id' => $newsId]);
        $row = $stmt->fetch();

        if (!$row) {
            jsonResponse([
                'success' => false,
                'message' => 'Новость не найдена',
            ], 404);
        }

        jsonResponse([
            'success' => true,
            'news' => formatNewsRow($row, $categoryLabels, true),
        ]);
    }

    $sql = 'SELECT id, title, excerpt, content, category, image, published_at
            FROM news
            ORDER BY published_at DESC';

    if ($limit > 0) {
        $sql .= ' LIMIT ' . $limit;
    }

    $stmt = $db->query($sql);
    $news = array_map(
        static fn(array $row): array => formatNewsRow($row, $categoryLabels, true),
        $stmt->fetchAll()
    );

    jsonResponse([
        'success' => true,
        'news' => $news,
    ]);
} catch (Throwable $e) {
    jsonResponse([
        'success' => false,
        'message' => 'Ошибка загрузки новостей',
    ], 500);
}
