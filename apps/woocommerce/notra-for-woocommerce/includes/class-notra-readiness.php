<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Readiness
{
    const PRODUCT_LIMIT = 250;
    const POST_LIMIT = 250;

    private static function check($id, $label, $passed, $weight, $fix)
    {
        return array('id' => $id, 'label' => $label, 'passed' => (bool) $passed, 'weight' => $weight, 'fix' => $fix);
    }

    private static function image_alt($attachment_id)
    {
        return trim((string) get_post_meta($attachment_id, '_wp_attachment_image_alt', true));
    }

    public static function product_checks(WC_Product $product)
    {
        $description = $product->get_description();
        $words = Notra_Html::word_count(Notra_Html::text($description));
        $structured = Notra_Html::count_tags($description, 'li') + Notra_Html::count_tags($description, 'tr') >= 3 || count($product->get_attributes()) >= 2;
        $image_ids = array_filter(array_merge(array($product->get_image_id()), $product->get_gallery_image_ids()));
        $all_alt = count($image_ids) > 0 && count(array_filter($image_ids, array(__CLASS__, 'image_alt'))) === count($image_ids);
        $gtin = method_exists($product, 'get_global_unique_id') ? trim((string) $product->get_global_unique_id()) : '';
        $categories = array_diff($product->get_category_ids(), array((int) get_option('default_product_cat')));
        $brand = taxonomy_exists('product_brand') ? wp_get_post_terms($product->get_id(), 'product_brand', array('fields' => 'ids')) : array();

        return array(
            self::check('description-length', 'Description has 100+ words', $words >= 100, 3, 'Write a description that says who the product is for, what it\'s made of and how it compares. AI answers quote specifics.'),
            self::check('description-structure', 'Specs as a list, table or attributes', $structured, 2, 'Add materials, sizes and dimensions as product attributes or a bullet list so assistants can pull exact facts.'),
            self::check('short-description', 'Short description set', trim($product->get_short_description()) !== '', 1, 'Write a short description. Many assistants use it as the product summary.'),
            self::check('image-alt', 'Every image has alt text', $all_alt, 2, 'Describe each image in its alt text in the media library.'),
            self::check('multiple-images', '2+ product images', count($image_ids) >= 2, 1, 'Add gallery images so shopping results have something to show.'),
            self::check('category', 'In a real category', count($categories) > 0, 1, 'Move the product out of the default category so assistants can place it.'),
            self::check('brand', 'Brand set', is_array($brand) && count($brand) > 0, 1, 'Set a brand (Products > Brands) so answers attribute the product correctly.'),
            self::check('gtin', 'GTIN, UPC or EAN set', $gtin !== '', 2, 'Fill in "GTIN, UPC, EAN or ISBN" in the inventory tab. Shopping assistants match products by identifier.'),
            self::check('price', 'Price set', $product->get_price() !== '', 2, 'Set a price. Products without one are skipped by shopping answers.'),
        );
    }

    public static function post_checks(WP_Post $post)
    {
        $html = apply_filters('the_content', $post->post_content);
        $words = Notra_Html::word_count(Notra_Html::text($html));
        $headings = Notra_Html::count_tags($html, 'h2') + Notra_Html::count_tags($html, 'h3');
        $questions = preg_match_all('/<h[23][^>]*>[^<]*\?\s*<\/h[23]>/i', $html);
        $lists = Notra_Html::count_tags($html, 'ul') + Notra_Html::count_tags($html, 'ol') + Notra_Html::count_tags($html, 'table');
        preg_match_all('/href="([^"]+)"/i', $html, $links);
        $home_host = (string) wp_parse_url(home_url(), PHP_URL_HOST);
        $permalinks = get_option('woocommerce_permalinks');
        $product_base = '/' . trim(is_array($permalinks) && !empty($permalinks['product_base']) ? (string) $permalinks['product_base'] : 'product', '/') . '/';
        $product_links = array_filter($links[1], function ($href) use ($product_base) {
            return strpos($href, $product_base) !== false || strpos($href, '/product-category/') !== false || strpos($href, '/product/') !== false;
        });
        $external = array_filter($links[1], function ($href) use ($home_host) {
            return preg_match('/^https?:\/\//', $href) && strpos($href, $home_host) === false;
        });
        $first_paragraph = preg_match('/<p[^>]*>([\s\S]*?)<\/p>/i', $html, $first) ? Notra_Html::word_count(Notra_Html::text($first[1])) : 0;
        $author = get_the_author_meta('display_name', (int) $post->post_author);
        $thumbnail = get_post_thumbnail_id($post);

        return array(
            self::check('length', '600+ words', $words >= 600, 3, 'Expand the post. Thin posts rarely get cited; aim for a complete answer to one question.'),
            self::check('headings', '3+ subheadings', $headings >= 3, 2, 'Break the post into H2 and H3 sections. Assistants lift sections, not whole pages.'),
            self::check('question-headings', 'Question-style headings', $questions >= 1, 2, 'Phrase at least one heading as the question a shopper would ask, then answer it right below.'),
            self::check('direct-answer', 'Opens with a direct answer', $first_paragraph >= 25 && $first_paragraph <= 90, 2, 'Start with a 1 to 3 sentence answer before any story. That\'s the part answers quote.'),
            self::check('lists', 'Lists or tables', $lists >= 1, 1, 'Add a list, table or step-by-step section with concrete facts.'),
            self::check('product-links', 'Links to your products', count($product_links) >= 1, 2, 'Link the products or categories the post talks about.'),
            self::check('sources', 'Cites outside sources', count($external) >= 1, 1, 'Link to studies, standards or data you reference.'),
            self::check('author', 'Named author', $author !== '' && strtolower($author) !== 'admin', 1, 'Publish under a real author name with a bio.'),
            self::check('excerpt', 'Excerpt set', trim($post->post_excerpt) !== '', 1, 'Write an excerpt. Themes, feeds and llms.txt use it as the summary.'),
            self::check('image-alt', 'Featured image alt text', $thumbnail && self::image_alt($thumbnail) !== '', 1, 'Add alt text to the featured image.'),
        );
    }

    private static function report(array $items)
    {
        $scored = array();
        $issues = array();
        foreach ($items as $item) {
            $total = 0;
            $passed = 0;
            foreach ($item['checks'] as $check) {
                $total += $check['weight'];
                $passed += $check['passed'] ? $check['weight'] : 0;
                if (!isset($issues[$check['id']])) {
                    $issues[$check['id']] = array('id' => $check['id'], 'label' => $check['label'], 'fix' => $check['fix'], 'failing' => 0);
                }
                if (!$check['passed']) {
                    $issues[$check['id']]['failing']++;
                }
            }
            $item['score'] = $total === 0 ? 100 : (int) round($passed / $total * 100);
            $scored[] = $item;
        }
        usort($scored, function ($a, $b) {
            return $a['score'] - $b['score'];
        });
        $issues = array_values(array_filter($issues, function ($issue) {
            return $issue['failing'] > 0;
        }));
        usort($issues, function ($a, $b) {
            return $b['failing'] - $a['failing'];
        });
        $score = count($scored) === 0 ? 0 : (int) round(array_sum(array_column($scored, 'score')) / count($scored));
        return array('score' => $score, 'total' => count($scored), 'items' => $scored, 'issues' => $issues);
    }

    public static function run_products()
    {
        $products = wc_get_products(array('status' => 'publish', 'limit' => self::PRODUCT_LIMIT, 'orderby' => 'modified', 'order' => 'DESC'));
        return self::report(array_map(function ($product) {
            return array(
                'id' => $product->get_id(),
                'title' => $product->get_name(),
                'url' => get_permalink($product->get_id()),
                'edit_url' => get_edit_post_link($product->get_id(), 'raw'),
                'checks' => self::product_checks($product),
            );
        }, $products));
    }

    public static function run_posts()
    {
        $posts = get_posts(array('post_type' => 'post', 'post_status' => 'publish', 'numberposts' => self::POST_LIMIT));
        return self::report(array_map(function ($post) {
            return array(
                'id' => $post->ID,
                'title' => get_the_title($post),
                'url' => get_permalink($post),
                'edit_url' => get_edit_post_link($post->ID, 'raw'),
                'checks' => self::post_checks($post),
            );
        }, $posts));
    }
}
