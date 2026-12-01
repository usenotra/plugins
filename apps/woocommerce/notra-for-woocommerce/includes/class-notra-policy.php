<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Policy
{
    private static $data = null;

    private static function data()
    {
        if (self::$data === null) {
            $path = NOTRA_WC_DIR . 'data/plugin-policy.json';
            $decoded = is_readable($path) ? json_decode((string) file_get_contents($path), true) : null;
            if (!is_array($decoded)) {
                throw new RuntimeException('Notra plugin policy is missing. Run bun run sync-data before packaging the plugin.');
            }
            self::$data = $decoded;
        }
        return self::$data;
    }

    public static function report_days()
    {
        return self::data()['reportDays'];
    }

    public static function prompt()
    {
        return self::data()['prompt'];
    }

    public static function crawl()
    {
        return self::data()['crawl'];
    }

    public static function prompt_length($prompt)
    {
        return preg_match_all('/./us', $prompt) + preg_match_all('/[\x{10000}-\x{10FFFF}]/u', $prompt);
    }
}
