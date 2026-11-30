<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Llms
{
    const PRODUCT_LIMIT = 250;
    const POST_LIMIT = 100;
    const CACHE_KEY = 'notra_wc_llms_txt';
    const CACHE_TTL = 900;

    public static function register()
    {
        add_action('init', array(__CLASS__, 'add_rewrite_rules'));
        add_filter('query_vars', array(__CLASS__, 'query_vars'));
        add_action('template_redirect', array(__CLASS__, 'serve'), 0);
        add_action('save_post_product', array(__CLASS__, 'flush_cache'));
        add_action('save_post_post', array(__CLASS__, 'flush_cache'));
    }

    public static function add_rewrite_rules()
    {
        add_rewrite_rule('^llms\.txt$', 'index.php?notra_llms=1', 'top');
        add_rewrite_rule('^notra/products/([^/]+)\.md$', 'index.php?notra_product_md=$matches[1]', 'top');
    }

    public static function query_vars($vars)
    {
        $vars[] = 'notra_llms';
        $vars[] = 'notra_product_md';
        return $vars;
    }

    public static function flush_cache()
    {
        delete_transient(self::CACHE_KEY);
    }

    public static function url()
    {
        return home_url('/llms.txt');
    }

    public static function product_markdown_url($slug)
    {
        return home_url('/notra/products/' . rawurlencode($slug) . '.md');
    }

    public static function serve()
    {
        if (get_query_var('notra_llms')) {
            if (!Notra_Options::get('llms_enabled')) {
                status_header(404);
                self::send("Not found\n", 'text/plain');
            }
            $body = get_transient(self::CACHE_KEY);
            if (!is_string($body)) {
                $body = self::render();
                set_transient(self::CACHE_KEY, $body, self::CACHE_TTL);
            }
            self::send_for_requester($body, 'text/plain');
        }

        $slug = get_query_var('notra_product_md');
        if (is_string($slug) && $slug !== '') {
            $markdown = self::render_product(sanitize_title($slug));
            if ($markdown === null) {
                status_header(404);
                self::send("Not found\n", 'text/plain');
            }
            self::send_for_requester($markdown, 'text/markdown');
        }
    }

    /**
     * Agents get links that carry a Notra journey id, so a visit from the link they cite joins the agent's journey.
     */
    private static function send_for_requester($body, $content_type)
    {
        $user_agent = isset($_SERVER['HTTP_USER_AGENT']) ? sanitize_text_field(wp_unslash($_SERVER['HTTP_USER_AGENT'])) : '';
        if (!Notra_Options::is_tracking() || !Notra_Agents::looks_like_agent($user_agent)) {
            self::send($body, $content_type);
        }
        $journey_id = Notra_Tracker::journey_id();
        if ($journey_id === '') {
            $journey_id = rtrim(strtr(base64_encode(random_bytes(12)), '+/', '-_'), '=');
        }
        self::send(self::tag_links($body, $journey_id), $content_type, true);
    }

    /**
     * Adds the journey id to Markdown links that point to this store, like the Notra SDK: inline and reference links
     * only, never images, code or links to other sites.
     */
    public static function tag_links($markdown, $journey_id)
    {
        $host = strtolower((string) wp_parse_url(home_url(), PHP_URL_HOST));
        $pattern = '/(?<code>^ {0,3}(?<fence>`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\k<fence>[ \t]*$|\z)|`+[^`\n]*`+)'
            . '|(?<bang>!?)\[(?<label>(?:[^\[\]\\\\\n]|\\\\.)*)\]\((?<target>[^\s()]+)(?<title>\s+"[^"\n]*")?\)'
            . '|^(?<ref>[ \t]{0,3}\[[^\]\n]+\]:[ \t]*)(?<reftarget>\S+)/m';
        return (string) preg_replace_callback($pattern, function ($match) use ($host, $journey_id) {
            if (isset($match['code']) && $match['code'] !== '') {
                return $match[0];
            }
            if (isset($match['ref']) && $match['ref'] !== '') {
                return self::is_store_link($match['reftarget'], $host) ? $match['ref'] . self::with_journey($match['reftarget'], $journey_id) : $match[0];
            }
            if ($match['bang'] === '!' || !self::is_store_link($match['target'], $host)) {
                return $match[0];
            }
            $title = isset($match['title']) ? $match['title'] : '';
            return '[' . $match['label'] . '](' . self::with_journey($match['target'], $journey_id) . $title . ')';
        }, $markdown);
    }

    private static function is_store_link($target, $host)
    {
        $base = explode('#', $target, 2)[0];
        if ($target === '' || $target[0] === '#' || $target[0] === '<' || preg_match('/[?&](?:amp;)?ntr=/', $base)) {
            return false;
        }
        if (preg_match('#^[/\\\\]{2}#', $target)) {
            return strtolower((string) wp_parse_url('https://' . substr($target, 2), PHP_URL_HOST)) === $host;
        }
        if ($target[0] === '/') {
            return true;
        }
        return preg_match('#^https?://#i', $target) === 1 && strtolower((string) wp_parse_url($target, PHP_URL_HOST)) === $host;
    }

    private static function with_journey($target, $journey_id)
    {
        $parts = explode('#', $target, 2);
        $base = $parts[0];
        $separator = substr($base, -1) === '?' ? '' : (strpos($base, '?') === false ? '?' : '&');
        return $base . $separator . 'ntr=' . $journey_id . (isset($parts[1]) ? '#' . $parts[1] : '');
    }

    private static function send($body, $content_type, $private = false)
    {
        header('Content-Type: ' . $content_type . '; charset=utf-8');
        header('X-Robots-Tag: noindex');
        header($private ? 'Cache-Control: private, no-store' : 'Cache-Control: public, max-age=900');
        echo $body;
        exit;
    }

    private static function line($value)
    {
        return trim(preg_replace('/\s+/', ' ', (string) $value));
    }

    private static function label($value)
    {
        return addcslashes(self::line($value), '\\[]');
    }

    private static function section($title, array $links)
    {
        if (count($links) === 0) {
            return '';
        }
        $lines = array_map(function ($link) {
            $description = isset($link['description']) && $link['description'] !== ''
                ? ': ' . mb_substr(self::line($link['description']), 0, 200)
                : '';
            return '- [' . self::label($link['title']) . '](' . $link['url'] . ')' . $description;
        }, $links);
        return '## ' . $title . "\n\n" . implode("\n", $lines);
    }

    public static function render()
    {
        $parts = array('# ' . self::line(get_bloginfo('name')));
        $tagline = get_bloginfo('description');
        if ($tagline !== '') {
            $parts[] = '> ' . self::line($tagline);
        }
        $parts[] = 'Every product below links to a Markdown version with price, brand and the full description.';

        $categories = get_terms(array('taxonomy' => 'product_cat', 'hide_empty' => true, 'number' => 50));
        $parts[] = self::section('Categories', is_array($categories) ? array_map(function ($term) {
            return array('title' => $term->name, 'url' => get_term_link($term), 'description' => wp_strip_all_tags($term->description));
        }, $categories) : array());

        $products = wc_get_products(array('status' => 'publish', 'visibility' => 'visible', 'limit' => self::PRODUCT_LIMIT, 'orderby' => 'date', 'order' => 'DESC'));
        $parts[] = self::section('Products', array_map(function ($product) {
            $price = $product->get_price();
            $summary = Notra_Html::text($product->get_short_description() !== '' ? $product->get_short_description() : $product->get_description());
            return array(
                'title' => $product->get_name(),
                'url' => self::product_markdown_url($product->get_slug()),
                'description' => ($price !== '' ? $price . ' ' . get_woocommerce_currency() . '. ' : '') . $summary,
            );
        }, $products));

        $posts = get_posts(array('post_type' => 'post', 'post_status' => 'publish', 'numberposts' => self::POST_LIMIT));
        $parts[] = self::section('Guides and articles', array_map(function ($post) {
            return array('title' => get_the_title($post), 'url' => get_permalink($post), 'description' => wp_strip_all_tags(get_the_excerpt($post)));
        }, $posts));

        $excluded = array_filter(array_map('wc_get_page_id', array('cart', 'checkout', 'myaccount')), function ($id) {
            return $id > 0;
        });
        $pages = get_pages(array('number' => 50, 'post_status' => 'publish', 'exclude' => $excluded));
        $parts[] = self::section('Pages', is_array($pages) ? array_map(function ($page) {
            return array('title' => get_the_title($page), 'url' => get_permalink($page));
        }, $pages) : array());

        return implode("\n\n", array_filter($parts)) . "\n";
    }

    public static function render_product($slug)
    {
        $posts = get_posts(array('name' => $slug, 'post_type' => 'product', 'post_status' => 'publish', 'numberposts' => 1));
        $product = count($posts) > 0 ? wc_get_product($posts[0]->ID) : null;
        if (!$product) {
            return null;
        }
        $brands = taxonomy_exists('product_brand') ? wp_get_post_terms($product->get_id(), 'product_brand', array('fields' => 'names')) : array();
        $facts = array_filter(array(
            $product->get_price() !== '' ? '- Price: ' . $product->get_price() . ' ' . get_woocommerce_currency() : null,
            is_array($brands) && count($brands) > 0 ? '- Brand: ' . implode(', ', $brands) : null,
            '- Availability: ' . ($product->is_in_stock() ? 'In stock' : 'Out of stock'),
            $product->get_sku() !== '' ? '- SKU: ' . $product->get_sku() : null,
            '- Categories: ' . wp_strip_all_tags(wc_get_product_category_list($product->get_id())),
            '- Product page: [' . self::label($product->get_name()) . '](' . get_permalink($product->get_id()) . ')',
            '- Store: [' . self::label(get_bloginfo('name')) . '](' . home_url('/') . ')',
        ));
        $attributes = array();
        foreach ($product->get_attributes() as $attribute) {
            $values = $attribute->is_taxonomy()
                ? wc_get_product_terms($product->get_id(), $attribute->get_name(), array('fields' => 'names'))
                : $attribute->get_options();
            $attributes[] = '- ' . wc_attribute_label($attribute->get_name()) . ': ' . implode(', ', $values);
        }

        $body = '# ' . $product->get_name() . "\n\n" . implode("\n", $facts) . "\n\n";
        if (count($attributes) > 0) {
            $body .= "## Specifications\n\n" . implode("\n", $attributes) . "\n\n";
        }
        return $body . Notra_Html::to_markdown($product->get_description()) . "\n";
    }
}
