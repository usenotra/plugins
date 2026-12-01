<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Journey
{
    const PARAM = 'ntr';
    const PATTERN = '/^[A-Za-z0-9_-]{8,32}$/D';

    private static $id = null;
    private static $minted = false;

    public static function incoming()
    {
        $id = isset($_GET[self::PARAM]) && is_string($_GET[self::PARAM]) ? wp_unslash($_GET[self::PARAM]) : '';
        return preg_match(self::PATTERN, $id) ? $id : '';
    }

    public static function begin()
    {
        if (self::$id === null) {
            self::$id = self::incoming();
            if (self::$id === '') {
                self::$id = strtr(base64_encode(random_bytes(12)), '+/', '-_');
                self::$minted = true;
            }
        }
        return self::$id;
    }

    public static function event_url($url)
    {
        return self::$minted ? self::append($url, self::$id) : $url;
    }

    public static function tag_destination($url)
    {
        if (strpos($url, '\\') !== false) {
            return $url;
        }
        if (strpos($url, '/') === 0 && strpos($url, '//') !== 0) {
            return self::append($url, self::begin());
        }
        if (!preg_match('#^(?:https?:)?//#i', $url)) {
            return $url;
        }
        $host = wp_parse_url($url, PHP_URL_HOST);
        $store_host = wp_parse_url(home_url(), PHP_URL_HOST);
        return is_string($host) && is_string($store_host) && strcasecmp($host, $store_host) === 0
            ? self::append($url, self::begin()) : $url;
    }

    private static function append($url, $id)
    {
        $parts = explode('#', $url, 2);
        $base = $parts[0];
        $query_start = strpos($base, '?');
        if ($query_start !== false && preg_match('/(?:^|&)' . self::PARAM . '(?:=|&|$)/', html_entity_decode(substr($base, $query_start + 1), ENT_QUOTES))) {
            return $url;
        }
        $separator = $query_start === false ? '?' : ($query_start === strlen($base) - 1 ? '' : '&');
        return $base . $separator . self::PARAM . '=' . $id . (isset($parts[1]) ? '#' . $parts[1] : '');
    }
}
