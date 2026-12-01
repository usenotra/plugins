<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Html
{
    public static function text($html)
    {
        $html = preg_replace('/<(script|style)[^>]*>[\s\S]*?<\/\1>/i', ' ', (string) $html);
        $html = preg_replace('/<\/(p|div|li|h[1-6]|tr)>/i', "\n", $html);
        return trim(preg_replace('/[ \t]+/', ' ', html_entity_decode(wp_strip_all_tags($html), ENT_QUOTES)));
    }

    public static function word_count($text)
    {
        $text = trim((string) $text);
        return $text === '' ? 0 : count(preg_split('/\s+/', $text));
    }

    public static function count_tags($html, $tag)
    {
        return preg_match_all('/<' . $tag . '[\s>]/i', (string) $html);
    }

    public static function to_markdown($html, ?callable $link = null)
    {
        $html = preg_replace('/<(script|style)[^>]*>[\s\S]*?<\/\1>/i', '', (string) $html);
        $html = preg_replace_callback('/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/i', function ($m) {
            return "\n\n" . str_repeat('#', min(6, (int) $m[1] + 1)) . ' ' . trim(wp_strip_all_tags($m[2])) . "\n\n";
        }, $html);
        $html = preg_replace_callback('/<li[^>]*>([\s\S]*?)<\/li>/i', function ($m) {
            return "\n- " . trim(wp_strip_all_tags($m[1]));
        }, $html);
        $html = preg_replace_callback('/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i', function ($m) use ($link) {
            return '[' . trim(wp_strip_all_tags($m[2])) . '](' . ($link === null ? $m[1] : $link($m[1])) . ')';
        }, $html);
        $html = preg_replace('/<(strong|b)>([\s\S]*?)<\/\1>/i', '**$2**', $html);
        $html = preg_replace('/<(em|i)>([\s\S]*?)<\/\1>/i', '_$2_', $html);
        $html = preg_replace('/<\/(p|div|ul|ol|table|tr)>/i', "\n\n", $html);
        $html = html_entity_decode(wp_strip_all_tags($html), ENT_QUOTES);
        return trim(preg_replace("/\n\s*\n\s*\n+/", "\n\n", preg_replace('/[ \t]+/', ' ', $html)));
    }

    public static function has_noindex($html, $robots_header)
    {
        return stripos((string) $robots_header, 'noindex') !== false
            || (bool) preg_match('/<meta[^>]+name=["\']robots["\'][^>]*content=["\'][^"\']*noindex/i', (string) $html);
    }

    public static function json_ld_types($html)
    {
        $types = array();
        preg_match_all('/<script[^>]+type=["\']application\/ld\+json["\'][^>]*>([\s\S]*?)<\/script>/i', (string) $html, $blocks);
        foreach ($blocks[1] as $block) {
            preg_match_all('/"@type"\s*:\s*(\[[^\]]*\]|"[^"]+")/', $block, $matches);
            foreach ($matches[1] as $value) {
                preg_match_all('/"([^"]+)"/', $value, $names);
                foreach ($names[1] as $name) {
                    $types[$name] = true;
                }
            }
        }
        return array_keys($types);
    }
}
